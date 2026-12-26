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

function applySpokenPhraseToCart(transcript) {
  const s = String(transcript || "").trim().toLowerCase();
  if (!s) return;

  // Explicit voice submit trigger
  if (/\b(send kot|send order|place order|confirm order|order done)\b/i.test(s)) {
    stopVoiceCapture();
    if (cart.length) {
      sendKOT();
    } else {
      showToast("Cart is empty — add items first!");
    }
    return;
  }

  // Stop trigger
  if (/\b(stop listening|stop mic|cancel mic|that's all|done)\b/i.test(s)) {
    stopVoiceCapture();
    showToast(cart.length ? "Voice stopped — review your KOT and tap Send" : "Voice stopped");
    return;
  }

  const intent = parseCommandIntent(transcript);
  if (intent && intent.kind === "kot") {
    if (/\b(t(?:[1-9]\d?))\b/i.test(s) && state.tables.some(t => t.id === intent.tableId)) {
      selectedTableId = intent.tableId;
    }
    if (intent.orderType && (s.includes("delivery") || s.includes("takeaway") || s.includes("parcel") || s.includes("dine"))) {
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
      showToast(`Added to ${selectedTableId}: ${added.join(", ")} (say more or tap Send KOT)`);
    } else if (blocked.length) {
      showToast(`Out of stock: ${blocked.join(", ")}`);
    }
    render();
    updateVoiceButtonUI();
    return;
  }

  showToast(`Heard: "${transcript}" — try saying dish name + qty`);
}

function updateVoiceButtonUI() {
  const posBtn = document.getElementById("posMicBtn");
  if (posBtn) {
    const listeningPos = !!__activeVoiceRec && __voiceTarget === "pos";
    posBtn.textContent = listeningPos ? "Listening… (Tap to Stop)" : "Mic Voice Order";
    posBtn.classList.toggle("btn-danger", listeningPos);
    posBtn.classList.toggle("btn-primary", !listeningPos);
  }
  const cmdBtn = document.getElementById("cmdMicBtn");
  if (cmdBtn) {
    cmdBtn.textContent = __activeVoiceRec && __voiceTarget === "cmd" ? "Listening…" : "Mic";
  }
}

function stopVoiceCapture() {
  __voiceKeepAlive = false;
  const rec = __activeVoiceRec;
  __activeVoiceRec = null;
  __voiceTarget = null;
  if (rec) {
    try { rec.stop(); } catch (e) {}
  }
  updateVoiceButtonUI();
}

function startVoiceCapture(target = "cmd") {
  // Toggle off if already listening on this target
  if (__activeVoiceRec) {
    const wasSame = __voiceTarget === target;
    stopVoiceCapture();
    if (wasSame) {
      if (target === "pos" && cart.length) {
        showToast("Mic stopped — review your KOT and tap Send KOT");
      }
      return;
    }
  }

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    showToast("Voice input needs Chrome or Edge — type instead!");
    return;
  }

  const rec = new SR();
  rec.lang = "en-IN";
  rec.continuous = target === "pos";
  rec.interimResults = true;
  __activeVoiceRec = rec;
  __voiceTarget = target;
  __voiceKeepAlive = target === "pos";
  updateVoiceButtonUI();

  if (target === "pos") {
    showToast("Mic ON — speak multiple items, then tap Stop or say 'Send KOT'");
  }

  rec.onresult = (e) => {
    let finalChunk = "";
    let interimChunk = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const txt = e.results[i][0].transcript;
      if (e.results[i].isFinal) finalChunk += txt + " ";
      else interimChunk += txt;
    }

    if (target === "cmd") {
      const inp = document.getElementById("cmdInput");
      if (inp) {
        inp.value = (finalChunk || interimChunk).trim();
        updateCmdPreview(inp.value);
      }
      if (finalChunk.trim()) {
        runOneLineCommand(finalChunk.trim());
      }
    } else if (finalChunk.trim()) {
      applySpokenPhraseToCart(finalChunk.trim());
    }
  };

  rec.onerror = (ev) => {
    if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
      __voiceKeepAlive = false;
      showToast("Microphone permission denied");
    } else if (ev.error !== "no-speech" && ev.error !== "aborted") {
      __voiceKeepAlive = false;
      showToast("Voice capture cancelled or mic blocked");
    }
  };

  rec.onend = () => {
    if (__activeVoiceRec === rec) {
      if (__voiceKeepAlive && __voiceTarget === "pos") {
        try { rec.start(); return; } catch (e) {}
      }
      __activeVoiceRec = null;
      __voiceTarget = null;
      __voiceKeepAlive = false;
    }
    updateVoiceButtonUI();
  };

  rec.start();
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
}
