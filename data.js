// Seed data & official Bundals asset registry — offline-first, zero API cost
const BUNDALS_ASSETS = {
  base: "./bundals.com-assets",
  logo: "./bundals.com-assets/images/image-1.png",
  mascotClean: "./bundals.com-assets/images/image-33.png",
  mascotMini: "./bundals.com-assets/images/image-19.webp",
  heroVideo: "./bundals.com-assets/videos/hero-v4-1080.mp4",
  heroPoster: "./bundals.com-assets/images/image-21.jpg",
  ogCard: "./bundals.com-assets/images/image-23.jpg",
  oneBoxCard: "./bundals.com-assets/images/image-34.jpg",
  underlineAmber: "./bundals.com-assets/images/image-378.svg",
  underlineTeal: "./bundals.com-assets/images/image-194.svg",
  arrowCurve: "./bundals.com-assets/images/image-41.svg",
  plushies: {
    chef: "./bundals.com-assets/images/image-17.webp",
    bill: "./bundals.com-assets/images/image-3.webp",
    logistics: "./bundals.com-assets/images/image-5.webp",
    support: "./bundals.com-assets/images/image-6.webp",
    payroll: "./bundals.com-assets/images/image-7.webp",
    tasks: "./bundals.com-assets/images/image-8.webp",
    lead: "./bundals.com-assets/images/image-9.webp",
    social: "./bundals.com-assets/images/image-10.webp",
    education: "./bundals.com-assets/images/image-11.webp",
    realestate: "./bundals.com-assets/images/image-12.webp",
    manufacturing: "./bundals.com-assets/images/image-13.webp",
    medical: "./bundals.com-assets/images/image-14.webp",
    finance: "./bundals.com-assets/images/image-15.webp",
    services: "./bundals.com-assets/images/image-16.webp",
    retail: "./bundals.com-assets/images/image-18.webp",
    ca: "./bundals.com-assets/images/image-4.webp"
  },
  icons: {
    overview: "./bundals.com-assets/images/image-49.svg",
    tables: "./bundals.com-assets/images/image-180.svg",
    orders: "./bundals.com-assets/images/image-43.svg",
    bag: "./bundals.com-assets/images/image-44.svg",
    kitchen: "./bundals.com-assets/images/image-141.svg",
    menu: "./bundals.com-assets/images/image-52.svg",
    khata: "./bundals.com-assets/images/image-51.svg",
    billing: "./bundals.com-assets/images/image-47.svg",
    rupeeHand: "./bundals.com-assets/images/image-145.svg",
    invoice: "./bundals.com-assets/images/image-64.svg",
    stock: "./bundals.com-assets/images/image-46.svg",
    warehouse: "./bundals.com-assets/images/image-95.svg",
    pallet: "./bundals.com-assets/images/image-96.svg",
    boxOk: "./bundals.com-assets/images/image-98.svg",
    alert: "./bundals.com-assets/images/image-173.svg",
    ai: "./bundals.com-assets/images/image-66.svg",
    search: "./bundals.com-assets/images/image-63.svg",
    pie: "./bundals.com-assets/images/image-144.svg",
    percent: "./bundals.com-assets/images/image-61.svg",
    award: "./bundals.com-assets/images/image-147.svg",
    export: "./bundals.com-assets/images/image-179.svg",
    delivery: "./bundals.com-assets/images/image-94.svg",
    takeaway: "./bundals.com-assets/images/image-44.svg",
    dinein: "./bundals.com-assets/images/image-97.svg",
    checklist: "./bundals.com-assets/images/image-172.svg",
    served: "./bundals.com-assets/images/image-102.svg",
    wallet: "./bundals.com-assets/images/image-48.svg",
    walletTeal: "./bundals.com-assets/images/image-148.svg",
    calendar: "./bundals.com-assets/images/image-58.svg",
    people: "./bundals.com-assets/images/image-90.svg",
    tag: "./bundals.com-assets/images/image-89.svg",
    ticket: "./bundals.com-assets/images/image-171.svg",
    refresh: "./bundals.com-assets/images/image-175.svg",
    bank: "./bundals.com-assets/images/image-149.svg",
    weather: "./bundals.com-assets/images/image-139.svg",
    gear: "./bundals.com-assets/images/image-177.svg"
  },
  plushCast: [
    { key: "chef", name: "Chef Bundal", role: "Kitchen & Restaurant OS", file: "image-17.webp", activeIn: "Hero · KDS" },
    { key: "bill", name: "Bill Bundal", role: "GST Invoices & Bill Scan", file: "image-3.webp", activeIn: "Billing · Scan" },
    { key: "logistics", name: "Stock Bundal", role: "Inventory & Supplier PO", file: "image-5.webp", activeIn: "Stock" },
    { key: "support", name: "Bundal AI", role: "Voice & Local Copilot", file: "image-6.webp", activeIn: "AI Chat" },
    { key: "payroll", name: "Revenue Bundal", role: "Cashflow & Khata Dues", file: "image-7.webp", activeIn: "Billing · Khata" },
    { key: "services", name: "Floor Bundal", role: "Digital POS & Tables", file: "image-16.webp", activeIn: "Tables · QR" },
    { key: "retail", name: "Orders Bundal", role: "Cart & Digital Menu QR", file: "image-18.webp", activeIn: "KOT Builder" },
    { key: "ca", name: "Margin Bundal", role: "Food Cost & Tax Audit", file: "image-4.webp", activeIn: "Menu" },
    { key: "tasks", name: "Task Bundal", role: "Say it once · Shifts", file: "image-8.webp", activeIn: "Team & Tasks" },
    { key: "lead", name: "Guest Bundal", role: "CRM & Repeat Diners", file: "image-9.webp", activeIn: "Khata" },
    { key: "realestate", name: "Venue Bundal", role: "Zones & Branch Seating", file: "image-12.webp", activeIn: "Floor Zones" },
    { key: "social", name: "Social Bundal", role: "WhatsApp & Offers", file: "image-10.webp", activeIn: "Receipts" },
    { key: "education", name: "Tutor Bundal", role: "Training & Staff SOPs", file: "image-11.webp", activeIn: "Ecosystem" },
    { key: "manufacturing", name: "Prep Bundal", role: "Central Kitchen Batch", file: "image-13.webp", activeIn: "Ecosystem" },
    { key: "medical", name: "Clinic Bundal", role: "Food Safety & Hygiene", file: "image-14.webp", activeIn: "Ecosystem" },
    { key: "finance", name: "Finance Bundal", role: "P&L & Monthly Ledger", file: "image-15.webp", activeIn: "Analytics" }
  ],
  iconGroups: {
    "Restaurant Core (bfd)": { start: 42, end: 56 },
    "Billing & Docs (fd)": { start: 58, end: 72 },
    "Logistics & Delivery (lfd)": { start: 88, end: 102 },
    "People & Payroll (pfd)": { start: 138, end: 149 },
    "Tasks & Floor (tfd)": { start: 170, end: 181 }
  }
};

// Sample supplier bills for Bill Bundals-style 10-check automated entry
const SAMPLE_SUPPLIER_BILLS = [
  {
    id: "SB-AMUL-412",
    label: "Amul Dairy — Paneer & Milk",
    supplier: "Amul Dairy Distributors",
    gstin: "24AAACA1234F1Z5",
    billNo: "AD/2026/0412",
    date: "2026-12-24",
    items: [
      { stockId: "S1", name: "Paneer (Fresh)", qty: 6, unit: "kg", rate: 340 },
      { stockId: "S8", name: "Milk & Curd", qty: 10, unit: "L", rate: 64 }
    ]
  },
  {
    id: "SB-KISAN-889",
    label: "Kisan Mandi — Veggies & Limes",
    supplier: "Kisan Mandi Fresh Co.",
    gstin: "24BBKCM5678G1Z2",
    billNo: "KM/2026/0889",
    date: "2026-12-24",
    items: [
      { stockId: "S9", name: "Limes & Mint", qty: 4, unit: "kg", rate: 110 },
      { stockId: "S5", name: "Fresh Veggies Mix", qty: 8, unit: "kg", rate: 75 }
    ]
  },
  {
    id: "SB-METRO-204",
    label: "Metro Cash — Corn & Sauces",
    supplier: "Metro Cash & Carry",
    gstin: "24AABCM9981H1Z9",
    billNo: "MC/2026/0204",
    date: "2026-12-24",
    items: [
      { stockId: "S6", name: "Sweet Corn & Sauces", qty: 5, unit: "kg", rate: 165 },
      { stockId: "S3", name: "Basmati Rice", qty: 10, unit: "kg", rate: 115 }
    ]
  }
];

function minsAgo(m) {
  return Date.now() - m * 60000;
}

const SEED_DATA = {
  updatedAt: 0,
  syncId: "",
  counters: { kot: 107, inv: 84 },
  cancelledCount: 0,
  restaurant: {
    name: "Spice Route Kitchen",
    branch: "Vaishnodevi Circle, Ahmedabad",
    gstin: "24AABCS1429B1Z5",
    phone: "919825011223",
    upiId: "spiceroute@upi",
    taxRate: 0.05,
    publicUrl: ""
  },
  tables: [
    { id: "T1", name: "T1", seats: 2, zone: "AC Hall", status: "free", guests: 0, since: null, reservedFor: "" },
    { id: "T2", name: "T2", seats: 4, zone: "AC Hall", status: "occupied", guests: 3, since: "12:18 PM", reservedFor: "" },
    { id: "T3", name: "T3", seats: 4, zone: "AC Hall", status: "billing", guests: 4, since: "11:42 AM", reservedFor: "" },
    { id: "T4", name: "T4", seats: 6, zone: "AC Hall", status: "occupied", guests: 5, since: "12:25 PM", reservedFor: "" },
    { id: "T5", name: "T5", seats: 2, zone: "Window", status: "free", guests: 0, since: null, reservedFor: "" },
    { id: "T6", name: "T6", seats: 4, zone: "Window", status: "reserved", guests: 4, since: "1:30 PM", reservedFor: "Shah Family" },
    { id: "T7", name: "T7", seats: 4, zone: "Rooftop", status: "free", guests: 0, since: null, reservedFor: "" },
    { id: "T8", name: "T8", seats: 6, zone: "Rooftop", status: "free", guests: 0, since: null, reservedFor: "" },
    { id: "T9", name: "T9", seats: 8, zone: "Family", status: "free", guests: 0, since: null, reservedFor: "" },
    { id: "T10", name: "T10", seats: 2, zone: "Rooftop", status: "free", guests: 0, since: null, reservedFor: "" }
  ],
  menu: [
    { id: "M1", name: "Paneer Tikka", category: "Starters", price: 240, cost: 92, veg: true, prepMin: 12, stockKey: "S1", stockUse: 0.25, recipe: [{ stockId: "S1", qty: 0.2 }, { stockId: "S5", qty: 0.1 }, { stockId: "S8", qty: 0.05 }], photo: "https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=800&auto=format&fit=crop&q=80" },
    { id: "M2", name: "Crispy Corn Chilly", category: "Starters", price: 190, cost: 64, veg: true, prepMin: 10, stockKey: "S6", stockUse: 0.2, recipe: [{ stockId: "S6", qty: 0.2 }, { stockId: "S5", qty: 0.08 }], photo: "./menu-images/crispy-corn-chilly.jpg" },
    { id: "M3", name: "Hara Bhara Kabab", category: "Starters", price: 210, cost: 72, veg: true, prepMin: 11, stockKey: "S5", stockUse: 0.2, recipe: [{ stockId: "S5", qty: 0.2 }, { stockId: "S1", qty: 0.05 }], photo: "./menu-images/hara-bhara-kabab.jpg" },
    { id: "M4", name: "Chicken Malai Tikka", category: "Starters", price: 290, cost: 118, veg: false, prepMin: 14, stockKey: "S7", stockUse: 0.25, recipe: [{ stockId: "S7", qty: 0.25 }, { stockId: "S8", qty: 0.08 }], photo: "https://images.unsplash.com/photo-1532550907401-a500c9a57435?w=800&auto=format&fit=crop&q=80" },
    { id: "M5", name: "Butter Paneer Masala", category: "Mains", price: 280, cost: 105, veg: true, prepMin: 15, stockKey: "S1", stockUse: 0.25, recipe: [{ stockId: "S1", qty: 0.22 }, { stockId: "S2", qty: 0.08 }, { stockId: "S8", qty: 0.08 }], photo: "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=800&auto=format&fit=crop&q=80" },
    { id: "M6", name: "Dal Makhani", category: "Mains", price: 230, cost: 74, veg: true, prepMin: 12, stockKey: "S2", stockUse: 0.25, recipe: [{ stockId: "S2", qty: 0.25 }, { stockId: "S8", qty: 0.06 }], photo: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=800&auto=format&fit=crop&q=80" },
    { id: "M7", name: "Veg Hyderabadi Biryani", category: "Mains", price: 260, cost: 88, veg: true, prepMin: 16, stockKey: "S3", stockUse: 0.3, recipe: [{ stockId: "S3", qty: 0.28 }, { stockId: "S5", qty: 0.12 }, { stockId: "S8", qty: 0.06 }], photo: "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=800&auto=format&fit=crop&q=80" },
    { id: "M8", name: "Chicken Dum Biryani", category: "Mains", price: 320, cost: 128, veg: false, prepMin: 18, stockKey: "S7", stockUse: 0.3, recipe: [{ stockId: "S7", qty: 0.25 }, { stockId: "S3", qty: 0.25 }, { stockId: "S8", qty: 0.05 }], photo: "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=800&auto=format&fit=crop&q=80" },
    { id: "M9", name: "Butter Naan", category: "Breads", price: 55, cost: 14, veg: true, prepMin: 5, stockKey: "S4", stockUse: 0.15, recipe: [{ stockId: "S4", qty: 0.14 }, { stockId: "S8", qty: 0.02 }], photo: "./menu-images/butter-naan.jpg" },
    { id: "M10", name: "Garlic Naan", category: "Breads", price: 70, cost: 18, veg: true, prepMin: 6, stockKey: "S4", stockUse: 0.15, recipe: [{ stockId: "S4", qty: 0.14 }, { stockId: "S5", qty: 0.02 }], photo: "./menu-images/garlic-naan.jpg" },
    { id: "M11", name: "Tandoori Roti", category: "Breads", price: 35, cost: 9, veg: true, prepMin: 4, stockKey: "S4", stockUse: 0.12, recipe: [{ stockId: "S4", qty: 0.12 }], photo: "./menu-images/tandoori-roti.jpg" },
    { id: "M12", name: "Masala Chaas", category: "Drinks", price: 65, cost: 16, veg: true, prepMin: 3, stockKey: "S8", stockUse: 0.25, recipe: [{ stockId: "S8", qty: 0.22 }], photo: "./menu-images/masala-chaas.jpg" },
    { id: "M13", name: "Fresh Lime Soda", category: "Drinks", price: 80, cost: 18, veg: true, prepMin: 3, stockKey: "S9", stockUse: 0.1, recipe: [{ stockId: "S9", qty: 0.1 }], photo: "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=800&auto=format&fit=crop&q=80" },
    { id: "M14", name: "Cold Coffee", category: "Drinks", price: 130, cost: 34, veg: true, prepMin: 5, stockKey: "S8", stockUse: 0.25, recipe: [{ stockId: "S8", qty: 0.25 }], photo: "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=800&auto=format&fit=crop&q=80" },
    { id: "M15", name: "Gulab Jamun (2 pcs)", category: "Desserts", price: 110, cost: 32, veg: true, prepMin: 4, stockKey: "S10", stockUse: 0.15, recipe: [{ stockId: "S10", qty: 0.15 }], photo: "./menu-images/gulab-jamun.jpg" },
    { id: "M16", name: "Sizzling Brownie", category: "Desserts", price: 190, cost: 58, veg: true, prepMin: 7, stockKey: "S10", stockUse: 0.2, recipe: [{ stockId: "S10", qty: 0.2 }, { stockId: "S8", qty: 0.05 }], photo: "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=800&auto=format&fit=crop&q=80" }
  ],
  stock: [
    { id: "S1", name: "Paneer (Fresh)", unit: "kg", qty: 3.4, minQty: 4.0, unitCost: 340, supplier: "Amul Dairy", phone: "919825010101" },
    { id: "S2", name: "Black Dal & Cream", unit: "kg", qty: 6.5, minQty: 2.5, unitCost: 220, supplier: "GrainHub", phone: "919825020202" },
    { id: "S3", name: "Basmati Rice", unit: "kg", qty: 14.0, minQty: 5.0, unitCost: 115, supplier: "GrainHub", phone: "919825020202" },
    { id: "S4", name: "Tandoor Flour (Atta/Maida)", unit: "kg", qty: 11.2, minQty: 5.0, unitCost: 48, supplier: "Shakti Mills", phone: "919825030303" },
    { id: "S5", name: "Fresh Veggies Mix", unit: "kg", qty: 5.8, minQty: 3.0, unitCost: 75, supplier: "Kisan Mandi", phone: "919825040404" },
    { id: "S6", name: "Sweet Corn & Sauces", unit: "kg", qty: 1.9, minQty: 2.5, unitCost: 165, supplier: "Metro Cash", phone: "919825050505" },
    { id: "S7", name: "Chicken (Boneless)", unit: "kg", qty: 4.8, minQty: 3.0, unitCost: 320, supplier: "FreshMeat Co", phone: "919825060606" },
    { id: "S8", name: "Milk & Curd", unit: "L", qty: 7.5, minQty: 4.0, unitCost: 64, supplier: "Amul Dairy", phone: "919825010101" },
    { id: "S9", name: "Limes & Mint", unit: "kg", qty: 1.1, minQty: 1.5, unitCost: 110, supplier: "Kisan Mandi", phone: "919825040404" },
    { id: "S10", name: "Dessert Base & Syrup", unit: "kg", qty: 4.2, minQty: 2.0, unitCost: 190, supplier: "SweetCraft", phone: "919825070707" }
  ],
  kots: [
    {
      id: "KOT-104",
      tableId: "T2",
      orderType: "Dine-In",
      time: "12:20 PM",
      createdAt: minsAgo(11),
      status: "preparing",
      note: "Less spicy",
      items: [
        { menuId: "M5", name: "Butter Paneer Masala", qty: 1, price: 280 },
        { menuId: "M9", name: "Butter Naan", qty: 3, price: 55 },
        { menuId: "M12", name: "Masala Chaas", qty: 2, price: 65 }
      ]
    },
    {
      id: "KOT-105",
      tableId: "T4",
      orderType: "Dine-In",
      time: "12:26 PM",
      createdAt: minsAgo(4),
      status: "new",
      note: "Serve starters first",
      items: [
        { menuId: "M1", name: "Paneer Tikka", qty: 2, price: 240 },
        { menuId: "M2", name: "Crispy Corn Chilly", qty: 1, price: 190 },
        { menuId: "M8", name: "Chicken Dum Biryani", qty: 2, price: 320 }
      ]
    },
    {
      id: "KOT-106",
      tableId: "DL-106",
      orderType: "Delivery",
      deliveryChannel: "Swiggy",
      customerName: "Priya Mehta",
      orderRef: "SWG-842",
      phone: "9825044556",
      address: "SG Highway, Ahmedabad",
      time: "12:31 PM",
      createdAt: minsAgo(16),
      status: "new",
      note: "Pack chutney separately",
      items: [
        { menuId: "M7", name: "Veg Hyderabadi Biryani", qty: 2, price: 260 },
        { menuId: "M13", name: "Fresh Lime Soda", qty: 2, price: 80 }
      ]
    },
    {
      id: "KOT-103",
      tableId: "T3",
      orderType: "Dine-In",
      time: "11:46 AM",
      createdAt: minsAgo(8),
      status: "ready",
      note: "Jain preparation",
      items: [
        { menuId: "M6", name: "Dal Makhani", qty: 2, price: 230 },
        { menuId: "M10", name: "Garlic Naan", qty: 4, price: 70 },
        { menuId: "M15", name: "Gulab Jamun (2 pcs)", qty: 2, price: 110 }
      ]
    }
  ],
  bills: [
    {
      id: "INV-2026-081",
      tableId: "T1",
      orderType: "Dine-In",
      time: "11:10 AM",
      payment: "UPI",
      subtotal: 760,
      tax: 38,
      discount: 0,
      total: 798,
      items: [
        { name: "Paneer Tikka", qty: 1, price: 240 },
        { name: "Veg Hyderabadi Biryani", qty: 2, price: 260 }
      ]
    },
    {
      id: "INV-2026-082",
      tableId: "TA-082",
      orderType: "Takeaway",
      customerName: "Walk-in Guest",
      pickupTime: "ASAP (15 min)",
      time: "11:32 AM",
      payment: "Card",
      subtotal: 540,
      tax: 27,
      discount: 40,
      total: 527,
      items: [
        { name: "Chicken Malai Tikka", qty: 1, price: 290 },
        { name: "Cold Coffee", qty: 1, price: 130 },
        { name: "Butter Naan", qty: 2, price: 55 }
      ]
    },
    {
      id: "INV-2026-083",
      tableId: "DL-083",
      orderType: "Delivery",
      deliveryChannel: "Direct",
      customerName: "Arjun Patel",
      phone: "9825077889",
      address: "Vaishnodevi Circle",
      time: "11:55 AM",
      payment: "Cash",
      subtotal: 890,
      tax: 44.5,
      discount: 0,
      total: 934.5,
      items: [
        { name: "Butter Paneer Masala", qty: 1, price: 280 },
        { name: "Dal Makhani", qty: 1, price: 230 },
        { name: "Sizzling Brownie", qty: 2, price: 190 }
      ]
    }
  ],
  khata: [
    { id: "K1", name: "New LJ Faculty Lounge", phone: "919825011100", balance: 4250, limit: 10000, lastVisit: "Yesterday", note: "Monthly lunch tab" },
    { id: "K2", name: "Patel Traders (Vaishnodevi)", phone: "919825022200", balance: 2890, limit: 8000, lastVisit: "2 days ago", note: "Corporate snacks" },
    { id: "K3", name: "Mehta Family", phone: "919825033300", balance: 0, limit: 5000, lastVisit: "Today", note: "Cleared via UPI" }
  ],
  supplierBills: [
    { billNo: "GM/2026/0198", supplier: "GrainHub", date: "2026-12-22", itemsCount: 2, total: 3420, checks: "10/10" }
  ],
  staff: [
    { id: "ST1", initials: "RS", name: "Rakesh Solanki", role: "Head Chef", shift: "Morning", pay: "₹22,000/mo", present: true, color: "#E4570F" },
    { id: "ST2", initials: "PD", name: "Pooja Desai", role: "Floor Captain", shift: "Full Day", pay: "₹16,500/mo", present: true, color: "#1A56DB" },
    { id: "ST3", initials: "KS", name: "Kiran Solanki", role: "Tandoor Chef", shift: "Morning", pay: "₹18,000/mo", present: true, color: "#0F9F6E" },
    { id: "ST4", initials: "MP", name: "Meena Parmar", role: "Cashier & Khata", shift: "Full Day", pay: "₹15,000/mo", present: true, color: "#6D28D9" },
    { id: "ST5", initials: "IS", name: "Imran Shaikh", role: "Delivery Rider", shift: "Evening", pay: "₹480/day", present: false, color: "#D97706" }
  ],
  tasks: [
    { id: "TK1", title: "Restock Fresh Paneer before 1:00 PM rush", assignee: "Rakesh Solanki", initials: "RS", due: "1:00 PM", status: "late" },
    { id: "TK2", title: "Prep 40 Tandoor dough balls for dinner shift", assignee: "Kiran Solanki", initials: "KS", due: "5:30 PM", status: "pending" },
    { id: "TK3", title: "Print Table T1–T10 QR standees & wipe AC hall", assignee: "Pooja Desai", initials: "PD", due: "12:15 PM", status: "done" },
    { id: "TK4", title: "Send monthly Khata reminder to New LJ Faculty", assignee: "Meena Parmar", initials: "MP", due: "6:00 PM", status: "pending" }
  ],
  hourlyBaseline: [
    { label: "9a", value: 420 },
    { label: "10a", value: 680 },
    { label: "11a", value: 1325 },
    { label: "12p", value: 2150 },
    { label: "1p", value: 1890 },
    { label: "2p", value: 940 }
  ]
};
