// =====================================================================
// js/gemini.js — Google AI Studio (Gemini API) + Free Public APIs
// Strictly BYO key saved in localStorage (never hardcoded).
// Falls back cleanly to built-in local engines if blank or offline.
// =====================================================================
function getGeminiEndpoint(modelOverride) {
  const model = (modelOverride || settings.geminiModel || "gemini-3.5-flash-lite").trim();
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
}

async function callGemini({ parts, keyOverride = "", modelOverride = "", jsonMode = false }) {
  const key = (keyOverride || settings.geminiKey || "").trim();
  if (!key) throw new Error("No Google AI Studio API key configured.");
  const body = { contents: [{ parts }] };
  if (jsonMode) {
    body.generationConfig = { responseMimeType: "application/json" };
  }
  const url = `${getGeminiEndpoint(modelOverride)}?key=${encodeURIComponent(key)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    let clean = `HTTP ${res.status}`;
    try {
      const parsed = JSON.parse(errText);
      clean = parsed?.error?.message || clean;
    } catch (e) {}
    throw new Error(clean);
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  if (!text) throw new Error("Empty response from Gemini API.");
  return text;
}

async function testGeminiConnection() {
  const key = document.getElementById("setGeminiKey")?.value.trim() || "";
  const model = document.getElementById("setGeminiModel")?.value || "gemini-3.5-flash-lite";
  const statusEl = document.getElementById("geminiTestStatus");
  if (!statusEl) return;
  if (!key) {
    statusEl.style.color = "var(--amber)";
    statusEl.textContent = "Paste a free key from aistudio.google.com/apikey first.";
    return;
  }
  statusEl.style.color = "var(--mute)";
  statusEl.textContent = `Testing ${model}…`;
  const t0 = performance.now();
  try {
    const reply = await callGemini({
      parts: [{ text: "Reply with exactly: OK" }],
      keyOverride: key,
      modelOverride: model
    });
    const ms = Math.round(performance.now() - t0);
    statusEl.style.color = "var(--green)";
    statusEl.textContent = `✓ Connected to ${model} (${ms} ms): ${reply.trim().slice(0, 40)}`;
  } catch (err) {
    statusEl.style.color = "var(--red)";
    statusEl.textContent = `✗ Error: ${err.message}`;
  }
}

async function askGeminiWithContext(question) {
  const paid = state.bills.reduce((s, b) => s + b.total, 0);
  const servedUnbilled = getServedUnbilledRevenue();
  const inProgress = getInProgressRevenue();
  const ctx = {
    restaurant: state.restaurant.name,
    weather: `${weatherInfo.temp}C ${weatherInfo.label}`,
    billedRevenue: paid,
    servedUnbilledRevenue: servedUnbilled,
    recognizedRevenue: +(paid + servedUnbilled).toFixed(2),
    inProgressRevenue: inProgress,
    billsCount: state.bills.length,
    cancelledKots: state.cancelledCount || 0,
    openTables: state.tables.filter(t => t.status !== "free").map(t => `${t.id}:${t.status}`),
    openTakeawayDelivery: getOpenOrderRefs().filter(r => r.orderType !== "Dine-In").map(r => `${r.id}:${r.orderType}:${r.total}`),
    lowStock: getLowStockItems().map(s => `${s.name} (${s.qty}${s.unit} left, min ${s.minQty})`),
    outOfStockDishes: state.menu.filter(m => !getDishAvailability(m).available).map(m => m.name),
    topMarginDishes: [...state.menu]
      .map(m => ({ name: m.name, marginPct: Math.round(((m.price - getRecipeCost(m)) / m.price) * 100) }))
      .sort((a, b) => b.marginPct - a.marginPct)
      .slice(0, 5),
    kotsByStatus: {
      new: state.kots.filter(k => k.status === "new").length,
      preparing: state.kots.filter(k => k.status === "preparing").length,
      ready: state.kots.filter(k => k.status === "ready").length,
      served: state.kots.filter(k => k.status === "served").length
    }
  };
  return callGemini({
    parts: [{
      text: `You are Bundal AI, a concise, practical operations copilot for an Indian restaurant. Reply in clean plain text with ₹ INR and short bullet points. Live state JSON: ${JSON.stringify(ctx)}\nUser question: ${question}`
    }]
  });
}

// Real Multimodal Supplier Bill Photo OCR using Google AI Studio (Gemini Vision)
async function scanBillImageWithGemini(dataUrl) {
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl || "");
  if (!match) throw new Error("Invalid image data.");
  const [, mimeType, base64Data] = match;
  const stockCatalog = state.stock.map(s => ({ id: s.id, name: s.name, unit: s.unit }));
  const prompt = `Extract this Indian restaurant supplier invoice into strict JSON with keys:
{
  "supplier": string,
  "gstin": string (empty if not visible),
  "billNo": string,
  "date": string (YYYY-MM-DD or raw),
  "items": [
    { "name": string, "qty": number, "unit": string, "rate": number, "stockId": string (best matching id from catalog or "") }
  ]
}
Match each item to this stock catalog if similar: ${JSON.stringify(stockCatalog)}. Return ONLY valid JSON.`;
  const raw = await callGemini({
    jsonMode: true,
    parts: [
      { text: prompt },
      { inlineData: { mimeType, data: base64Data } }
    ]
  });
  const parsed = JSON.parse(raw);
  if (!parsed || !Array.isArray(parsed.items)) throw new Error("Could not parse invoice line items.");
  return {
    id: "GEMINI-" + Date.now(),
    label: `${parsed.supplier || "Scanned Invoice"} — ${parsed.billNo || "OCR"}`,
    supplier: parsed.supplier || "Unknown Supplier",
    gstin: parsed.gstin || "",
    billNo: parsed.billNo || `OCR/${new Date().getFullYear()}/${Math.floor(Math.random() * 900 + 100)}`,
    date: parsed.date || new Date().toISOString().slice(0, 10),
    isRealOCR: true,
    items: parsed.items.map(it => {
      const stockId = state.stock.some(s => s.id === it.stockId) ? it.stockId : (state.stock.find(s => s.name.toLowerCase().includes((it.name || "").toLowerCase().split(" ")[0]))?.id || "");
      return {
        stockId,
        name: it.name || "Item",
        qty: Number(it.qty) || 1,
        unit: it.unit || "kg",
        rate: Number(it.rate) || 0
      };
    })
  };
}

// Optional AI fallback parser for complex Hinglish/natural-language commands in Ctrl+K
async function parseCommandWithGemini(userText) {
  const menuList = state.menu.map(m => ({ id: m.id, name: m.name, price: m.price }));
  const tables = state.tables.map(t => t.id);
  const prompt = `Convert this Indian restaurant command into strict JSON:
{ "action": "kot" | "reserve" | "restock" | "task" | "unknown",
  "tableId": string,
  "orderType": "Dine-In" | "Takeaway" | "Delivery",
  "items": [{ "menuId": string, "qty": number }],
  "note": string,
  "summary": string }
Menu: ${JSON.stringify(menuList)}
Tables: ${JSON.stringify(tables)}
Command: "${userText}"`;
  const raw = await callGemini({ jsonMode: true, parts: [{ text: prompt }] });
  return JSON.parse(raw);
}

// Free no-key Open-Meteo Weather API (graceful offline fallback)
async function loadLiveWeather() {
  try {
    const res = await fetch("https://api.open-meteo.com/v1/forecast?latitude=23.0225&longitude=72.5714&current=temperature_2m,weather_code&timezone=Asia%2FKolkata");
    if (!res.ok) throw new Error("Weather unavailable");
    const d = await res.json();
    const temp = Math.round(d.current.temperature_2m);
    const code = d.current.weather_code;
    let label = "Clear & Bright";
    let tip = "Push high-margin Paneer Tikka + Butter Naan combos!";
    if (code >= 51 && code <= 99) {
      label = "Rainy / Cloudy";
      tip = "Rainy mood! Feature hot Crispy Corn, Hara Bhara Kabab & Gulab Jamun.";
    } else if (temp >= 31) {
      label = "Hot Afternoon";
      tip = `It's ${temp}°C outside — upsell Masala Chaas, Fresh Lime Soda & Cold Coffee (74%+ margin).`;
    } else if (temp <= 21) {
      label = "Cool Breeze";
      tip = `Cool ${temp}°C evening — spotlight Sizzling Brownie & Dal Makhani.`;
    }
    weatherInfo = { loaded: true, temp, label, source: "Open-Meteo (Free, no key)", tip };
    if (typeof currentView !== "undefined" && currentView === "overview") render();
  } catch (e) {
    weatherInfo.source = "Offline fallback";
  }
}

// Free no-key TheMealDB API for dish photo/category auto-fill
async function fetchDishFromMealDB() {
  const name = document.getElementById("menuNameInput")?.value.trim();
  const note = document.getElementById("mealDbNote");
  if (!name) {
    if (note) note.textContent = "Type a dish name first (e.g. Paneer, Biryani, Brownie).";
    return;
  }
  if (note) note.textContent = "Searching free TheMealDB API…";
  try {
    const res = await fetch(`https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(name)}`);
    const data = await res.json();
    const meal = data?.meals?.[0];
    if (!meal) {
      if (note) note.textContent = "No match on TheMealDB — you can still save manually.";
      return;
    }
    document.getElementById("menuPhotoInput").value = meal.strMealThumb || "";
    if (typeof updateMenuPhotoPreview === "function") updateMenuPhotoPreview(meal.strMealThumb || "");
    if (/dessert|sweet/i.test(meal.strCategory)) document.getElementById("menuCatInput").value = "Desserts";
    else if (/starter|side/i.test(meal.strCategory)) document.getElementById("menuCatInput").value = "Starters";
    else document.getElementById("menuCatInput").value = "Mains";
    if (/vegetarian|vegan/i.test(meal.strCategory)) document.getElementById("menuVegInput").value = "true";
    if (note) note.textContent = `Auto-filled from "${meal.strMeal}" (${meal.strCategory}) via TheMealDB!`;
  } catch (e) {
    if (note) note.textContent = "Offline right now — manual entry works perfectly.";
  }
}
