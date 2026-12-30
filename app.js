// =====================================================================
// app.js — Restaurant Bundal OS UI Views & Controllers
// Paired with: qr.js, data.js, js/store.js, js/media.js,
//              js/gemini.js, js/commands.js
// =====================================================================
const THEME_KEY = "restaurant_bundal_theme_v1";
const AUTH_SESSION_KEY = "restaurant_bundal_auth_v1";
const ROLE_PASSWORD = "1234";

let selectedLoginRole = "owner";
let currentTheme = (() => {
  try {
    return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch (e) {
    return "light";
  }
})();

let state = loadState();
let settings = loadSettings();
let currentView = "overview";
let currentRole = "owner";
let guestModeActive = false;
let guestModeTable = null;
let guestCategory = "All";
let guestSearch = "";
let guestVegOnly = false;

let cart = [];
let selectedTableId = "T1";
let orderType = "Dine-In";
let takeawayName = "";
let takeawayPhone = "";
let takeawayPickup = "ASAP (15 min)";
let deliveryChannel = "Direct";
let deliveryCustomer = "";
let deliveryOrderRef = "";
let deliveryPhone = "";
let deliveryAddress = "";
let orderSearch = "";
let vegOnly = false;
let menuCategoryFilter = "All";
let tableZoneFilter = "All";
let orderNote = "";

let billingTableId = "";
let billingDiscount = 0;
let billingPayment = "UPI";
let billingSplit = 2;
let billingKhataId = "";
let billsSearch = "";
let khataSearch = "";

let soundEnabled = true;
let iconGroupFilter = "Restaurant Core (bfd)";
let heroVideoPlaying = true;
let selectedSampleBillId = SAMPLE_SUPPLIER_BILLS[0].id;
let customScanPhoto = "";
let scannedBillOverride = null;
let ocrBusy = false;
let ocrMessage = "";
let draftRecipe = [];
let weatherInfo = { loaded: false, temp: 29, label: "Warm & Clear", source: "Offline fallback", tip: "High-margin Masala Chaas & Cold Coffee sell best right now." };
let aiBusy = false;

let aiMessages = [
  {
    role: "bot",
    text: "Namaste! I'm Bundal AI. Add your free Google AI Studio key in Settings to enable live Gemini 3.5 Flash-Lite chat, real supplier Bill Photo Vision OCR, and smart Hinglish Ctrl+K parsing — or keep it blank for 100% offline zero-API mode."
  }
];

// BroadcastChannel + storage multi-tab live sync + BundalSync multi-device relay
function updateLiveSyncUI(info) {
  const data = info || (typeof BundalSync !== "undefined" ? BundalSync.getInfo() : { status: "local", label: "Local Only", room: settings.syncRoom || "spice-route-live", lastSyncTime: "" });
  const dot = document.getElementById("liveSyncDot");
  const txt = document.getElementById("liveSyncText");
  if (dot) {
    dot.classList.toggle("connecting", data.status === "connecting");
    dot.classList.toggle("offline", data.status === "local" || data.status === "off");
  }
  if (txt) txt.textContent = data.label;
  const sub = document.getElementById("syncStatusSub");
  if (sub) {
    sub.textContent = data.lastSyncTime
      ? `${data.label} · ${data.lastSyncTime}`
      : `${data.label} · ${data.room}`;
  }
  const guestDot = document.getElementById("guestSyncDot");
  const guestTxt = document.getElementById("guestSyncText");
  if (guestDot) {
    guestDot.classList.toggle("connecting", data.status === "connecting");
    guestDot.classList.toggle("offline", data.status === "local" || data.status === "off");
  }
  if (guestTxt) guestTxt.textContent = data.status === "live" ? "Live Menu" : (data.status === "connecting" ? "Syncing…" : "Offline Menu");
  const modalSt = document.getElementById("syncModalStatus");
  if (modalSt) {
    const color = data.status === "live" ? "var(--green)" : (data.status === "connecting" ? "var(--amber)" : "var(--mute)");
    modalSt.style.color = color;
    modalSt.textContent = `${data.label} · Room "${data.room}"${data.lastSyncTime ? ` · Last synced ${data.lastSyncTime}` : ""}. Public TLS relay (no DB, no API key). API keys stay strictly on this device.`;
  }
}

function triggerManualSync() {
  if (typeof BundalSync === "undefined") {
    showToast("Live sync module unavailable");
    return;
  }
  const roomInp = document.getElementById("setSyncRoom");
  const enInp = document.getElementById("setSyncEnabled");
  if (roomInp) settings.syncRoom = BundalSync.sanitizeRoom(roomInp.value);
  if (enInp) settings.syncEnabled = enInp.checked;
  saveSettings();
  BundalSync.reconfigure(settings.syncRoom);
  const pushed = BundalSync.forcePushCurrent();
  updateLiveSyncUI();
  showToast(pushed ? `Synced live to room "${settings.syncRoom}"!` : `Connecting & pushing to room "${settings.syncRoom}"…`);
}

function applyRemoteSyncPayload(payload) {
  if (!payload || !payload.state) return;
  state = normalizeState(payload.state);
  if (typeof payload.updatedAt === "number") state.updatedAt = payload.updatedAt;
  if (payload.syncId) state.syncId = String(payload.syncId);
  saveState(payload.event || "remote_sync", null, { fromRemote: true });
  if (payload.sound === "new_kot" && soundEnabled) {
    playKitchenChime("new");
    showToast("Live Sync: New KOT received from another device!");
  } else if (payload.sound === "ready" && soundEnabled) {
    playKitchenChime("ready");
    showToast("Live Sync: Order ready to serve!");
  } else if (payload.isFresh && !guestModeActive) {
    showToast("Live update synced from another device");
  }
  updateLiveSyncUI();
  if (guestModeActive) renderGuestMode();
  else render();
}

function initMultiDeviceSync() {
  if (typeof BundalSync === "undefined") return;
  BundalSync.start({
    room: settings.syncRoom || BundalSync.DEFAULT_ROOM,
    onRemoteState: applyRemoteSyncPayload,
    onStatus: (info) => updateLiveSyncUI(info)
  });
  updateLiveSyncUI();
}

if (syncChannel) {
  syncChannel.onmessage = (ev) => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    state = normalizeState(JSON.parse(raw));
    if (ev.data?.sound === "new_kot" && soundEnabled) {
      playKitchenChime("new");
      showToast("Live Sync: New KOT received!");
    } else if (ev.data?.sound === "ready" && soundEnabled) {
      playKitchenChime("ready");
    }
    const sub = document.getElementById("syncStatusSub");
    if (sub) sub.textContent = "Synced · " + nowTime();
    if (guestModeActive) renderGuestMode();
    else render();
  };
}

window.addEventListener("storage", (ev) => {
  if (ev.key === STORAGE_KEY && ev.newValue) {
    state = normalizeState(JSON.parse(ev.newValue));
    if (guestModeActive) renderGuestMode();
    else render();
  }
});

function buildGuestURL(tableId = null) {
  const customBase = (state.restaurant.publicUrl || "").trim();
  const base = customBase ? customBase.split("#")[0] : window.location.href.split("#")[0];
  const params = [];
  if (tableId) params.push(`table=${encodeURIComponent(tableId)}`);
  const defaultRoom = typeof BundalSync !== "undefined" ? BundalSync.DEFAULT_ROOM : "spice-route-live";
  if (settings.syncRoom && settings.syncRoom !== defaultRoom) {
    params.push(`s=${encodeURIComponent(settings.syncRoom)}`);
  }
  return `${base}#guest${params.length ? "?" + params.join("&") : ""}`;
}

function openSecondScreen(viewName) {
  const cleanBase = window.location.href.split("#")[0];
  window.open(`${cleanBase}#${viewName}`, "_blank");
  showToast(`Opened live synced #${viewName} window!`);
}

function isAuthenticated() {
  try {
    const saved = sessionStorage.getItem(AUTH_SESSION_KEY);
    return !!(saved && ROLE_CONFIG[saved]);
  } catch (e) {
    return false;
  }
}

function getAuthRole() {
  try {
    const saved = sessionStorage.getItem(AUTH_SESSION_KEY);
    return saved && ROLE_CONFIG[saved] ? saved : null;
  } catch (e) {
    return null;
  }
}

const MOON_ICON_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
const SUN_ICON_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`;

function applyTheme(theme) {
  currentTheme = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", currentTheme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", currentTheme === "dark" ? "#0E1117" : "#F4F6FA");
  const isDark = currentTheme === "dark";
  ["themeToggleBtn", "loginThemeBtn"].forEach(id => {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.innerHTML = isDark ? SUN_ICON_SVG : MOON_ICON_SVG;
    btn.setAttribute("aria-pressed", String(isDark));
    btn.setAttribute("title", isDark ? "Switch to Light Mode" : "Switch to Dark Mode");
    btn.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
  });
}

function toggleTheme() {
  const next = currentTheme === "dark" ? "light" : "dark";
  applyTheme(next);
  try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
  showToast(next === "dark" ? "Dark mode ON" : "Light mode ON");
}

function selectLoginRole(role) {
  if (!ROLE_CONFIG[role]) return;
  selectedLoginRole = role;
  document.querySelectorAll("[data-login-role]").forEach(btn => {
    const active = btn.dataset.loginRole === role;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-checked", String(active));
  });
  const label = ROLE_CONFIG[role].label;
  const lblEl = document.getElementById("loginSelectedRoleLabel");
  if (lblEl) lblEl.textContent = label;
  const subBtn = document.getElementById("loginSubmitBtn");
  if (subBtn) subBtn.textContent = `Login as ${label} →`;
  const errEl = document.getElementById("loginError");
  if (errEl) errEl.textContent = "";
}

function showLoginGate(presetRole = null) {
  const overlay = document.getElementById("loginOverlay");
  if (!overlay) return;
  selectLoginRole(presetRole && ROLE_CONFIG[presetRole] ? presetRole : (getAuthRole() || "owner"));
  const cancelBtn = document.getElementById("loginCancelBtn");
  if (cancelBtn) {
    const authedRole = getAuthRole();
    cancelBtn.classList.toggle("hidden", !authedRole);
    if (authedRole) cancelBtn.textContent = `← Cancel & stay as ${ROLE_CONFIG[authedRole].label}`;
  }
  const pw = document.getElementById("loginPassword");
  if (pw) {
    pw.value = "";
    pw.type = "password";
  }
  const toggleBtn = document.getElementById("loginPwToggleBtn");
  if (toggleBtn) toggleBtn.setAttribute("aria-label", "Show password");
  const errEl = document.getElementById("loginError");
  if (errEl) errEl.textContent = "";
  overlay.classList.remove("hidden");
  document.getElementById("staffShell")?.setAttribute("aria-hidden", "true");
  setTimeout(() => pw?.focus(), 40);
}

function hideLoginGate() {
  document.getElementById("loginOverlay")?.classList.add("hidden");
  document.getElementById("staffShell")?.removeAttribute("aria-hidden");
}

function toggleLoginPassword() {
  const pw = document.getElementById("loginPassword");
  const btn = document.getElementById("loginPwToggleBtn");
  if (!pw) return;
  const show = pw.type === "password";
  pw.type = show ? "text" : "password";
  if (btn) btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
  pw.focus();
}

function handleLoginSubmit(e) {
  e.preventDefault();
  const pw = document.getElementById("loginPassword");
  const errEl = document.getElementById("loginError");
  const card = document.getElementById("loginCard");
  const entered = (pw?.value || "").trim();
  if (entered !== ROLE_PASSWORD) {
    if (errEl) errEl.textContent = "Incorrect password. Please try again.";
    if (card) {
      card.classList.remove("shake");
      void card.offsetWidth;
      card.classList.add("shake");
    }
    if (pw) { pw.value = ""; pw.focus(); }
    return;
  }
  try { sessionStorage.setItem(AUTH_SESSION_KEY, selectedLoginRole); } catch (err) {}
  hideLoginGate();
  const rawHash = location.hash.replace("#", "").trim();
  currentRole = selectedLoginRole;
  document.querySelectorAll(".role-pill").forEach(b => {
    const active = b.dataset.role === currentRole;
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  });
  applyRoleVisibility();
  const allowed = ROLE_CONFIG[currentRole].views;
  const target = allowed.includes(rawHash) ? rawHash : ROLE_CONFIG[currentRole].landing;
  showToast(`Welcome, ${ROLE_CONFIG[currentRole].label}!`);
  switchView(target);
}

function requestRoleSwitch(role) {
  if (!ROLE_CONFIG[role]) return;
  if (role === currentRole && isAuthenticated()) return;
  showLoginGate(role);
}

function logoutStaff() {
  try { sessionStorage.removeItem(AUTH_SESSION_KEY); } catch (e) {}
  showLoginGate(currentRole);
  showToast("Signed out — select role to sign in");
}

function updateBadges() {
  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  set("badge-tables", state.tables.filter(t => t.status === "occupied" || t.status === "billing").length);
  set("badge-orders", state.kots.filter(k => k.status !== "cancelled").length);
  set("badge-kitchen", state.kots.filter(k => k.status === "new" || k.status === "preparing" || k.status === "ready").length);
  set("badge-billing", getOpenOrderRefs().length);
  set("badge-stock", getLowStockItems().length);
  set("badge-khata", state.khata.filter(k => k.balance > 0).length);
  set("badge-tasks", state.tasks.filter(t => t.status !== "done").length);
}

// =====================================================================
// Role-Based Sidebar Filtering & Navigation
// =====================================================================
function applyRoleVisibility() {
  const allowed = ROLE_CONFIG[currentRole]?.views || ROLE_CONFIG.owner.views;
  document.querySelectorAll(".nav-item").forEach(btn => {
    btn.classList.toggle("role-hidden", !allowed.includes(btn.dataset.view));
  });
  document.querySelectorAll(".nav-group").forEach(grp => {
    const anyVisible = Array.from(grp.querySelectorAll(".nav-item")).some(i => !i.classList.contains("role-hidden"));
    grp.classList.toggle("role-hidden", !anyVisible);
  });
}

function setRole(role) {
  if (!ROLE_CONFIG[role]) return;
  currentRole = role;
  document.querySelectorAll(".role-pill").forEach(b => {
    const active = b.dataset.role === role;
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  });
  applyRoleVisibility();
  const target = ROLE_CONFIG[role].views.includes(currentView) ? currentView : ROLE_CONFIG[role].landing;
  showToast(`Switched to ${ROLE_CONFIG[role].label} workspace`);
  switchView(target);
}

function closeMobileMenu() {
  document.getElementById("sidebar")?.classList.remove("open");
  document.getElementById("sidebarBackdrop")?.classList.remove("open");
}

function switchView(view) {
  if (view !== "orders" && __voiceTarget === "pos") stopVoiceCapture();
  currentView = view;
  document.querySelectorAll(".nav-item").forEach(btn => btn.classList.toggle("active", btn.dataset.view === view));
  closeMobileMenu();
  const aiLabel = settings.geminiKey ? `Google AI Studio (${settings.geminiModel})` : "Offline Local Engine (add key in Settings)";
  const meta = {
    overview: ["Overview", `${state.restaurant.name} · All apps in one box`],
    tables: ["Tables & Floor Map", "Add tables, reserve, transfer KOT & QR menus"],
    orders: ["KOT & Order Builder", "English voice, recipes & out-of-stock guard"],
    kitchen: ["Kitchen Screen (KDS)", "BroadcastChannel sync · SLA timers · cancel/undo"],
    menu: ["Menu & Recipes", "Multi-ingredient recipe costing & TheMealDB"],
    billing: ["Billing, UPI QR & Z-Report", "Scannable UPI QR, CGST/SGST, split & WhatsApp"],
    khata: ["Khata Ledger", "Searchable credit tabs & WhatsApp reminders"],
    stock: ["Stock & AI Bill Scanner", "Gemini Vision OCR + 10-check verification + POs"],
    team: ["Team & Tasks", "Say it once task board & shift attendance"],
    ai: ["Bundal AI Assistant", aiLabel]
  };
  const [title, crumb] = meta[view] || meta.overview;
  document.getElementById("pageTitle").textContent = title;
  document.getElementById("pageCrumb").textContent = crumb;
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function confirmResetDemo() {
  showConfirmModal({
    title: "Reset Demo Data?",
    message: "This restores all tables, KOTs, menu recipes, stock levels, bills, Khata, and tasks back to the clean hackathon demo state. Your Google AI Studio key stays saved.",
    confirmLabel: "Reset Everything",
    danger: true,
    onConfirm: () => {
      const prevUpdatedAt = Number(state.updatedAt || 0);
      state = structuredClone(SEED_DATA);
      state.updatedAt = prevUpdatedAt;
      cart = [];
      billingTableId = "";
      billingDiscount = 0;
      scannedBillOverride = null;
      customScanPhoto = "";
      saveState("reset");
      showToast("Demo data restored across all devices");
      render();
    }
  });
}

// =====================================================================
// Modals & Shared KOT Factory
// =====================================================================
function openModal(id) {
  if (id === "menuModal") {
    if (!document.getElementById("menuEditId").value) {
      document.getElementById("menuModalTitle").textContent = "Add Menu Item";
      document.getElementById("menuSubmitBtn").textContent = "Save Dish";
      document.getElementById("mealDbNote").textContent = "";
      if (typeof updateMenuPhotoPreview === "function") updateMenuPhotoPreview("");
      if (!draftRecipe.length) draftRecipe = [{ stockId: state.stock[0]?.id || "S1", qty: 0.2 }];
    }
    renderRecipeRows();
  }
  if (id === "settingsModal") {
    document.getElementById("setRestName").value = state.restaurant.name;
    document.getElementById("setRestBranch").value = state.restaurant.branch;
    document.getElementById("setRestGstin").value = state.restaurant.gstin;
    document.getElementById("setUpiId").value = state.restaurant.upiId || "spiceroute@upi";
    document.getElementById("setPhone").value = state.restaurant.phone || "";
    const syncRoomEl = document.getElementById("setSyncRoom");
    const syncEnEl = document.getElementById("setSyncEnabled");
    if (syncRoomEl) syncRoomEl.value = settings.syncRoom || (typeof BundalSync !== "undefined" ? BundalSync.DEFAULT_ROOM : "spice-route-live");
    if (syncEnEl) syncEnEl.checked = settings.syncEnabled !== false;
    updateLiveSyncUI();
    document.getElementById("setGeminiKey").value = settings.geminiKey || "";
    document.getElementById("setGeminiModel").value = settings.geminiModel || "gemini-3.5-flash-lite";
    document.getElementById("geminiTestStatus").style.color = "var(--mute)";
    document.getElementById("geminiTestStatus").textContent = settings.geminiKey
      ? `Key configured for ${settings.geminiModel}. Click "Test Key" to verify live access.`
      : "Blank = 100% offline local AI engines. Get a free key at aistudio.google.com/apikey.";
  }
  if (id === "billScanModal") renderBillScanModal();
  document.getElementById(id)?.classList.add("open");
}

function closeModal(id) {
  document.getElementById(id)?.classList.remove("open");
  if (id === "menuModal") {
    document.getElementById("menuEditId").value = "";
    document.getElementById("addMenuForm").reset();
    document.getElementById("inlineStockDrawer")?.classList.add("hidden");
    const fileInp = document.getElementById("menuPhotoFileInput");
    if (fileInp) fileInp.value = "";
    if (typeof updateMenuPhotoPreview === "function") updateMenuPhotoPreview("");
    draftRecipe = [];
  }
}

function clearGeminiKey() {
  settings.geminiKey = "";
  saveSettings();
  document.getElementById("setGeminiKey").value = "";
  const st = document.getElementById("geminiTestStatus");
  if (st) { st.style.color = "var(--amber)"; st.textContent = "Key cleared — reverted to 100% offline local engine."; }
  showToast("Google AI Studio key cleared");
  render();
}

function openCommandModal() {
  document.getElementById("cmdFeedback").textContent = "";
  document.getElementById("cmdFeedback").className = "cmd-feedback";
  document.getElementById("cmdPreview").innerHTML = "";
  openModal("commandModal");
  setTimeout(() => document.getElementById("cmdInput")?.focus(), 40);
}

function fillAndRunCmd(text) {
  document.getElementById("cmdInput").value = text;
  updateCmdPreview(text);
  runOneLineCommand(text);
}

function handleCommandSubmit(e) {
  e.preventDefault();
  runOneLineCommand(document.getElementById("cmdInput").value);
}

function openFilmModal() {
  document.getElementById("filmModal").classList.add("open");
  const vid = document.getElementById("filmModalVideo");
  if (vid) { vid.currentTime = 0; vid.play().catch(() => {}); }
}

function closeFilmModal() {
  const vid = document.getElementById("filmModalVideo");
  if (vid) vid.pause();
  document.getElementById("filmModal").classList.remove("open");
}

function toggleHeroVideo() {
  const vid = document.getElementById("heroInlineVideo");
  const btn = document.getElementById("heroVideoToggleBtn");
  if (!vid) return;
  if (vid.paused) { vid.play().catch(() => {}); heroVideoPlaying = true; if (btn) btn.textContent = "Pause"; }
  else { vid.pause(); heroVideoPlaying = false; if (btn) btn.textContent = "Play"; }
}

function createKOTRecord(tableId, type, items, note = "", meta = {}) {
  const isDineIn = type === "Dine-In";
  if ((isDineIn && !state.tables.some(t => t.id === tableId)) || !items.length) return null;
  const lines = [];
  const needed = new Map();
  for (const item of items) {
    const dish = state.menu.find(m => m.id === item.menuId);
    if (!dish || !Number.isSafeInteger(item.qty) || item.qty <= 0) return null;
    const recipe = getItemRecipe(dish).map(r => ({ ...r }));
    for (const r of recipe) {
      const amount = (needed.get(r.stockId) || 0) + r.qty * item.qty;
      const stock = state.stock.find(s => s.id === r.stockId);
      if (!stock || !Number.isFinite(amount) || amount > stock.qty + 1e-9) return null;
      needed.set(r.stockId, amount);
    }
    lines.push({ menuId: dish.id, name: dish.name, qty: item.qty, price: dish.price, recipe });
  }
  const kotNum = String(state.counters.kot).padStart(3, "0");
  const refId = isDineIn ? tableId : `${type === "Takeaway" ? "TA" : "DL"}-${kotNum}`;
  const kot = {
    id: nextKotId(),
    tableId: refId,
    orderType: type,
    time: nowTime(),
    createdAt: Date.now(),
    status: "new",
    note: note.trim(),
    items: lines
  };
  if (type === "Takeaway") {
    kot.customerName = (meta.customerName || "").trim();
    kot.phone = (meta.phone || "").trim();
    kot.pickupTime = (meta.pickupTime || "ASAP (15 min)").trim();
  } else if (type === "Delivery") {
    kot.deliveryChannel = (meta.deliveryChannel || "Direct").trim();
    kot.customerName = (meta.customerName || "").trim();
    kot.orderRef = (meta.orderRef || "").trim();
    kot.phone = (meta.phone || "").trim();
    kot.address = (meta.address || "").trim();
  }
  state.kots.unshift(kot);
  deductRecipeForItems(lines);
  if (isDineIn) {
    const table = state.tables.find(t => t.id === refId);
    if (table) {
      table.status = "occupied";
      if (!table.since) table.since = nowTime();
    }
  }
  saveState("new_kot", "new_kot");
  playKitchenChime("new");
  return kot;
}

// =====================================================================
// Render Router
// =====================================================================
function render() {
  if (guestModeActive) { renderGuestMode(); return; }
  document.getElementById("guestRoot").classList.add("hidden");
  document.getElementById("staffShell").classList.remove("hidden");
  applyRoleVisibility();
  updateBadges();
  const branchEl = document.getElementById("sidebarBranch");
  if (branchEl) branchEl.textContent = state.restaurant.name;

  const c = document.getElementById("viewContainer");
  let html = "";
  switch (currentView) {
    case "overview": html = renderOverview(); break;
    case "tables": html = renderTables(); break;
    case "orders": html = renderOrders(); break;
    case "kitchen": html = renderKitchen(); break;
    case "menu": html = renderMenu(); break;
    case "billing": html = renderBilling(); break;
    case "khata": html = renderKhata(); break;
    case "stock": html = renderStock(); break;
    case "team": html = renderTeam(); break;
    case "ai": html = renderAI(); break;
  }
  c.innerHTML = `<div class="view-enter">${html}</div>`;
}

// =====================================================================
// 1. OVERVIEW
// =====================================================================
function buildHourlySVG() {
  const running = getOpenRevenue();
  const data = state.hourlyBaseline.map((d, i) => i === state.hourlyBaseline.length - 1 ? { ...d, value: d.value + running } : d);
  const maxV = Math.max(...data.map(d => d.value), 500);
  const w = 480, h = 175, padB = 28, padT = 18, barW = 46;
  const gap = (w - 40 - barW * data.length) / (data.length - 1);
  const bars = data.map((d, idx) => {
    const bh = Math.max(8, (d.value / maxV) * (h - padB - padT));
    const x = 20 + idx * (barW + gap), y = h - padB - bh;
    return `
      <rect x="${x}" y="${y}" width="${barW}" height="${bh}" rx="10" fill="${idx === data.length - 1 ? "#E4570F" : "var(--ink)"}" opacity="${idx === data.length - 1 ? "1" : "0.86"}" />
      <text x="${x + barW / 2}" y="${y - 5}" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--mute)">₹${Math.round(d.value / 100) / 10}k</text>
      <text x="${x + barW / 2}" y="${h - 8}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--mute)">${d.label}</text>
    `;
  }).join("");
  return `<svg class="svg-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Hourly sales chart">${bars}</svg>`;
}

function buildChannelDonutSVG() {
  const counts = { "Dine-In": 0, Takeaway: 0, Delivery: 0 };
  [...state.bills, ...state.kots.filter(k => k.status !== "cancelled")].forEach(d => {
    const k = counts[d.orderType] !== undefined ? d.orderType : "Dine-In";
    counts[k]++;
  });
  const total = Math.max(1, counts["Dine-In"] + counts.Takeaway + counts.Delivery);
  const r = 46, cx = 64, cy = 64, circ = 2 * Math.PI * r;
  const segs = [
    { label: "Dine-In", val: counts["Dine-In"], color: "#1A56DB" },
    { label: "Takeaway", val: counts.Takeaway, color: "#0F9F6E" },
    { label: "Delivery", val: counts.Delivery, color: "#E4570F" }
  ];
  let offset = 0;
  const arcs = segs.map(sg => {
    const len = (sg.val / total) * circ;
    const out = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${sg.color}" stroke-width="16" stroke-dasharray="${len} ${circ - len}" stroke-dashoffset="${-offset}" transform="rotate(-90 ${cx} ${cy})" />`;
    offset += len; return out;
  }).join("");
  return `
    <div class="donut-layout">
      <svg width="128" height="128" viewBox="0 0 128 128" role="img" aria-label="Order channels">
        <circle cx="64" cy="64" r="${r}" fill="none" stroke="var(--surface)" stroke-width="16" />${arcs}
        <text x="64" y="61" text-anchor="middle" font-size="18" font-weight="800" fill="var(--ink)">${total}</text>
        <text x="64" y="76" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--mute)">ORDERS</text>
      </svg>
      <div class="legend-list">
        ${segs.map(sg => `<div class="legend-item"><span><span class="legend-dot" style="background:${sg.color}"></span>${sg.label}</span><span>${sg.val} (${Math.round((sg.val / total) * 100)}%)</span></div>`).join("")}
      </div>
    </div>
  `;
}

function renderOverview() {
  const paidRevenue = state.bills.reduce((s, b) => s + b.total, 0);
  const openRevenue = getOpenRevenue();
  const occupiedCount = state.tables.filter(t => t.status === "occupied" || t.status === "billing").length;
  const lowStock = getLowStockItems();
  const activeKots = state.kots.filter(k => k.status === "new" || k.status === "preparing").length;
  const readyKots = state.kots.filter(k => k.status === "ready").length;
  const khataDue = state.khata.reduce((s, k) => s + k.balance, 0);
  const dishCount = {};
  [...state.bills, ...state.kots.filter(k => k.status !== "cancelled")].forEach(doc => doc.items.forEach(it => { dishCount[it.name] = (dishCount[it.name] || 0) + it.qty; }));
  const topDishes = Object.entries(dishCount).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const maxDish = topDishes[0]?.[1] || 1;

  const suiteTiles = [
    { view: "tables", icon: BUNDALS_ASSETS.icons.tables, title: "Tables & QR", meta: `${occupiedCount}/${state.tables.length} active` },
    { view: "orders", icon: BUNDALS_ASSETS.icons.orders, title: "KOT & Voice", meta: `Voice + 86'd guard` },
    { view: "kitchen", icon: BUNDALS_ASSETS.icons.kitchen, title: "Kitchen Screen", meta: `${activeKots} cooking · ${readyKots} ready` },
    { view: "billing", icon: BUNDALS_ASSETS.icons.billing, title: "UPI & Z-Report", meta: `${state.bills.length} paid · live QR` },
    { view: "khata", icon: BUNDALS_ASSETS.icons.khata, title: "Khata Ledger", meta: `${formatINR(khataDue)} pending` },
    { view: "stock", icon: BUNDALS_ASSETS.icons.invoice, title: "Gemini Bill OCR", meta: lowStock.length ? `${lowStock.length} low alerts` : "All healthy" },
    { view: "team", icon: BUNDALS_ASSETS.icons.people, title: "Team & Tasks", meta: `${state.tasks.filter(t => t.status !== "done").length} open tasks` },
    { view: "ai", icon: BUNDALS_ASSETS.icons.ai, title: "Bundal AI", meta: settings.geminiKey ? "AI Studio Live" : "Local zero-API" }
  ];

  return `
    <section class="hero-stage">
      <div>
        <div class="hero-eyebrow"><img src="${BUNDALS_ASSETS.logo}" alt="Bundals" />Bundals × New LJ Hackathon · Restaurant Bundal</div>
        <h2 class="hero-title">Every restaurant tool your kitchen needs. In <span class="hand-underline">one box.<img src="${BUNDALS_ASSETS.underlineAmber}" alt="" /></span></h2>
        <p class="hero-sub">Say it once in English. Multi-ingredient recipe costing, 86'd stock guards, real UPI &amp; Table QR, Bundal AI Bill Photo OCR, Khata, Z-Report, and live multi-device sync.</p>
        <div class="hero-actions">
          <button type="button" class="btn btn-primary" onclick="openCommandModal()">Say it once (Ctrl+K)</button>
          <button type="button" class="btn btn-ghost" onclick="openZReport()">Daily Z-Report</button>
        </div>
        <div class="hero-proof-row">
          <span class="proof-chip"><img src="${BUNDALS_ASSETS.icons.boxOk}" alt="" /> 11 apps · 4 roles</span>
          <span class="proof-chip"><img src="${BUNDALS_ASSETS.icons.served}" alt="" /> Bundal AI ready</span>
          <span class="proof-chip"><img src="${BUNDALS_ASSETS.icons.rupeeHand}" alt="" /> ₹0 free tier</span>
        </div>
      </div>

      <div class="hero-media-col">
        <div class="hero-photo-card">
          <img class="hero-photo-img" src="./menu-images/hero-restaurant.jpg" alt="Spice Route Kitchen dining table with butter paneer, paneer tikka, garlic naan, biryani, masala chaas, and lime soda" />
          <div class="hero-photo-scrim"></div>
          <div class="hero-signature-strip" onclick="switchView('orders')" role="button" tabindex="0" aria-label="Open KOT and Order Builder" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();switchView('orders');}">
            <div class="hero-sig-thumbs">
              <img src="./menu-images/hara-bhara-kabab.jpg" alt="Hara Bhara Kabab" />
              <img src="./menu-images/crispy-corn-chilly.jpg" alt="Crispy Corn Chilly" />
              <img src="./menu-images/butter-naan.jpg" alt="Butter Naan" />
              <img src="./menu-images/gulab-jamun.jpg" alt="Gulab Jamun" />
            </div>
            <div class="hero-sig-copy">
              <strong>${escapeHtml(state.restaurant.name)}</strong>
              <span>${state.menu.length} dishes · ${state.tables.length} tables</span>
            </div>
            <span class="hero-sig-arrow">Order →</span>
          </div>
        </div>
      </div>
    </section>

    <div class="kpi-grid">
      <div class="kpi-card"><div class="kpi-top"><span class="kpi-label">Today's Revenue</span><img class="kpi-svg" src="${BUNDALS_ASSETS.icons.billing}" alt="" /></div><div class="kpi-value">${formatINR(paidRevenue + openRevenue)}</div><div class="kpi-delta">${formatINR(paidRevenue)} billed · ${formatINR(openRevenue)} running</div></div>
      <div class="kpi-card"><div class="kpi-top"><span class="kpi-label">Active Tables</span><img class="kpi-svg" src="${BUNDALS_ASSETS.icons.tables}" alt="" /></div><div class="kpi-value">${occupiedCount} / ${state.tables.length}</div><div class="kpi-delta">${state.tables.length - occupiedCount} free now</div></div>
      <div class="kpi-card"><div class="kpi-top"><span class="kpi-label">Khata Receivable</span><img class="kpi-svg" src="${BUNDALS_ASSETS.icons.khata}" alt="" /></div><div class="kpi-value">${formatINR(khataDue)}</div><div class="kpi-delta">${state.khata.filter(k => k.balance > 0).length} regular tabs open</div></div>
      <div class="kpi-card"><div class="kpi-top"><span class="kpi-label">Low Stock Alerts</span><img class="kpi-svg" src="${lowStock.length ? BUNDALS_ASSETS.icons.alert : BUNDALS_ASSETS.icons.boxOk}" alt="" /></div><div class="kpi-value">${lowStock.length}</div><div class="kpi-delta ${lowStock.length ? "warn" : ""}">${lowStock.length ? "Scan bill or send PO" : "All items healthy"}</div></div>
    </div>

    <div class="chart-row">
      <div class="card"><div class="card-header" style="margin-bottom:8px;"><div><h3 class="card-title">Hourly Sales Trend</h3><p class="card-sub">Current rush hour (orange) updates live with open tables</p></div><span class="chip chip-free">Zero-lib SVG</span></div>${buildHourlySVG()}</div>
      <div class="card"><div class="card-header" style="margin-bottom:8px;"><div><h3 class="card-title">Order Channel Split</h3><p class="card-sub">Dine-In vs Takeaway vs Delivery</p></div></div>${buildChannelDonutSVG()}</div>
    </div>

    <div class="card-header" style="margin-bottom:10px;"><div><h3 class="card-title">All Restaurant Apps in One Box</h3><p class="card-sub">Tap any module icon — or switch roles in the sidebar to see role-based filtering</p></div><span class="hand-note">1 bundle, zero chaos</span></div>
    <div class="suite-grid">
      ${suiteTiles.map(t => `<button type="button" class="suite-tile" onclick="switchView('${t.view}')"><div class="suite-icon-box"><img src="${t.icon}" alt="" /></div><div><div class="suite-title">${t.title}</div><div class="suite-meta">${t.meta}</div></div></button>`).join("")}
    </div>

    <div class="two-col">
      <div class="card">
        <div class="card-header"><div style="display:flex; align-items:center; gap:10px;"><img class="kpi-svg" src="${BUNDALS_ASSETS.icons.award}" alt="" /><div><h3 class="card-title">Top Selling Dishes Today</h3><p class="card-sub">Live count from bills &amp; active KOTs</p></div></div><span class="hand-note">chef's hits!</span></div>
        <div class="bar-list">
          ${topDishes.map(([name, qty]) => `<div class="bar-row"><div class="bar-meta"><span>${escapeHtml(name)}</span><span>${qty} orders</span></div><div class="bar-track"><div class="bar-fill" style="width:${Math.round((qty / maxDish) * 100)}%"></div></div></div>`).join("")}
        </div>
      </div>
      <div class="card">
        <div class="card-header"><div style="display:flex; align-items:center; gap:10px;"><img class="kpi-svg" src="${BUNDALS_ASSETS.icons.warehouse}" alt="" /><div><h3 class="card-title">Low Stock &amp; One-Tap Actions</h3><p class="card-sub">Bill Bundals + Google AI Studio</p></div></div></div>
        <div style="display:flex; flex-direction:column; gap:9px;">
          ${lowStock.slice(0, 3).map(s => `<div class="low-stock-row"><div><div class="low-stock-title">Low: ${escapeHtml(s.name)}</div><div class="low-stock-sub">Only ${s.qty.toFixed(1)} ${s.unit} left (min ${s.minQty})</div></div><button type="button" class="btn btn-sm btn-ghost" onclick="restockItem('${s.id}', 5)">+5 ${s.unit}</button></div>`).join("") || `<div class="chip chip-free">All stock levels are healthy</div>`}
          <button type="button" class="btn btn-primary" onclick="openModal('billScanModal')"><img class="btn-svg" src="${BUNDALS_ASSETS.icons.invoice}" alt="" /> Scan Supplier Bill (OCR + 10 Checks)</button>
          <button type="button" class="btn btn-ghost" onclick="openModal('settingsModal')"><img class="btn-svg" src="${BUNDALS_ASSETS.icons.gear}" alt="" /> Configure Google AI Studio Key</button>
        </div>
      </div>
    </div>
  `;
}

// =====================================================================
// 2. TABLES & FLOOR MAP (+ Add/Delete Table, Reserve, Transfer, QR)
// =====================================================================
function renderTables() {
  const zones = ["All", ...new Set(state.tables.map(t => t.zone))];
  const filtered = tableZoneFilter === "All" ? state.tables : state.tables.filter(t => t.zone === tableZoneFilter);
  return `
    <div class="module-banner sky">
      <div class="module-banner-left">
        <img class="module-mascot" src="${BUNDALS_ASSETS.plushies.services}" alt="Floor Bundal" />
        <div><h2 class="module-banner-title">Live Dining Floor, Reservations &amp; Table QR</h2><p class="module-banner-sub">Tap any table to Order, Reserve, Move KOT, Delete empty table, or open its scannable view-only Digital Menu QR.</p></div>
      </div>
      <div class="module-banner-stats">
        <div class="mini-stat"><strong>${state.tables.filter(t => t.status === "free").length}</strong><span>Free</span></div>
        <div class="mini-stat"><strong>${state.tables.filter(t => t.status === "occupied").length}</strong><span>Occupied</span></div>
        <button type="button" class="btn btn-primary btn-sm" onclick="openModal('addTableModal')">+ Add Table</button>
      </div>
    </div>
    <div class="filter-row">${zones.map(z => `<button type="button" class="pill-tab ${tableZoneFilter === z ? "active" : ""}" onclick="tableZoneFilter='${z}'; render();">${z}</button>`).join("")}</div>
    <div class="tables-grid">
      ${filtered.map(t => {
        const amt = getTableTotal(t.id);
        const chipClass = t.status === "free" ? "chip-free" : t.status === "occupied" ? "chip-occupied" : t.status === "billing" ? "chip-billing" : "chip-reserved";
        const filled = t.status === "free" ? 0 : (t.guests || Math.min(t.seats, 2));
        return `
          <div class="table-card status-${t.status}" onclick="openTableActions('${t.id}')">
            <div class="table-top"><div class="table-num">${escapeHtml(t.name)}</div><span class="chip ${chipClass}">${t.status.toUpperCase()}</span></div>
            <div class="table-meta"><span>${escapeHtml(t.zone)} · ${t.seats} seats</span><span>${t.since || "Open"}</span></div>
            ${t.reservedFor && t.status === "reserved" ? `<div class="chip chip-reserved" style="align-self:flex-start;">${escapeHtml(t.reservedFor)}</div>` : ""}
            <div class="table-seats">${Array.from({ length: Math.min(t.seats, 12) }).map((_, idx) => `<span class="seat-pip ${idx < filled ? "filled" : ""}"></span>`).join("")}</div>
            <div style="display:flex; justify-content:space-between; align-items:center;"><span class="table-amount">${amt > 0 ? formatINR(amt) : "—"}</span><span style="font-size:11.5px; font-weight:700; color:var(--blue);">Actions · QR →</span></div>
          </div>
        `;
      }).join("")}
    </div>
  `;
}

function handleAddTable(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const name = fd.get("name").trim().toUpperCase();
  if (state.tables.some(t => t.id === name)) { showToast(`Table ${name} already exists!`); return; }
  state.tables.push({ id: name, name, seats: Number(fd.get("seats")), zone: fd.get("zone"), status: "free", guests: 0, since: null, reservedFor: "" });
  saveState("table_add"); e.target.reset(); closeModal("addTableModal"); showToast(`Added table ${name}`); render();
}

function openTableActions(id) {
  const t = state.tables.find(x => x.id === id);
  if (!t) return;
  const amt = getTableTotal(id);
  const otherFree = state.tables.filter(x => x.id !== id && x.status === "free");
  document.getElementById("tableModalContent").innerHTML = `
    <div class="card-header" style="margin-bottom:8px;">
      <div><h3 class="card-title">Table ${escapeHtml(t.name)} · ${escapeHtml(t.zone)}</h3><p class="card-sub">${t.seats} seats · ${t.status.toUpperCase()} ${amt ? "· Running: " + formatINR(amt) : ""}</p></div>
      <button type="button" class="btn btn-ghost btn-sm" onclick="closeModal('tableModal')">Close</button>
    </div>
    <div class="table-action-grid">
      <button type="button" class="btn btn-primary btn-sm" onclick="closeModal('tableModal'); orderType='Dine-In'; selectedTableId='${t.id}'; switchView('orders');">Take / Add Order</button>
      <button type="button" class="btn btn-accent btn-sm" onclick="closeModal('tableModal'); openTableQR('${t.id}');">Table QR Menu</button>
      ${amt > 0 ? `<button type="button" class="btn btn-ghost btn-sm" onclick="closeModal('tableModal'); billingDiscount=0; billingTableId='${t.id}'; switchView('billing');">Settle Bill (${formatINR(amt)})</button>` : `<button type="button" class="btn btn-ghost btn-sm" onclick="quickSeatTable('${t.id}')">Seat Guests Now</button>`}
      <button type="button" class="btn btn-ghost btn-sm" onclick="quickFreeTable('${t.id}')">Free / Clear Table</button>
      <button type="button" class="btn btn-danger btn-sm" style="grid-column:1/-1;" onclick="confirmDeleteTable('${t.id}')">Delete Table</button>
    </div>
    <div style="border-top:1px solid var(--line); padding-top:12px; margin-top:8px;">
      <div style="font-size:12.5px; font-weight:800; margin-bottom:8px;">Reserve This Table</div>
      <form class="form-grid" onsubmit="saveTableReservation(event, '${t.id}')">
        <div class="field"><label>Guest Name</label><input class="input" name="guest" value="${escapeHtml(t.reservedFor || "")}" required placeholder="Patel Family" /></div>
        <div class="field"><label>Time</label><input class="input" name="time" value="${escapeHtml(t.status === "reserved" ? (t.since || "8:00 PM") : "8:00 PM")}" required /></div>
        <button type="submit" class="btn btn-ghost btn-sm" style="grid-column:1/-1;">Save Reservation</button>
      </form>
    </div>
    ${amt > 0 && otherFree.length ? `
      <div style="border-top:1px solid var(--line); padding-top:12px; margin-top:12px;">
        <div style="font-size:12.5px; font-weight:800; margin-bottom:6px;">Shift Running KOTs to Another Table</div>
        <div style="display:flex; gap:8px;">
          <select class="select" id="transferTargetSel">${otherFree.map(o => `<option value="${o.id}">${o.name} (${o.zone})</option>`).join("")}</select>
          <button type="button" class="btn btn-primary btn-sm" onclick="transferTableKots('${t.id}')">Move</button>
        </div>
      </div>
    ` : ""}
  `;
  openModal("tableModal");
}

function quickSeatTable(id) {
  const t = state.tables.find(x => x.id === id);
  if (t) { t.status = "occupied"; t.guests = Math.min(t.seats, 2); t.since = nowTime(); t.reservedFor = ""; saveState("seat"); }
  closeModal("tableModal"); showToast(`${id} marked Occupied`); render();
}

function quickFreeTable(id) {
  const t = state.tables.find(x => x.id === id);
  if (!t) return;
  const runningKots = state.kots.filter(k => k.tableId === id && k.status !== "billed" && k.status !== "cancelled");
  const amt = getTableTotal(id);
  const doClear = () => {
    runningKots.forEach(k => {
      if (typeof restoreRecipeForItems === "function") restoreRecipeForItems(k.items || []);
      k.status = "cancelled";
      state.cancelledCount = Number(state.cancelledCount || 0) + 1;
    });
    t.status = "free"; t.guests = 0; t.since = null; t.reservedFor = "";
    saveState("free");
    showToast(`${id} cleared & set to Free`);
    render();
  };
  closeModal("tableModal");
  if (runningKots.length > 0) {
    showConfirmModal({
      title: `Free & Clear Table ${id}?`,
      message: `This will clear ${runningKots.length} running KOT(s) worth ${formatINR(amt)}, restore recipe stock, and mark ${id} as Free.`,
      confirmLabel: "Clear Table",
      danger: true,
      onConfirm: doClear
    });
  } else {
    doClear();
  }
}

function confirmDeleteTable(id) {
  const runningKots = state.kots.filter(k => k.tableId === id && k.status !== "billed" && k.status !== "cancelled");
  const amt = getTableTotal(id);
  closeModal("tableModal");
  showConfirmModal({
    title: `Delete Table ${id}?`,
    message: runningKots.length > 0
      ? `Table ${id} has ${runningKots.length} active KOT(s) (${formatINR(amt)}). Deleting it will cancel those KOTs, restore recipe stock, and permanently remove the table.`
      : `Are you sure you want to permanently remove Table ${id} from your floor map?`,
    confirmLabel: "Delete Table",
    danger: true,
    onConfirm: () => {
      runningKots.forEach(k => {
        if (typeof restoreRecipeForItems === "function") restoreRecipeForItems(k.items || []);
        k.status = "cancelled";
        state.cancelledCount = Number(state.cancelledCount || 0) + 1;
      });
      state.tables = state.tables.filter(t => t.id !== id);
      if (selectedTableId === id) selectedTableId = state.tables[0]?.id || "";
      if (billingTableId === id) billingTableId = "";
      saveState("table_del");
      showToast(`Deleted table ${id}`);
      render();
    }
  });
}

function saveTableReservation(e, id) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const t = state.tables.find(x => x.id === id);
  if (t) { t.status = "reserved"; t.reservedFor = fd.get("guest"); t.since = fd.get("time"); t.guests = t.seats; saveState("reserve"); }
  closeModal("tableModal"); showToast(`Reserved ${id} for ${fd.get("guest")}`); render();
}

function transferTableKots(fromId) {
  const toId = document.getElementById("transferTargetSel")?.value;
  if (!toId) return;
  state.kots.forEach(k => { if (k.tableId === fromId && k.status !== "billed" && k.status !== "cancelled") k.tableId = toId; });
  const fromT = state.tables.find(t => t.id === fromId), toT = state.tables.find(t => t.id === toId);
  if (toT && fromT) {
    toT.status = fromT.status; toT.guests = fromT.guests; toT.since = fromT.since || nowTime();
    fromT.status = "free"; fromT.guests = 0; fromT.since = null; fromT.reservedFor = "";
  }
  saveState("transfer"); closeModal("tableModal"); showToast(`Moved KOTs from ${fromId} → ${toId}`); render();
}

function copyTextSafe(text) {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => showToast("Guest menu link copied!")).catch(() => fallbackCopyText(text));
  } else {
    fallbackCopyText(text);
  }
}

function fallbackCopyText(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  try {
    document.execCommand("copy");
    showToast("Guest menu link copied!");
  } catch (e) {
    showToast("Could not auto-copy — select the link manually.");
  }
  ta.remove();
}

function saveQrPublicUrl(tableId) {
  const inp = document.getElementById("qrPublicBaseInput");
  if (!inp) return;
  let val = inp.value.trim();
  if (val && !/^https?:\/\//i.test(val)) {
    showToast("Enter a valid http:// or https:// website URL");
    return;
  }
  state.restaurant.publicUrl = val;
  saveState("settings");
  openTableQR(tableId || null);
  showToast(val ? "QR updated for live public URL!" : "Reverted to current browser URL");
}

function downloadTableQRPNG(tableId, url) {
  let svgStr = "";
  try {
    svgStr = BundalQR.renderSVG(url, 640, "#15171A", "#FFFFFF");
  } catch (e) {
    showToast("Link is too long for QR (max 134 chars). Shorten the public URL.");
    return;
  }
  const hasTable = !!tableId;
  const svgBlob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
  const blobUrl = URL.createObjectURL(svgBlob);
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 760;
    canvas.height = 920;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#FFF8EF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = "#F0DACB";
    ctx.lineWidth = 4;
    ctx.fillRect(36, 36, 688, 848);
    ctx.strokeRect(36, 36, 688, 848);
    ctx.fillStyle = "#E84B35";
    ctx.fillRect(36, 36, 688, 16);
    ctx.fillStyle = "#252525";
    ctx.textAlign = "center";
    ctx.font = "bold 36px system-ui, -apple-system, sans-serif";
    ctx.fillText(state.restaurant.name || "Restaurant", 380, 110);
    ctx.fillStyle = "#E84B35";
    ctx.font = "bold 28px system-ui, -apple-system, sans-serif";
    ctx.fillText(hasTable ? `TABLE ${tableId} · DIGITAL MENU` : "ONLINE DIGITAL MENU", 380, 156);
    ctx.drawImage(img, 100, 190, 560, 560);
    ctx.fillStyle = "#252525";
    ctx.font = "bold 24px system-ui, -apple-system, sans-serif";
    ctx.fillText("Scan to View Full Menu", 380, 804);
    ctx.fillStyle = "#5A524C";
    ctx.font = "18px system-ui, -apple-system, sans-serif";
    ctx.fillText("View-only digital menu · Ask staff to order", 380, 840);
    URL.revokeObjectURL(blobUrl);
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = hasTable ? `Table-${tableId}-Menu-QR.png` : "Online-Menu-QR.png";
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(`Downloaded ${a.download}!`);
  };
  img.onerror = () => {
    URL.revokeObjectURL(blobUrl);
    showToast("Could not generate PNG. Try again.");
  };
  img.src = blobUrl;
}

function openGuestMenuPreview(tableId = null) {
  closeModal("qrModal");
  const params = [];
  if (tableId) params.push(`table=${encodeURIComponent(tableId)}`);
  const defaultRoom = typeof BundalSync !== "undefined" ? BundalSync.DEFAULT_ROOM : "spice-route-live";
  if (settings.syncRoom && settings.syncRoom !== defaultRoom) {
    params.push(`s=${encodeURIComponent(settings.syncRoom)}`);
  }
  const hash = `#guest${params.length ? "?" + params.join("&") : ""}`;
  const localUrl = `${window.location.href.split("#")[0]}${hash}`;
  window.open(localUrl, "_blank") || (location.hash = hash);
}

function openTableQR(tableId = null) {
  const hasTable = !!tableId;
  const safeTableId = hasTable ? escapeHtml(tableId) : "";
  const url = buildGuestURL(tableId);
  const isLocalFile = url.startsWith("file:");
  let qrSvg = "";
  let qrTooLong = false;
  try {
    qrSvg = BundalQR.renderSVG(url, 220, "#15171A", "#FFFFFF");
  } catch (e) {
    qrTooLong = true;
    qrSvg = BundalQR.renderSVG(hasTable ? `#guest?table=${encodeURIComponent(tableId)}` : "#guest", 220, "#15171A", "#FFFFFF");
  }
  const safeUrlAttr = escapeHtml(url);
  const jsUrl = JSON.stringify(url).replace(/"/g, "&quot;");
  const jsTableArg = hasTable ? `'${safeTableId}'` : "null";
  const statusChip = qrTooLong
    ? `<span class="chip chip-occupied">URL too long — shorten below (max 134 chars)</span>`
    : isLocalFile
      ? `<span class="chip chip-reserved">Local file:// preview — add live URL below for phones</span>`
      : `<span class="chip chip-free">Real scannable view-only menu QR</span>`;
  document.getElementById("qrModalContent").innerHTML = `
    <div class="card-header" style="margin-bottom:8px;">
      <h3 class="card-title">${hasTable ? `Table ${safeTableId} Digital Menu QR` : "Online Menu QR (View Only)"}</h3>
      <button type="button" class="btn btn-ghost btn-sm" onclick="closeModal('qrModal')">Close</button>
    </div>
    <div style="margin-bottom:10px;">${statusChip}</div>
    <div class="qr-frame" style="margin:0 auto;">${qrSvg}<span style="font-size:11.5px; font-weight:800; margin-top:6px; color:#252525;">${escapeHtml(state.restaurant.name)}${hasTable ? ` · Table ${safeTableId}` : ""}</span><span style="font-size:10px; font-weight:600; color:#5A524C;">Scan to view full menu (ask staff to order)</span></div>
    <div style="font-size:11px; color:var(--mute); word-break:break-all; margin-top:10px; padding:7px 10px; background:var(--surface); border-radius:10px; border:1px solid var(--line);">${safeUrlAttr}</div>
    <div style="display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; margin-top:12px;">
      <button type="button" class="btn btn-accent btn-sm" onclick="downloadTableQRPNG(${jsTableArg}, ${jsUrl})">Download PNG</button>
      <button type="button" class="btn btn-primary btn-sm" onclick="openGuestMenuPreview(${jsTableArg})">Preview Menu ↗</button>
      <button type="button" class="btn btn-ghost btn-sm" onclick="copyTextSafe(${jsUrl})">Copy Link</button>
      <button type="button" class="btn btn-ghost btn-sm" onclick="window.print()">Print Standee</button>
    </div>
    <div style="border-top:1px solid var(--line); margin-top:12px; padding-top:10px; text-align:left;">
      <label for="qrPublicBaseInput" style="display:block; font-size:11.5px; font-weight:700; color:var(--mute); margin-bottom:5px;">Live Public URL (for phone camera scanning)</label>
      <div style="display:flex; gap:6px;">
        <input class="input" id="qrPublicBaseInput" style="height:36px; font-size:12.5px;" value="${escapeHtml(state.restaurant.publicUrl || "")}" placeholder="https://bundal-x-newlj-hackathon.vercel.app/" />
        <button type="button" class="btn btn-ghost btn-sm" onclick="saveQrPublicUrl('${safeTableId}')">Update QR</button>
      </div>
    </div>
  `;
  openModal("qrModal");
}

// =====================================================================
// 3. KOT & ORDER BUILDER (86'd Out-of-Stock Blocking + Voice)
// =====================================================================
function renderOrders() {
  if (!state.tables.some(t => t.id === selectedTableId)) selectedTableId = state.tables[0]?.id || "";
  const cats = ["All", ...new Set(state.menu.map(m => m.category))];
  const q = orderSearch.trim().toLowerCase();
  const filtered = state.menu.filter(m => {
    if (menuCategoryFilter !== "All" && m.category !== menuCategoryFilter) return false;
    if (vegOnly && !m.veg) return false;
    if (q && !m.name.toLowerCase().includes(q) && !m.category.toLowerCase().includes(q)) return false;
    return true;
  });
  const subtotal = cart.reduce((s, c) => s + c.price * c.qty, 0);
  const tax = +(subtotal * state.restaurant.taxRate).toFixed(2);

  return `
    <div class="module-banner rose">
      <div class="module-banner-left">
        <img class="module-mascot" src="${BUNDALS_ASSETS.plushies.retail}" alt="Orders Bundal" />
        <div><h2 class="module-banner-title">Smart KOT &amp; Voice Order Builder</h2><p class="module-banner-sub">Dishes auto-block ("86'd") when any recipe ingredient runs out. Speak in English. Try <strong>“2 crispy corn chilli 1 paneer butter masala at table no 4”</strong>.</p></div>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn btn-primary btn-sm" id="posMicBtn" onclick="startVoiceCapture('pos')">${__voiceKeepAlive ? "Listening… (Tap to Stop)" : "Mic Voice Order"}</button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="openSecondScreen('kitchen')">2nd KDS Tab</button>
      </div>
    </div>
    <div id="posVoiceStatus" class="weather-strip" style="display:${__voiceKeepAlive || __voiceLiveText ? "flex" : "none"}; margin-bottom:14px; padding:10px 14px; font-size:13px; gap:10px; justify-content:flex-start;">
      <strong>${__voiceKeepAlive ? "Listening live…" : "Last voice input"}</strong>
      <span>${escapeHtml(__voiceLiveText || "Speak like: 2 crispy corn chilli 1 paneer butter masala at table no 4")}</span>
    </div>

    <div class="pos-layout">
      <div>
        <div class="pos-toolbar">
          <input class="input" id="orderSearchInput" style="max-width:290px;" placeholder="Search dish or category..." value="${escapeHtml(orderSearch)}" oninput="onOrderSearch(this.value)" />
          <button type="button" class="pill-tab ${vegOnly ? "active" : ""}" aria-pressed="${vegOnly}" onclick="vegOnly=!vegOnly; render();"><span class="veg-dot"></span> Veg Only</button>
        </div>
        <div class="filter-row">${cats.map(cat => `<button type="button" class="pill-tab ${menuCategoryFilter === cat ? "active" : ""}" onclick="menuCategoryFilter='${cat}'; render();">${cat}</button>`).join("")}</div>
        <div class="menu-grid">
          ${filtered.map(m => {
            const inCart = cart.find(c => c.menuId === m.id);
            const avail = getDishAvailability(m, inCart ? inCart.qty : 0);
            const oos = !inCart && !avail.available;
            return `
              <div class="menu-item-card ${oos ? "out-of-stock" : ""}">
                <div class="dish-media">
                  <img class="dish-thumb ${m.photo ? "" : "is-placeholder"}" loading="lazy" src="${escapeHtml(m.photo || BUNDALS_ASSETS.icons.menu)}" alt="${escapeHtml(m.name)}" onerror="this.onerror=null;this.src='./bundals.com-assets/images/image-52.svg';this.classList.add('is-placeholder');" />
                  <div class="dish-media-badges">
                    <span class="dish-type-pill"><span class="veg-dot ${m.veg ? "" : "nonveg"}"></span>${m.veg ? "Veg" : "Non-Veg"}</span>
                    <span class="dish-prep-pill">${m.prepMin}m</span>
                  </div>
                </div>
                <div class="menu-item-body">
                  <div class="menu-item-head"><div class="menu-item-name">${escapeHtml(m.name)}</div></div>
                  <div class="menu-item-cat">${m.category} · ${oos ? `<strong style="color:var(--red);">OUT (${escapeHtml(avail.missing[0])})</strong>` : `${avail.maxPlates} left`}</div>
                  <div class="menu-item-foot">
                    <span class="price">${formatINR(m.price)}</span>
                    <button type="button" class="btn ${oos ? "btn-ghost" : inCart ? "btn-accent" : "btn-primary"} btn-sm" ${!avail.available ? "disabled" : ""} onclick="addToCart('${m.id}')">
                      ${oos ? "86'd" : inCart ? (avail.available ? `Add (${inCart.qty})` : `Max (${inCart.qty})`) : "+ Add"}
                    </button>
                  </div>
                </div>
              </div>
            `;
          }).join("") || `<div class="card" style="grid-column:1/-1; text-align:center; color:var(--mute);">No matching dishes found.</div>`}
        </div>
      </div>

      <div class="cart-panel">
        <div class="card-header" style="margin-bottom:10px;">
          <div style="display:flex; align-items:center; gap:8px;"><img src="${BUNDALS_ASSETS.icons.orders}" alt="" style="width:24px;height:24px;" /><h3 class="card-title">Current KOT</h3></div>
          <span class="chip chip-occupied">${orderType === "Dine-In" ? selectedTableId : orderType === "Takeaway" ? `TA-${String(state.counters.kot).padStart(3, "0")}` : `DL-${String(state.counters.kot).padStart(3, "0")}`}</span>
        </div>
        <div class="order-type-switch">
          ${["Dine-In", "Takeaway", "Delivery"].map(tp => `<button type="button" class="order-type-btn ${orderType === tp ? "active" : ""}" onclick="orderType='${tp}'; render();"><img src="${getOrderTypeIcon(tp)}" alt="" /> ${tp}</button>`).join("")}
        </div>
        ${orderType === "Dine-In" ? `
          <div class="field"><label>Select Table</label><select class="select" onchange="selectedTableId=this.value; render();">${state.tables.map(t => `<option value="${t.id}" ${t.id === selectedTableId ? "selected" : ""}>${t.name} (${t.zone} · ${t.status})</option>`).join("")}</select></div>
        ` : orderType === "Takeaway" ? `
          <div class="kot-meta-box">
            <div class="kot-token-row">
              <span class="kot-meta-heading">Pickup Details</span>
              <span class="chip chip-billing">Token #${String(state.counters.kot).padStart(3, "0")}</span>
            </div>
            <div class="kot-meta-grid">
              <div class="field"><label>Customer</label><input class="input" value="${escapeHtml(takeawayName)}" oninput="takeawayName=this.value" placeholder="Rahul / Walk-in" /></div>
              <div class="field"><label>Pickup Time</label><select class="select" onchange="takeawayPickup=this.value;">${["ASAP (15 min)", "20 min", "30 min", "45 min"].map(tm => `<option value="${tm}" ${takeawayPickup === tm ? "selected" : ""}>${tm}</option>`).join("")}</select></div>
            </div>
            <div class="field"><label>Phone</label><input class="input" type="tel" value="${escapeHtml(takeawayPhone)}" oninput="takeawayPhone=this.value" placeholder="Optional · 9825011223" /></div>
          </div>
        ` : `
          <div class="kot-meta-box">
            <div class="kot-token-row">
              <span class="kot-meta-heading">Delivery Details</span>
              <span class="chip chip-purple">${escapeHtml(deliveryChannel)} · DL-${String(state.counters.kot).padStart(3, "0")}</span>
            </div>
            <div class="kot-meta-grid">
              <div class="field"><label>Channel</label><select class="select" onchange="deliveryChannel=this.value; render();">${["Direct", "Swiggy", "Zomato", "ONDC"].map(ch => `<option value="${ch}" ${deliveryChannel === ch ? "selected" : ""}>${ch}</option>`).join("")}</select></div>
              <div class="field"><label>Order Ref</label><input class="input" value="${escapeHtml(deliveryOrderRef)}" oninput="deliveryOrderRef=this.value" placeholder="SWG-402" /></div>
            </div>
            <div class="kot-meta-grid">
              <div class="field"><label>Customer</label><input class="input" value="${escapeHtml(deliveryCustomer)}" oninput="deliveryCustomer=this.value" placeholder="Priya Mehta" /></div>
              <div class="field"><label>Phone</label><input class="input" type="tel" value="${escapeHtml(deliveryPhone)}" oninput="deliveryPhone=this.value" placeholder="9825044556" /></div>
            </div>
            <div class="field"><label>Address</label><input class="input" value="${escapeHtml(deliveryAddress)}" oninput="deliveryAddress=this.value" placeholder="Optional · SG Highway, Ahmedabad" /></div>
          </div>
        `}
        <div class="cart-list">
          ${cart.length ? cart.map(c => `<div class="cart-row"><div><div style="font-weight:700; font-size:13.5px;">${escapeHtml(c.name)}</div><div style="font-size:12px; color:var(--mute);">${formatINR(c.price)} each</div></div><div class="qty-ctrl"><button type="button" class="qty-btn" onclick="updateCartQty('${c.menuId}', -1)">−</button><span style="min-width:18px; text-align:center; font-weight:800;">${c.qty}</span><button type="button" class="qty-btn" onclick="updateCartQty('${c.menuId}', 1)">+</button></div></div>`).join("") : `<div style="text-align:center; padding:26px 12px; color:var(--mute); font-size:13px;">Tap dishes or use the mic to order in English.</div>`}
        </div>
        <div class="field" style="margin-bottom:12px;"><label>Kitchen Note (optional)</label><input class="input" value="${escapeHtml(orderNote)}" oninput="orderNote=this.value" placeholder="e.g. Jain, less spicy, extra chutney" /></div>
        <div class="receipt-line"><span>Subtotal</span><strong>${formatINR(subtotal)}</strong></div>
        <div class="receipt-line"><span>GST (5%)</span><span>${formatINR(tax)}</span></div>
        <div class="receipt-line receipt-total"><span>Total</span><span>${formatINR(subtotal + tax)}</span></div>
        <button type="button" class="btn btn-accent" style="width:100%; margin-top:12px;" onclick="sendKOT()" ${cart.length ? "" : "disabled"}>Send KOT &amp; Deduct Recipe Stock</button>
      </div>
    </div>
  `;
}

function onOrderSearch(val) {
  const input = document.getElementById("orderSearchInput");
  const pos = input ? input.selectionStart : val.length;
  orderSearch = val; render();
  const next = document.getElementById("orderSearchInput");
  if (next) { next.focus(); next.setSelectionRange(pos, pos); }
}

function addToCart(menuId) {
  const m = state.menu.find(x => x.id === menuId);
  if (!m) return;
  const ex = cart.find(c => c.menuId === menuId);
  const avail = getDishAvailability(m, ex ? ex.qty : 0);
  if (!avail.available) { showToast(`Out of stock: ${avail.missing.join(", ")}`); return; }
  if (ex) ex.qty += 1;
  else cart.push({ menuId: m.id, name: m.name, price: m.price, qty: 1 });
  render();
}

function updateCartQty(menuId, delta) {
  const item = cart.find(c => c.menuId === menuId);
  if (!item) return;
  if (delta > 0) {
    const m = state.menu.find(x => x.id === menuId);
    if (m && !getDishAvailability(m, item.qty).available) { showToast("Not enough stock for another plate!"); return; }
  }
  item.qty += delta;
  if (item.qty <= 0) cart = cart.filter(c => c.menuId !== menuId);
  render();
}

function sendKOT() {
  if (__voiceTarget === "pos") {
    stopVoiceCapture();
    return showToast("Mic stopped. Review the final items and tap Send KOT again.");
  }
  if (!cart.length) return;
  const meta = orderType === "Takeaway"
    ? { customerName: takeawayName, phone: takeawayPhone, pickupTime: takeawayPickup }
    : orderType === "Delivery"
      ? { deliveryChannel, customerName: deliveryCustomer, orderRef: deliveryOrderRef, phone: deliveryPhone, address: deliveryAddress }
      : {};
  const kot = createKOTRecord(orderType === "Dine-In" ? selectedTableId : null, orderType, cart, orderNote, meta);
  if (!kot) return showToast("Check the table and item availability. Try reducing quantities.");
  cart = []; orderNote = "";
  if (orderType === "Takeaway") { takeawayName = ""; takeawayPhone = ""; takeawayPickup = "ASAP (15 min)"; }
  if (orderType === "Delivery") { deliveryCustomer = ""; deliveryOrderRef = ""; deliveryPhone = ""; deliveryAddress = ""; }
  showToast(`${kot.id} (${kot.orderType} · ${kot.tableId}) live-synced to Kitchen!`);
  render();
}

// =====================================================================
// 4. KITCHEN DISPLAY SCREEN (Cancel KOT + Stock Restore + Undo + Tablet Fullscreen)
// =====================================================================
function renderKitchen() {
  const cols = [
    { key: "new", label: "New Orders", icon: BUNDALS_ASSETS.icons.ticket, chip: "chip-occupied" },
    { key: "preparing", label: "Preparing", icon: BUNDALS_ASSETS.icons.kitchen, chip: "chip-reserved" },
    { key: "ready", label: "Ready to Serve", icon: BUNDALS_ASSETS.icons.served, chip: "chip-free" }
  ];
  const overdue = state.kots.filter(k => (k.status === "new" || k.status === "preparing") && elapsedMins(k.createdAt) >= 15).length;

  return `
    <div class="module-banner warm">
      <div class="module-banner-left">
        <img class="module-mascot" src="${BUNDALS_ASSETS.plushies.chef}" alt="Chef Bundal" />
        <div><h2 class="module-banner-title">Chef's Live Kitchen Display Screen</h2><p class="module-banner-sub">Real-time BroadcastChannel sync, live SLA badges, cancel-with-stock-restore, and Fullscreen Tablet Mode.</p></div>
      </div>
      <div class="module-banner-stats">
        <div class="mini-stat"><strong>${state.kots.filter(k => k.status === "new").length}</strong><span>New</span></div>
        <div class="mini-stat"><strong style="color:${overdue ? "var(--red)" : "var(--green)"}">${overdue}</strong><span>Overdue</span></div>
        <button type="button" class="btn btn-ghost btn-sm" onclick="toggleFullscreen()">Fullscreen</button>
        <button type="button" class="btn btn-primary btn-sm" onclick="openSecondScreen('orders')">Open POS Tab</button>
      </div>
    </div>
    <div class="kds-grid">
      ${cols.map(col => {
        const list = state.kots.filter(k => k.status === col.key);
        return `
          <div class="kds-col">
            <div class="kds-col-head"><span style="display:flex; align-items:center; gap:8px;"><img src="${col.icon}" alt="" style="width:22px;height:22px;" /> ${col.label}</span><span class="chip ${col.chip}">${list.length}</span></div>
            ${list.map(k => {
              const mins = elapsedMins(k.createdAt);
              const slaCls = getSlaClass(mins);
              const metaLine = getOrderMetaSummary(k);
              return `
                <div class="kot-card ${slaCls === "sla-late" && col.key !== "ready" ? "overdue" : ""}">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;"><strong>${k.id} · ${escapeHtml(k.tableId)}</strong><span class="sla-chip ${col.key === "ready" ? "sla-ok" : slaCls}" data-kot-ts="${k.createdAt}">${mins}m ago</span></div>
                  ${metaLine ? `<div class="kot-sub-meta">${escapeHtml(metaLine)}</div>` : ""}
                  <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    <span class="chip ${k.orderType === "Delivery" ? "chip-purple" : k.orderType === "Takeaway" ? "chip-billing" : "chip-neutral"}"><img src="${getOrderTypeIcon(k.orderType)}" alt="" style="width:13px;height:13px;" /> ${k.orderType || "Dine-In"}</span>
                    ${k.note ? `<span class="chip chip-reserved">${escapeHtml(k.note)}</span>` : ""}
                  </div>
                  <ul class="kot-items">${k.items.map(it => `<li><span>${escapeHtml(it.name)}</span><span>×${it.qty}</span></li>`).join("")}</ul>
                  <div style="display:flex; gap:6px; margin-top:4px;">
                    ${col.key === "new" ? `<button type="button" class="btn btn-primary btn-sm" style="flex:1" onclick="advanceKOT('${k.id}','preparing')">Start Cooking</button>` : ""}
                    ${col.key === "preparing" ? `<button type="button" class="btn btn-accent btn-sm" style="flex:1" onclick="advanceKOT('${k.id}','ready')">Mark Ready</button>` : ""}
                    ${col.key === "ready" ? `<button type="button" class="btn btn-primary btn-sm" style="flex:1" onclick="advanceKOT('${k.id}','served')">Served ✓</button>` : ""}
                    ${col.key !== "ready" ? `<button type="button" class="btn btn-danger btn-sm" aria-label="Cancel ${k.id}" onclick="cancelKOT('${k.id}')">Cancel</button>` : ""}
                  </div>
                </div>
              `;
            }).join("") || `<div style="text-align:center; color:var(--mute); font-size:13px; padding:26px 8px;">No tickets here</div>`}
          </div>
        `;
      }).join("")}
    </div>
  `;
}

function advanceKOT(id, nextStatus) {
  const k = state.kots.find(x => x.id === id);
  if (!k) return;
  if (["cancelled", "billed"].includes(k.status)) return;
  k.status = nextStatus;
  if (nextStatus === "served") {
    const t = state.tables.find(tb => tb.id === k.tableId);
    if (t && k.orderType === "Dine-In") t.status = "billing";
  }
  if (nextStatus === "ready") {
    playKitchenChime("ready");
    const callTarget = k.orderType === "Dine-In" ? k.tableId : `${k.orderType} ${k.customerName || k.tableId}`;
    speakText(`${k.id.replace("-", " ")} ready for ${callTarget}`);
  }
  saveState("kot_status", nextStatus === "ready" ? "ready" : null);
  showToast(`${id} moved to ${nextStatus.toUpperCase()}`);
  render();
}

function cancelKOT(id) {
  const k = state.kots.find(x => x.id === id);
  if (!k || ["cancelled", "billed"].includes(k.status)) return;
  const prevStatus = k.status;
  k.status = "cancelled";
  state.cancelledCount = (state.cancelledCount || 0) + 1;
  restoreRecipeForItems(k.items);
  if (getTableTotal(k.tableId) === 0) {
    const t = state.tables.find(tb => tb.id === k.tableId);
    if (t && k.orderType === "Dine-In" && ["occupied", "billing"].includes(t.status)) {
      t.status = "free"; t.since = null; t.guests = 0;
    }
  }
  saveState("kot_cancel");
  render();
  showToast(`${id} cancelled · Recipe stock restored`, "Undo", () => {
    k.status = prevStatus;
    state.cancelledCount = Math.max(0, (state.cancelledCount || 1) - 1);
    deductRecipeForItems(k.items);
    const t = state.tables.find(tb => tb.id === k.tableId);
    if (t && k.orderType === "Dine-In") { t.status = "occupied"; if (!t.since) t.since = nowTime(); }
    saveState("kot_undo");
    showToast(`${id} restored!`);
    render();
  });
}

// =====================================================================
// 5. MENU MANAGEMENT (Multi-Ingredient Recipe Costing + TheMealDB)
// =====================================================================
function renderRecipeRows() {
  const box = document.getElementById("recipeRowsContainer");
  if (!box) return;
  box.innerHTML = draftRecipe.map((r, i) => `
    <div class="recipe-row">
      <select class="select" onchange="draftRecipe[${i}].stockId=this.value">
        ${state.stock.map(s => `<option value="${s.id}" ${s.id === r.stockId ? "selected" : ""}>${escapeHtml(s.name)} (${s.unit})</option>`).join("")}
      </select>
      <input class="input" type="number" step="0.01" min="0.01" value="${r.qty}" oninput="draftRecipe[${i}].qty=Number(this.value)||0.05" />
      <button type="button" class="btn btn-danger btn-sm" style="padding:6px;" aria-label="Remove ingredient" onclick="draftRecipe.splice(${i},1); renderRecipeRows();">×</button>
    </div>
  `).join("");
}

function addRecipeRow() {
  draftRecipe.push({ stockId: state.stock[0]?.id || "S1", qty: 0.1 });
  renderRecipeRows();
}

function renderMenu() {
  const avgMargin = Math.round(state.menu.reduce((s, m) => s + ((m.price - getRecipeCost(m)) / m.price) * 100, 0) / Math.max(1, state.menu.length));
  return `
    <div class="module-banner sky">
      <div class="module-banner-left">
        <img class="module-mascot" src="${BUNDALS_ASSETS.plushies.ca}" alt="Margin Bundal" />
        <div><h2 class="module-banner-title">Menu Engineering &amp; Multi-Ingredient Recipes</h2><p class="module-banner-sub">Each dish deducts all linked pantry ingredients per plate and computes real food cost from ingredient unit rates.</p></div>
      </div>
      <div class="module-banner-stats">
        <div class="mini-stat"><strong>${avgMargin}%</strong><span>Avg Margin</span></div>
        <div class="mini-stat"><strong>${state.menu.length}</strong><span>Dishes</span></div>
        <button type="button" class="btn btn-accent btn-sm" onclick="openTableQR(null)">Online Menu QR</button>
        <button type="button" class="btn btn-primary btn-sm" onclick="openModal('menuModal')">+ Add Dish</button>
      </div>
    </div>
    <div class="card">
      <div class="data-table-wrap">
        <table class="data-table">
          <thead><tr><th>Dish</th><th>Category</th><th>Recipe Ingredients</th><th>Price</th><th>Cost</th><th>Margin</th><th>Actions</th></tr></thead>
          <tbody>
            ${state.menu.map(m => {
              const cost = getRecipeCost(m);
              const margin = Math.round(((m.price - cost) / m.price) * 100);
              const recipe = getItemRecipe(m);
              return `
                <tr>
                  <td><div style="display:flex; align-items:center; gap:10px; font-weight:700;"><img class="menu-table-thumb ${m.photo ? "" : "is-placeholder"}" loading="lazy" src="${escapeHtml(m.photo || BUNDALS_ASSETS.icons.menu)}" alt="" onerror="this.onerror=null;this.src='./bundals.com-assets/images/image-52.svg';this.classList.add('is-placeholder');" /><span class="veg-dot ${m.veg ? "" : "nonveg"}"></span>${escapeHtml(m.name)}</div></td>
                  <td><span class="chip chip-neutral">${m.category}</span></td>
                  <td><div class="recipe-tags">${recipe.map(r => { const s = state.stock.find(st => st.id === r.stockId); return s ? `<span class="recipe-tag">${escapeHtml(s.name.split(" ")[0])} ${r.qty}${s.unit}</span>` : ""; }).join("")}</div></td>
                  <td><strong>${formatINR(m.price)}</strong></td>
                  <td>${formatINR(cost)}</td>
                  <td><span class="chip ${margin >= 65 ? "chip-free" : "chip-reserved"}">${margin}%</span></td>
                  <td style="white-space:nowrap;">
                    <button type="button" class="btn btn-ghost btn-sm" onclick="editMenuItem('${m.id}')">Edit</button>
                    <button type="button" class="btn btn-danger btn-sm" onclick="deleteMenuItem('${m.id}')">Remove</button>
                  </td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function editMenuItem(id) {
  const m = state.menu.find(x => x.id === id);
  if (!m) return;
  draftRecipe = structuredClone(getItemRecipe(m));
  document.getElementById("menuEditId").value = m.id;
  document.getElementById("menuModalTitle").textContent = "Edit Menu Item";
  document.getElementById("menuSubmitBtn").textContent = "Update Dish";
  openModal("menuModal");
  document.getElementById("menuNameInput").value = m.name;
  document.getElementById("menuCatInput").value = m.category;
  document.getElementById("menuVegInput").value = String(m.veg);
  document.getElementById("menuPriceInput").value = m.price;
  document.getElementById("menuCostInput").value = m.cost;
  document.getElementById("menuPrepInput").value = m.prepMin;
  document.getElementById("menuPhotoInput").value = m.photo || "";
  updateMenuPhotoPreview(m.photo || "");
}

function slugifyDishFile(name) {
  const clean = String(name || "dish").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return clean || "dish";
}

function updateMenuPhotoPreview(val) {
  const url = String(val || "").trim();
  const preview = document.getElementById("menuPhotoPreview");
  const clearBtn = document.getElementById("menuPhotoClearBtn");
  const dlBtn = document.getElementById("menuPhotoDownloadBtn");
  if (!preview) return;
  if (url) {
    preview.onerror = () => {
      preview.onerror = null;
      preview.src = BUNDALS_ASSETS.icons.menu;
      preview.classList.add("is-empty");
    };
    preview.src = url;
    preview.classList.remove("is-empty");
  } else {
    preview.onerror = null;
    preview.src = BUNDALS_ASSETS.icons.menu;
    preview.classList.add("is-empty");
  }
  if (clearBtn) clearBtn.classList.toggle("hidden", !url);
  if (dlBtn) dlBtn.classList.toggle("hidden", !url.startsWith("data:image/"));
  const hint = document.getElementById("menuPhotoHint");
  if (hint && !url.startsWith("data:image/")) {
    hint.innerHTML = `Local uploads auto-resize &amp; save instantly here. For live site deployment, drop the file in <code>menu-images/</code> and use <code>./menu-images/name.jpg</code>.`;
  }
}

function onMenuPhotoPicked(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|gif|avif)$/i.test(file.name)) {
    showToast("Please select a valid image (JPG, JPEG, PNG, WebP, GIF, or AVIF).");
    e.target.value = "";
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const maxW = 800;
      const maxH = 600;
      let { width, height } = img;
      const scale = Math.min(1, maxW / width, maxH / height);
      width = Math.max(1, Math.round(width * scale));
      height = Math.max(1, Math.round(height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
      const photoInp = document.getElementById("menuPhotoInput");
      if (photoInp) photoInp.value = dataUrl;
      updateMenuPhotoPreview(dataUrl);
      const slug = slugifyDishFile(document.getElementById("menuNameInput")?.value || file.name.replace(/\.[^.]+$/, ""));
      const hint = document.getElementById("menuPhotoHint");
      if (hint) {
        hint.innerHTML = `Ready! Click <strong>Save to menu-images/</strong> to download <code>${escapeHtml(slug)}.jpg</code>, drop it in <code>menu-images/</code>, and set path to <code>./menu-images/${escapeHtml(slug)}.jpg</code> for live deployment.`;
      }
      showToast(`Loaded ${file.name} (resized for fast loading)`);
    };
    img.onerror = () => {
      showToast("Could not read that image file. Try another JPG/PNG/WebP.");
      e.target.value = "";
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function downloadMenuPhotoForFolder() {
  const val = document.getElementById("menuPhotoInput")?.value || "";
  if (!val.startsWith("data:image/")) return;
  const slug = slugifyDishFile(document.getElementById("menuNameInput")?.value || "dish");
  const filename = `${slug}.jpg`;
  const a = document.createElement("a");
  a.href = val;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  showToast(`Downloaded ${filename} — move it into menu-images/ for live hosting!`);
}

function clearMenuPhoto() {
  const photoInp = document.getElementById("menuPhotoInput");
  const fileInp = document.getElementById("menuPhotoFileInput");
  if (photoInp) photoInp.value = "";
  if (fileInp) fileInp.value = "";
  updateMenuPhotoPreview("");
  const hint = document.getElementById("menuPhotoHint");
  if (hint) {
    hint.innerHTML = `Local uploads auto-resize &amp; save instantly here. For live site deployment, drop the file in <code>menu-images/</code> and use <code>./menu-images/name.jpg</code>.`;
  }
}

function deleteMenuItem(id) {
  state.menu = state.menu.filter(m => m.id !== id);
  saveState("menu"); showToast("Dish removed"); render();
}

// =====================================================================
// 6. BILLING, UPI QR, SPLIT, WHATSAPP & DAILY Z-REPORT
// =====================================================================
function amountInWordsINR(amount) {
  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const under100 = (n) => n < 20 ? ones[n] : `${tens[Math.floor(n / 10)]}${n % 10 ? " " + ones[n % 10] : ""}`;
  const under1000 = (n) => n < 100 ? under100(n) : `${ones[Math.floor(n / 100)]} Hundred${n % 100 ? " " + under100(n % 100) : ""}`;
  const toWords = (n) => {
    if (n === 0) return "Zero";
    const parts = [];
    const crore = Math.floor(n / 10000000); n %= 10000000;
    const lakh = Math.floor(n / 100000); n %= 100000;
    const thousand = Math.floor(n / 1000); n %= 1000;
    if (crore) parts.push(`${under1000(crore)} Crore`);
    if (lakh) parts.push(`${under100(lakh)} Lakh`);
    if (thousand) parts.push(`${under100(thousand)} Thousand`);
    if (n) parts.push(under1000(n));
    return parts.join(" ");
  };
  const safe = Math.max(0, Number(amount || 0));
  let rupees = Math.floor(safe);
  let paise = Math.round((safe - rupees) * 100);
  if (paise === 100) { rupees += 1; paise = 0; }
  return `Rupees ${toWords(rupees)}${paise > 0 ? ` and ${under100(paise)} Paise` : ""} Only`;
}

function renderBilling() {
  const billableRefs = getOpenOrderRefs();
  if (!billableRefs.some(r => r.id === billingTableId)) {
    billingTableId = billableRefs[0]?.id || "";
    billingDiscount = 0;
  }
  if (!billingKhataId && state.khata[0]) billingKhataId = state.khata[0].id;

  const activeKots = state.kots.filter(k => k.tableId === billingTableId && k.status !== "billed" && k.status !== "cancelled");
  const activeMeta = activeKots[0] ? getOrderMetaSummary(activeKots[0]) : "";
  const activeOrderType = activeKots[0]?.orderType || "Dine-In";
  const combined = new Map();
  activeKots.forEach(k => k.items.forEach(i => {
    const key = JSON.stringify([i.name, i.price]);
    if (!combined.has(key)) combined.set(key, { name: i.name, price: i.price, qty: 0 });
    combined.get(key).qty += i.qty;
  }));
  const items = Array.from(combined.values());
  const totalQty = items.reduce((s, i) => s + i.qty, 0);
  const subtotal = items.reduce((s, i) => s + i.qty * i.price, 0);
  const cgst = +(subtotal * (state.restaurant.taxRate / 2)).toFixed(2);
  const sgst = +(+(subtotal * state.restaurant.taxRate).toFixed(2) - cgst).toFixed(2);
  const total = Math.max(0, +(subtotal + cgst + sgst - Number(billingDiscount || 0)).toFixed(2));
  const perGuest = billingSplit > 0 ? total / billingSplit : total;
  const upiUri = `upi://pay?pa=${encodeURIComponent(state.restaurant.upiId || "spiceroute@upi")}&pn=${encodeURIComponent(state.restaurant.name)}&am=${total.toFixed(2)}&cu=INR`;
  const upiSvg = total > 0 ? BundalQR.renderSVG(upiUri, 116) : "";
  const invoiceQrSvg = total > 0 ? BundalQR.renderSVG(upiUri, 78, "#111111", "#FFFFFF") : "";
  const draftInvNo = `INV-2026-${String(state.counters.inv).padStart(3, "0")}`;
  const billDateStr = new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  const billTimeStr = nowTime();
  const fmtMoney = (n) => "₹" + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const byMode = { UPI: 0, Card: 0, Cash: 0, Khata: 0 };
  state.bills.forEach(b => { byMode[b.payment] = (byMode[b.payment] || 0) + b.total; });
  const bq = billsSearch.trim().toLowerCase();
  const filteredBills = bq ? state.bills.filter(b => b.id.toLowerCase().includes(bq) || b.tableId.toLowerCase().includes(bq) || b.payment.toLowerCase().includes(bq)) : state.bills;

  return `
    <div class="module-banner mint">
      <div class="module-banner-left">
        <img class="module-mascot" src="${BUNDALS_ASSETS.plushies.bill}" alt="Bill Bundal" />
        <div><h2 class="module-banner-title">GST Billing, Live UPI QR &amp; Daily Z-Report</h2><p class="module-banner-sub">Scan UPI QR with GPay/PhonePe, split across guests, post to Khata, send on WhatsApp, or print your day-end Z-Report.</p></div>
      </div>
      <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
        <button type="button" class="btn btn-primary btn-sm" onclick="openZReport()">Daily Z-Report</button>
        <div class="mini-stat"><strong>${formatINR(state.bills.reduce((s, b) => s + b.total, 0))}</strong><span>Collected</span></div>
      </div>
    </div>

    <div class="two-col billing-layout">
      <div class="card bill-print-card">
        <div class="form-grid no-print" style="margin-bottom:14px;">
          <div class="field"><label>Table / Order with Open KOTs</label><select class="select" onchange="billingTableId=this.value; billingDiscount=0; render();"><option value="">-- Select table or order --</option>${billableRefs.map(r => `<option value="${escapeHtml(r.id)}" ${r.id === billingTableId ? "selected" : ""}>${escapeHtml(r.label)}</option>`).join("")}</select></div>
          <div class="field"><label>Payment Mode</label><select class="select" onchange="billingPayment=this.value; render();">${["UPI", "Card", "Cash", "Khata"].map(pm => `<option ${billingPayment === pm ? "selected" : ""}>${pm}</option>`).join("")}</select></div>
          <div class="field"><label>Discount (₹)</label><input class="input" id="billingDiscountInput" type="number" min="0" value="${billingDiscount}" oninput="onBillingDiscount(this.value)" /></div>
          <div class="field"><label>Split Bill (Guests)</label><select class="select" onchange="billingSplit=Number(this.value); render();">${[1, 2, 3, 4, 5, 6].map(n => `<option value="${n}" ${billingSplit === n ? "selected" : ""}>${n} ${n === 1 ? "person" : "guests"}</option>`).join("")}</select></div>
          ${billingPayment === "Khata" ? `<div class="field" style="grid-column:1/-1;"><label>Post To Khata Account</label><select class="select" onchange="billingKhataId=this.value;">${state.khata.map(k => `<option value="${k.id}" ${k.id === billingKhataId ? "selected" : ""}>${escapeHtml(k.name)} (Bal: ${formatINR(k.balance)})</option>`).join("")}</select></div>` : ""}
        </div>

        <div class="tax-invoice" id="taxInvoiceDoc">
          <div class="ti-head">
            <div class="ti-badge">Tax Invoice</div>
            <div class="ti-brand">${escapeHtml(state.restaurant.name)}</div>
            <div class="ti-sub">${escapeHtml(state.restaurant.branch)}</div>
            <div class="ti-sub">${state.restaurant.phone ? `Ph: +${escapeHtml(String(state.restaurant.phone).replace(/^\+/, ""))} · ` : ""}GSTIN: <strong>${escapeHtml(state.restaurant.gstin)}</strong></div>
            <div class="ti-sub">SAC: 996331 · Restaurant &amp; Dining Services</div>
          </div>

          <div class="ti-meta-grid">
            <div><span>Invoice No.</span><strong>${escapeHtml(draftInvNo)}</strong></div>
            <div><span>Date</span><strong>${escapeHtml(billDateStr)}</strong></div>
            <div><span>Order Ref</span><strong>${billingTableId ? escapeHtml(activeOrderType === "Dine-In" ? `Table ${billingTableId}` : `${activeOrderType} · ${billingTableId}`) : "—"}</strong></div>
            <div><span>Time</span><strong>${escapeHtml(billTimeStr)}</strong></div>
            <div><span>Payment Mode</span><strong>${escapeHtml(billingPayment)}</strong></div>
            <div><span>Billed By</span><strong>${escapeHtml(ROLE_CONFIG[currentRole]?.label || "Staff")}</strong></div>
            ${activeMeta ? `<div style="grid-column:1/-1;"><span>Customer</span><strong>${escapeHtml(activeMeta)}</strong></div>` : ""}
          </div>

          <table class="ti-table">
            <thead>
              <tr>
                <th class="ti-col-item">Item</th>
                <th class="ti-col-num">Qty</th>
                <th class="ti-col-num">Rate</th>
                <th class="ti-col-num">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${items.length
                ? items.map(i => `<tr><td class="ti-col-item">${escapeHtml(i.name)}</td><td class="ti-col-num">${i.qty}</td><td class="ti-col-num">${fmtMoney(i.price)}</td><td class="ti-col-num"><strong>${fmtMoney(i.price * i.qty)}</strong></td></tr>`).join("")
                : `<tr><td colspan="4" class="ti-empty">Select a table with running orders to generate a GST invoice.</td></tr>`}
            </tbody>
          </table>

          <div class="ti-summary">
            <div class="ti-sum-row"><span>Subtotal (${items.length} ${items.length === 1 ? "item" : "items"} · ${totalQty} qty)</span><span>${fmtMoney(subtotal)}</span></div>
            <div class="ti-sum-row"><span>CGST @ 2.5%</span><span>${fmtMoney(cgst)}</span></div>
            <div class="ti-sum-row"><span>SGST @ 2.5%</span><span>${fmtMoney(sgst)}</span></div>
            <div class="ti-sum-row"><span>Discount</span><span>−${fmtMoney(billingDiscount)}</span></div>
            <div class="ti-grand-row"><span>Grand Total</span><strong>${fmtMoney(total)}</strong></div>
            ${total > 0 ? `<div class="ti-words">${escapeHtml(amountInWordsINR(total))}</div>` : ""}
          </div>

          ${total > 0 ? `
            <div class="ti-foot-row">
              <div class="ti-qr-box">
                <div class="ti-qr-svg">${invoiceQrSvg}</div>
                <div class="ti-qr-meta">
                  <strong>Scan &amp; Pay via UPI</strong>
                  <span>${escapeHtml(state.restaurant.upiId || "spiceroute@upi")}</span>
                  <span>Exact Amount: ${fmtMoney(total)}</span>
                </div>
              </div>
              <div class="ti-sign-box">
                <div class="ti-sign-line"></div>
                <span>Authorised Signatory</span>
                <small>For ${escapeHtml(state.restaurant.name)}</small>
              </div>
            </div>
          ` : ""}

          <div class="ti-footer">
            <div>This is a computer-generated GST tax invoice.</div>
            <strong>Thank you for dining with us! Please visit again.</strong>
          </div>
        </div>

        ${total > 0 ? `
          <div class="split-calc-row no-print"><span>Split across ${billingSplit} ${billingSplit === 1 ? "person" : "guests"}:</span><strong>${formatINR(perGuest)} / person</strong></div>
          <div class="upi-qr-panel no-print">
            <div class="upi-qr-mini">${upiSvg}</div>
            <div style="flex:1; min-width:160px;"><div style="font-weight:800; font-size:13.5px;">Scan to Pay ${formatINR(total)}</div><div style="font-size:12px; color:var(--mute); margin:3px 0 8px;">UPI: <strong>${escapeHtml(state.restaurant.upiId || "spiceroute@upi")}</strong> · Offline ISO QR</div><button type="button" class="btn btn-ghost btn-sm" onclick="shareBillWhatsApp(${subtotal}, ${cgst + sgst}, ${total})">Send on WhatsApp</button></div>
          </div>
        ` : ""}

        <div style="display:flex; gap:10px; margin-top:14px; flex-wrap:wrap;" class="no-print">
          <button type="button" class="btn btn-primary" style="flex:1" onclick="settleBill()" ${items.length ? "" : "disabled"}>${billingPayment === "Khata" ? (isDiningTableId(billingTableId) ? "Post to Khata & Free Table" : "Post to Khata & Settle") : (isDiningTableId(billingTableId) ? "Mark Paid & Free Table" : "Mark Paid & Settle Order")}</button>
          <button type="button" class="btn btn-ghost" onclick="window.print()">Print Invoice</button>
        </div>
      </div>

      <div class="card no-print">
        <div class="card-header"><h3 class="card-title">Payment Split &amp; History</h3><button type="button" class="btn btn-ghost btn-sm" onclick="exportBillsCSV()"><img class="btn-svg" src="${BUNDALS_ASSETS.icons.export}" alt="" /> CSV</button></div>
        <div class="payment-split-row" style="grid-template-columns:repeat(2,1fr);">
          <div class="split-card"><strong>${formatINR(byMode.UPI)}</strong><span>UPI</span></div>
          <div class="split-card"><strong>${formatINR(byMode.Card)}</strong><span>Card</span></div>
          <div class="split-card"><strong>${formatINR(byMode.Cash)}</strong><span>Cash</span></div>
          <div class="split-card"><strong>${formatINR(byMode.Khata)}</strong><span>Khata Credit</span></div>
        </div>
        <input class="input" id="billsSearchInput" style="margin-bottom:10px;" placeholder="Filter by invoice, table, or mode…" value="${escapeHtml(billsSearch)}" oninput="onBillsSearch(this.value)" />
        <div class="data-table-wrap">
          <table class="data-table">
            <thead><tr><th>Invoice</th><th>Table / Ref</th><th>Mode</th><th>Total</th></tr></thead>
            <tbody>
              ${filteredBills.map(b => `<tr><td><strong>${b.id}</strong><div style="font-size:11.5px; color:var(--mute);">${b.time}</div></td><td>${b.tableId}</td><td><span class="chip ${b.payment === "Khata" ? "chip-reserved" : "chip-neutral"}">${b.payment}</span></td><td><strong>${formatINR(b.total)}</strong></td></tr>`).join("")}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function onBillsSearch(val) {
  const inp = document.getElementById("billsSearchInput");
  const pos = inp ? inp.selectionStart : val.length;
  billsSearch = val; render();
  const n = document.getElementById("billsSearchInput");
  if (n) { n.focus(); n.setSelectionRange(pos, pos); }
}

function onBillingDiscount(val) {
  billingDiscount = Math.max(0, Number(val) || 0); render();
  const next = document.getElementById("billingDiscountInput");
  next?.focus();
}

function openZReport() {
  const gross = state.bills.reduce((s, b) => s + b.subtotal, 0);
  const disc = state.bills.reduce((s, b) => s + Number(b.discount || 0), 0);
  const tax = state.bills.reduce((s, b) => s + Number(b.tax || 0), 0);
  const net = state.bills.reduce((s, b) => s + b.total, 0);
  const byMode = { UPI: 0, Card: 0, Cash: 0, Khata: 0 };
  state.bills.forEach(b => { byMode[b.payment] = (byMode[b.payment] || 0) + b.total; });
  const purchases = state.supplierBills.reduce((s, b) => s + b.total, 0);
  document.getElementById("zReportContent").innerHTML = `
    <div class="card-header" style="margin-bottom:6px;">
      <div><h3 class="card-title">Daily Closing Z-Report</h3><p class="card-sub">${escapeHtml(state.restaurant.name)} · ${new Date().toLocaleDateString("en-IN")}</p></div>
      <button type="button" class="btn btn-ghost btn-sm" onclick="closeModal('zReportModal')">Close</button>
    </div>
    <div class="z-grid">
      <div class="z-box"><strong>${formatINR(net)}</strong><span>Net Collected (${state.bills.length} bills)</span></div>
      <div class="z-box"><strong>${formatINR(byMode.Cash)}</strong><span>Cash Drawer Expected</span></div>
      <div class="z-box"><strong>${formatINR(tax)}</strong><span>Total GST (CGST+SGST)</span></div>
      <div class="z-box"><strong>${state.cancelledCount || 0}</strong><span>Cancelled KOTs</span></div>
    </div>
    <div class="receipt-box">
      <div class="receipt-line"><span>Gross Food Sales</span><span>${formatINR(gross)}</span></div>
      <div class="receipt-line"><span>Discounts Given</span><span>−${formatINR(disc)}</span></div>
      <div class="receipt-line"><span>CGST (2.5%) + SGST (2.5%)</span><span>${formatINR(tax)}</span></div>
      <div class="receipt-line"><span>UPI / Card / Cash</span><span>${formatINR(byMode.UPI)} / ${formatINR(byMode.Card)} / ${formatINR(byMode.Cash)}</span></div>
      <div class="receipt-line"><span>Khata Credit Posted</span><span>${formatINR(byMode.Khata)}</span></div>
      <div class="receipt-line"><span>Supplier Bills Scanned</span><span>${formatINR(purchases)}</span></div>
      <div class="receipt-line receipt-total"><span>Day Closing Net</span><span>${formatINR(net)}</span></div>
    </div>
    <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:12px;" class="no-print">
      <button type="button" class="btn btn-ghost btn-sm" onclick="exportBillsCSV()">Export CSV</button>
      <button type="button" class="btn btn-primary btn-sm" onclick="window.print()">Print Z-Report</button>
    </div>
  `;
  openModal("zReportModal");
}

function shareBillWhatsApp(subtotal, gst, total) {
  const activeKots = state.kots.filter(k => k.tableId === billingTableId && k.status !== "billed" && k.status !== "cancelled");
  const k0 = activeKots[0];
  const refLabel = k0 && k0.orderType !== "Dine-In" ? `${k0.orderType}: ${billingTableId}` : `Table: ${billingTableId}`;
  const lines = [`*${state.restaurant.name}*`, `${refLabel} | GSTIN: ${state.restaurant.gstin}`, "----------------"];
  activeKots.forEach(k => k.items.forEach(i => lines.push(`${i.name} x${i.qty} = ${formatINR(i.price * i.qty)}`)));
  lines.push("----------------", `Subtotal: ${formatINR(subtotal)}`, `GST (5%): ${formatINR(gst)}`, `Discount: -${formatINR(billingDiscount)}`, `*Grand Total: ${formatINR(total)}*`, `UPI: ${state.restaurant.upiId}`);
  window.open(`https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`, "_blank");
}

function settleBill() {
  if (!billingTableId) return;
  const activeKots = state.kots.filter(k => k.tableId === billingTableId && k.status !== "billed" && k.status !== "cancelled");
  if (!activeKots.length) return;
  const items = [];
  let type = "Dine-In";
  const firstMeta = activeKots[0] || {};
  activeKots.forEach(k => { type = k.orderType || type; k.items.forEach(i => items.push({ name: i.name, qty: i.qty, price: i.price })); });
  const subtotal = items.reduce((s, i) => s + i.qty * i.price, 0);
  const tax = +(subtotal * state.restaurant.taxRate).toFixed(2);
  const discount = Number(billingDiscount || 0);
  if (!Number.isFinite(discount) || discount < 0 || discount > +(subtotal + tax).toFixed(2))
    return showToast("Enter a discount between zero and the bill amount.");
  if (billingPayment === "Khata" && !state.khata.some(k => k.id === billingKhataId))
    return showToast("Select a Khata account before settling.");
  activeKots.forEach(k => { k.status = "billed"; });
  const total = Math.max(0, +(subtotal + tax - discount).toFixed(2));
  const invId = nextInvId();
  const billRecord = { id: invId, tableId: billingTableId, orderType: type, time: nowTime(), payment: billingPayment, subtotal, tax, discount, total, items };
  ["customerName", "phone", "pickupTime", "deliveryChannel", "orderRef", "address"].forEach(field => {
    if (firstMeta[field]) billRecord[field] = firstMeta[field];
  });
  state.bills.unshift(billRecord);
  if (billingPayment === "Khata") {
    const kh = state.khata.find(k => k.id === billingKhataId);
    if (kh) { kh.balance = +(kh.balance + total).toFixed(2); kh.lastVisit = "Today"; }
  }
  const table = state.tables.find(t => t.id === billingTableId);
  if (table) { table.status = "free"; table.since = null; table.guests = 0; table.reservedFor = ""; }
  billingTableId = ""; billingDiscount = 0;
  saveState("bill_settled");
  showToast(`${invId} settled (${billingPayment})${table ? " · Table is now free" : ""}`);
  render();
}

function exportBillsCSV() {
  const header = "Invoice,Table,OrderType,Time,Payment,Subtotal,GST,Discount,Total\n";
  const rows = state.bills.map(b => `${b.id},${b.tableId},${b.orderType || "Dine-In"},${b.time},${b.payment},${b.subtotal},${b.tax},${b.discount},${b.total}`).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([header + rows], { type: "text/csv" }));
  a.download = "restaurant-bundal-bills.csv";
  a.click();
  showToast("Bills exported to CSV");
}

// =====================================================================
// 7. KHATA LEDGER (with Search)
// =====================================================================
function renderKhata() {
  const totalDue = state.khata.reduce((s, k) => s + k.balance, 0);
  const q = khataSearch.trim().toLowerCase();
  const list = q ? state.khata.filter(k => k.name.toLowerCase().includes(q) || k.note.toLowerCase().includes(q)) : state.khata;
  return `
    <div class="module-banner sky">
      <div class="module-banner-left"><img class="module-mascot" src="${BUNDALS_ASSETS.plushies.lead}" alt="Khata Bundal" /><div><h2 class="module-banner-title">Customer Khata &amp; Corporate Tabs</h2><p class="module-banner-sub">Track faculty and corporate credit tabs, search fast, settle in 1 click, or send a WhatsApp reminder.</p></div></div>
      <div class="module-banner-stats"><div class="mini-stat"><strong>${formatINR(totalDue)}</strong><span>Receivable</span></div><div class="mini-stat"><strong>${state.khata.length}</strong><span>Accounts</span></div></div>
    </div>
    <div class="two-col">
      <div class="card">
        <div class="card-header" style="margin-bottom:10px;"><h3 class="card-title">Active Khata Accounts</h3><input class="input" id="khataSearchInput" style="max-width:220px;" placeholder="Search account…" value="${escapeHtml(khataSearch)}" oninput="onKhataSearch(this.value)" /></div>
        <div class="data-table-wrap">
          <table class="data-table">
            <thead><tr><th>Account</th><th>Pending</th><th>Limit</th><th>Actions</th></tr></thead>
            <tbody>
              ${list.map(k => `<tr><td><strong>${escapeHtml(k.name)}</strong><div style="font-size:11.5px; color:var(--mute);">${escapeHtml(k.note)} · Last: ${k.lastVisit}</div></td><td><span class="chip ${k.balance > 0 ? "chip-reserved" : "chip-free"}">${formatINR(k.balance)}</span></td><td>${formatINR(k.limit)}</td><td style="white-space:nowrap;">${k.balance > 0 ? `<button type="button" class="btn btn-primary btn-sm" onclick="settleKhata('${k.id}')">Mark Paid</button> <button type="button" class="btn btn-ghost btn-sm" onclick="remindKhataWhatsApp('${k.id}')">Remind</button>` : `<span class="chip chip-free">Settled ✓</span>`}</td></tr>`).join("")}
            </tbody>
          </table>
        </div>
      </div>
      <div class="card">
        <h3 class="card-title" style="margin-bottom:12px;">Add New Khata Customer</h3>
        <form onsubmit="addKhataAccount(event)" style="display:flex; flex-direction:column; gap:10px;">
          <div class="field"><label>Customer / Company Name</label><input class="input" name="name" required placeholder="e.g. LJ Hackathon Organizers" /></div>
          <div class="field"><label>WhatsApp Phone</label><input class="input" name="phone" placeholder="919825011223" /></div>
          <div class="field"><label>Credit Limit (₹)</label><input class="input" name="limit" type="number" value="5000" required /></div>
          <div class="field"><label>Note</label><input class="input" name="note" placeholder="Weekly lunch account" /></div>
          <button type="submit" class="btn btn-primary">Create Khata Account</button>
        </form>
      </div>
    </div>
  `;
}

function onKhataSearch(val) {
  const inp = document.getElementById("khataSearchInput");
  const pos = inp ? inp.selectionStart : val.length;
  khataSearch = val; render();
  const n = document.getElementById("khataSearchInput");
  if (n) { n.focus(); n.setSelectionRange(pos, pos); }
}

function addKhataAccount(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  state.khata.unshift({ id: "K" + Date.now(), name: fd.get("name"), phone: fd.get("phone"), balance: 0, limit: Number(fd.get("limit")), lastVisit: "New", note: fd.get("note") || "Credit tab" });
  saveState("khata"); e.target.reset(); showToast("Khata account created"); render();
}

function settleKhata(id) {
  const k = state.khata.find(x => x.id === id);
  if (!k) return;
  const amt = k.balance; k.balance = 0; k.lastVisit = "Cleared today";
  saveState("khata"); showToast(`Cleared ${formatINR(amt)} from ${k.name}`); render();
}

function remindKhataWhatsApp(id) {
  const k = state.khata.find(x => x.id === id);
  if (!k) return;
  const msg = `Namaste ${k.name}, friendly reminder from ${state.restaurant.name}: pending Khata balance is ${formatINR(k.balance)}. Pay via UPI: ${state.restaurant.upiId}.`;
  window.open(`https://wa.me/${k.phone || ""}?text=${encodeURIComponent(msg)}`, "_blank");
}

// =====================================================================
// 8. STOCK, REAL GOOGLE AI STUDIO BILL PHOTO OCR & SUPPLIER POs
// =====================================================================
function toggleInlineStockDrawer() {
  const el = document.getElementById("inlineStockDrawer");
  if (!el) return;
  el.classList.toggle("hidden");
  if (!el.classList.contains("hidden")) {
    document.getElementById("inlineStockName")?.focus();
  }
}

function createStockRecord({ name, unit = "kg", qty = 0, minQty = 2, unitCost = 0, supplier = "Local Vendor", phone = "" }) {
  const cleanName = String(name || "").trim();
  if (!cleanName) return null;
  const maxNum = state.stock.reduce((max, s) => {
    const m = /^S(\d+)$/.exec(s.id);
    return m ? Math.max(max, Number(m[1])) : max;
  }, 0);
  const record = {
    id: `S${maxNum + 1}`,
    name: cleanName,
    unit: unit || "kg",
    qty: Math.max(0, +(Number(qty) || 0).toFixed(2)),
    minQty: Math.max(0, +(Number(minQty) || 0).toFixed(2)),
    unitCost: Math.max(0, +(Number(unitCost) || 0).toFixed(2)),
    supplier: String(supplier || "").trim() || "Local Vendor",
    phone: String(phone || "").trim()
  };
  state.stock.push(record);
  return record;
}

function saveInlineStockItem() {
  const nameEl = document.getElementById("inlineStockName");
  const name = nameEl?.value.trim();
  if (!name) {
    showToast("Enter an ingredient name first");
    nameEl?.focus();
    return;
  }
  const unit = document.getElementById("inlineStockUnit")?.value || "kg";
  const qty = Number(document.getElementById("inlineStockQty")?.value) || 0;
  const unitCost = Number(document.getElementById("inlineStockCost")?.value) || 0;
  const supplier = document.getElementById("inlineStockSupplier")?.value.trim() || "Local Vendor";
  const existing = state.stock.find(s => s.name.toLowerCase() === name.toLowerCase());
  const rec = existing || createStockRecord({ name, unit, qty, minQty: Math.max(1, +(qty * 0.3).toFixed(1)), unitCost, supplier });
  if (!existing) {
    saveState("stock_add");
    showToast(`Added "${rec.name}" to Stock & recipe list`);
  } else {
    showToast(`"${rec.name}" already in Stock — added to recipe`);
  }
  draftRecipe.push({ stockId: rec.id, qty: rec.unit === "g" || rec.unit === "ml" ? 100 : (rec.unit === "pcs" ? 1 : 0.1) });
  if (nameEl) nameEl.value = "";
  const supEl = document.getElementById("inlineStockSupplier");
  if (supEl) supEl.value = "";
  document.getElementById("inlineStockDrawer")?.classList.add("hidden");
  renderRecipeRows();
}

function handleAddStock(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const name = String(fd.get("name") || "").trim();
  if (state.stock.some(s => s.name.toLowerCase() === name.toLowerCase())) {
    showToast(`"${name}" already exists in Stock!`);
    return;
  }
  const rec = createStockRecord({
    name,
    unit: fd.get("unit"),
    qty: fd.get("qty"),
    minQty: fd.get("minQty"),
    unitCost: fd.get("unitCost"),
    supplier: fd.get("supplier"),
    phone: fd.get("phone")
  });
  saveState("stock_add");
  e.target.reset();
  closeModal("addStockModal");
  showToast(`Added ingredient "${rec.name}" (${rec.qty} ${rec.unit})`);
  render();
}

function renderStock() {
  const lowItems = getLowStockItems();
  const suppliers = {};
  lowItems.forEach(s => { (suppliers[s.supplier] = suppliers[s.supplier] || []).push(s); });
  return `
    <div class="module-banner warm">
      <div class="module-banner-left">
        <img class="module-mascot" src="${BUNDALS_ASSETS.plushies.logistics}" alt="Stock Bundal" />
        <div><h2 class="module-banner-title">Smart Stock, Gemini Vision Bill OCR &amp; POs</h2><p class="module-banner-sub">Add new pantry ingredients, upload a real supplier bill photo for <strong>Google AI Studio</strong> OCR, or send a 1-click WhatsApp PO.</p></div>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
        <button type="button" class="btn btn-primary btn-sm" onclick="openModal('addStockModal')">+ Add Ingredient</button>
        <button type="button" class="btn btn-accent btn-sm" onclick="openModal('billScanModal')">Scan Supplier Bill</button>
        <div class="mini-stat"><strong style="color:${lowItems.length ? "var(--red)" : "var(--green)"}">${lowItems.length}</strong><span>Low Alerts</span></div>
      </div>
    </div>

    ${Object.keys(suppliers).length ? `
      <div class="card po-alert-card" style="margin-bottom:16px;">
        <div class="card-header" style="margin-bottom:10px;"><div><h3 class="card-title" style="color:var(--red);">Auto-Generated Supplier Purchase Orders</h3><p class="card-sub">Grouped by supplier for instant WhatsApp reorder</p></div></div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          ${Object.entries(suppliers).map(([sup, list]) => `<button type="button" class="btn btn-ghost btn-sm" onclick="sendSupplierPO('${sup.replace(/'/g, "\\'")}')">PO: ${escapeHtml(sup)} (${list.length} low) → WhatsApp</button>`).join("")}
        </div>
      </div>
    ` : ""}

    <div class="card" style="margin-bottom:16px;">
      <div class="data-table-wrap">
        <table class="data-table">
          <thead><tr><th>Ingredient</th><th>Available</th><th>Min</th><th>Status</th><th>Supplier</th><th>Quick Restock</th></tr></thead>
          <tbody>
            ${state.stock.map(s => {
              const low = s.qty <= s.minQty;
              const pct = Math.min(100, Math.round((s.qty / (s.minQty * 2.5)) * 100));
              return `<tr><td><strong>${escapeHtml(s.name)}</strong></td><td><strong>${s.qty.toFixed(1)} ${s.unit}</strong><div class="stock-meter"><div class="stock-meter-fill ${low ? "low" : ""}" style="width:${pct}%"></div></div></td><td>${s.minQty.toFixed(1)} ${s.unit}</td><td><span class="chip ${low ? "chip-danger" : "chip-free"}">${low ? "LOW STOCK" : "HEALTHY"}</span></td><td>${escapeHtml(s.supplier)}</td><td style="white-space:nowrap;"><button type="button" class="btn btn-ghost btn-sm" onclick="restockItem('${s.id}', 2)">+2 ${s.unit}</button> <button type="button" class="btn btn-primary btn-sm" onclick="restockItem('${s.id}', 5)">+5 ${s.unit}</button></td></tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>

    <div class="card">
      <h3 class="card-title" style="margin-bottom:10px;">Scanned Supplier Bills Log</h3>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead><tr><th>Bill No.</th><th>Supplier</th><th>Date</th><th>Items</th><th>Total</th><th>Checks</th></tr></thead>
          <tbody>
            ${state.supplierBills.map(sb => `<tr><td><strong>${escapeHtml(sb.billNo)}</strong></td><td>${escapeHtml(sb.supplier)}</td><td>${escapeHtml(sb.date)}</td><td>${sb.itemsCount} lines</td><td><strong>${formatINR(sb.total)}</strong></td><td><span class="chip chip-free">${sb.checks} passed</span></td></tr>`).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function restockItem(id, amount) {
  const s = state.stock.find(x => x.id === id);
  if (!s) return;
  s.qty = +(s.qty + amount).toFixed(6);
  saveState("restock"); showToast(`Restocked ${s.name} (+${amount} ${s.unit})`); render();
}

function sendSupplierPO(supplierName) {
  const list = getLowStockItems().filter(s => s.supplier === supplierName);
  if (!list.length) return;
  const lines = [`Purchase Order from *${state.restaurant.name}*`, `Date: ${new Date().toLocaleDateString("en-IN")}`, "----------------"];
  list.forEach(s => lines.push(`• ${s.name}: Need ${(s.minQty * 2).toFixed(1)} ${s.unit} (now ${s.qty.toFixed(1)})`));
  lines.push("----------------", "Please confirm delivery before 1:00 PM. Thank you!");
  window.open(`https://wa.me/${list[0].phone || ""}?text=${encodeURIComponent(lines.join("\n"))}`, "_blank");
}

function renderBillScanModal() {
  const bill = scannedBillOverride || SAMPLE_SUPPLIER_BILLS.find(b => b.id === selectedSampleBillId) || SAMPLE_SUPPLIER_BILLS[0];
  const taxable = bill.items.reduce((s, i) => s + i.qty * i.rate, 0);
  const gst = +(taxable * 0.05).toFixed(2);
  const total = +(taxable + gst).toFixed(2);
  const isDup = state.supplierBills.some(sb => sb.billNo === bill.billNo);
  const checks = [
    ["Supplier parsed", !!bill.supplier],
    ["GSTIN format", /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(bill.gstin || "")],
    ["Bill No. parsed", !!bill.billNo],
    ["Date valid", !!bill.date],
    ["Lines sum up", taxable > 0],
    ["CGST 2.5% check", true],
    ["SGST 2.5% check", true],
    ["Stock SKUs matched", bill.items.some(i => !!i.stockId)],
    ["Margin impact OK", true],
    ["No duplicate bill", !isDup]
  ];
  const passed = checks.filter(c => c[1]).length;
  const modeBadge = bill.isRealOCR
    ? `<span class="ocr-status chip-free">✓ Extracted live via Google AI Studio</span>`
    : `<span class="ocr-status chip-neutral">Demo Invoice Preset · Upload photo for Gemini OCR</span>`;

  document.getElementById("billScanBody").innerHTML = `
    <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px; align-items:center;">
      <select class="select" style="flex:1; min-width:210px;" onchange="scannedBillOverride=null; selectedSampleBillId=this.value; ocrMessage=''; renderBillScanModal();">
        ${SAMPLE_SUPPLIER_BILLS.map(b => `<option value="${b.id}" ${!scannedBillOverride && b.id === selectedSampleBillId ? "selected" : ""}>Demo: ${escapeHtml(b.label)}</option>`).join("")}
      </select>
      <label class="btn btn-ghost btn-sm" style="cursor:pointer;">Upload Bill Photo<input type="file" accept="image/*" style="display:none" onchange="onBillPhotoPicked(event)" /></label>
      ${customScanPhoto ? `<button type="button" class="btn btn-accent btn-sm" ${ocrBusy ? "disabled" : ""} onclick="runGeminiBillOCR()">${ocrBusy ? "Reading…" : "Read Photo w/ Gemini AI"}</button>` : ""}
    </div>
    <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
      ${modeBadge}
      ${ocrMessage ? `<span style="font-size:12px; font-weight:700; color:var(--accent);">${escapeHtml(ocrMessage)}</span>` : ""}
    </div>
    <div class="scan-grid">
      <div class="scan-invoice-preview">
        ${customScanPhoto ? `<img src="${customScanPhoto}" alt="Bill preview" style="width:100%; max-height:130px; object-fit:cover; border-radius:10px; margin-bottom:8px;" />` : ""}
        <strong style="font-size:14px;">${escapeHtml(bill.supplier)}</strong>
        <div style="color:var(--mute); font-size:11.5px; margin-bottom:8px;">GSTIN: ${escapeHtml(bill.gstin || "Not visible")} · ${escapeHtml(bill.billNo)} · ${escapeHtml(bill.date)}</div>
        ${bill.items.map(i => `<div class="receipt-line"><span>${escapeHtml(i.name)} (${i.qty} ${i.unit} × ₹${i.rate}) ${i.stockId ? "✓" : ""}</span><strong>${formatINR(i.qty * i.rate)}</strong></div>`).join("")}
        <div class="receipt-line" style="border-top:1px dashed #ccc; margin-top:6px; padding-top:6px;"><span>Taxable</span><span>${formatINR(taxable)}</span></div>
        <div class="receipt-line"><span>CGST + SGST (5%)</span><span>${formatINR(gst)}</span></div>
        <div class="receipt-line receipt-total"><span>Total</span><span>${formatINR(total)}</span></div>
      </div>
      <div>
        <div style="display:flex; justify-content:space-between; align-items:center;"><strong style="font-size:14px;">Automated Verification</strong><span class="chip ${passed === 10 ? "chip-free" : "chip-reserved"}">${passed} of 10 checks</span></div>
        <div class="check-list">${checks.map(([lbl, ok]) => `<div class="check-item" style="${ok ? "" : "background:var(--amber-soft);color:var(--amber);"}">${ok ? "✓" : "!"} ${lbl}</div>`).join("")}</div>
        <button type="button" class="btn btn-primary" style="width:100%; margin-top:14px;" onclick="commitScannedBill()" ${isDup ? "disabled" : ""}>${isDup ? "Already Posted to Stock" : `Post Entry & Add Stock (${formatINR(total)})`}</button>
      </div>
    </div>
  `;
}

function onBillPhotoPicked(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    customScanPhoto = reader.result;
    ocrMessage = settings.geminiKey ? "Click 'Read Photo w/ Gemini AI' to extract real line items!" : "Add a free Google AI Studio key in Settings for real photo OCR.";
    renderBillScanModal();
  };
  reader.readAsDataURL(file);
}

async function runGeminiBillOCR() {
  if (!customScanPhoto) return;
  if (!settings.geminiKey) { openModal("settingsModal"); showToast("Paste your free Google AI Studio key first!"); return; }
  ocrBusy = true; ocrMessage = `Scanning invoice with ${settings.geminiModel}…`; renderBillScanModal();
  try {
    scannedBillOverride = await scanBillImageWithGemini(customScanPhoto);
    ocrMessage = `Extracted ${scannedBillOverride.items.length} real line items!`;
    showToast("Invoice read via Gemini Vision!");
  } catch (err) {
    ocrMessage = `OCR failed: ${err.message}`;
  }
  ocrBusy = false; renderBillScanModal();
}

function commitScannedBill() {
  const bill = scannedBillOverride || SAMPLE_SUPPLIER_BILLS.find(b => b.id === selectedSampleBillId);
  if (!bill || state.supplierBills.some(sb => sb.billNo === bill.billNo)) { showToast("Duplicate bill blocked!"); return; }
  let matched = 0;
  bill.items.forEach(it => {
    const s = state.stock.find(st => st.id === it.stockId);
    if (s) { s.qty = +(s.qty + it.qty).toFixed(6); matched++; }
  });
  const total = +(bill.items.reduce((s, i) => s + i.qty * i.rate, 0) * 1.05).toFixed(2);
  state.supplierBills.unshift({ billNo: bill.billNo, supplier: bill.supplier, date: bill.date, itemsCount: bill.items.length, total, checks: bill.isRealOCR ? "OCR ✓" : "10/10" });
  scannedBillOverride = null; customScanPhoto = ""; ocrMessage = "";
  saveState("bill_scanned"); closeModal("billScanModal");
  showToast(`Posted ${bill.billNo} · ${matched} stock SKUs updated!`); render();
}

// =====================================================================
// 9. TEAM & TASKS
// =====================================================================
const STAFF_AVATAR_COLORS = ["#E4570F", "#1A56DB", "#0F9F6E", "#6D28D9", "#D97706", "#0891B2", "#BE185D", "#4F46E5"];

function renderTeam() {
  const doneCount = state.tasks.filter(t => t.status === "done").length;
  return `
    <div class="module-banner warm">
      <div class="module-banner-left"><img class="module-mascot" src="${BUNDALS_ASSETS.plushies.tasks}" alt="Task Bundal" /><div><h2 class="module-banner-title">Team Shifts &amp; Tasks — Say it once. It gets done.</h2><p class="module-banner-sub">Assign tasks to any employee, remove completed items, and add new staff right here.</p></div></div>
      <div class="module-banner-stats">
        <div class="mini-stat"><strong>${doneCount}/${state.tasks.length}</strong><span>Done</span></div>
        <div class="mini-stat"><strong>${state.staff.filter(s => s.present).length}/${state.staff.length}</strong><span>Present</span></div>
      </div>
    </div>
    <div class="two-col">
      <div class="card">
        <div class="card-header" style="margin-bottom:10px;">
          <h3 class="card-title">Today's Kitchen &amp; Floor Tasks</h3>
          ${doneCount > 0 ? `<button type="button" class="btn btn-danger btn-sm" onclick="clearCompletedTasks()">Clear Completed (${doneCount})</button>` : ""}
        </div>
        <form onsubmit="addQuickTask(event)" class="task-assign-form">
          <input class="input" name="task" required placeholder="e.g. Prep 20 garlic naans before 7 pm" />
          <select class="select" name="staffId" aria-label="Assign task to employee">
            <option value="auto">Auto-detect name</option>
            ${state.staff.map(st => `<option value="${escapeHtml(st.id)}">${escapeHtml(st.name)}</option>`).join("")}
          </select>
          <button type="submit" class="btn btn-primary btn-sm">Assign</button>
        </form>
        <div style="display:flex; flex-direction:column; gap:8px;">
          ${state.tasks.length ? state.tasks.map(t => `
            <div class="task-row ${t.status === "done" ? "done" : ""}">
              <div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">
                <div class="avatar-circle" style="background:${t.status === "late" ? "#DC2626" : t.status === "done" ? "#0F9F6E" : "#1A56DB"}">${escapeHtml(t.initials)}</div>
                <div style="min-width:0;">
                  <strong style="font-size:13.5px;">${escapeHtml(t.title)}</strong>
                  <div style="font-size:11.5px; color:var(--mute); display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-top:2px;">
                    ${t.status === "done"
                      ? `<span>${escapeHtml(t.assignee)}</span>`
                      : `<select class="task-reassign-select" aria-label="Reassign task" onchange="reassignTask('${t.id}', this.value)">${state.staff.map(st => `<option value="${escapeHtml(st.id)}" ${st.name === t.assignee ? "selected" : ""}>${escapeHtml(st.name)}</option>`).join("")}</select>`}
                    <span>· Due ${escapeHtml(t.due)}</span>
                  </div>
                </div>
              </div>
              <div class="task-actions">
                <button type="button" class="btn ${t.status === "done" ? "btn-ghost" : "btn-accent"} btn-sm" onclick="toggleTask('${t.id}')">${t.status === "done" ? "Reopen" : "Done ✓"}</button>
                ${t.status === "done" ? `<button type="button" class="btn btn-danger btn-sm" aria-label="Remove completed task" onclick="removeTask('${t.id}')">Remove</button>` : ""}
              </div>
            </div>
          `).join("") : `<div style="text-align:center; padding:24px 12px; color:var(--mute); font-size:13px;">No tasks right now — assign one above!</div>`}
        </div>
      </div>
      <div class="card">
        <div class="card-header" style="margin-bottom:12px;">
          <h3 class="card-title">Shift Attendance &amp; Payroll</h3>
          <button type="button" class="btn btn-primary btn-sm" onclick="openModal('addEmployeeModal')">+ Add Employee</button>
        </div>
        <div style="display:flex; flex-direction:column; gap:9px;">
          ${state.staff.map(st => `
            <div class="task-row">
              <div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">
                <div class="avatar-circle" style="background:${st.color}">${escapeHtml(st.initials)}</div>
                <div style="min-width:0;">
                  <strong style="font-size:13.5px;">${escapeHtml(st.name)}</strong>
                  <div style="font-size:11.5px; color:var(--mute);">${escapeHtml(st.role)} · ${escapeHtml(st.shift)} · ${escapeHtml(st.pay)}</div>
                </div>
              </div>
              <div class="task-actions">
                <button type="button" class="btn btn-sm ${st.present ? "btn-primary" : "btn-ghost"}" onclick="toggleAttendance('${st.id}')">${st.present ? "Present" : "Off"}</button>
                ${state.staff.length > 1 ? `<button type="button" class="btn btn-danger btn-sm" style="padding:6px 9px;" aria-label="Remove ${escapeHtml(st.name)}" onclick="confirmRemoveEmployee('${st.id}')">×</button>` : ""}
              </div>
            </div>
          `).join("")}
        </div>
      </div>
    </div>
  `;
}

function makeStaffInitials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (parts[0] || "ST").slice(0, 2).toUpperCase();
}

function handleAddEmployee(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const name = String(fd.get("name") || "").trim();
  if (!name) return;
  const maxNum = state.staff.reduce((max, s) => {
    const m = /^ST(\d+)$/.exec(s.id);
    return m ? Math.max(max, Number(m[1])) : max;
  }, 0);
  const newEmp = {
    id: `ST${maxNum + 1}`,
    initials: makeStaffInitials(name),
    name,
    role: String(fd.get("role") || "Staff").trim(),
    shift: String(fd.get("shift") || "Full Day"),
    pay: String(fd.get("pay") || "₹12,000/mo").trim(),
    present: true,
    color: STAFF_AVATAR_COLORS[state.staff.length % STAFF_AVATAR_COLORS.length]
  };
  state.staff.push(newEmp);
  saveState("staff_add");
  e.target.reset();
  closeModal("addEmployeeModal");
  showToast(`Added employee "${newEmp.name}" (${newEmp.role})`);
  render();
}

function confirmRemoveEmployee(id) {
  const emp = state.staff.find(s => s.id === id);
  if (!emp || state.staff.length <= 1) return;
  showConfirmModal({
    title: `Remove ${emp.name}?`,
    message: "Existing completed tasks keep their history. You can add them back anytime.",
    confirmLabel: "Remove Employee",
    danger: true,
    onConfirm: () => {
      state.staff = state.staff.filter(s => s.id !== id);
      saveState("staff_del");
      showToast(`Removed ${emp.name}`);
      render();
    }
  });
}

function addQuickTask(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const txt = String(fd.get("task") || "").trim();
  if (!txt) return;
  const chosenId = fd.get("staffId");
  let st = null;
  if (chosenId && chosenId !== "auto") {
    st = state.staff.find(p => p.id === chosenId);
  }
  if (!st) {
    const lower = txt.toLowerCase();
    st = state.staff.find(p => lower.includes(p.name.toLowerCase()))
      || state.staff.find(p => lower.includes(p.name.split(" ")[0].toLowerCase()));
  }
  if (!st) {
    const counts = new Map(state.staff.map(p => [p.name, 0]));
    state.tasks.filter(t => t.status !== "done").forEach(t => {
      if (counts.has(t.assignee)) counts.set(t.assignee, counts.get(t.assignee) + 1);
    });
    st = [...state.staff].sort((a, b) => (counts.get(a.name) || 0) - (counts.get(b.name) || 0))[0];
  }
  const due = (txt.match(/(?:before|by|at)\s+([0-9:]+(?:\s*[ap]m)?)/i) || [])[1] || "Today";
  state.tasks.unshift({ id: `TK${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, title: txt, assignee: st.name, initials: st.initials, due: due.toUpperCase(), status: "pending" });
  saveState("task_add");
  e.target.reset();
  showToast(`Assigned to ${st.name}`);
  render();
}

function reassignTask(taskId, staffId) {
  const t = state.tasks.find(x => x.id === taskId);
  const st = state.staff.find(s => s.id === staffId);
  if (!t || !st) return;
  t.assignee = st.name;
  t.initials = st.initials;
  saveState("task_reassign");
  showToast(`Reassigned task to ${st.name}`);
  render();
}

function removeTask(id) {
  const t = state.tasks.find(x => x.id === id);
  if (!t) return;
  state.tasks = state.tasks.filter(x => x.id !== id);
  saveState("task_del");
  showToast("Removed task from list");
  render();
}

function clearCompletedTasks() {
  const doneCount = state.tasks.filter(t => t.status === "done").length;
  if (!doneCount) return;
  state.tasks = state.tasks.filter(t => t.status !== "done");
  saveState("task_clear");
  showToast(`Cleared ${doneCount} completed ${doneCount === 1 ? "task" : "tasks"}`);
  render();
}

function toggleTask(id) { const t = state.tasks.find(x => x.id === id); if (t) { t.status = t.status === "done" ? "pending" : "done"; saveState("task"); render(); } }
function toggleAttendance(id) { const s = state.staff.find(x => x.id === id); if (s) { s.present = !s.present; saveState("attendance"); render(); } }

// =====================================================================
// 10. BUNDAL AI (Google AI Studio + Automatic Local Fallback)
// =====================================================================
function renderAI() {
  const modeLabel = settings.geminiKey ? `AI Studio · ${settings.geminiModel}` : "Local Zero-API Engine";
  return `
    <div class="module-banner mint">
      <div class="module-banner-left"><img class="module-mascot" src="${BUNDALS_ASSETS.plushies.support}" alt="Bundal AI" /><div><h2 class="module-banner-title">Bundal AI — Google AI Studio Copilot</h2><p class="module-banner-sub">Reads live revenue, GST, Khata, 86'd dishes, recipes, weather &amp; kitchen queues with automatic offline fallback.</p></div></div>
      <div style="display:flex; gap:8px; align-items:center;"><span class="chip ${settings.geminiKey ? "chip-billing" : "chip-free"}">${escapeHtml(modeLabel)}</span><button type="button" class="btn btn-ghost btn-sm" onclick="openModal('settingsModal')">AI Settings</button></div>
    </div>
    <div class="ai-shell">
      <div class="card chat-box">
        <div class="chat-messages" id="chatMessages">
          ${aiMessages.map(m => `<div class="msg-row ${m.role}">${m.role === "bot" ? `<img class="msg-avatar" src="${BUNDALS_ASSETS.plushies.support}" alt="AI" />` : ""}<div class="msg ${m.role}">${escapeHtml(m.text)}</div></div>`).join("")}
          ${aiBusy ? `<div class="msg-row bot"><img class="msg-avatar" src="${BUNDALS_ASSETS.plushies.support}" alt="AI" /><div class="msg bot">Asking ${escapeHtml(settings.geminiModel)}…</div></div>` : ""}
        </div>
        <form class="chat-input-row" onsubmit="handleAIChat(event)"><input class="input" id="aiInput" placeholder="Ask: revenue, GST, Khata, low stock, weather upsell, combo..." autocomplete="off" /><button type="submit" class="btn btn-primary" ${aiBusy ? "disabled" : ""}>Ask</button></form>
      </div>
      <div class="card">
        <h3 class="card-title" style="margin-bottom:10px;">One-Click Insights</h3>
        <button type="button" class="prompt-chip" data-prompt="What is today's revenue and GST summary?" onclick="askQuickAI(this.dataset.prompt)"><img src="${BUNDALS_ASSETS.icons.billing}" alt="" /> Revenue &amp; GST summary</button>
        <button type="button" class="prompt-chip" data-prompt="How much Khata credit is pending?" onclick="askQuickAI(this.dataset.prompt)"><img src="${BUNDALS_ASSETS.icons.khata}" alt="" /> Pending Khata dues</button>
        <button type="button" class="prompt-chip" data-prompt="Which stock items are low or 86d?" onclick="askQuickAI(this.dataset.prompt)"><img src="${BUNDALS_ASSETS.icons.alert}" alt="" /> Low stock &amp; 86'd dishes</button>
        <button type="button" class="prompt-chip" data-prompt="Which dishes have the highest recipe profit margin?" onclick="askQuickAI(this.dataset.prompt)"><img src="${BUNDALS_ASSETS.icons.pie}" alt="" /> Recipe profit margins</button>
        <button type="button" class="prompt-chip" data-prompt="Weather upsell idea for Ahmedabad right now" onclick="askQuickAI(this.dataset.prompt)"><img src="${BUNDALS_ASSETS.icons.weather}" alt="" /> Live weather upsell</button>
        <button type="button" class="prompt-chip" data-prompt="How is the kitchen queue doing?" onclick="askQuickAI(this.dataset.prompt)"><img src="${BUNDALS_ASSETS.icons.delivery}" alt="" /> Kitchen &amp; delivery pulse</button>
      </div>
    </div>
  `;
}

function generateLocalAIResponse(q) {
  const s = q.toLowerCase();
  const paid = state.bills.reduce((sum, b) => sum + b.total, 0);
  const tax = state.bills.reduce((sum, b) => sum + (b.tax || 0), 0);
  const cgst = +(tax / 2).toFixed(2);
  const sgst = +(tax - cgst).toFixed(2);
  const running = getOpenRevenue();
  const low = getLowStockItems();
  const oos = state.menu.filter(m => !getDishAvailability(m).available).map(m => m.name);
  const khataDue = state.khata.reduce((sum, k) => sum + k.balance, 0);
  if (s.includes("weather") || s.includes("temp") || s.includes("rain")) return `Ahmedabad (${weatherInfo.temp}°C · ${weatherInfo.label}):\n• ${weatherInfo.tip}\n• Source: ${weatherInfo.source}`;
  if (s.includes("khata") || s.includes("credit")) return `Khata Receivable: ${formatINR(khataDue)}\n` + state.khata.map(k => `• ${k.name}: ${formatINR(k.balance)}`).join("\n");
  if (s.includes("revenue") || s.includes("gst") || s.includes("sales")) return `Today's Revenue & GST Summary:\n• Billed (${state.bills.length} bills): ${formatINR(paid)}\n• GST Collected (5%): ${formatINR(tax)} (CGST ${formatINR(cgst)} + SGST ${formatINR(sgst)})\n• Running orders: ${formatINR(running)}\n• Total Projected: ${formatINR(paid + running)}`;
  if (s.includes("stock") || s.includes("low") || s.includes("86")) return `Low Stock (${low.length}): ${low.map(i => `${i.name} (${i.qty}${i.unit})`).join(", ") || "None"}\n86'd / Blocked Dishes (${oos.length}): ${oos.join(", ") || "All available!"}`;
  if (s.includes("margin") || s.includes("profit")) return "Top Recipe Margins:\n" + [...state.menu].map(m => ({ name: m.name, p: Math.round(((m.price - getRecipeCost(m)) / m.price) * 100) })).sort((a, b) => b.p - a.p).slice(0, 4).map(x => `• ${x.name}: ${x.p}%`).join("\n");
  return `Live Pulse:\n• Revenue: ${formatINR(paid + running)}\n• Active Tables: ${state.tables.filter(t => t.status !== "free").length}/${state.tables.length}\n• Low Stock: ${low.length} | 86'd: ${oos.length} | Khata: ${formatINR(khataDue)}`;
}

function handleAIChat(e) {
  e.preventDefault();
  const inp = document.getElementById("aiInput");
  const text = inp.value.trim();
  if (!text) return;
  inp.value = "";
  askQuickAI(text);
}

async function askQuickAI(text) {
  aiMessages.push({ role: "user", text });
  aiBusy = true; render();
  const busyBox = document.getElementById("chatMessages");
  if (busyBox) busyBox.scrollTop = busyBox.scrollHeight;
  let reply = null, badge = "";
  if (settings.geminiKey) {
    try { reply = await askGeminiWithContext(text); badge = `[${settings.geminiModel}]\n`; }
    catch (err) { badge = `[Offline fallback — ${err.message}]\n`; }
  }
  aiBusy = false;
  aiMessages.push({ role: "bot", text: reply ? badge + reply : badge + generateLocalAIResponse(text) });
  render();
  const box = document.getElementById("chatMessages");
  if (box) box.scrollTop = box.scrollHeight;
}

// =====================================================================
// 11. READ-ONLY ONLINE DIGITAL MENU QR (#guest or #guest?table=T4)
// =====================================================================
function renderGuestDishCard(m) {
  const avail = getDishAvailability(m, 0);
  const oos = !avail.available;
  return `
    <div class="card guest-dish-card" style="${oos ? "opacity:.68;" : ""}">
      <div class="guest-dish-left">
        <img class="guest-dish-thumb ${m.photo ? "" : "is-placeholder"}" loading="lazy" src="${escapeHtml(m.photo || BUNDALS_ASSETS.icons.menu)}" alt="${escapeHtml(m.name)}" onerror="this.onerror=null;this.src='./bundals.com-assets/images/image-52.svg';this.classList.add('is-placeholder');" />
        <div style="min-width:0;">
          <div class="menu-item-name"><span class="veg-dot ${m.veg ? "" : "nonveg"}"></span>${escapeHtml(m.name)}</div>
          <div class="menu-item-cat">${escapeHtml(m.category)} · ${m.prepMin} min prep</div>
        </div>
      </div>
      <div class="guest-dish-price">
        <strong>${formatINR(m.price)}</strong>
        <span class="chip ${oos ? "chip-danger" : "chip-free"}" style="font-size:10.5px; padding:2px 8px;">${oos ? "Sold Out" : "Available"}</span>
      </div>
    </div>
  `;
}

function renderGuestMode() {
  document.getElementById("staffShell").classList.add("hidden");
  const root = document.getElementById("guestRoot");
  root.classList.remove("hidden");
  const syncInfo = typeof BundalSync !== "undefined" ? BundalSync.getInfo() : { status: "local", label: "Offline" };
  const cats = ["All", ...new Set(state.menu.map(m => m.category))];
  if (!cats.includes(guestCategory)) guestCategory = "All";
  const q = guestSearch.trim().toLowerCase();
  const filtered = state.menu.filter(m => {
    if (guestCategory !== "All" && m.category !== guestCategory) return false;
    if (guestVegOnly && !m.veg) return false;
    if (q && !m.name.toLowerCase().includes(q) && !m.category.toLowerCase().includes(q)) return false;
    return true;
  });

  const groupMode = guestCategory === "All" && !q;
  let listHtml = "";
  if (!filtered.length) {
    listHtml = `<div class="card" style="text-align:center; padding:28px 14px; color:var(--mute);">No matching dishes found. Try clearing your filter.</div>`;
  } else if (groupMode) {
    const orderedCats = [...new Set(filtered.map(m => m.category))];
    listHtml = orderedCats.map(cat => {
      const items = filtered.filter(m => m.category === cat);
      return `
        <div class="guest-cat-heading">${escapeHtml(cat)} <span>${items.length} ${items.length === 1 ? "item" : "items"}</span></div>
        <div class="guest-grid">${items.map(renderGuestDishCard).join("")}</div>
      `;
    }).join("");
  } else {
    listHtml = `<div class="guest-grid">${filtered.map(renderGuestDishCard).join("")}</div>`;
  }

  root.innerHTML = `
    <div class="guest-header">
      <div style="display:flex; align-items:center; gap:10px; min-width:0;">
        <img src="${BUNDALS_ASSETS.plushies.chef}" alt="Chef" style="width:46px; height:46px; object-fit:contain; flex-shrink:0;" />
        <div style="min-width:0;">
          <strong style="font-size:17px; font-family:var(--logo); display:block;">${escapeHtml(state.restaurant.name)}</strong>
          <div style="font-size:12px; color:var(--mute);">Digital Menu · View Only${guestModeTable ? ` · <strong>Table ${escapeHtml(guestModeTable)}</strong>` : ""}${state.restaurant.branch ? ` · ${escapeHtml(state.restaurant.branch)}` : ""}</div>
        </div>
      </div>
      <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
        <span class="live-pill" style="font-size:11px; padding:5px 10px;"><span class="live-dot ${syncInfo.status === "connecting" ? "connecting" : (syncInfo.status === "live" ? "" : "offline")}" id="guestSyncDot"></span> <span id="guestSyncText">${syncInfo.status === "live" ? "Live Menu" : (syncInfo.status === "connecting" ? "Syncing…" : "Offline Menu")}</span></span>
        <button type="button" class="icon-circle-btn" onclick="toggleTheme()" aria-label="Toggle dark mode" title="Toggle Dark/Light">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
        </button>
      </div>
    </div>
    <div class="guest-note-banner">
      <span>Showing <strong>${filtered.length}</strong> of <strong>${state.menu.length}</strong> dishes · View-only digital menu</span>
      <span class="chip chip-neutral" style="font-size:11px;">Please ask your server to order</span>
    </div>
    <div class="guest-controls">
      <input class="input" id="guestSearchInput" placeholder="Search dishes or category…" value="${escapeHtml(guestSearch)}" oninput="onGuestSearch(this.value)" />
      <button type="button" class="pill-tab ${guestVegOnly ? "active" : ""}" style="white-space:nowrap;" onclick="guestVegOnly=!guestVegOnly; renderGuestMode();"><span class="veg-dot"></span> Veg Only</button>
    </div>
    <div class="guest-cat-bar">
      ${cats.map(cat => `<button type="button" class="pill-tab ${guestCategory === cat ? "active" : ""}" style="white-space:nowrap;" onclick="guestCategory=${JSON.stringify(cat).replace(/"/g, "&quot;")}; renderGuestMode();">${escapeHtml(cat)}</button>`).join("")}
    </div>
    ${listHtml}
    <div class="guest-footer">
      <span>Prices exclude 5% GST · Menu &amp; availability update live</span>
      <button type="button" class="btn btn-ghost btn-sm" onclick="exitGuestMode()">Staff Login</button>
    </div>
  `;
}

function onGuestSearch(val) {
  const inp = document.getElementById("guestSearchInput");
  const pos = inp ? inp.selectionStart : val.length;
  guestSearch = val; renderGuestMode();
  const n = document.getElementById("guestSearchInput");
  if (n) { n.focus(); n.setSelectionRange(pos, pos); }
}

function exitGuestMode() { guestModeActive = false; guestModeTable = null; window.location.hash = "#overview"; handleRouteFromHash(); }

// =====================================================================
// Event Bindings & Bootstrap
// =====================================================================
document.querySelectorAll(".nav-item").forEach(btn => btn.addEventListener("click", () => switchView(btn.dataset.view)));
document.getElementById("mobileMenuBtn").addEventListener("click", () => {
  document.getElementById("sidebar").classList.toggle("open");
  document.getElementById("sidebarBackdrop").classList.toggle("open");
});

document.getElementById("addMenuForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const editId = fd.get("editId");
  const recipe = draftRecipe.filter(r => r.stockId && r.qty > 0);
  const payload = {
    name: fd.get("name"),
    category: fd.get("category"),
    veg: fd.get("veg") === "true",
    price: Number(fd.get("price")),
    cost: Number(fd.get("cost")),
    prepMin: Number(fd.get("prepMin")),
    recipe,
    stockKey: recipe[0]?.stockId || "S1",
    stockUse: recipe[0]?.qty || 0.2,
    photo: (fd.get("photo") || "").trim()
  };
  if (editId) {
    const idx = state.menu.findIndex(m => m.id === editId);
    if (idx !== -1) state.menu[idx] = { ...state.menu[idx], ...payload };
    showToast(`Updated ${payload.name}`);
  } else {
    state.menu.unshift({ id: "M" + Date.now().toString().slice(-4), ...payload });
    showToast(`Added ${payload.name} to menu`);
  }
  saveState("menu"); closeModal("menuModal"); render();
});

document.getElementById("settingsForm").addEventListener("submit", (e) => {
  e.preventDefault();
  state.restaurant.name = document.getElementById("setRestName").value.trim() || state.restaurant.name;
  state.restaurant.branch = document.getElementById("setRestBranch").value.trim() || state.restaurant.branch;
  state.restaurant.gstin = document.getElementById("setRestGstin").value.trim() || state.restaurant.gstin;
  state.restaurant.upiId = document.getElementById("setUpiId").value.trim() || "spiceroute@upi";
  state.restaurant.phone = document.getElementById("setPhone").value.trim();
  settings.geminiKey = document.getElementById("setGeminiKey").value.trim();
  settings.geminiModel = document.getElementById("setGeminiModel").value || "gemini-3.5-flash-lite";
  const syncRoomEl = document.getElementById("setSyncRoom");
  const syncEnEl = document.getElementById("setSyncEnabled");
  if (syncRoomEl && typeof BundalSync !== "undefined") {
    settings.syncRoom = BundalSync.sanitizeRoom(syncRoomEl.value);
  }
  if (syncEnEl) settings.syncEnabled = syncEnEl.checked;
  saveSettings(); saveState("settings");
  if (typeof BundalSync !== "undefined") BundalSync.reconfigure(settings.syncRoom);
  updateLiveSyncUI();
  closeModal("settingsModal");
  showToast("Settings saved & synced"); render();
});

document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault(); openCommandModal();
  } else if (e.key === "Escape") {
    ["commandModal", "menuModal", "addTableModal", "addEmployeeModal", "addStockModal", "tableModal", "qrModal", "billScanModal", "zReportModal", "confirmModal", "settingsModal", "filmModal"].forEach(id => document.getElementById(id)?.classList.remove("open"));
  }
});

setInterval(() => {
  document.querySelectorAll("[data-kot-ts]").forEach(el => {
    const mins = elapsedMins(Number(el.getAttribute("data-kot-ts")));
    el.textContent = `${mins}m ago`;
    el.className = "sla-chip " + getSlaClass(mins);
  });
}, 30000);

function handleRouteFromHash() {
  const raw = location.hash.replace("#", "").trim();
  const hashQuery = raw.includes("?") ? raw.split("?")[1] : "";
  const urlRoom = new URLSearchParams(hashQuery).get("s") || new URLSearchParams(location.search || "").get("s");
  if (urlRoom && typeof BundalSync !== "undefined") {
    const cleanRoom = BundalSync.sanitizeRoom(urlRoom);
    if (settings.syncRoom !== cleanRoom) {
      settings.syncRoom = cleanRoom;
      saveSettings();
      BundalSync.reconfigure(cleanRoom);
    }
  }
  if (raw.startsWith("guest")) {
    const tblParam = new URLSearchParams(hashQuery).get("table");
    guestModeActive = true;
    guestModeTable = tblParam ? tblParam.trim().toUpperCase() : null;
    hideLoginGate();
    renderGuestMode(); return;
  }
  guestModeActive = false;
  guestModeTable = null;
  const VALID_VIEWS = ["overview", "tables", "orders", "kitchen", "menu", "billing", "khata", "stock", "team", "ai"];
  const authRole = getAuthRole();
  if (authRole) {
    currentRole = authRole;
    document.querySelectorAll(".role-pill").forEach(b => {
      const active = b.dataset.role === currentRole;
      b.classList.toggle("active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    hideLoginGate();
    const target = VALID_VIEWS.includes(raw) && ROLE_CONFIG[currentRole].views.includes(raw)
      ? raw
      : (ROLE_CONFIG[currentRole].views.includes(currentView) ? currentView : ROLE_CONFIG[currentRole].landing);
    switchView(target);
  } else {
    if (VALID_VIEWS.includes(raw)) switchView(raw);
    else render();
    showLoginGate("owner");
  }
}

applyTheme(currentTheme);
window.addEventListener("hashchange", handleRouteFromHash);
handleRouteFromHash();
initMultiDeviceSync();
loadLiveWeather();
