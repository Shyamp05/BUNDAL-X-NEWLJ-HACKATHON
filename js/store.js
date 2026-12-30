// =====================================================================
// js/store.js — State, Migrations, Monotonic IDs, Recipes & Live Sync
// Uses plain globals instead of ES module imports so the app works
// over BOTH file:// double-click and http:// hosting with zero build step.
// =====================================================================
const STORAGE_KEY = "restaurant_bundal_v4";
const LEGACY_KEYS = ["restaurant_bundal_v3", "restaurant_bundal_v2"];
const SETTINGS_KEY = "restaurant_bundal_settings_v2";
const CHANNEL_NAME = "restaurant_bundal_sync_v1";

const syncChannel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(CHANNEL_NAME) : null;

const ROLE_CONFIG = {
  owner: {
    label: "Owner",
    landing: "overview",
    views: ["overview", "tables", "orders", "kitchen", "menu", "billing", "stock", "team", "ai"]
  },
  captain: {
    label: "Captain",
    landing: "tables",
    views: ["tables", "orders", "kitchen", "team", "ai"]
  },
  chef: {
    label: "Chef",
    landing: "kitchen",
    views: ["kitchen", "stock", "menu", "team", "ai"]
  },
  cashier: {
    label: "Cashier",
    landing: "billing",
    views: ["billing", "tables", "overview", "ai"]
  }
};

function defaultSettings() {
  return {
    geminiKey: "",
    geminiModel: "gemini-3.5-flash-lite",
    syncEnabled: true,
    syncRoom: typeof BundalSync !== "undefined" ? BundalSync.DEFAULT_ROOM : "spice-route-live"
  };
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY) || localStorage.getItem("restaurant_bundal_settings_v1");
    if (raw) {
      const parsed = { ...defaultSettings(), ...JSON.parse(raw) };
      if (!parsed.geminiModel || parsed.geminiModel.startsWith("gemini-2.")) {
        parsed.geminiModel = "gemini-3.5-flash-lite";
      }
      if (typeof parsed.syncEnabled !== "boolean") parsed.syncEnabled = true;
      parsed.syncRoom = typeof BundalSync !== "undefined" ? BundalSync.sanitizeRoom(parsed.syncRoom) : (parsed.syncRoom || "spice-route-live");
      return parsed;
    }
  } catch (e) {}
  return defaultSettings();
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function getItemRecipe(menuItem) {
  if (Array.isArray(menuItem?.recipe) && menuItem.recipe.length) {
    return menuItem.recipe;
  }
  if (menuItem?.stockKey) {
    return [{ stockId: menuItem.stockKey, qty: Number(menuItem.stockUse || 0.2) }];
  }
  return [];
}

function normalizeState(parsed) {
  const base = structuredClone(SEED_DATA);
  const merged = { ...base, ...parsed };
  merged.restaurant = { ...base.restaurant, ...(parsed.restaurant || {}) };
  merged.counters = {
    kot: Math.max(base.counters.kot, Number(parsed?.counters?.kot || 0)),
    inv: Math.max(base.counters.inv, Number(parsed?.counters?.inv || 0))
  };
  merged.kots = (merged.kots || base.kots).map(k => ({
    orderType: "Dine-In",
    createdAt: k.createdAt || Date.now(),
    ...k
  }));
  merged.tables = (merged.tables || base.tables).map(t => ({ reservedFor: "", ...t }));
  const MISMATCHED_LEGACY_PHOTOS = new Set([
    "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1551024601-bec78aea704b?w=600&auto=format&fit=crop&q=80"
  ]);
  merged.menu = (merged.menu || base.menu).map(m => {
    const recipe = getItemRecipe(m);
    const seedMatch = base.menu.find(sm => sm.id === m.id);
    const currentPhoto = MISMATCHED_LEGACY_PHOTOS.has(m.photo) ? "" : m.photo;
    const photo = currentPhoto || seedMatch?.photo || "";
    return { ...m, photo, recipe, stockKey: recipe[0]?.stockId || m.stockKey || "S1", stockUse: recipe[0]?.qty || m.stockUse || 0.2 };
  });
  merged.stock = (merged.stock || base.stock).map(s => ({ phone: "919825011223", ...s }));
  merged.staff = merged.staff || base.staff;
  merged.tasks = merged.tasks || base.tasks;
  merged.supplierBills = merged.supplierBills || base.supplierBills;
  merged.hourlyBaseline = merged.hourlyBaseline || base.hourlyBaseline;
  merged.cancelledCount = Number(merged.cancelledCount || 0);
  merged.updatedAt = Number(parsed?.updatedAt || 0);
  merged.syncId = String(parsed?.syncId || "");
  return merged;
}

function loadState() {
  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      for (const k of LEGACY_KEYS) {
        raw = localStorage.getItem(k);
        if (raw) break;
      }
    }
    if (raw) return normalizeState(JSON.parse(raw));
  } catch (e) {
    console.warn("Failed to load localStorage state", e);
  }
  return structuredClone(SEED_DATA);
}

function saveState(eventLabel = "state_update", soundType = null, opts = {}) {
  const fromRemote = !!opts.fromRemote;
  if (!fromRemote) {
    const nextTs = Math.max(Date.now(), Number(state.updatedAt || 0) + 1);
    const cid = typeof BundalSync !== "undefined" ? BundalSync.CLIENT_ID : "local";
    state.updatedAt = nextTs;
    state.syncId = `${cid}_${nextTs.toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  if (typeof updateBadges === "function") updateBadges();
  if (!fromRemote) {
    if (syncChannel) {
      syncChannel.postMessage({ type: eventLabel, sound: soundType, ts: Date.now() });
    }
    if (typeof BundalSync !== "undefined" && typeof BundalSync.publish === "function") {
      BundalSync.publish({
        state,
        updatedAt: state.updatedAt,
        syncId: state.syncId,
        event: eventLabel,
        sound: soundType
      });
    }
  }
}

function nextKotId() {
  const id = `KOT-${String(state.counters.kot).padStart(3, "0")}`;
  state.counters.kot += 1;
  return id;
}

function nextInvId() {
  const id = `INV-2026-${String(state.counters.inv).padStart(3, "0")}`;
  state.counters.inv += 1;
  return id;
}

function getDishAvailability(menuItem, extraQtyInCart = 0) {
  const recipe = getItemRecipe(menuItem);
  if (!recipe.length) return { available: true, missing: [], maxPlates: 99 };
  const missing = [];
  let maxPlates = Infinity;
  for (const r of recipe) {
    const stock = state.stock.find(s => s.id === r.stockId);
    if (!stock) continue;
    const needed = r.qty * (extraQtyInCart + 1);
    const plates = r.qty > 0 ? Math.floor((stock.qty + 1e-9) / r.qty) : 99;
    maxPlates = Math.min(maxPlates, plates);
    if (stock.qty + 1e-9 < needed) {
      missing.push(stock.name);
    }
  }
  return {
    available: missing.length === 0,
    missing,
    maxPlates: maxPlates === Infinity ? 99 : Math.max(0, maxPlates)
  };
}

function deductRecipeForItems(items) {
  items.forEach(item => {
    const menuItem = state.menu.find(m => m.id === item.menuId);
    const recipe = item.recipe ?? (menuItem ? getItemRecipe(menuItem) : (item.stockKey ? [{ stockId: item.stockKey, qty: item.stockUse || 0.2 }] : []));
    recipe.forEach(r => {
      const s = state.stock.find(st => st.id === r.stockId);
      if (s) s.qty = Math.max(0, +(s.qty - r.qty * item.qty).toFixed(6));
    });
  });
}

function restoreRecipeForItems(items) {
  items.forEach(item => {
    const menuItem = state.menu.find(m => m.id === item.menuId);
    const recipe = item.recipe ?? (menuItem ? getItemRecipe(menuItem) : []);
    recipe.forEach(r => {
      const s = state.stock.find(st => st.id === r.stockId);
      if (s) s.qty = +(s.qty + r.qty * item.qty).toFixed(6);
    });
  });
}

function isDiningTableId(id) {
  return state.tables.some(t => t.id === id);
}

function getTableTotal(tableId) {
  return state.kots
    .filter(k => k.tableId === tableId && k.status !== "billed" && k.status !== "cancelled")
    .reduce((sum, k) => sum + k.items.reduce((s, i) => s + i.qty * i.price, 0), 0);
}

function getOrderMetaSummary(doc) {
  if (!doc) return "";
  if (doc.orderType === "Takeaway") {
    return [doc.customerName, doc.phone, doc.pickupTime].filter(Boolean).join(" · ");
  }
  if (doc.orderType === "Delivery") {
    const channel = doc.deliveryChannel && doc.orderRef
      ? `${doc.deliveryChannel} #${String(doc.orderRef).replace(/^#/, "")}`
      : (doc.deliveryChannel || (doc.orderRef ? `#${String(doc.orderRef).replace(/^#/, "")}` : ""));
    return [channel, doc.customerName, doc.phone, doc.address].filter(Boolean).join(" · ");
  }
  return "";
}

function getOpenOrderRefs() {
  const refs = [];
  const seen = new Set();
  state.tables.forEach(t => {
    const total = getTableTotal(t.id);
    if (total > 0) {
      seen.add(t.id);
      refs.push({ id: t.id, orderType: "Dine-In", total, label: `${t.name} (${formatINR(total)})`, sub: t.zone });
    }
  });
  state.kots.forEach(k => {
    if (k.status === "billed" || k.status === "cancelled" || seen.has(k.tableId)) return;
    const total = getTableTotal(k.tableId);
    if (total > 0) {
      seen.add(k.tableId);
      const who = [k.orderType === "Delivery" ? k.deliveryChannel : "", k.customerName || k.orderRef || ""].filter(Boolean).join(" ");
      refs.push({
        id: k.tableId,
        orderType: k.orderType || "Takeaway",
        total,
        label: `${k.tableId} · ${k.orderType}${who ? ` · ${who}` : ""} (${formatINR(total)})`,
        sub: getOrderMetaSummary(k)
      });
    }
  });
  return refs;
}

function getKotValue(kot) {
  return (kot?.items || []).reduce((s, i) => s + Number(i.qty || 0) * Number(i.price || 0), 0);
}

function getServedUnbilledRevenue() {
  return state.kots
    .filter(k => k.status === "served")
    .reduce((sum, k) => sum + getKotValue(k), 0);
}

function getInProgressRevenue() {
  return state.kots
    .filter(k => k.status === "new" || k.status === "preparing" || k.status === "ready")
    .reduce((sum, k) => sum + getKotValue(k), 0);
}

function getRecognizedRevenue() {
  const paid = state.bills.reduce((s, b) => s + Number(b.total || 0), 0);
  return +(paid + getServedUnbilledRevenue()).toFixed(2);
}

function getOpenRevenue() {
  return getOpenOrderRefs().reduce((s, r) => s + r.total, 0);
}

function parseMonthlyStaffPay(payStr) {
  const raw = String(payStr || "").toLowerCase();
  const num = Number(raw.replace(/[^0-9.]/g, "")) || 0;
  if (!num) return 0;
  if (raw.includes("/day") || raw.includes("per day")) return Math.round(num * 30);
  if (raw.includes("/wk") || raw.includes("/week")) return Math.round(num * 4.33);
  if (raw.includes("/hr") || raw.includes("/hour")) return Math.round(num * 8 * 26);
  return Math.round(num);
}

function getMonthlyPayroll() {
  return (state.staff || []).reduce((sum, st) => sum + parseMonthlyStaffPay(st.pay), 0);
}

function getBillFoodCost(bill) {
  return (bill?.items || []).reduce((sum, it) => {
    const m = state.menu.find(x => x.name === it.name || x.id === it.menuId);
    const unitCost = m ? getRecipeCost(m) : Math.round((Number(it.price || 0)) * 0.35);
    return sum + unitCost * Number(it.qty || 0);
  }, 0);
}

function getBillTimestamp(bill) {
  if (Number.isFinite(Number(bill?.createdAt)) && Number(bill.createdAt) > 0) {
    return Number(bill.createdAt);
  }
  return Date.now();
}

function getSupplierBillTimestamp(sb) {
  if (sb?.date) {
    const t = Date.parse(sb.date);
    if (Number.isFinite(t)) return t;
  }
  return Date.now();
}

function getAnalyticsForPeriod(period = "month") {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dayMs = 86400000;
  const startTs = period === "today"
    ? startOfToday
    : period === "week"
      ? startOfToday - 6 * dayMs
      : startOfToday - 29 * dayMs;

  const bills = (state.bills || []).filter(b => getBillTimestamp(b) >= startTs);
  const grossSales = +bills.reduce((s, b) => s + Number(b.subtotal || 0), 0).toFixed(2);
  const discounts = +bills.reduce((s, b) => s + Number(b.discount || 0), 0).toFixed(2);
  const gst = +bills.reduce((s, b) => s + Number(b.tax || 0), 0).toFixed(2);
  const billedTotal = +bills.reduce((s, b) => s + Number(b.total || 0), 0).toFixed(2);
  const servedUnbilled = getServedUnbilledRevenue();
  const netRevenue = +(billedTotal + servedUnbilled).toFixed(2);
  const foodCostBills = bills.reduce((s, b) => s + getBillFoodCost(b), 0);
  const foodCostServed = (state.kots || [])
    .filter(k => k.status === "served")
    .reduce((s, k) => s + getBillFoodCost(k), 0);
  const foodCost = Math.round(foodCostBills + foodCostServed);

  const monthlyPayroll = getMonthlyPayroll();
  const daysInPeriod = period === "today" ? 1 : period === "week" ? 7 : 30;
  const payroll = Math.round((monthlyPayroll / 30) * daysInPeriod);
  const supplierSpend = Math.round(
    (state.supplierBills || [])
      .filter(sb => getSupplierBillTimestamp(sb) >= startTs)
      .reduce((s, sb) => s + Number(sb.total || 0), 0)
  );

  const revenueExTax = Math.max(0, +(netRevenue - gst).toFixed(2));
  const totalExpenses = Math.round(foodCost + payroll);
  const netProfit = Math.round(revenueExTax - totalExpenses);
  const marginPct = revenueExTax > 0 ? Math.round((netProfit / revenueExTax) * 100) : 0;
  const aov = bills.length ? Math.round(billedTotal / bills.length) : 0;

  const byMode = { UPI: 0, Card: 0, Cash: 0 };
  bills.forEach(b => {
    if (byMode[b.payment] !== undefined) byMode[b.payment] = +(byMode[b.payment] + Number(b.total || 0)).toFixed(2);
  });

  // Build period trend bars
  const trend = [];
  if (period === "week") {
    for (let i = 6; i >= 0; i--) {
      const dStart = startOfToday - i * dayMs;
      const dEnd = dStart + dayMs;
      const dObj = new Date(dStart);
      const label = dObj.toLocaleDateString("en-IN", { weekday: "short" });
      let val = bills.filter(b => {
        const ts = getBillTimestamp(b);
        return ts >= dStart && ts < dEnd;
      }).reduce((s, b) => s + Number(b.total || 0), 0);
      if (i === 0) val += servedUnbilled;
      trend.push({ label, value: Math.round(val), isCurrent: i === 0 });
    }
  } else if (period === "month") {
    for (let w = 3; w >= 0; w--) {
      const wEnd = startOfToday + dayMs - w * 7 * dayMs;
      const wStart = wEnd - 7 * dayMs;
      const label = w === 0 ? "This Wk" : `Wk -${w}`;
      let val = bills.filter(b => {
        const ts = getBillTimestamp(b);
        return ts >= wStart && ts < wEnd;
      }).reduce((s, b) => s + Number(b.total || 0), 0);
      if (w === 0) val += servedUnbilled;
      trend.push({ label, value: Math.round(val), isCurrent: w === 0 });
    }
  } else {
    const running = servedUnbilled;
    (state.hourlyBaseline || []).forEach((d, idx, arr) => {
      const isLast = idx === arr.length - 1;
      trend.push({ label: d.label, value: Math.round(d.value + (isLast ? running : 0)), isCurrent: isLast });
    });
  }

  return {
    period,
    daysInPeriod,
    billsCount: bills.length,
    grossSales,
    discounts,
    gst,
    billedTotal,
    servedUnbilled,
    netRevenue,
    foodCost,
    payroll,
    monthlyPayroll,
    supplierSpend,
    totalExpenses,
    netProfit,
    marginPct,
    aov,
    byMode,
    trend
  };
}

function getLowStockItems() {
  return state.stock.filter(s => s.qty <= s.minQty);
}

function getRecipeCost(menuItem) {
  const recipe = getItemRecipe(menuItem);
  if (!recipe.length) return Number(menuItem.cost || 0);
  const sum = recipe.reduce((acc, r) => {
    const s = state.stock.find(st => st.id === r.stockId);
    return acc + (s?.unitCost || 0) * r.qty;
  }, 0);
  return sum > 0 ? Math.round(sum) : Number(menuItem.cost || 0);
}
