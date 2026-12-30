// =====================================================================
// js/media.js — Web Audio Chime, Web Speech API, Toast & Confirm Modal
// =====================================================================
function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatINR(num) {
  const n = Number(num || 0);
  const hasDec = Math.abs(n % 1) > 0.001;
  return "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: hasDec ? 2 : 0, maximumFractionDigits: 2 });
}

function nowTime() {
  return new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }).toUpperCase();
}

function elapsedMins(ts) {
  if (!ts) return 0;
  return Math.max(0, Math.floor((Date.now() - ts) / 60000));
}

function getSlaClass(mins) {
  if (mins >= 15) return "sla-late";
  if (mins >= 10) return "sla-warn";
  return "sla-ok";
}

function getOrderTypeIcon(type) {
  if (type === "Delivery") return BUNDALS_ASSETS.icons.delivery;
  if (type === "Takeaway") return BUNDALS_ASSETS.icons.takeaway;
  return BUNDALS_ASSETS.icons.dinein;
}

function showToast(msg, actionLabel = null, onAction = null) {
  const el = document.getElementById("toast");
  if (!el) return;
  const safeMsg = escapeHtml(msg);
  el.innerHTML = `<img src="${BUNDALS_ASSETS.logo}" alt="" style="width:18px;height:18px;object-fit:contain;border-radius:50%;background:#fff;" /><span>${safeMsg}</span>${actionLabel ? `<button type="button" class="toast-action" id="toastActionBtn">${escapeHtml(actionLabel)}</button>` : ""}`;
  if (actionLabel && typeof onAction === "function") {
    const ab = document.getElementById("toastActionBtn");
    if (ab) ab.onclick = () => { el.classList.remove("show"); onAction(); };
  }
  el.classList.add("show");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => el.classList.remove("show"), actionLabel ? 5200 : 2800);
}

let __confirmCallback = null;
function showConfirmModal({ title = "Please confirm", message = "", confirmLabel = "Confirm", danger = false, onConfirm }) {
  __confirmCallback = onConfirm;
  const box = document.getElementById("confirmModalContent");
  if (!box) return;
  box.innerHTML = `
    <div class="card-header" style="margin-bottom:8px;">
      <h3 class="card-title">${escapeHtml(title)}</h3>
      <button type="button" class="btn btn-ghost btn-sm" onclick="closeModal('confirmModal')">Cancel</button>
    </div>
    <p class="card-sub" style="margin-bottom:16px; line-height:1.5;">${escapeHtml(message)}</p>
    <div style="display:flex; justify-content:flex-end; gap:8px;">
      <button type="button" class="btn btn-ghost btn-sm" onclick="closeModal('confirmModal')">Cancel</button>
      <button type="button" class="btn ${danger ? "btn-danger" : "btn-primary"} btn-sm" onclick="runConfirmCallback()">${escapeHtml(confirmLabel)}</button>
    </div>
  `;
  openModal("confirmModal");
}

function runConfirmCallback() {
  const cb = __confirmCallback;
  __confirmCallback = null;
  closeModal("confirmModal");
  if (typeof cb === "function") cb();
}

function playKitchenChime(kind = "new") {
  if (!soundEnabled) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const notes = kind === "ready" ? [659.25, 880, 1046.5] : [523.25, 659.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.13);
      gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + idx * 0.13 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.13 + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.13);
      osc.stop(ctx.currentTime + idx * 0.13 + 0.38);
    });
  } catch (e) {}
}

function speakText(msg) {
  if (!soundEnabled || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(msg);
    u.rate = 1.02;
    u.lang = "en-IN";
    window.speechSynthesis.speak(u);
  } catch (e) {}
}

function toggleSound() {
  soundEnabled = !soundEnabled;
  const btn = document.getElementById("soundToggleBtn");
  if (btn) {
    btn.classList.toggle("muted", !soundEnabled);
    btn.setAttribute("aria-pressed", String(soundEnabled));
  }
  showToast(soundEnabled ? "Kitchen chimes & voice ON" : "Sound muted");
  if (soundEnabled) playKitchenChime("new");
}

let __activeVoiceRec = null;

let __voiceTarget = null;
let __voiceKeepAlive = false;
let __voiceRestartTimer = null;
let __voiceLiveText = "";
let __voiceLastInterim = "";

function setVoiceLiveText(text) {
  __voiceLiveText = text || "";
  const bar = document.getElementById("posVoiceStatus");
  if (!bar) return;
  if (!__voiceLiveText && !__voiceKeepAlive) {
    bar.style.display = "none";
    bar.innerHTML = "";
    return;
  }
  bar.style.display = "flex";
  const label = __voiceKeepAlive ? "Listening live…" : "Last voice input";
  bar.innerHTML = `<strong>${label}</strong> <span>${escapeHtml(__voiceLiveText || "Speak like: 2 crispy corn chilli 1 paneer butter masala at table no 4")}</span>`;
}

function isEnglishVoiceOrder(text) {
  return !/[\u0900-\u097f]|\b(ek|do|teen|tran|char|chaar|paanch|panch|chha|saat|aath|nau|das)\b|\bkam teekha\b/i.test(text);
}

function applySpokenPhraseToCart(transcript) {
  const raw = String(transcript || "").trim();
  const s = raw.toLowerCase();
  if (!s) return;
  if (!isEnglishVoiceOrder(raw)) {
    setVoiceLiveText("Please say your order in English.");
    return;
  }

  setVoiceLiveText(`Heard: "${raw}"`);

  const wantsSend = /\b(send kot|send order|place order|confirm order|order done)\b/i.test(s);
  const wantsStop = /\b(stop listening|stop mic|cancel mic|that's all|done)\b/i.test(s);

  // ALWAYS parse and add dishes FIRST so phrases like "2 paneer butter masala 2 garlic naan done" never drop items
  const intent = parseCommandIntent(raw);
  let addedMsg = "";
  if (intent && intent.kind === "select_table") {
    if (intent.tableMissing) {
      const msg = `Table ${intent.tableId} not found — keeping ${selectedTableId}`;
      setVoiceLiveText(msg);
      showToast(msg);
    } else {
      orderType = "Dine-In";
      selectedTableId = intent.tableId;
      addedMsg = `Selected Table ${selectedTableId}`;
      setVoiceLiveText(addedMsg);
      showToast(`${addedMsg} — speak dishes or tap Send KOT`);
      render();
      updateVoiceButtonUI();
    }
  } else if (intent && intent.kind === "kot") {
    if (intent.explicitTable) {
      if (state.tables.some(t => t.id === intent.tableId)) {
        orderType = "Dine-In";
        selectedTableId = intent.tableId;
      } else {
        showToast(`Table ${intent.tableId} not found — add it in Tables first`);
      }
    }
    if (intent.orderType && (s.includes("delivery") || s.includes("takeaway") || s.includes("take away") || s.includes("parcel") || s.includes("dine"))) {
      orderType = intent.orderType;
    }
    if (intent.note) {
      orderNote = orderNote ? `${orderNote}, ${intent.note}` : intent.note;
    }

    const added = [];
    const blocked = [];
    intent.items.forEach(it => {
      const m = state.menu.find(x => x.id === it.menuId);
      if (!m) return;
      const existing = cart.find(c => c.menuId === m.id);
      const currentQty = existing ? existing.qty : 0;
      const avail = getDishAvailability(m, currentQty + it.qty - 1);
      if (!avail.available) {
        blocked.push(m.name);
        return;
      }
      if (existing) existing.qty += it.qty;
      else cart.push({ menuId: m.id, name: m.name, price: m.price, qty: it.qty });
      added.push(`${it.qty}× ${m.name}`);
    });

    if (added.length) {
      const target = orderType === "Dine-In" ? `Table ${selectedTableId}` : orderType;
      addedMsg = `Added to ${target}: ${added.join(", ")}`;
      setVoiceLiveText(addedMsg);
      showToast(`${addedMsg} (say more or tap Send KOT)`);
    } else if (blocked.length) {
      showToast(`Out of stock: ${blocked.join(", ")}`);
    }
    render();
    updateVoiceButtonUI();
  } else if (!wantsSend && !wantsStop) {
    showToast(`Heard: "${raw}" — try: 2 crispy corn chilli at table no 4`);
  }

  if (wantsSend) {
    stopVoiceCapture();
    if (cart.length) {
      sendKOT();
    } else {
      showToast("Cart is empty — add items first!");
    }
    return;
  }

  if (wantsStop) {
    stopVoiceCapture();
    showToast(cart.length ? (addedMsg || "Voice stopped — review your KOT and tap Send") : "Voice stopped");
  }
}

function updateVoiceButtonUI() {
  const posBtn = document.getElementById("posMicBtn");
  if (posBtn) {
    const listeningPos = !!__voiceKeepAlive && __voiceTarget === "pos";
    posBtn.textContent = listeningPos ? "Listening… (Tap to Stop)" : "Mic Voice Order";
    posBtn.classList.toggle("btn-danger", listeningPos);
    posBtn.classList.toggle("btn-primary", !listeningPos);
  }
  const cmdBtn = document.getElementById("cmdMicBtn");
  if (cmdBtn) {
    cmdBtn.textContent = __activeVoiceRec && __voiceTarget === "cmd" ? "Listening…" : "Mic";
  }
  const bar = document.getElementById("posVoiceStatus");
  if (bar && __voiceKeepAlive && __voiceTarget === "pos") {
    bar.style.display = "flex";
    if (!__voiceLiveText) {
      bar.innerHTML = `<strong>Listening live…</strong> <span>Speak like: 2 crispy corn chilli 1 paneer butter masala at table no 4</span>`;
    }
  }
}

function stopVoiceCapture() {
  __voiceKeepAlive = false;
  clearTimeout(__voiceRestartTimer);
  __voiceRestartTimer = null;
  const leftover = __voiceLastInterim.trim();
  __voiceLastInterim = "";
  const rec = __activeVoiceRec;
  __activeVoiceRec = null;
  const prevTarget = __voiceTarget;
  __voiceTarget = null;
  if (rec) {
    try { rec.stop(); } catch (e) {}
  }
  if (prevTarget === "pos" && leftover) {
    const testIntent = parseCommandIntent(leftover);
    if (testIntent && testIntent.kind === "kot") {
      applySpokenPhraseToCart(leftover);
    }
  }
  if (prevTarget === "pos") setVoiceLiveText(__voiceLiveText);
  updateVoiceButtonUI();
}

function createAndStartVoiceRec(target) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    __voiceKeepAlive = false;
    updateVoiceButtonUI();
    showToast("Voice input needs Chrome or Edge — type instead!");
    return;
  }

  const rec = new SR();
  rec.lang = "en-IN";
  rec.maxAlternatives = 4;
  rec.continuous = target === "pos";
  rec.interimResults = true;
  const processedIdx = new Set();

  __activeVoiceRec = rec;
  __voiceTarget = target;
  updateVoiceButtonUI();

  rec.onresult = (e) => {
    if (__activeVoiceRec !== rec) return;
    let finalChunk = "";
    let interimChunk = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const choices = Array.from(e.results[i], alt => alt.transcript.trim());
      let txt = choices[0] || "";
      if (target === "pos" && e.results[i].isFinal && choices.length > 1) {
        // Prefer the transcript with more distinct menu matches. Keep confidence order on ties.
        let best = 0;
        for (const choice of choices) {
          if (!isEnglishVoiceOrder(choice)) continue;
          const parsed = parseCommandIntent(choice);
          const score = parsed?.kind === "kot" ? parsed.items.length : 0;
          if (score > best) { best = score; txt = choice; }
        }
      }
      if (!txt) continue;
      if (e.results[i].isFinal) {
        if (!processedIdx.has(i)) {
          processedIdx.add(i);
          finalChunk += txt + " ";
        }
      } else {
        interimChunk += txt + " ";
      }
    }

    if (target === "cmd") {
      const inp = document.getElementById("cmdInput");
      if (inp) {
        inp.value = (finalChunk || interimChunk).trim();
        updateCmdPreview(inp.value);
      }
      if (finalChunk.trim()) {
        if (isEnglishVoiceOrder(finalChunk)) runOneLineCommand(finalChunk.trim());
        else showToast("Please speak your command in English.");
      }
      return;
    }

    __voiceLastInterim = interimChunk.trim();
    if (finalChunk.trim()) {
      applySpokenPhraseToCart(finalChunk.trim());
    }
    if (__voiceLastInterim) setVoiceLiveText(`Hearing: "${__voiceLastInterim}"`);
  };

  rec.onerror = (ev) => {
    if (__activeVoiceRec !== rec) return;
    if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
      __voiceKeepAlive = false;
      showToast("Microphone permission denied — allow mic in browser bar");
    } else if (ev.error !== "no-speech" && ev.error !== "aborted") {
      __voiceKeepAlive = false;
      showToast(ev.error === "network" ? "Speech recognition needs internet. Reconnect or type your order." : `Mic error: ${ev.error}`);
    }
    if (!__voiceKeepAlive && target === "pos") {
      __voiceLastInterim = "";
      setVoiceLiveText(document.querySelector("#toast span")?.textContent || "Mic stopped");
      updateVoiceButtonUI();
    }
  };

  rec.onend = () => {
    if (__activeVoiceRec !== rec) return;
    // If browser auto-stopped with an un-finalized phrase containing dishes, flush it now
    if (target === "pos" && __voiceLastInterim.trim()) {
      const leftover = __voiceLastInterim.trim();
      __voiceLastInterim = "";
      const maybe = parseCommandIntent(leftover);
      if (maybe && maybe.kind === "kot") {
        applySpokenPhraseToCart(leftover);
      }
    }
    if (__activeVoiceRec === rec) {
      __activeVoiceRec = null;
      if (__voiceKeepAlive && __voiceTarget === "pos") {
        // Fresh instance after short delay — avoids Chrome InvalidStateError
        clearTimeout(__voiceRestartTimer);
        __voiceRestartTimer = setTimeout(() => {
          if (__voiceKeepAlive && __voiceTarget === "pos") {
            createAndStartVoiceRec("pos");
          }
        }, 220);
        return;
      }
      __voiceTarget = null;
      __voiceKeepAlive = false;
    }
    updateVoiceButtonUI();
  };

  try {
    rec.start();
  } catch (e) {
    __voiceKeepAlive = false;
    __activeVoiceRec = null;
    __voiceTarget = null;
    showToast("Could not start microphone — try again");
    updateVoiceButtonUI();
  }
}

function startVoiceCapture(target = "cmd") {
  // Toggle off if already listening on this target
  if (__voiceKeepAlive && __voiceTarget === target) {
    if (target === "pos" && __activeVoiceRec) {
      // stop() can deliver a corrected final transcript before onend.
      const rec = __activeVoiceRec;
      __voiceKeepAlive = false;
      updateVoiceButtonUI();
      setVoiceLiveText(__voiceLiveText);
      try {
        rec.stop();
        setTimeout(() => {
          if (__activeVoiceRec === rec) stopVoiceCapture();
        }, 1800);
        return;
      } catch { /* Fall back to the last interim transcript. */ }
    }
    stopVoiceCapture();
    if (target === "pos" && cart.length) {
      showToast("Mic stopped — review your KOT and tap Send KOT");
    }
    return;
  }
  if (__activeVoiceRec) {
    stopVoiceCapture();
  }

  __voiceLiveText = "";
  __voiceLastInterim = "";
  __voiceKeepAlive = target === "pos";
  if (target === "pos") {
    showToast("Mic ON — try '2 crispy corn chilli 1 paneer butter masala at table no 4'");
  }
  createAndStartVoiceRec(target);
}

function updateFullscreenButton() {
  const btn = document.getElementById("kdsFullscreenBtn");
  if (!btn) return;
  const isFull = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  btn.textContent = isFull ? "Minimize" : "Fullscreen";
  btn.setAttribute("aria-pressed", String(isFull));
}

function toggleFullscreen() {
  const isFull = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  if (!isFull) {
    const req = document.documentElement.requestFullscreen?.() || document.documentElement.webkitRequestFullscreen?.();
    if (req && typeof req.then === "function") req.then(updateFullscreenButton).catch(() => {});
  } else {
    const exit = document.exitFullscreen?.() || document.webkitExitFullscreen?.();
    if (exit && typeof exit.then === "function") exit.then(updateFullscreenButton).catch(() => {});
  }
}

document.addEventListener("fullscreenchange", updateFullscreenButton);
document.addEventListener("webkitfullscreenchange", updateFullscreenButton);
