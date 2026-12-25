# Restaurant Bundal OS

All-in-one restaurant management MVP built for the **Bundals × New LJ Hackathon** — aligned with Bundals' real product DNA (*"One box"*, *"Say it once. It gets done."*, Bill Bundals 10-check verification, Khata ledger, and Task/Payroll workflows).

Runs **offline-first at ₹0 cost**, with optional **Google AI Studio (Gemini API)** integration for live AI chat, real multimodal supplier bill photo OCR, and natural-language `Ctrl+K` command parsing.

---

## Quick Start
1. Open [index.html](index.html) directly in Chrome or Edge (zero build step, zero server required).
2. *(Optional)* Click the **Settings (gear)** icon → paste a free API key from **Google AI Studio** (`https://aistudio.google.com/apikey`) → choose `gemini-2.5-flash` → click **Test Key** → **Save Settings**.
   - Without a key (or offline), every module still works using built-in local fallbacks.
3. Click **2nd KDS** in the sidebar to open a second live-synced Kitchen Display Screen tab.

---

## Modular Architecture
Why plain ordered `<script>` tags instead of ES `import` modules? So the project runs cleanly both by **double-clicking `index.html` (`file://`)** and over **HTTPS hosting** with zero bundler or CORS errors.

| File | Responsibility |
| --- | --- |
| `index.html` | App shell, role-filtered sidebar, modals, PWA link, ARIA dialog roles |
| `styles.css` | Bundals design tokens, local `@font-face` WOFF2 fonts, fixed sidebar, print receipt & responsive `1440px` / `390px` layouts |
| `data.js` | Official `bundals.com-assets` registry, seed company (*Spice Route Kitchen*), monotonic counters, multi-ingredient recipes & demo invoices |
| `qr.js` | Zero-dependency ISO/IEC 18004 Reed-Solomon QR SVG encoder (real scannable UPI QR & Table QR menus) |
| `js/store.js` | `localStorage` persistence (`v4` + legacy migration), monotonic KOT/Invoice IDs, recipe deduction/restore, 86'd availability guard, `BroadcastChannel` sync & RBAC config |
| `js/media.js` | Web Audio kitchen chimes, Web Speech voice capture/callouts, toast with Undo action, custom in-app Confirm Modal, fullscreen helper |
| `js/gemini.js` | Google AI Studio client (`Test Key`, Copilot, **Multimodal Bill Photo OCR**, AI `Ctrl+K` fallback) + free Open-Meteo weather & TheMealDB auto-fill |
| `js/commands.js` | *"Say it once"* Hinglish + English parser (`do`/`teen`/`char`, `chaas`, `roti`, `jain`, `kam teekha`, `parcel`) with live preview chips |
| `app.js` | All 11 staff views + `#guest?table=T4` mobile self-order mode |
| `manifest.json` | Installable PWA manifest using Bundals icons |

---

## Zero-Cost API & Tech Matrix
- **Google AI Studio (`gemini-2.5-flash` / `2.0-flash` / `2.5-flash-lite`)** — Optional BYO key stored only in browser `localStorage` (never hardcoded). Powers Bundal AI, real supplier **Bill Photo OCR**, and fallback `Ctrl+K` parsing.
- **Open-Meteo Weather API** — Free, no key. Pulls live Ahmedabad weather for upsell tips (with offline fallback).
- **TheMealDB API** — Free, no key. Dish photo/category auto-fill in Menu modal.
- **Browser-Native APIs** — `BroadcastChannel`, `Web Speech API`, `Web Audio API`, `localStorage`, `FileReader`, `Fullscreen API`.
- **Offline QR (`qr.js`)** — Real ISO/IEC 18004 UPI QR (`upi://pay?...`).

---

## Honest Engineering Trade-Offs (For Code Review)
- **`BroadcastChannel`** syncs live across **tabs/windows on the same browser/device**. For multi-phone/tablet production sync, swap the 15-line `syncChannel` adapter in `js/store.js` to Firebase Realtime DB or Supabase Realtime.
- **Table QR over `file://`** cannot be opened by an external phone camera. Deploy this folder free on **GitHub Pages / Netlify Drop / Cloudflare Pages** (₹0) to make table QR menus genuinely scannable by diners.
- **`localStorage`** is ideal for an offline-first ₹0 hackathon MVP; a multi-branch production launch would move state behind a Postgres REST API with server-side auth & RBAC.
- **API keys are never committed or hardcoded** — entered at runtime in Settings and saved only in the user's browser.

---

## 60-Second Hackathon Demo Flow
1. Click **2nd KDS** in the sidebar to open the Kitchen Screen side by side.
2. Press **`Ctrl+K`**, speak or click **`"T4 do paneer tikka teen butter naan kam teekha"`** → watch the live preview chip, instant sync to KDS, chime, and multi-ingredient stock deduction.
3. On **Kitchen Screen**, click **Cancel** on a KOT to show automatic stock restoration + **Undo** toast; click **Mark Ready** to hear the voice callout.
4. Switch **Active Role** (`Owner` → `Captain` → `Chef` → `Cashier`) to show real role-filtered navigation.
5. Open **Billing & UPI** → show the scannable **UPI QR**, **Split Bill**, **WhatsApp Receipt**, and **Daily Z-Report**.
6. Open **Stock & Bills → Scan Supplier Bill** → upload a real bill photo with your Google AI Studio key for live Gemini Vision OCR + 10 automated checks, or use a Demo Invoice preset.
"# BUNDAL-X-NEWLJ-HACKATHON" 
