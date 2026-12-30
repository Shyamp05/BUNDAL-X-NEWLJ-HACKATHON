// =====================================================================
// js/sync.js — Zero-Cost Multi-Device Live Sync (MQTT 3.1.1 over WSS)
// Zero external dependencies, zero API keys, zero database server.
// Pairs with BroadcastChannel/localStorage for instant same-browser +
// cross-device real-time updates (laptop <-> phone <-> KDS <-> QR menu).
// Never transmits `settings` or Google AI Studio API keys.
// =====================================================================
(function (global) {
  "use strict";

  const BROKERS = [
    "wss://broker.hivemq.com:8884/mqtt",
    "wss://broker.emqx.io:8084/mqtt"
  ];
  const DEFAULT_SYNC_ROOM = "spice-route-live";
  const TOPIC_PREFIX = "bundal-os/v1";
  const MAX_SYNC_BYTES = 512 * 1024;
  const KEEPALIVE_SEC = 25;
  const FRESH_SOUND_MS = 25000;

  const encoder = typeof TextEncoder !== "undefined" ? new TextEncoder() : null;
  const decoder = typeof TextDecoder !== "undefined" ? new TextDecoder() : null;

  function utf8Encode(str) {
    if (encoder) return encoder.encode(str);
    const bin = unescape(encodeURIComponent(str));
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }

  function utf8Decode(bytes) {
    if (decoder) return decoder.decode(bytes);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return decodeURIComponent(escape(bin));
  }

  function concatBytes(a, b) {
    if (!a.length) return b;
    if (!b.length) return a;
    const out = new Uint8Array(a.length + b.length);
    out.set(a, 0);
    out.set(b, a.length);
    return out;
  }

  function encodeVarLen(n) {
    const out = [];
    let x = n;
    do {
      let b = x % 128;
      x = Math.floor(x / 128);
      if (x > 0) b |= 0x80;
      out.push(b);
    } while (x > 0);
    return out;
  }

  function encodeString(str) {
    const b = utf8Encode(str);
    const out = new Uint8Array(2 + b.length);
    out[0] = (b.length >> 8) & 0xff;
    out[1] = b.length & 0xff;
    out.set(b, 2);
    return out;
  }

  function buildPacket(headerByte, bodyParts) {
    let bodyLen = 0;
    for (const p of bodyParts) bodyLen += p.length;
    const lenBytes = encodeVarLen(bodyLen);
    const out = new Uint8Array(1 + lenBytes.length + bodyLen);
    out[0] = headerByte;
    let offset = 1;
    for (const b of lenBytes) out[offset++] = b;
    for (const p of bodyParts) {
      out.set(p, offset);
      offset += p.length;
    }
    return out;
  }

  function encodeConnect(clientId, keepAliveSec = KEEPALIVE_SEC) {
    const vh = new Uint8Array([0, 4, 77, 81, 84, 84, 4, 2, (keepAliveSec >> 8) & 0xff, keepAliveSec & 0xff]);
    return buildPacket(0x10, [vh, encodeString(clientId)]);
  }

  function encodeSubscribe(topic, packetId) {
    return buildPacket(0x82, [new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff]), encodeString(topic), new Uint8Array([0])]);
  }

  function encodePublish(topic, payloadStr, retain = false) {
    const header = retain ? 0x31 : 0x30;
    return buildPacket(header, [encodeString(topic), utf8Encode(payloadStr)]);
  }

  function encodePingReq() {
    return new Uint8Array([0xc0, 0x00]);
  }

  // Parses as many complete MQTT packets as available in `buf`, returning { packets, rest }
  function decodePackets(buf) {
    const packets = [];
    let offset = 0;
    while (offset < buf.length) {
      if (buf.length - offset < 2) break;
      const header = buf[offset];
      let mult = 1;
      let remLen = 0;
      let idx = offset + 1;
      let done = false;
      while (idx < buf.length && idx <= offset + 4) {
        const byte = buf[idx++];
        remLen += (byte & 0x7f) * mult;
        if ((byte & 0x80) === 0) {
          done = true;
          break;
        }
        mult *= 128;
      }
      if (!done || buf.length < idx + remLen) break;
      const payload = buf.subarray(idx, idx + remLen);
      const type = header >> 4;
      const pkt = { type, header, payload };
      if (type === 3 && payload.length >= 2) {
        const tLen = (payload[0] << 8) | payload[1];
        const qos = (header >> 1) & 0x03;
        let pStart = 2 + tLen;
        if (payload.length >= pStart) {
          pkt.topic = utf8Decode(payload.subarray(2, pStart));
          if (qos > 0) pStart += 2; // skip packet id
          pkt.text = utf8Decode(payload.subarray(pStart));
        }
      }
      packets.push(pkt);
      offset = idx + remLen;
    }
    return { packets, rest: offset > 0 ? buf.subarray(offset) : buf };
  }

  function sanitizeRoom(raw) {
    const clean = String(raw || "")
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 36);
    return clean || DEFAULT_SYNC_ROOM;
  }

  function prepareWireState(rawState) {
    const copy = JSON.parse(JSON.stringify(rawState));
    let json = JSON.stringify(copy);
    if (utf8Encode(json).length > MAX_SYNC_BYTES && Array.isArray(copy.menu)) {
      copy.menu = copy.menu.map(m =>
        typeof m.photo === "string" && m.photo.startsWith("data:image/")
          ? { ...m, photo: "" }
          : m
      );
      json = JSON.stringify(copy);
    }
    return { copy, json, bytes: utf8Encode(json).length };
  }

  const CLIENT_ID = "rb_" + Math.random().toString(36).slice(2, 10) + "_" + Date.now().toString(36).slice(-4);
  let ws = null;
  let rxBuf = new Uint8Array(0);
  let brokerIdx = 0;
  let retryAttempt = 0;
  let reconnectTimer = null;
  let pingTimer = null;
  let connected = false;
  let status = "local"; // "live" | "connecting" | "local" | "off"
  let statusLabel = "Local Only";
  let lastSyncTime = "";
  let lastSeenSyncId = "";
  let currentRoom = DEFAULT_SYNC_ROOM;
  let pendingPublish = null;
  let onRemoteStateCb = null;
  let onStatusCb = null;
  let hasReceivedRetained = false;

  function setStatus(nextStatus, nextLabel) {
    status = nextStatus;
    statusLabel = nextLabel;
    if (typeof onStatusCb === "function") {
      try { onStatusCb({ status, label: statusLabel, room: currentRoom, lastSyncTime, broker: BROKERS[brokerIdx] }); } catch (e) {}
    }
  }

  function clearTimers() {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
    clearInterval(pingTimer);
    pingTimer = null;
  }

  function disconnectSocket() {
    clearTimers();
    connected = false;
    rxBuf = new Uint8Array(0);
    if (ws) {
      const old = ws;
      ws = null;
      old.onopen = old.onmessage = old.onerror = old.onclose = null;
      try { old.close(); } catch (e) {}
    }
  }

  function stateTopic() {
    return `${TOPIC_PREFIX}/${currentRoom}/state`;
  }

  function scheduleReconnect() {
    if (!isEnabled()) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setStatus("local", "Offline · Local");
      return;
    }
    const delay = Math.min(15000, 1000 * Math.pow(2, retryAttempt));
    retryAttempt = Math.min(retryAttempt + 1, 4);
    brokerIdx = (brokerIdx + 1) % BROKERS.length;
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(() => connect(), delay);
  }

  function isEnabled() {
    return typeof settings !== "undefined" ? settings.syncEnabled !== false : true;
  }

  function sendRaw(bytes) {
    if (ws && ws.readyState === 1) {
      ws.send(bytes);
      return true;
    }
    return false;
  }

  function publishNow(payloadObj) {
    if (!connected || !isEnabled()) {
      pendingPublish = payloadObj;
      return false;
    }
    const wire = prepareWireState(payloadObj.state);
    if (wire.bytes > MAX_SYNC_BYTES) {
      console.warn("BundalSync: state exceeds relay limit (" + wire.bytes + " bytes), skipped wire publish.");
      return false;
    }
    const envelope = JSON.stringify({
      v: 1,
      sender: CLIENT_ID,
      updatedAt: payloadObj.updatedAt,
      syncId: payloadObj.syncId,
      event: payloadObj.event || "state_update",
      sound: payloadObj.sound || null,
      state: wire.copy
    });
    lastSeenSyncId = payloadObj.syncId;
    const ok = sendRaw(encodePublish(stateTopic(), envelope, true));
    if (ok) {
      pendingPublish = null;
      lastSyncTime = new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }).toUpperCase();
      setStatus("live", "Live · All Devices");
    } else {
      pendingPublish = payloadObj;
    }
    return ok;
  }

  function handleIncomingPublish(pkt) {
    if (!pkt.text) return;
    let msg;
    try {
      msg = JSON.parse(pkt.text);
    } catch (e) {
      return;
    }
    if (!msg || msg.v !== 1 || !msg.state || typeof msg.updatedAt !== "number") return;
    if (msg.sender === CLIENT_ID) return;
    if (msg.syncId && msg.syncId === lastSeenSyncId) return;

    const localUpdatedAt = typeof state !== "undefined" ? Number(state.updatedAt || 0) : 0;
    const isFreshEvent = Math.abs(Date.now() - msg.updatedAt) <= FRESH_SOUND_MS;
    if (msg.updatedAt > localUpdatedAt || (localUpdatedAt === 0 && msg.updatedAt > 0)) {
      lastSeenSyncId = msg.syncId || "";
      hasReceivedRetained = true;
      lastSyncTime = new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }).toUpperCase();
      if (typeof onRemoteStateCb === "function") {
        onRemoteStateCb({
          state: msg.state,
          updatedAt: msg.updatedAt,
          syncId: msg.syncId,
          event: msg.event || "state_update",
          sound: isFreshEvent ? msg.sound : null,
          isFresh: isFreshEvent
        });
      }
      setStatus("live", "Live · All Devices");
    } else if (localUpdatedAt > msg.updatedAt && typeof state !== "undefined") {
      // Our local copy is newer (e.g. edited while offline); push it to sync everyone else.
      publishNow({
        state,
        updatedAt: localUpdatedAt,
        syncId: state.syncId || `${CLIENT_ID}_${localUpdatedAt}`,
        event: "catchup",
        sound: null
      });
    }
  }

  function connect() {
    disconnectSocket();
    if (!isEnabled()) {
      setStatus("off", "Sync Off · Local");
      return;
    }
    if (typeof WebSocket === "undefined") {
      setStatus("local", "Local Only");
      return;
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setStatus("local", "Offline · Local");
      return;
    }
    const url = BROKERS[brokerIdx];
    setStatus("connecting", "Connecting…");
    let socket;
    try {
      socket = new WebSocket(url, "mqtt");
      socket.binaryType = "arraybuffer";
    } catch (e) {
      setStatus("local", "Local Only");
      scheduleReconnect();
      return;
    }
    ws = socket;

    socket.onopen = () => {
      if (ws !== socket) return;
      sendRaw(encodeConnect(CLIENT_ID, KEEPALIVE_SEC));
    };

    socket.onmessage = (ev) => {
      if (ws !== socket) return;
      const chunk = ev.data instanceof ArrayBuffer ? new Uint8Array(ev.data) : new Uint8Array(0);
      rxBuf = concatBytes(rxBuf, chunk);
      const res = decodePackets(rxBuf);
      rxBuf = res.rest;
      for (const pkt of res.packets) {
        if (pkt.type === 2) {
          // CONNACK
          if (pkt.payload.length >= 2 && pkt.payload[1] === 0) {
            connected = true;
            retryAttempt = 0;
            hasReceivedRetained = false;
            sendRaw(encodeSubscribe(stateTopic(), 1));
            pingTimer = setInterval(() => sendRaw(encodePingReq()), KEEPALIVE_SEC * 1000);
            setStatus("live", "Live · All Devices");
            // Wait briefly for retained state before flushing a queued local edit
            setTimeout(() => {
              if (ws === socket && connected && pendingPublish) {
                const localTs = typeof state !== "undefined" ? Number(state.updatedAt || 0) : 0;
                if (pendingPublish.updatedAt >= localTs) {
                  publishNow(pendingPublish);
                } else {
                  pendingPublish = null;
                }
              } else if (ws === socket && connected && !hasReceivedRetained && typeof state !== "undefined" && Number(state.updatedAt || 0) > 0) {
                publishNow({
                  state,
                  updatedAt: Number(state.updatedAt),
                  syncId: state.syncId || `${CLIENT_ID}_${state.updatedAt}`,
                  event: "seed",
                  sound: null
                });
              }
            }, 650);
          } else {
            socket.close();
          }
        } else if (pkt.type === 3) {
          handleIncomingPublish(pkt);
        }
      }
    };

    socket.onerror = () => {
      if (ws !== socket) return;
      setStatus("local", "Local Only");
    };

    socket.onclose = () => {
      if (ws !== socket) return;
      disconnectSocket();
      setStatus("local", "Reconnecting…");
      scheduleReconnect();
    };
  }

  function start({ room, onRemoteState, onStatus }) {
    currentRoom = sanitizeRoom(room);
    onRemoteStateCb = onRemoteState;
    onStatusCb = onStatus;
    connect();
  }

  function reconfigure(room) {
    const clean = sanitizeRoom(room);
    if (clean === currentRoom && connected && isEnabled()) return;
    currentRoom = clean;
    brokerIdx = 0;
    retryAttempt = 0;
    connect();
  }

  function forcePushCurrent() {
    if (typeof state === "undefined") return false;
    const now = Math.max(Date.now(), Number(state.updatedAt || 0) + 1);
    state.updatedAt = now;
    state.syncId = `${CLIENT_ID}_${now.toString(36)}`;
    if (!connected) {
      connect();
      pendingPublish = { state, updatedAt: now, syncId: state.syncId, event: "manual_sync", sound: null };
      return false;
    }
    return publishNow({ state, updatedAt: now, syncId: state.syncId, event: "manual_sync", sound: null });
  }

  function getInfo() {
    return { status, label: statusLabel, room: currentRoom, lastSyncTime, connected, clientId: CLIENT_ID };
  }

  if (typeof global.addEventListener === "function") {
    global.addEventListener("online", () => {
      if (isEnabled() && !connected) {
        retryAttempt = 0;
        connect();
      }
    });
    global.addEventListener("offline", () => {
      disconnectSocket();
      setStatus("local", "Offline · Local");
    });
  }

  global.BundalSyncCodec = { encodeConnect, encodeSubscribe, encodePublish, encodePingReq, decodePackets, sanitizeRoom };
  global.BundalSync = {
    DEFAULT_ROOM: DEFAULT_SYNC_ROOM,
    CLIENT_ID,
    sanitizeRoom,
    start,
    reconfigure,
    publish: publishNow,
    forcePushCurrent,
    disconnect: disconnectSocket,
    getInfo
  };
})(typeof window !== "undefined" ? window : globalThis);
