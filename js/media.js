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

function startVoiceCapture(target = "cmd") {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    showToast("Voice input needs Chrome or Edge — type instead!");
    return;
  }
  const rec = new SR();
  rec.lang = "en-IN";
  rec.interimResults = false;
  const btn = document.getElementById(target === "cmd" ? "cmdMicBtn" : "posMicBtn");
  if (btn) btn.textContent = "Listening…";
  rec.onresult = (e) => {
    const transcript = e.results[0][0].transcript;
    if (target === "cmd") {
      const inp = document.getElementById("cmdInput");
      if (inp) inp.value = transcript;
      updateCmdPreview(transcript);
      runOneLineCommand(transcript);
    } else {
      const res = parseAndRunCommand(transcript);
      showToast(res.msg);
      render();
    }
  };
  rec.onerror = () => showToast("Voice capture cancelled or mic blocked");
  rec.onend = () => { if (btn) btn.textContent = "Mic"; };
  rec.start();
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
}
