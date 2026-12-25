// =====================================================================
// js/commands.js — "Say it once. It gets done." Hinglish + English Parser
// Supports live preview on every keystroke, stock availability checks,
// and optional Google AI Studio (Gemini) fallback for complex sentences.
// =====================================================================
const CMD_NUMBER_WORDS = {
  a: 1, an: 1, ek: 1, one: 1,
  do: 2, be: 2, two: 2,
  teen: 3, tran: 3, three: 3,
  char: 4, chaar: 4, four: 4,
  paanch: 5, panch: 5, five: 5,
  chha: 6, che: 6, six: 6
};

const DISH_ALIASES = {
  "chaas": "Masala Chaas",
  "buttermilk": "Masala Chaas",
  "roti": "Tandoori Roti",
  "butter naan": "Butter Naan",
  "garlic naan": "Garlic Naan",
  "naan": "Butter Naan",
  "dal": "Dal Makhani",
  "paneer masala": "Butter Paneer Masala",
  "butter paneer": "Butter Paneer Masala",
  "veg biryani": "Veg Hyderabadi Biryani",
  "chicken biryani": "Chicken Dum Biryani",
  "biryani": "Veg Hyderabadi Biryani",
  "corn": "Crispy Corn Chilly",
  "kabab": "Hara Bhara Kabab",
  "coffee": "Cold Coffee",
  "lime soda": "Fresh Lime Soda",
  "nimbu": "Fresh Lime Soda",
  "brownie": "Sizzling Brownie",
  "gulab jamun": "Gulab Jamun (2 pcs)"
};

const NOTE_ALIASES = [
  ["less spicy", "Less spicy"],
  ["kam teekha", "Less spicy"],
  ["teekha", "Extra spicy"],
  ["extra spicy", "Extra spicy"],
  ["jain", "Jain prep"],
  ["no onion", "No onion/garlic"],
  ["no garlic", "No onion/garlic"],
  ["extra chutney", "Extra chutney"],
  ["parcel", "Parcel pack"]
];

function parseCommandIntent(raw) {
  const text = String(raw || "").trim();
  const s = text.toLowerCase();
  if (!text) return null;

  const navMap = {
    overview: "overview", home: "overview", dashboard: "overview",
    table: "tables", tables: "tables", floor: "tables",
    kitchen: "kitchen", kds: "kitchen",
    menu: "menu", stock: "stock", inventory: "stock",
    khata: "khata", ledger: "khata",
    team: "team", task: "team", tasks: "team",
    ai: "ai", copilot: "ai", brand: "ecosystem", pitch: "ecosystem",
    bill: "billing", billing: "billing", zreport: "billing"
  };
  if (navMap[s]) {
    return { kind: "nav", view: navMap[s], label: `Jump to ${navMap[s].toUpperCase()}` };
  }

  const billMatch = s.match(/^(?:bill|invoice|settle)\s+(t\d+)/i);
  if (billMatch) {
    const tid = billMatch[1].toUpperCase();
    return { kind: "bill", tableId: tid, label: `Open GST Billing for ${tid}` };
  }

  const restockMatch = s.match(/restock\s+(.+?)\s+(\d+(?:\.\d+)?)/i);
  if (restockMatch) {
    const nameQ = restockMatch[1].trim();
    const qty = Number(restockMatch[2]);
    const stockItem = state.stock.find(st => st.name.toLowerCase().includes(nameQ));
    if (stockItem) {
      return { kind: "restock", stockId: stockItem.id, qty, label: `Restock ${stockItem.name} (+${qty} ${stockItem.unit})` };
    }
    return { kind: "error", label: `No stock item matching "${nameQ}"` };
  }

  const resMatch = s.match(/reserve\s+(t\d+)(?:\s+for\s+([a-z0-9 ]+?))?(?:\s+(\d+)\s*guest|\s+at\s+([0-9:apm ]+)|$)/i);
  if (resMatch) {
    const tid = resMatch[1].toUpperCase();
    const guestName = (resMatch[2] || "Guest").replace(/\b\d+\s*guests?/i, "").trim().replace(/\b\w/g, c => c.toUpperCase()) || "Walk-in";
    const timeMatch = s.match(/at\s+([0-9:]+(?:\s*[ap]m)?)/i);
    const cntMatch = s.match(/(\d+)\s*guests?/i);
    return {
      kind: "reserve",
      tableId: tid,
      guestName,
      guests: cntMatch ? Number(cntMatch[1]) : 4,
      time: timeMatch ? timeMatch[1].toUpperCase() : "8:00 PM",
      label: `Reserve ${tid} for ${guestName} (${timeMatch ? timeMatch[1].toUpperCase() : "8:00 PM"})`
    };
  }

  if (s.startsWith("task:") || s.startsWith("assign")) {
    const clean = text.replace(/^(task:|assign)\s*/i, "").trim();
    const matchedStaff = state.staff.find(st => clean.toLowerCase().includes(st.name.split(" ")[0].toLowerCase())) || state.staff[0];
    const dueMatch = clean.match(/(?:before|by|at)\s+([0-9:]+(?:\s*[ap]m)?)/i);
    return {
      kind: "task",
      title: clean,
      assignee: matchedStaff.name,
      initials: matchedStaff.initials,
      due: dueMatch ? dueMatch[1].toUpperCase() : "Today",
      label: `Assign task to ${matchedStaff.name}: "${clean}"`
    };
  }

  // Order KOT parser — matches exact menu names + Hinglish aliases
  const tableMatch = s.match(/\b(t(?:[1-9]\d?))\b/i);
  const matchedMap = new Map();
  const numPattern = `(\\d+|${Object.keys(CMD_NUMBER_WORDS).join("|")})?`;

  state.menu.forEach(m => {
    const escaped = m.name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(`(?:^|\\s|,)${numPattern}\\s*${escaped}`, "i");
    const found = s.match(rx);
    if (found) {
      const rawQ = (found[1] || "1").toLowerCase();
      const qty = CMD_NUMBER_WORDS[rawQ] || Number(rawQ) || 1;
      matchedMap.set(m.id, { menuId: m.id, name: m.name, price: m.price, qty });
    }
  });

  Object.entries(DISH_ALIASES).forEach(([alias, targetName]) => {
    const menuItem = state.menu.find(m => m.name === targetName);
    if (!menuItem || matchedMap.has(menuItem.id)) return;
    const esc = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(`(?:^|\\s|,)${numPattern}\\s*\\b${esc}\\b`, "i");
    const found = s.match(rx);
    if (found) {
      const rawQ = (found[1] || "1").toLowerCase();
      const qty = CMD_NUMBER_WORDS[rawQ] || Number(rawQ) || 1;
      matchedMap.set(menuItem.id, { menuId: menuItem.id, name: menuItem.name, price: menuItem.price, qty });
    }
  });

  const items = Array.from(matchedMap.values());
  if (items.length) {
    const notes = [];
    if (s.includes("less spicy") || s.includes("kam teekha")) {
      notes.push("Less spicy");
    } else if (s.includes("extra spicy") || s.includes("teekha")) {
      notes.push("Extra spicy");
    }
    NOTE_ALIASES.forEach(([k, lbl]) => {
      if (["less spicy", "kam teekha", "teekha", "extra spicy"].includes(k)) return;
      if (s.includes(k) && !notes.includes(lbl)) notes.push(lbl);
    });
    const tid = tableMatch ? tableMatch[1].toUpperCase() : selectedTableId;
    const type = s.includes("delivery") ? "Delivery" : (s.includes("takeaway") || s.includes("parcel")) ? "Takeaway" : "Dine-In";
    const blocked = items.filter(it => {
      const m = state.menu.find(x => x.id === it.menuId);
      return m && !getDishAvailability(m, it.qty - 1).available;
    });
    return {
      kind: "kot",
      tableId: tid,
      orderType: type,
      items,
      note: notes.join(", "),
      blocked: blocked.map(b => b.name),
      label: `${type} KOT → ${tid}: ${items.map(i => `${i.qty}× ${i.name}`).join(", ")}${notes.length ? " (" + notes.join(", ") + ")" : ""}`
    };
  }

  return null;
}

function updateCmdPreview(val) {
  const el = document.getElementById("cmdPreview");
  if (!el) return;
  const intent = parseCommandIntent(val);
  if (!val.trim()) {
    el.innerHTML = "";
    return;
  }
  if (!intent) {
    el.innerHTML = settings.geminiKey
      ? `<span class="chip chip-billing">No local match — click "Run" to parse via Gemini AI!</span>`
      : `<span class="chip chip-neutral">Keep typing… e.g. "T4 do paneer tikka teen roti jain"</span>`;
    return;
  }
  if (intent.kind === "error") {
    el.innerHTML = `<span class="chip chip-danger">${escapeHtml(intent.label)}</span>`;
    return;
  }
  const warn = intent.blocked?.length ? ` <span class="chip chip-danger">Out of stock: ${escapeHtml(intent.blocked.join(", "))}</span>` : "";
  el.innerHTML = `<span class="chip chip-free">Preview: ${escapeHtml(intent.label)}</span>${warn}`;
}

function executeParsedIntent(intent) {
  if (!intent || intent.kind === "error") {
    return { ok: false, msg: intent?.label || "Could not understand command." };
  }
  if (intent.kind === "nav") {
    switchView(intent.view);
    return { ok: true, msg: `Opened ${intent.view.toUpperCase()}`, closeModal: true };
  }
  if (intent.kind === "bill") {
    billingTableId = intent.tableId;
    switchView("billing");
    return { ok: true, msg: `Opened GST Billing for ${intent.tableId}`, closeModal: true };
  }
  if (intent.kind === "restock") {
    const s = state.stock.find(st => st.id === intent.stockId);
    if (!s) return { ok: false, msg: "Stock item missing." };
    s.qty = +(s.qty + intent.qty).toFixed(1);
    saveState("restock");
    return { ok: true, msg: `Restocked ${s.name} (+${intent.qty} ${s.unit} → ${s.qty} ${s.unit})`, closeModal: true };
  }
  if (intent.kind === "reserve") {
    const t = state.tables.find(tb => tb.id === intent.tableId);
    if (!t) return { ok: false, msg: `Table ${intent.tableId} not found.` };
    t.status = "reserved";
    t.reservedFor = intent.guestName;
    t.guests = intent.guests;
    t.since = intent.time;
    saveState("reserve");
    return { ok: true, msg: `Reserved ${intent.tableId} for ${intent.guestName} (${intent.time})`, closeModal: true };
  }
  if (intent.kind === "task") {
    state.tasks.unshift({ id: "TK" + Date.now(), title: intent.title, assignee: intent.assignee, initials: intent.initials, due: intent.due, status: "pending" });
    saveState("task_add");
    return { ok: true, msg: `Assigned task to ${intent.assignee}!`, closeModal: true };
  }
  if (intent.kind === "kot") {
    if (intent.blocked?.length) {
      return { ok: false, msg: `Blocked — insufficient stock for: ${intent.blocked.join(", ")}. Restock first!` };
    }
    const kot = createKOTRecord(intent.tableId, intent.orderType, intent.items, intent.note);
    return { ok: true, msg: `${kot.id} sent for ${intent.tableId}: ${intent.items.map(i => `${i.qty}× ${i.name}`).join(", ")}`, closeModal: true };
  }
  return { ok: false, msg: "Unknown command." };
}

function parseAndRunCommand(raw) {
  const intent = parseCommandIntent(raw);
  if (!intent) return { ok: false, msg: 'Try: "T4 do paneer tikka teen butter naan jain", "Reserve T7 at 8 pm", or "Restock Paneer 5 kg".' };
  return executeParsedIntent(intent);
}

async function runOneLineCommand(text) {
  const fb = document.getElementById("cmdFeedback");
  const intent = parseCommandIntent(text);
  if (intent) {
    const res = executeParsedIntent(intent);
    fb.textContent = res.msg;
    fb.className = "cmd-feedback" + (res.ok ? "" : " err");
    if (res.ok) {
      showToast(res.msg);
      render();
      if (res.closeModal) setTimeout(() => closeModal("commandModal"), 420);
    }
    return;
  }
  if (settings.geminiKey) {
    fb.textContent = "Asking Google AI Studio (Gemini) to understand command…";
    fb.className = "cmd-feedback";
    try {
      const g = await parseCommandWithGemini(text);
      if (g?.action === "kot" && Array.isArray(g.items) && g.items.length) {
        const items = g.items.map(it => {
          const m = state.menu.find(x => x.id === it.menuId);
          return m ? { menuId: m.id, name: m.name, price: m.price, qty: Math.max(1, Number(it.qty) || 1) } : null;
        }).filter(Boolean);
        if (items.length) {
          const tid = state.tables.some(t => t.id === g.tableId) ? g.tableId : selectedTableId;
          const res = executeParsedIntent({ kind: "kot", tableId: tid, orderType: g.orderType || "Dine-In", items, note: g.note || "", blocked: [] });
          fb.textContent = `[Gemini] ${res.msg}`;
          showToast(res.msg);
          render();
          setTimeout(() => closeModal("commandModal"), 500);
          return;
        }
      }
      fb.textContent = g?.summary || "Gemini could not map that to an action.";
      fb.className = "cmd-feedback err";
    } catch (e) {
      fb.textContent = `Gemini error: ${e.message}`;
      fb.className = "cmd-feedback err";
    }
    return;
  }
  fb.textContent = 'Try: "T4 do paneer tikka teen naan jain" or add a free Google AI Studio key in Settings.';
  fb.className = "cmd-feedback err";
}
