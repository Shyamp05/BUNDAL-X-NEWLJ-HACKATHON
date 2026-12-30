// =====================================================================
// js/commands.js — "Say it once. It gets done." Hinglish + STT Parser
// Uses longest-first span consumption + word-order normalization so
// phrases like "2 panner butter masala 2 garlic naan" parse 100% accurately
// without double-matching "naan" or dropping swapped dish names.
// =====================================================================
const CMD_NUMBER_WORDS = {
  a: 1, an: 1, ek: 1, one: 1, won: 1,
  do: 2, be: 2, two: 2, to: 2, too: 2, tu: 2,
  teen: 3, tran: 3, three: 3,
  char: 4, chaar: 4, four: 4,
  paanch: 5, panch: 5, five: 5,
  chha: 6, che: 6, six: 6,
  saat: 7, seven: 7,
  aath: 8, eight: 8,
  nau: 9, nine: 9,
  das: 10, ten: 10
};

const TABLE_NUMBER_WORDS = {
  ...CMD_NUMBER_WORDS,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20
};

function extractTableMention(normText) {
  const numWords = Object.keys(TABLE_NUMBER_WORDS).join("|");
  // Match phrases like "at table no 4", "to table number four", "for table 4", "table #4", "tbl 11", "at t4", "to t 4"
  const tablePhraseRx = new RegExp(
    `(?:^|\\s)(?:(?:send|move|assign|for|at|to|on|in)\\s+)?(?:to\\s+)?(?:table|tbl)\\s*(?:no|num|number|hash|know)?\\s*(\\d{1,2}|${numWords})(?=\\s|$)`,
    "i"
  );
  let m = normText.match(tablePhraseRx);
  let rawNum = null;
  if (m) {
    rawNum = m[1].toLowerCase();
  } else {
    const shortRx = /(?:^|\s)(?:(?:send|move|assign|for|at|to|on|in)\s+)?t\s*(\d{1,2})(?=\s|$)/i;
    m = normText.match(shortRx);
    if (m) rawNum = m[1];
  }
  if (!m || !rawNum) {
    return { tableId: null, explicit: false, stripped: normText.trim() };
  }
  const n = TABLE_NUMBER_WORDS[rawNum] !== undefined ? TABLE_NUMBER_WORDS[rawNum] : Number(rawNum);
  if (!Number.isFinite(n) || n <= 0) {
    return { tableId: null, explicit: false, stripped: normText.trim() };
  }
  const stripped = (normText.slice(0, m.index) + " " + normText.slice(m.index + m[0].length)).replace(/\s+/g, " ").trim();
  return { tableId: `T${n}`, explicit: true, stripped };
}

// Common Speech-to-Text spelling/phonetic normalizations for Indian dishes
const STT_REPLACEMENTS = [
  [/\bpanner\b/gi, "paneer"],
  [/\bpanir\b/gi, "paneer"],
  [/\bmasla\b/gi, "masala"],
  [/\bmasale\b/gi, "masala"],
  [/\bbiriyani\b/gi, "biryani"],
  [/\bbiryani\b/gi, "biryani"],
  [/\bnan\b/gi, "naan"],
  [/\bnon\b/gi, "naan"],
  [/\bchas\b/gi, "chaas"],
  [/\bchhas\b/gi, "chaas"],
  [/\btika\b/gi, "tikka"],
  [/\bkebab\b/gi, "kabab"],
  [/\bchilli\b/gi, "chilly"],
  [/\bchili\b/gi, "chilly"],
  [/\bchilis\b/gi, "chilly"],
  [/\bchillies\b/gi, "chilly"],
  [/\btabel\b/gi, "table"],
  [/\btebal\b/gi, "table"],
  [/\btb\b/gi, "table"],
  [/\bhyderabadi\b/gi, "hyderabadi"],
  [/\btanduri\b/gi, "tandoori"],
  [/\bgarlic\s+n\b/gi, "garlic naan"],
  [/\bbutter\s+n\b/gi, "butter naan"]
];

const DISH_ALIASES = {
  "paneer butter masala": "Butter Paneer Masala",
  "butter paneer": "Butter Paneer Masala",
  "paneer masala": "Butter Paneer Masala",
  "chicken tikka": "Chicken Malai Tikka",
  "malai tikka": "Chicken Malai Tikka",
  "crispy corn": "Crispy Corn Chilly",
  "corn chilly": "Crispy Corn Chilly",
  "hara bhara": "Hara Bhara Kabab",
  "kabab": "Hara Bhara Kabab",
  "veg biryani": "Veg Hyderabadi Biryani",
  "chicken biryani": "Chicken Dum Biryani",
  "dum biryani": "Chicken Dum Biryani",
  "biryani": "Veg Hyderabadi Biryani",
  "dal makhni": "Dal Makhani",
  "dal": "Dal Makhani",
  "butter naan": "Butter Naan",
  "garlic naan": "Garlic Naan",
  "naan": "Butter Naan",
  "tandoori roti": "Tandoori Roti",
  "roti": "Tandoori Roti",
  "masala chaas": "Masala Chaas",
  "chaas": "Masala Chaas",
  "buttermilk": "Masala Chaas",
  "fresh lime soda": "Fresh Lime Soda",
  "lime soda": "Fresh Lime Soda",
  "nimbu soda": "Fresh Lime Soda",
  "cold coffee": "Cold Coffee",
  "coffee": "Cold Coffee",
  "gulab jamun": "Gulab Jamun (2 pcs)",
  "sizzling brownie": "Sizzling Brownie",
  "brownie": "Sizzling Brownie"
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

const HINDI_ORDER_WORDS = new Map(Object.entries({
  वन:"1", टू:"2", थ्री:"3", फोर:"4", फाइव:"5", सिक्स:"6", सेवन:"7", एट:"8", नाइन:"9", टेन:"10",
  एक:"1", दो:"2", तीन:"3", चार:"4", पांच:"5", पाँच:"5", छह:"6", छः:"6",
  सात:"7", आठ:"8", नौ:"9", दस:"10", पनीर:"paneer", पनिर:"paneer",
  टिक्का:"tikka", टिका:"tikka", टीका:"tikka", टिक्के:"tikka",
  गार्लिक:"garlic", गारलिक:"garlic", गार्लिक्:"garlic", लहसुन:"garlic",
  नान:"naan", नॉन:"naan", नन:"naan", नाण:"naan", बटर:"butter",
  मसाला:"masala", रोटी:"roti", तंदूरी:"tandoori", दाल:"dal", मखनी:"makhni",
  चिकन:"chicken", मलाई:"malai", वेज:"veg", बिरयानी:"biryani", दम:"dum",
  कॉफी:"coffee", कोल्ड:"cold", छाछ:"chaas", गुलाब:"gulab", जामुन:"jamun",
  कम:"kam", तीखा:"teekha", जैन:"jain", पार्सल:"parcel"
}));

function normalizeSttText(raw) {
  let out = String(raw || "").toLowerCase()
    .replace(/[०-९]/g, digit => String(digit.charCodeAt(0) - 0x966))
    .replace(/[।॥]/g, " ")
    .replace(/[\u0900-\u0963]+/g, word => HINDI_ORDER_WORDS.get(word) ?? word)
    .replace(/\bgarlic\s+none\b/g, "garlic naan");
  for (const [rx, rep] of STT_REPLACEMENTS) {
    out = out.replace(rx, rep);
  }
  return out
    .replace(/[.,!?;:+&\-/]+/g, " ")
    .replace(/\b(please|pls|bhai|yaar|order|give me|add)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseQtyToken(tok) {
  if (!tok) return 1;
  const t = tok.toLowerCase();
  if (CMD_NUMBER_WORDS[t] !== undefined) return CMD_NUMBER_WORDS[t];
  const n = Number(t);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

function parseCommandIntent(raw) {
  const text = String(raw || "").trim();
  const s = normalizeSttText(text);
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

  const billMatch = s.match(/^(?:bill|invoice|settle)\s+(.+)$/i);
  if (billMatch) {
    const tbl = extractTableMention(billMatch[1]);
    if (tbl.explicit) {
      return { kind: "bill", tableId: tbl.tableId, label: `Open GST Billing for ${tbl.tableId}` };
    }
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

  const resMatch = s.match(/^reserve\s+(.+)$/i);
  if (resMatch) {
    const tbl = extractTableMention(resMatch[1]);
    if (tbl.explicit) {
      const rest = tbl.stripped;
      const guestMatch = rest.match(/for\s+([a-z0-9 ]+?)(?:\s+\d+\s*guests?|\s+at\s+[0-9:apm ]+|$)/i);
      const guestName = (guestMatch?.[1] || "Guest").replace(/\b\d+\s*guests?/i, "").trim().replace(/\b\w/g, c => c.toUpperCase()) || "Walk-in";
      const timeMatch = rest.match(/at\s+([0-9:]+(?:\s*[ap]m)?)/i);
      const cntMatch = rest.match(/(\d+)\s*guests?/i);
      return {
        kind: "reserve",
        tableId: tbl.tableId,
        guestName,
        guests: cntMatch ? Number(cntMatch[1]) : 4,
        time: timeMatch ? timeMatch[1].toUpperCase() : "8:00 PM",
        label: `Reserve ${tbl.tableId} for ${guestName} (${timeMatch ? timeMatch[1].toUpperCase() : "8:00 PM"})`
      };
    }
  }

  if (text.toLowerCase().startsWith("task:") || text.toLowerCase().startsWith("assign")) {
    const clean = text.replace(/^(task:|assign)\s*/i, "").trim();
    const lower = clean.toLowerCase();
    let matchedStaff = state.staff.find(st => lower.includes(st.name.toLowerCase()))
      || state.staff.find(st => lower.includes(st.name.split(" ")[0].toLowerCase()));
    if (!matchedStaff) {
      const counts = new Map(state.staff.map(p => [p.name, 0]));
      state.tasks.filter(t => t.status !== "done").forEach(t => {
        if (counts.has(t.assignee)) counts.set(t.assignee, counts.get(t.assignee) + 1);
      });
      matchedStaff = [...state.staff].sort((a, b) => (counts.get(a.name) || 0) - (counts.get(b.name) || 0))[0];
    }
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

  // Extract table phrase ("at table no 4", "to table 4", "table number four", "T4", etc.) BEFORE dish matching
  // so prepositions like "to" before "table" never get mistaken for qty 2!
  const tblInfo = extractTableMention(s);
  let work = tblInfo.stripped;
  // Also strip any extra duplicate table mention just in case
  let extraTbl;
  while ((extraTbl = extractTableMention(work)).explicit) {
    work = extraTbl.stripped;
  }

  // Strip trailing order/stop commands & dine-in/takeaway/delivery words from work before dish matching
  work = work
    .replace(/\b(send\s+kot|send\s+order|place\s+order|confirm\s+order|order\s+done|stop\s+listening|stop\s+mic|cancel\s+mic|that'?s\s+all|dine\s+in|takeaway|take\s+away|delivery|parcel)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Build candidate (phrase -> menuItem) sorted LONGEST-FIRST so "garlic naan" beats "naan"
  const candidates = [];
  state.menu.forEach(m => {
    const cleanName = m.name.toLowerCase().replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
    candidates.push({ phrase: m.name.toLowerCase(), menuItem: m });
    if (cleanName && cleanName !== m.name.toLowerCase()) {
      candidates.push({ phrase: cleanName, menuItem: m });
    }
  });
  Object.entries(DISH_ALIASES).forEach(([alias, targetName]) => {
    const m = state.menu.find(x => x.name === targetName);
    if (m) candidates.push({ phrase: alias.toLowerCase(), menuItem: m });
  });
  candidates.sort((a, b) => b.phrase.length - a.phrase.length);

  const numPattern = `(\\d+|${Object.keys(CMD_NUMBER_WORDS).join("|")})?`;
  const matchedMap = new Map();

  for (const cand of candidates) {
    const esc = cand.phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(`(?:^|\\s)(?:${numPattern}\\s+)?\\b${esc}\\b`, "gi");
    let m;
    while ((m = rx.exec(work)) !== null) {
      const qty = parseQtyToken(m[1]);
      const prev = matchedMap.get(cand.menuItem.id);
      if (prev) prev.qty += qty;
      else matchedMap.set(cand.menuItem.id, { menuId: cand.menuItem.id, name: cand.menuItem.name, price: cand.menuItem.price, qty });

      // Consume the matched span with spaces so shorter aliases ("naan") cannot double-match
      const blank = " ".repeat(m[0].length);
      work = work.slice(0, m.index) + blank + work.slice(m.index + m[0].length);
      rx.lastIndex = 0;
    }
  }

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
    const type = s.includes("delivery") ? "Delivery" : (s.includes("takeaway") || s.includes("take away") || s.includes("parcel")) ? "Takeaway" : "Dine-In";
    const explicitTable = tblInfo.explicit && type === "Dine-In";
    const tid = type === "Dine-In" ? (tblInfo.explicit ? tblInfo.tableId : selectedTableId) : null;
    const tableMissing = explicitTable && !state.tables.some(t => t.id === tid);
    const targetLabel = type === "Dine-In" ? tid : (type === "Takeaway" ? "Takeaway Counter" : "Delivery Queue");
    const blocked = items.filter(it => {
      const m = state.menu.find(x => x.id === it.menuId);
      return m && !getDishAvailability(m, it.qty - 1).available;
    });
    return {
      kind: "kot",
      tableId: tid,
      explicitTable,
      tableMissing,
      orderType: type,
      items,
      note: notes.join(", "),
      blocked: blocked.map(b => b.name),
      label: `${type} KOT → ${targetLabel}: ${items.map(i => `${i.qty}× ${i.name}`).join(", ")}${notes.length ? " (" + notes.join(", ") + ")" : ""}${tableMissing ? ` [Table ${tid} not found]` : ""}`
    };
  }

  // Standalone table selection phrase like "at table no 4" / "to table 4"
  if (tblInfo.explicit && !work) {
    const exists = state.tables.some(t => t.id === tblInfo.tableId);
    return {
      kind: "select_table",
      tableId: tblInfo.tableId,
      tableMissing: !exists,
      label: exists ? `Select Table ${tblInfo.tableId}` : `Table ${tblInfo.tableId} not found`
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
    if (!getTableTotal(intent.tableId)) return { ok: false, msg: "No open bill for this table." };
    billingDiscount = 0;
    billingTableId = intent.tableId;
    switchView("billing");
    return { ok: true, msg: `Opened GST Billing for ${intent.tableId}`, closeModal: true };
  }
  if (intent.kind === "restock") {
    const s = state.stock.find(st => st.id === intent.stockId);
    if (!s) return { ok: false, msg: "Stock item missing." };
    s.qty = +(s.qty + intent.qty).toFixed(6);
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
    state.tasks.unshift({ id: `TK${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, title: intent.title, assignee: intent.assignee, initials: intent.initials, due: intent.due, status: "pending" });
    saveState("task_add");
    return { ok: true, msg: `Assigned task to ${intent.assignee}!`, closeModal: true };
  }
  if (intent.kind === "select_table") {
    if (intent.tableMissing) return { ok: false, msg: `Table ${intent.tableId} does not exist.` };
    orderType = "Dine-In";
    selectedTableId = intent.tableId;
    switchView("orders");
    return { ok: true, msg: `Selected Table ${intent.tableId}`, closeModal: true };
  }
  if (intent.kind === "kot") {
    if (intent.tableMissing) {
      return { ok: false, msg: `Table ${intent.tableId} does not exist. Add it in Tables first.` };
    }
    if (intent.blocked?.length) {
      return { ok: false, msg: `Blocked — insufficient stock for: ${intent.blocked.join(", ")}. Restock first!` };
    }
    const kot = createKOTRecord(intent.tableId, intent.orderType, intent.items, intent.note);
    if (!kot) return { ok: false, msg: "Check the table and combined stock needed for this order." };
    return { ok: true, msg: `${kot.id} sent for ${kot.tableId}: ${intent.items.map(i => `${i.qty}× ${i.name}`).join(", ")}`, closeModal: true };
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
          const gType = g.orderType || "Dine-In";
          const tid = gType === "Dine-In" ? (state.tables.some(t => t.id === g.tableId) ? g.tableId : selectedTableId) : null;
          const res = executeParsedIntent({ kind: "kot", tableId: tid, orderType: gType, items, note: g.note || "", blocked: [] });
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
