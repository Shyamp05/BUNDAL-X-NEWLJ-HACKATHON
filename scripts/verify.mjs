// Zero-dependency CI & local verification script for Restaurant Bundal OS
// Run anytime with: node scripts/verify.mjs
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const JS_FILES = [
  "qr.js",
  "data.js",
  "js/store.js",
  "js/media.js",
  "js/gemini.js",
  "js/commands.js",
  "app.js",
];

// 1. JS syntax check on all app modules
for (const file of JS_FILES) {
  execFileSync(process.execPath, ["--check", path.join(ROOT, file)], { stdio: "inherit" });
}
console.log(`PASS: Syntax check (${JS_FILES.length} JS files)`);

// 2. JSON validity check
for (const file of ["manifest.json", "bundals.com-assets/assets.json"]) {
  JSON.parse(fs.readFileSync(path.join(ROOT, file), "utf8"));
}
console.log("PASS: JSON validation (manifest.json, assets.json)");

// 3. Static asset reference check
const textFiles = ["index.html", "styles.css", "manifest.json", ...JS_FILES];
const refs = new Set();
for (const file of textFiles) {
  const content = fs.readFileSync(path.join(ROOT, file), "utf8");
  for (const match of content.matchAll(/\.\/bundals\.com-assets\/[A-Za-z0-9_.\-/]+/g)) {
    if (match[0] !== "./bundals.com-assets/images/image-") refs.add(match[0]);
  }
}
const missing = [...refs].filter(r => !fs.existsSync(path.join(ROOT, r.slice(2))));
assert.deepEqual(missing, [], `Missing asset references: ${missing.join(", ")}`);
console.log(`PASS: Asset integrity (${refs.size} references verified)`);

// 4. Secret leak scan
const secretPatterns = [
  /AIza[0-9A-Za-z_-]{20,}/,
  /sk-[0-9A-Za-z_-]{20,}/,
  /ghp_[0-9A-Za-z]{20,}/,
  /github_pat_[0-9A-Za-z_]{20,}/,
  /fgmcp_[0-9A-Za-z_-]+/,
  /xox[baprs]-[0-9A-Za-z-]+/,
  /AKIA[0-9A-Z]{16}/,
];
const leaked = [];
for (const file of [...textFiles, "README.md", "CHANGELOG.md", "CONTRIBUTING.md"]) {
  const full = path.join(ROOT, file);
  if (!fs.existsSync(full)) continue;
  const content = fs.readFileSync(full, "utf8");
  for (const rx of secretPatterns) {
    if (rx.test(content)) leaked.push(`${file} matched ${rx}`);
  }
}
assert.deepEqual(leaked, [], `Potential secrets detected: ${leaked.join("; ")}`);
console.log("PASS: Secret scan (0 leaks)");

// 5. QR encoder + store + command parser unit tests
const sandbox = {
  window: {},
  document: { getElementById: () => null },
  localStorage: { getItem: () => null, setItem: () => {} },
  console,
  structuredClone,
  Date, Math, Array, Object, Number, String, RegExp, JSON, Map, Set, URL,
  Uint8Array, Int8Array, TextEncoder,
  BroadcastChannel: undefined,
  settings: { geminiKey: "", geminiModel: "gemini-3.5-flash-lite" },
  selectedTableId: "T1",
};
sandbox.window = sandbox;
vm.createContext(sandbox);
for (const file of ["qr.js", "data.js", "js/store.js", "js/commands.js"]) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, file), "utf8"), sandbox, { filename: file });
}
sandbox.state = sandbox.loadState();

// 5a. Monotonic invoice padding across 99 -> 100
sandbox.state.counters.inv = 99;
assert.equal(sandbox.nextInvId(), "INV-2026-099");
assert.equal(sandbox.nextInvId(), "INV-2026-100");

// 5b. Multi-ingredient recipe deduct & restore precision (6-decimal safe)
const s1 = sandbox.state.stock.find(s => s.id === "S1");
const initialQty = s1.qty;
sandbox.deductRecipeForItems([{ menuId: "M5", qty: 2 }]);
assert.equal(s1.qty, +(initialQty - 0.44).toFixed(6));
sandbox.restoreRecipeForItems([{ menuId: "M5", qty: 2 }]);
assert.equal(s1.qty, initialQty);

// 5c. Out-of-stock (86'd) guard
const savedQty = s1.qty;
s1.qty = 0.05;
const avail = sandbox.getDishAvailability(sandbox.state.menu.find(m => m.id === "M5"));
assert.equal(avail.available, false);
assert.equal(avail.maxPlates, 0);
s1.qty = savedQty;

// 5d. Command parser (Hinglish, STT variants, span consumption, takeaway/delivery separation)
const p1 = sandbox.parseCommandIntent("2 panner butter masala 2 garlic naan");
assert.equal(p1.kind, "kot");
assert.deepEqual(
  p1.items.map(i => [i.name, i.qty]).sort(),
  [["Butter Paneer Masala", 2], ["Garlic Naan", 2]]
);

const p2 = sandbox.parseCommandIntent("T4 do paneer tikka teen butter naan kam teekha");
assert.equal(p2.tableId, "T4");
assert.equal(p2.note, "Less spicy");
assert.deepEqual(
  p2.items.map(i => [i.name, i.qty]).sort(),
  [["Butter Naan", 3], ["Paneer Tikka", 2]]
);

const p3 = sandbox.parseCommandIntent("delivery 2 masala chaas");
assert.equal(p3.orderType, "Delivery");
assert.equal(p3.tableId, null);

// 5e. QR SVG generation check
const qrSvg = sandbox.BundalQR.renderSVG("upi://pay?pa=spiceroute@upi&pn=SpiceRoute&am=603.76&cu=INR", 180);
assert.ok(qrSvg.startsWith("<svg ") && qrSvg.includes("</svg>") && qrSvg.includes("<rect "));
console.log("PASS: Unit checks (IDs, recipes, 86'd guard, Hinglish/STT parser, QR SVG)");
console.log("ALL VERIFICATION CHECKS PASSED");
