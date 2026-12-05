(function () {
  "use strict";

  const SESSION_KEY = "kb_admin101_session_v1";
  const CUSTOM_AUTH_KEY = "kb_admin101_custom_auth_v1";
  const PREVIEW_CAT_KEY = "kudra_studio_preview_catalog";
  const GEMINI_KEY_STORAGE = "kb_browser_gemini_key";

  const STORAGE = {
    orders: "kb_admin_orders_v1",
    inventory: "kb_admin_inventory_v1",
    invoices: "kb_admin_invoices_v1",
    viewings: "kb_admin_viewings_v1",
    clients: "kb_admin_clients_v1",
    purchases: "kb_admin_purchases_v1",
    blog: "kb_admin_blog_v1",
    reviews: "kb_admin_reviews_v1",
    languages: "kb_admin_languages_v1",
    roles: "kb_admin_roles_v1"
  };

  // ── Helpers ───────────────────────────────────────────────────
  const $ = (id) => document.getElementById(id);
  const esc = (s) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const eur = (n) => "€" + Math.round(Number(n) || 0).toLocaleString("en-US");

  function resolveImgSrc(src) {
    if (!src) return "../images/branch-ceiling-xl-edison.jpg";
    if (/^(data:|https?:|\/|\.\.\/)/.test(src)) return src;
    return "../" + src.replace(/^\.?\//, "");
  }

  function normalizeImgForCatalog(src) {
    if (!src) return "";
    if (src.startsWith("../images/")) return src.slice(3);
    return src;
  }

  function loadStore(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) || (parsed && typeof parsed === "object")) return parsed;
      }
    } catch {}
    return JSON.parse(JSON.stringify(fallback));
  }

  function saveStore(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }

  async function pbkdf2Hex(input, salt, iterations = 100000) {
    const enc = new TextEncoder();
    const keyMat = await crypto.subtle.importKey("raw", enc.encode(input), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: enc.encode(salt), iterations, hash: "SHA-256" },
      keyMat,
      256
    );
    return Array.from(new Uint8Array(bits))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  function randomHex(bytes = 16) {
    const arr = new Uint8Array(bytes);
    crypto.getRandomValues(arr);
    return Array.from(arr)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  // ── Seed Data for Sundun Pages ────────────────────────────────
  const SEEDS = {
    orders: [
      { id: "KB-HOLD-2026-4102", client: "Nordiska Arkitekter AB", email: "spec@nordiska-ark.se", country: "Sweden", tier: "Nordic Architect (-20%)", item: "Gauja Ravine Arch · II", total: 1960, status: "Quoted", date: "2026-12-05" },
      { id: "KB-HOLD-2026-3988", client: "Mārtiņš Ozols", email: "m.ozols@riga-estates.lv", country: "Latvia", tier: "Private Collector", item: "Vidzeme Mystery Canopy · III", total: 4400, status: "48h Hold", date: "2026-12-04" },
      { id: "KB-HOLD-2026-3840", client: "Studio Havn Copenhagen", email: "projects@studiohavn.dk", country: "Denmark", tier: "Hospitality (-25%)", item: "Sigulda Hollow Halo · IV + Cēsis Limb · VI", total: 2663, status: "In Production", date: "2026-12-01" }
    ],
    inventory: [
      { sku: "TIM-BOG-3200", name: "3,200-Yr Latvian Bog Oak Limbs (7–9% MC)", category: "Timber", qty: 6, unit: "boughs", min: 3, cost: 220 },
      { sku: "TIM-BIR-140", name: "Winter-Felled Silver & Curly Birch", category: "Timber", qty: 11, unit: "boughs", min: 4, cost: 95 },
      { sku: "TIM-ASH-SP", name: "Spalted Gauja Ravine Ash", category: "Timber", qty: 5, unit: "boughs", min: 3, cost: 110 },
      { sku: "LED-CRI98-27", name: "24V SELV CRI 98 2700K Optical LED Ribbon", category: "Electronics", qty: 42, unit: "meters", min: 15, cost: 18 },
      { sku: "DRV-DALI2-60", name: "CE DALI-2 / Casambi 24V Dimming Driver", category: "Electronics", qty: 9, unit: "pcs", min: 5, cost: 58 },
      { sku: "BLB-ST64-AMB", name: "Hand-Blown ST64 Amber Edison Filament Bulbs", category: "Bulbs", qty: 34, unit: "pcs", min: 12, cost: 14 },
      { sku: "HW-BRASS-PLQ", name: "Engraved Solid Riga Brass Serial Plaques", category: "Hardware", qty: 14, unit: "pcs", min: 9, cost: 16 }
    ],
    invoices: [
      { no: "INV-2026-019", client: "Mārtiņš Ozols", country: "Latvia", net: 3636, vat: 764, total: 4400, status: "Sent", date: "2026-12-04" },
      { no: "INV-2026-018", client: "Nordiska Arkitekter AB (EU Reverse Charge)", country: "Sweden", net: 2120, vat: 0, total: 2120, status: "Draft", date: "2026-12-05" },
      { no: "INV-2026-017", client: "Studio Havn ApS", country: "Denmark", net: 2823, vat: 0, total: 2823, status: "Paid", date: "2026-11-28" }
    ],
    viewings: [
      { id: "KB-COFFER-8812", client: "Karin Lindqvist Studio", email: "karin@lindqvist-int.se", country: "Sweden", city: "Stockholm", item: "Nordic & Baltic Timber & Brass Coffer (€0)", status: "DHL Scheduled", date: "2026-12-05" },
      { id: "KB-COFFER-8744", client: "Līga Bērziņa", email: "liga@jurmalavilla.lv", country: "Latvia", city: "Jūrmala (Bulduri)", item: "Lot VII/IX · Pierīga Root-Crown (14-Day Viewing)", status: "Approved", date: "2026-12-03" }
    ],
    clients: [
      { name: "Nordiska Arkitekter AB", email: "spec@nordiska-ark.se", country: "Sweden", tier: "Architect (-20%)", spend: 1960, notes: "Boutique Stockholm residential studio, requests DALI-2." },
      { name: "Studio Havn ApS", email: "projects@studiohavn.dk", country: "Denmark", tier: "Hospitality (-25%)", spend: 2823, notes: "Nordic seafood restaurant lighting specifier." },
      { name: "Mārtiņš Ozols", email: "m.ozols@riga-estates.lv", country: "Latvia", tier: "Private Collector", spend: 4400, notes: "Klusais centrs penthouse collector." },
      { name: "Atelier Fjord AS", email: "hello@atelierfjord.no", country: "Norway", tier: "Architect (-20%)", spend: 0, notes: "Requested timber sample coffer for Oslo villa." }
    ],
    purchases: [
      { po: "PO-2026-041", supplier: "Ķemeri Sustainable Windfall Forestry", item: "Sub-fossil bog oak recovery & transport", amount: 1180, status: "Received", date: "2026-11-18" },
      { po: "PO-2026-042", supplier: "Baltic Optical Lighting SIA", item: "50m CRI 98 2700K LED + 10x Casambi drivers", amount: 940, status: "Ordered", date: "2026-12-02" },
      { po: "PO-2026-043", supplier: "Riga Fine Metalworks", item: "Turned solid brass canopies & serial plaques", amount: 460, status: "Received", date: "2026-11-26" }
    ],
    blog: [
      { id: "post-1", title: "Why 18-Month Kiln Curing Matters for Nordic Winter Interiors", slug: "nordic-winter-curing", status: "Published", date: "2026-12-01", excerpt: "How equilibrium moisture at 7–9% MC prevents warping in heated Scandinavian homes." },
      { id: "post-2", title: "Recovering 3,200-Year Latvian Bog Oak from Ķemeri Peat", slug: "kemeri-bog-oak-provenance", status: "Draft", date: "2026-12-05", excerpt: "Inside our Winter Solstice zero-felling sanctuary harvests within 50 km of Riga." }
    ],
    reviews: [
      { id: "rev-1", author: "Henrik S. — Stockholm", piece: "Gauja Ravine Arch · II", rating: 5, status: "Published", text: "The CRI 98 warm light grazing untouched silver birch bark reads like museum sculpture." },
      { id: "rev-2", author: "Freja M. — Copenhagen", piece: "Sigulda Hollow Halo · IV", rating: 5, status: "Pending", text: "Seamless Casambi integration and spotless ISPM-15 crate arrival in 8 days." }
    ],
    languages: [
      { code: "EN", name: "English (Nordic & International)", currency: "EUR (€)", status: "Active", coverage: 100 },
      { code: "LV", name: "Latvian (Latviešu)", currency: "EUR (€)", status: "Planned", coverage: 35 },
      { code: "SV", name: "Swedish (Svenska)", currency: "EUR / SEK", status: "Planned", coverage: 20 },
      { code: "DA", name: "Danish (Dansk)", currency: "EUR / DKK", status: "Planned", coverage: 15 },
      { code: "NO", name: "Norwegian (Norsk)", currency: "EUR / NOK", status: "Planned", coverage: 15 }
    ],
    roles: [
      { role: "Super Admin / Founder", members: 1, perms: { orders: true, inventory: true, invoices: true, viewings: true, items: true, aiStudio: true, clients: true, roles: true } },
      { role: "Master Joiner (Riga Atelier)", members: 2, perms: { orders: true, inventory: true, invoices: false, viewings: true, items: true, aiStudio: true, clients: false, roles: false } },
      { role: "Nordic Trade Concierge", members: 1, perms: { orders: true, inventory: false, invoices: true, viewings: true, items: false, aiStudio: false, clients: true, roles: false } }
    ]
  };

  // ── App State ─────────────────────────────────────────────────
  const state = {
    user: null,
    page: "dashboard",
    search: "",
    pieces: [],
    health: null,
    orders: loadStore(STORAGE.orders, SEEDS.orders),
    inventory: loadStore(STORAGE.inventory, SEEDS.inventory),
    invoices: loadStore(STORAGE.invoices, SEEDS.invoices),
    viewings: loadStore(STORAGE.viewings, SEEDS.viewings),
    clients: loadStore(STORAGE.clients, SEEDS.clients),
    purchases: loadStore(STORAGE.purchases, SEEDS.purchases),
    blog: loadStore(STORAGE.blog, SEEDS.blog),
    reviews: loadStore(STORAGE.reviews, SEEDS.reviews),
    languages: loadStore(STORAGE.languages, SEEDS.languages),
    roles: loadStore(STORAGE.roles, SEEDS.roles),
    studio: {
      editingId: null,
      sourceDataUrl: "",
      sourceMime: "image/jpeg",
      gallery: [],
      statusMsg: "",
      statusKind: "",
      busy: false,
      form: {
        name: "",
        mount: "ceiling",
        size: "m",
        price: 2450,
        serial: "",
        forest: "Mystery Forest · Gauja Primeval Ravine (44 km NE of Riga)",
        timber: "2,100-Yr Latvian Bog Oak & Silver Birch",
        bulbStyle: "st64-amber",
        bulbCount: 3,
        ledStripCm: 110,
        cordLengthCm: 120,
        backgroundStyle: "pure-white",
        conceptPrompt: "",
        desc: "",
        critique: "",
        angles: { hero: true, "three-quarter": true, detail: false, profile: false }
      }
    }
  };

  // ── Sundun Sidebar Navigation Structure ───────────────────────
  const ICONS = {
    dashboard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>',
    orders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/></svg>',
    inventory: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>',
    library: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>',
    invoices: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>',
    viewings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    items: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>',
    studio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l1.9 5.8H20l-4.9 3.6 1.9 5.8L12 14.6 7 18.2l1.9-5.8L4 8.8h6.1z"/></svg>',
    collections: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
    clients: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    purchases: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>',
    blog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>',
    reviews: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
    pages: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
    languages: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
    roles: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    account: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>'
  };

  const NAV_GROUPS = [
    {
      label: null,
      items: [{ id: "dashboard", label: "Dashboard", icon: "dashboard" }]
    },
    {
      label: "Customs",
      items: [
        { id: "orders", label: "Orders", icon: "orders", badge: () => state.orders.filter((o) => o.status !== "Delivered").length },
        { id: "inventory", label: "Inventory", icon: "inventory" },
        { id: "design-library", label: "Library", icon: "library" },
        { id: "invoices", label: "Invoices", icon: "invoices", badge: () => state.invoices.filter((i) => i.status !== "Paid").length },
        { id: "viewings", label: "Showroom", icon: "viewings", badge: () => state.viewings.length }
      ]
    },
    {
      label: "Store",
      items: [
        { id: "items", label: "Items", icon: "items", badge: () => state.pieces.length },
        { id: "ai-studio", label: "AI Image Studio", icon: "studio", aiTag: "NEW" },
        { id: "collections", label: "Collections", icon: "collections" },
        { id: "clients", label: "Clients", icon: "clients" },
        { id: "purchases", label: "Purchases", icon: "purchases", badge: () => state.purchases.filter((p) => p.status !== "Received").length },
        { id: "blog", label: "Blog", icon: "blog" },
        { id: "reviews", label: "Reviews", icon: "reviews" }
      ]
    },
    {
      label: "Settings",
      items: [
        { id: "pages", label: "Pages", icon: "pages" },
        { id: "languages", label: "Languages", icon: "languages" },
        { id: "roles", label: "Roles", icon: "roles" },
        { id: "my-account", label: "My Account", icon: "account" }
      ]
    }
  ];

  // ── Auth Logic (.env via /api/admin-auth + PBKDF2 auth-config.json) ──
  async function authenticate(username, password) {
    const cleanUser = String(username || "").trim().toLowerCase();
    const cleanPass = String(password || "");
    if (!cleanUser || !cleanPass) throw new Error("Enter both username and password.");

    // 1) Check browser-side custom rotated credentials if set inside My Account
    try {
      const customRaw = localStorage.getItem(CUSTOM_AUTH_KEY);
      if (customRaw) {
        const cfg = JSON.parse(customRaw);
        const digest = await pbkdf2Hex(`${cleanUser}:${cleanPass}`, cfg.salt, cfg.iterations || 100000);
        if (digest === cfg.digest) {
          return { email: cleanUser, name: "Atelier", surname: "Director", role: "Super Admin", mode: "Custom Rotated Auth" };
        }
        throw new Error("Invalid username or password.");
      }
    } catch (err) {
      if (err.message === "Invalid username or password.") throw err;
    }

    // 2) Try local/Vercel backend (/api/admin-auth reads gitignored .env directly)
    if (window.location.protocol !== "file:") {
      try {
        const resp = await fetch("/api/admin-auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: cleanUser, password: cleanPass })
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data && data.ok && data.user) {
            return { ...data.user, token: data.token, mode: ".env Server Auth" };
          }
        } else if (resp.status === 401) {
          throw new Error("Invalid username or password.");
        }
      } catch (err) {
        if (err.message === "Invalid username or password.") throw err;
      }
    }

    // 3) Static GitHub Pages verifier (salted PBKDF2-SHA256 digest in auth-config.json — zero plaintext!)
    const cfgRes = await fetch("./auth-config.json?t=" + Date.now());
    if (!cfgRes.ok) throw new Error("Auth configuration missing.");
    const cfg = await cfgRes.json();
    const digest = await pbkdf2Hex(`${cleanUser}:${cleanPass}`, cfg.salt, cfg.iterations || 100000);
    if (digest !== cfg.digest) {
      throw new Error("Invalid username or password.");
    }
    return { email: cleanUser, name: "Atelier", surname: "Director", role: "Super Admin", mode: "PBKDF2 Static Auth" };
  }

  function restoreSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (raw) {
        const user = JSON.parse(raw);
        if (user && user.email) return user;
      }
    } catch {}
    return null;
  }

  function enterAdmin(user) {
    state.user = user;
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
    } catch {}
    $("loginGate").classList.add("hidden");
    $("adminShell").classList.remove("hidden");
    $("mobileBottomNav")?.classList.remove("hidden");
    $("sbUserName").textContent = `${user.name || "Atelier"} ${user.surname || "Director"}`.trim();
    $("sbUserEmail").textContent = user.email;
    $("sbAvatar").textContent = ((user.name || "A")[0] + (user.surname || "D")[0]).toUpperCase();
    initData();
  }

  function logout() {
    state.user = null;
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {}
    $("adminShell").classList.add("hidden");
    $("mobileBottomNav")?.classList.add("hidden");
    $("sidebar")?.classList.remove("mobile-open");
    $("sbOverlay")?.classList.remove("open");
    $("loginGate").classList.remove("hidden");
    $("loginPass").value = "";
  }

  // ── Catalog & Health Loading ──────────────────────────────────
  async function initData() {
    try {
      const res = await fetch("/api/health");
      if (res.ok) state.health = await res.json();
    } catch {}

    let loaded = null;
    try {
      const cached = localStorage.getItem(PREVIEW_CAT_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed.pieces) && parsed.pieces.length) loaded = parsed.pieces;
      }
    } catch {}

    if (!loaded && window.location.protocol !== "file:") {
      try {
        const r = await fetch("/api/catalog?t=" + Date.now());
        if (r.ok) {
          const d = await r.json();
          if (Array.isArray(d.pieces) && d.pieces.length) loaded = d.pieces;
        }
      } catch {}
    }

    if (!loaded) {
      try {
        const r = await fetch("../catalog.json?t=" + Date.now());
        if (r.ok) {
          const d = await r.json();
          if (Array.isArray(d.pieces)) loaded = d.pieces;
        }
      } catch {}
    }

    state.pieces = loaded || [];
    const hashPage = window.location.hash.replace(/^#\/?/, "");
    if (hashPage) state.page = hashPage;
    renderAll();
  }

  // ── Navigation Rendering ──────────────────────────────────────
  function renderSidebar() {
    const nav = $("sidebarNav");
    nav.innerHTML = NAV_GROUPS.map((group) => {
      const head = group.label ? `<div class="sb-cat">${esc(group.label)}</div>` : "";
      const links = group.items
        .map((item) => {
          const active = state.page === item.id ? " active" : "";
          const badgeVal = item.badge ? item.badge() : 0;
          const badgeHtml = item.aiTag
            ? `<span class="sb-badge sb-badge-ai">${item.aiTag}</span>`
            : badgeVal > 0
              ? `<span class="sb-badge tabular">${badgeVal}</span>`
              : "";
          return `<button type="button" class="sb-link${active}" data-nav="${item.id}">
            ${ICONS[item.icon] || ""}
            <span class="sb-link-label">${esc(item.label)}</span>
            ${badgeHtml}
          </button>`;
        })
        .join("");
      return head + links;
    }).join("");

    nav.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        navigate(btn.dataset.nav);
        $("sidebar").classList.remove("mobile-open");
        $("sbOverlay").classList.remove("open");
      });
    });

    syncMobileBottomNav();
  }

  function syncMobileBottomNav() {
    const bar = $("mobileBottomNav");
    if (!bar) return;
    const primaryTabs = ["dashboard", "orders", "items", "ai-studio"];
    bar.querySelectorAll("[data-mb-nav]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.mbNav === state.page);
    });
    const moreBtn = $("mobMoreMenuBtn");
    if (moreBtn) {
      moreBtn.classList.toggle("active", !primaryTabs.includes(state.page));
    }
    const badge = $("mobOrdersBadge");
    if (badge) {
      const openCount = state.orders.filter((o) => o.status !== "Delivered").length;
      badge.textContent = String(openCount);
      badge.classList.toggle("hidden", openCount === 0);
    }
  }

  function enhanceResponsiveTables(root) {
    if (!root) return;
    root.querySelectorAll(".table-wrap table").forEach((tbl) => {
      if (tbl.classList.contains("roles-matrix-table")) return;
      const headers = Array.from(tbl.querySelectorAll("thead th")).map((th) => th.textContent.trim());
      if (!headers.length) return;
      tbl.querySelectorAll("tbody tr").forEach((tr) => {
        Array.from(tr.children).forEach((td, i) => {
          if (td.tagName === "TD" && !td.hasAttribute("colspan") && headers[i]) {
            if (!td.hasAttribute("data-label")) td.setAttribute("data-label", headers[i]);
            if (!td.querySelector(":scope > .td-val")) {
              const wrap = document.createElement("div");
              wrap.className = "td-val";
              while (td.firstChild) wrap.appendChild(td.firstChild);
              td.appendChild(wrap);
            }
          }
        });
      });
    });
  }

  let activeQuickModalSubmit = null;
  function closeQuickFormModal() {
    $("quickModalBackdrop")?.classList.remove("open");
    activeQuickModalSubmit = null;
  }

  function openQuickFormModal({ title, submitLabel = "Save", fields = [], onSubmit }) {
    const backdrop = $("quickModalBackdrop");
    const fieldsHost = $("quickModalFields");
    if (!backdrop || !fieldsHost) return;
    $("quickModalTitle").textContent = title || "Add Record";
    $("quickModalSubmitBtn").textContent = submitLabel;
    fieldsHost.innerHTML = fields.map((f) => {
      const id = "qm_" + f.name;
      if (f.type === "select") {
        return `<div class="field"><label for="${id}">${esc(f.label)}</label><select id="${id}" name="${esc(f.name)}">${(f.options || []).map((opt) => {
          const val = typeof opt === "object" ? opt.value : opt;
          const lbl = typeof opt === "object" ? opt.label : opt;
          return `<option value="${esc(val)}" ${String(val) === String(f.value ?? "") ? "selected" : ""}>${esc(lbl)}</option>`;
        }).join("")}</select></div>`;
      }
      return `<div class="field"><label for="${id}">${esc(f.label)}</label><input id="${id}" name="${esc(f.name)}" type="${esc(f.type || "text")}" value="${esc(f.value ?? "")}" placeholder="${esc(f.placeholder || "")}" ${f.required ? "required" : ""} /></div>`;
    }).join("");
    activeQuickModalSubmit = onSubmit;
    backdrop.classList.add("open");
    const firstInput = fieldsHost.querySelector("input, select");
    if (firstInput) setTimeout(() => firstInput.focus(), 60);
  }

  function navigate(pageId) {
    state.page = pageId;
    if (window.location.hash !== "#" + pageId) {
      window.location.hash = pageId;
    }
    $("sidebar")?.classList.remove("mobile-open");
    $("sbOverlay")?.classList.remove("open");
    const flat = NAV_GROUPS.flatMap((g) => g.items);
    const meta = flat.find((x) => x.id === pageId);
    $("topbarTitle").textContent = meta ? meta.label : "Dashboard";
    renderSidebar();
    renderPage();
    window.scrollTo(0, 0);
  }

  function renderAll() {
    renderSidebar();
    const flat = NAV_GROUPS.flatMap((g) => g.items);
    const meta = flat.find((x) => x.id === state.page);
    $("topbarTitle").textContent = meta ? meta.label : "Dashboard";
    renderPage();
  }

  // ── AI Image Studio Logic (New & Existing Landing Page Items) ─
  function resetStudioForNew() {
    const nextNum = state.pieces.length + 1;
    state.studio.editingId = null;
    state.studio.sourceDataUrl = "";
    state.studio.gallery = [];
    state.studio.statusMsg = "";
    state.studio.statusKind = "";
    state.studio.form = {
      name: "",
      mount: "ceiling",
      size: "m",
      price: 2450,
      serial: `#MF-2026-${String(nextNum).padStart(2, "0")}`,
      forest: "Mystery Forest · Gauja Primeval Ravine (44 km NE of Riga)",
      timber: "2,100-Yr Latvian Bog Oak & Silver Birch",
      bulbStyle: "st64-amber",
      bulbCount: 3,
      ledStripCm: 110,
      cordLengthCm: 120,
      backgroundStyle: "pure-white",
      conceptPrompt: "",
      desc: "",
      critique: "",
      angles: { hero: true, "three-quarter": true, detail: false, profile: false }
    };
  }

  function openStudioForPiece(pieceId) {
    const p = state.pieces.find((x) => x.id === pieceId);
    if (!p) {
      resetStudioForNew();
    } else {
      state.studio.editingId = p.id;
      state.studio.sourceDataUrl = "";
      state.studio.gallery = Array.isArray(p.gallery) && p.gallery.length
        ? p.gallery.map((g) => ({ ...g, dataUrl: resolveImgSrc(g.src) }))
        : p.img
          ? [{ angle: "hero", label: "Studio Front (Hero)", src: p.img, dataUrl: resolveImgSrc(p.img) }]
          : [];
      state.studio.statusMsg = "";
      state.studio.statusKind = "";
      state.studio.form = {
        name: p.name || "",
        mount: p.mount || "ceiling",
        size: p.size || "m",
        price: Number(p.price) || 2450,
        serial: p.serial || "",
        forest: p.forest || "Mystery Forest · Latvia",
        timber: p.timber || "Latvian Bog Oak & Silver Birch",
        bulbStyle: "st64-amber",
        bulbCount: 3,
        ledStripCm: 110,
        cordLengthCm: 120,
        backgroundStyle: "pure-white",
        conceptPrompt: "",
        desc: p.desc || "",
        critique: p.critique || "",
        angles: { hero: true, "three-quarter": true, detail: false, profile: false }
      };
    }
    navigate("ai-studio");
  }

  function resizeFileToDataUrl(file, maxSide = 1400) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          let { width, height } = img;
          if (width > maxSide || height > maxSide) {
            const sc = maxSide / Math.max(width, height);
            width = Math.round(width * sc);
            height = Math.round(height * sc);
          }
          const c = document.createElement("canvas");
          c.width = width;
          c.height = height;
          c.getContext("2d").drawImage(img, 0, 0, width, height);
          resolve({ dataUrl: c.toDataURL("image/jpeg", 0.88), mimeType: "image/jpeg" });
        };
        img.onerror = () => reject(new Error("Could not read image"));
        img.src = String(reader.result || "");
      };
      reader.onerror = () => reject(new Error("Failed to open file"));
      reader.readAsDataURL(file);
    });
  }

  function whiteToTransparent(dataUrl) {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0);
        const id = ctx.getImageData(0, 0, c.width, c.height);
        const d = id.data;
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i], g = d[i + 1], b = d[i + 2];
          const min = Math.min(r, g, b);
          if (min > 242 && Math.max(r, g, b) - min < 16) {
            d[i + 3] = 0;
          } else if (min > 226 && Math.max(r, g, b) - min < 16) {
            d[i + 3] = Math.round(((244 - min) / 18) * 255);
          }
        }
        ctx.putImageData(id, 0, 0);
        resolve(c.toDataURL("image/png"));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  function compressForLocalStorage(dataUrl, maxSide = 900) {
    return new Promise((resolve) => {
      if (!dataUrl || !dataUrl.startsWith("data:")) return resolve(dataUrl);
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const sc = maxSide / Math.max(width, height);
          width = Math.round(width * sc);
          height = Math.round(height * sc);
        }
        const c = document.createElement("canvas");
        c.width = width;
        c.height = height;
        c.getContext("2d").drawImage(img, 0, 0, width, height);
        const isPng = dataUrl.startsWith("data:image/png");
        resolve(isPng ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", 0.84));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  function buildLampPrompt(angle, f, hasRefPhoto) {
    const mountDesc =
      f.mount === "wall"
        ? "sculptural wall-mounted wood branch relief luminaire floating on concealed solid brass standoffs"
        : f.mount === "table"
          ? "freestanding table/console wood sculpture lamp standing organically on its own spreading tree roots"
          : "suspended architectural wood branch ceiling chandelier hanging on ultra-thin aircraft steel cables";
    const bulbs =
      f.bulbStyle === "none" || Number(f.bulbCount) === 0
        ? "pure integrated warm 2700K CRI 98 linear LED channel recessed into the bark with no hanging bulbs"
        : `${f.bulbCount} glowing vintage antique ${f.bulbStyle} Edison filament bulbs suspended on braided natural Riga linen cords (${f.cordLengthCm} cm) plus a ${f.ledStripCm} cm warm 2700K recessed LED channel`;
    const bg =
      f.backgroundStyle === "warm-linen"
        ? "soft seamless warm alabaster studio sweep (#F5F2EC) with delicate grounded shadow"
        : "pure crisp #FFFFFF seamless white studio background, isolated product silhouette, no room clutter";
    const angleDesc =
      angle === "three-quarter"
        ? "45-degree three-quarter gallery photography angle showcasing sculptural depth and glowing filament warmth"
        : angle === "detail"
          ? "macro craftsmanship close-up highlighting untouched bark grain, hand-turned Riga brass fittings, braided linen cord, and warm LED glow"
          : angle === "profile"
            ? "clean architectural side profile elevation showing full span proportions and hardware geometry"
            : "centered front-facing luxury e-commerce hero studio photograph";
    const refNote = hasRefPhoto
      ? "Use the uploaded raw natural wood branch photograph as the exact silhouette, organic forks, and bark texture, completely removing the original workshop/outdoor background."
      : `Craft an authentic one-of-one Latvian forest sculpture made of ${f.timber}. ${f.conceptPrompt || ""}`;

    return `Ultra-photorealistic luxury Scandinavian gallery product photograph of "${f.name || "Mystery Forest Luminaire"}", a ${mountDesc}. ${refNote} Lighting: ${bulbs}. Composition: ${angleDesc}. Background: ${bg}. Crisp editorial lighting, 8k product photography, no text or watermarks.`;
  }

  async function generateSingleAngle(angle, heroRefDataUrl) {
    const f = state.studio.form;
    const browserKey = (localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim();

    if (state.health && state.health.geminiConfigured && state.studio.sourceDataUrl) {
      const resp = await fetch("/api/generate-lamp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: state.studio.sourceDataUrl.replace(/^data:[^;]+;base64,/, ""),
          mimeType: state.studio.sourceMime,
          heroReferenceBase64: heroRefDataUrl ? heroRefDataUrl.replace(/^data:[^;]+;base64,/, "") : "",
          angle,
          mount: f.mount,
          bulbStyle: f.bulbStyle,
          bulbCount: Number(f.bulbCount),
          ledStripCm: Number(f.ledStripCm),
          cordLengthCm: Number(f.cordLengthCm),
          backgroundStyle: f.backgroundStyle,
          timber: f.timber,
          pieceName: f.name,
          customNotes: f.conceptPrompt
        })
      });
      if (resp.ok) {
        const data = await resp.json();
        let dataUrl = data.dataUrl || `data:${data.mimeType || "image/jpeg"};base64,${data.imageBase64}`;
        if (f.backgroundStyle === "transparent") dataUrl = await whiteToTransparent(dataUrl);
        return { angle, label: angleLabel(angle), dataUrl };
      }
    }

    if (!browserKey) {
      throw new Error("Paste your Google Gemini API key above (or tap Demo Studio Render to preview & publish without a key).");
    }

    const parts = [{ text: buildLampPrompt(angle, f, Boolean(state.studio.sourceDataUrl)) }];
    if (state.studio.sourceDataUrl) {
      parts.push({
        inlineData: {
          mimeType: state.studio.sourceMime || "image/jpeg",
          data: state.studio.sourceDataUrl.replace(/^data:[^;]+;base64,/, "")
        }
      });
    }
    if (heroRefDataUrl && angle !== "hero") {
      parts.push({
        inlineData: {
          mimeType: "image/jpeg",
          data: heroRefDataUrl.replace(/^data:[^;]+;base64,/, "")
        }
      });
    }

    let lastErr = "Gemini image generation failed";
    for (const model of ["gemini-3.1-flash-image-preview", "gemini-2.5-flash-image"]) {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(browserKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts }],
            generationConfig: { responseModalities: ["IMAGE", "TEXT"] }
          })
        }
      );
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        lastErr = j?.error?.message || `HTTP ${r.status}`;
        continue;
      }
      const candParts = j?.candidates?.[0]?.content?.parts || [];
      const imgPart = candParts.find((p) => p.inlineData?.data);
      if (imgPart) {
        const mime = imgPart.inlineData.mimeType || "image/png";
        let dataUrl = `data:${mime};base64,${imgPart.inlineData.data}`;
        if (f.backgroundStyle === "transparent") dataUrl = await whiteToTransparent(dataUrl);
        return { angle, label: angleLabel(angle), dataUrl };
      }
    }
    throw new Error(lastErr);
  }

  function angleLabel(a) {
    return (
      {
        hero: "Studio Front (Hero)",
        "three-quarter": "45° Three-Quarter",
        detail: "Craftsmanship Macro",
        profile: "Side / Spec Profile"
      }[a] || a
    );
  }

  async function generateDemoAngle(angle) {
    const f = state.studio.form;
    const mountFallback = {
      ceiling: "../images/branch-ceiling-m-led.jpg",
      wall: "../images/branch-wall-m-edison.jpg",
      table: "../images/branch-table-roots-m.jpg"
    };
    const baseSrc = state.studio.sourceDataUrl || mountFallback[f.mount] || "../images/branch-ceiling-m-led.jpg";
    const img = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Studio preview image timed out.")), 8000);
      const el = new Image();
      el.onload = () => { clearTimeout(timer); resolve(el); };
      el.onerror = () => { clearTimeout(timer); reject(new Error("Could not load studio preview image.")); };
      el.src = baseSrc;
    });
    const w = 800;
    const h = 600;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = f.backgroundStyle === "warm-linen" ? "#F5F2EC" : "#FFFFFF";
    ctx.fillRect(0, 0, w, h);

    // Subtle warm 2700K glow behind silhouette
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.52, 24, w * 0.5, h * 0.52, 260);
    glow.addColorStop(0, "rgba(245, 180, 75, 0.22)");
    glow.addColorStop(1, "rgba(245, 180, 75, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Frame angle variation cleanly (hero, 45°, macro detail crop, side profile)
    ctx.save();
    ctx.translate(w / 2, h / 2);
    if (angle === "three-quarter") {
      ctx.scale(-0.92, 0.92);
      ctx.rotate(-0.04);
    } else if (angle === "detail") {
      ctx.scale(1.38, 1.38);
    } else if (angle === "profile") {
      ctx.scale(0.84, 0.84);
      ctx.rotate(0.03);
    }
    const scale = Math.min((w * 0.82) / img.naturalWidth, (h * 0.78) / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();

    let dataUrl = canvas.toDataURL("image/jpeg", 0.88);
    if (f.backgroundStyle === "transparent") {
      dataUrl = await whiteToTransparent(dataUrl);
    }
    return { angle, label: angleLabel(angle) + " (Preview)", dataUrl };
  }

  async function publishStudioPiece() {
    const f = state.studio.form;
    if (!f.name.trim()) {
      state.studio.statusMsg = "Please enter a piece title before publishing to the landing page.";
      state.studio.statusKind = "err";
      renderPage();
      return;
    }

    state.studio.busy = true;
    state.studio.statusMsg = "Publishing item & studio images to landing page...";
    state.studio.statusKind = "";
    renderPage();

    const slug = f.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 42) || "piece-" + Date.now();
    const pieceId = state.studio.editingId || `${f.mount}-${slug}`;
    const roman = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"][state.pieces.length] || String(state.pieces.length + 1);
    const compressedGallery = [];
    for (const g of state.studio.gallery) {
      const src = g.src && !g.dataUrl?.startsWith("data:")
        ? normalizeImgForCatalog(g.src)
        : await compressForLocalStorage(g.dataUrl, 900);
      compressedGallery.push({ angle: g.angle, label: g.label, src });
    }
    const heroImg = compressedGallery[0]?.src || "images/branch-ceiling-m-led.jpg";
    const newPiece = {
      id: pieceId,
      mount: f.mount,
      size: f.size,
      lot: `EDITION 1 OF 1 · LOT ${roman} PER ANNUM`,
      cardLot: `1 OF 1 · LOT ${roman}`,
      sizeBadge: `SCALE ${f.size.toUpperCase()}`,
      serial: f.serial || `#MF-2026-${String(state.pieces.length + 1).padStart(2, "0")}`,
      name: f.name.trim(),
      price: Number(f.price) || 1950,
      img: heroImg,
      gallery: compressedGallery,
      specs: `${f.ledStripCm} cm 2700K CRI 98 LED · ${f.bulbCount}× ${f.bulbStyle}`,
      cardSpecs: ["Edition 1/1", `Scale ${f.size.toUpperCase()}`, `${f.ledStripCm} cm LED`, `${f.bulbCount}× Edison`],
      forest: f.forest,
      forestShort: f.forest.split("(")[0].trim(),
      harvest: "Winter Solstice · 1 of 1 Per Annum",
      timber: f.timber,
      lighting: f.bulbCount > 0 ? `${f.ledStripCm} cm 2700K LED + ${f.bulbCount}× Antique Bulbs` : `${f.ledStripCm} cm 2700K CRI 98 LED`,
      desc: f.desc.trim() || `Singular 1-of-1 handcrafted Latvian ${f.timber} sculpture with warm 2700K CRI 98 illumination.`,
      critique: f.critique.trim() || f.desc.trim() || `Curator Review: Hand-finished in our Riga atelier from cured ${f.timber}.`
    };

    // 1) Try backend /api/catalog (local dev-server writes catalog.json + images/, Vercel commits to GitHub/Supabase)
    let serverSaved = false;
    if (window.location.protocol !== "file:") {
      try {
        const resp = await fetch("/api/catalog", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            piece: newPiece,
            images: state.studio.gallery
              .filter((g) => g.dataUrl && g.dataUrl.startsWith("data:"))
              .map((g) => ({ angle: g.angle, label: g.label, dataUrl: g.dataUrl }))
          })
        });
        if (resp.ok) {
          const out = await resp.json();
          if (out.catalog?.pieces) state.pieces = out.catalog.pieces;
          serverSaved = true;
        }
      } catch {}
    }

    if (!serverSaved) {
      const idx = state.pieces.findIndex((x) => x.id === pieceId);
      if (idx >= 0) state.pieces[idx] = newPiece;
      else state.pieces.push(newPiece);
    }

    // 2) Always sync instant live preview for index.html (works immediately on GitHub Pages too!)
    try {
      localStorage.setItem(PREVIEW_CAT_KEY, JSON.stringify({ updatedAt: new Date().toISOString(), pieces: state.pieces }));
    } catch {}

    state.studio.editingId = pieceId;
    state.studio.busy = false;
    state.studio.statusMsg = serverSaved
      ? `Saved "${newPiece.name}" to catalog.json and live landing page.`
      : `Published "${newPiece.name}" to live landing page preview! Open Landing Page to view it now (or export catalog.json to commit to GitHub).`;
    state.studio.statusKind = "ok";
    renderAll();
  }

  // ── Page Renderers (All 16 Sundun Pages + AI Image Studio) ────
  function renderPage() {
    const ws = $("workspace");
    const q = state.search.trim().toLowerCase();
    renderPageInner(ws, q);
    enhanceResponsiveTables(ws);
    syncMobileBottomNav();
  }

  function renderPageInner(ws, q) {
    if (state.page === "dashboard") {
      const totalValue = state.pieces.reduce((s, p) => s + (Number(p.price) || 0), 0);
      const avgPrice = state.pieces.length ? Math.round(totalValue / state.pieces.length) : 0;
      const openOrders = state.orders.filter((o) => o.status !== "Delivered").length;
      const pipelineEur = state.orders.reduce((s, o) => s + (Number(o.total) || 0), 0);

      ws.innerHTML = `
        <div class="page-head">
          <div>
            <h2>Dashboard</h2>
            <p>Sundun Atelier overview for KŪDRA &amp; BĒRZS · Nordic &amp; Baltic 1-of-1 luminaires.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-amber" id="dashNewAiBtn">+ Generate New Landing Page Item</button>
            <button type="button" class="btn" id="dashExportCatBtn">Export catalog.json</button>
          </div>
        </div>

        <div class="kpi-grid">
          <div class="kpi-card">
            <div class="kpi-label">Active 1-of-1 Pieces</div>
            <div class="kpi-val tabular">${state.pieces.length}</div>
            <div class="kpi-sub">Total vault value ${eur(totalValue)} · Avg ${eur(avgPrice)}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Open Holds &amp; Orders</div>
            <div class="kpi-val tabular">${openOrders}</div>
            <div class="kpi-sub">Pipeline value ${eur(pipelineEur)}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Showroom &amp; Nordic Coffers</div>
            <div class="kpi-val tabular">${state.viewings.length}</div>
            <div class="kpi-sub">Latvia 14-day + SE/DK/NO/FI DHL</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Clients &amp; Trade Studios</div>
            <div class="kpi-val tabular">${state.clients.length}</div>
            <div class="kpi-sub">Auth: ${esc(state.user?.mode || "Active")}</div>
          </div>
        </div>

        <div class="two-col">
          <div class="panel">
            <div class="panel-head">
              <h3>Recent Collector Holds &amp; Trade Orders</h3>
              <button type="button" class="btn btn-sm" data-goto="orders">View All</button>
            </div>
            <div class="table-wrap">
              <table>
                <thead><tr><th>Ref</th><th>Client</th><th>Item</th><th>Total</th><th>Status</th></tr></thead>
                <tbody>
                  ${state.orders.slice(0, 5).map((o) => `
                    <tr>
                      <td class="tabular"><strong>${esc(o.id)}</strong></td>
                      <td>${esc(o.client)}<div style="font-size:0.74rem;color:var(--muted);">${esc(o.country)}</div></td>
                      <td>${esc(o.item)}</td>
                      <td class="tabular">${eur(o.total)}</td>
                      <td><span class="badge ${o.status === "Delivered" ? "badge-ok" : "badge-warn"}">${esc(o.status)}</span></td>
                    </tr>`).join("")}
                </tbody>
              </table>
            </div>
          </div>

          <div class="panel">
            <div class="panel-head">
              <h3>Quick Sundun Shortcuts</h3>
            </div>
            <div style="display:grid;gap:10px;">
              <button type="button" class="btn btn-amber" style="justify-content:flex-start;" id="scAiBtn">AI Image Studio — Upload raw wood or prompt a new lamp</button>
              <button type="button" class="btn" style="justify-content:flex-start;" data-goto="items">Items Vault — Edit prices, specs &amp; landing page lots</button>
              <button type="button" class="btn" style="justify-content:flex-start;" data-goto="viewings">Showroom — Approve Latvia viewings &amp; Nordic sample coffers</button>
              <button type="button" class="btn" style="justify-content:flex-start;" data-goto="invoices">Invoices — Issue collector &amp; Nordic trade (-20%/-25%) quotes</button>
              <button type="button" class="btn" style="justify-content:flex-start;" data-goto="my-account">My Account — Rotate admin credentials &amp; API keys</button>
            </div>
          </div>
        </div>
      `;
      $("dashNewAiBtn")?.addEventListener("click", () => { resetStudioForNew(); navigate("ai-studio"); });
      $("scAiBtn")?.addEventListener("click", () => { resetStudioForNew(); navigate("ai-studio"); });
      $("dashExportCatBtn")?.addEventListener("click", downloadCatalogJson);
      ws.querySelectorAll("[data-goto]").forEach((b) => b.addEventListener("click", () => navigate(b.dataset.goto)));
      return;
    }

    if (state.page === "items") {
      const filtered = state.pieces.filter((p) => !q || `${p.name} ${p.serial} ${p.mount} ${p.timber}`.toLowerCase().includes(q));
      ws.innerHTML = `
        <div class="page-head">
          <div>
            <h2>Items (Landing Page Catalog)</h2>
            <p>Manage all live 1-of-1 luminaires shown on the landing page, or launch the AI Photo Studio to create a new piece.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-amber" id="addItemBtn">+ New Item &amp; AI Photo Studio</button>
            <button type="button" class="btn" id="exportItemsBtn">Download catalog.json</button>
          </div>
        </div>

        <div class="cards-grid">
          ${filtered.map((p) => `
            <article class="item-card">
              <div class="item-thumb">
                <span class="item-pill">${esc(p.serial || p.mount.toUpperCase())}</span>
                <img src="${esc(resolveImgSrc(p.img))}" alt="${esc(p.name)}" />
              </div>
              <div class="item-body">
                <div class="item-top">
                  <h3 class="item-title">${esc(p.name)}</h3>
                  <span class="item-price tabular">${eur(p.price)}</span>
                </div>
                <div class="item-meta">${esc(p.mount.toUpperCase())} · Scale ${esc(String(p.size || "M").toUpperCase())} · ${esc(p.timber || "")}</div>
                <div class="item-actions">
                  <button type="button" class="btn btn-sm btn-dark" style="flex:1;" data-edit-item="${esc(p.id)}">Edit / AI Photos</button>
                  <button type="button" class="btn btn-sm btn-danger" data-del-item="${esc(p.id)}">Delete</button>
                </div>
              </div>
            </article>`).join("")}
        </div>
      `;
      $("addItemBtn")?.addEventListener("click", () => { resetStudioForNew(); navigate("ai-studio"); });
      $("exportItemsBtn")?.addEventListener("click", downloadCatalogJson);
      ws.querySelectorAll("[data-edit-item]").forEach((b) => b.addEventListener("click", () => openStudioForPiece(b.dataset.editItem)));
      ws.querySelectorAll("[data-del-item]").forEach((b) =>
        b.addEventListener("click", () => {
          const id = b.dataset.delItem;
          state.pieces = state.pieces.filter((x) => x.id !== id);
          try { localStorage.setItem(PREVIEW_CAT_KEY, JSON.stringify({ updatedAt: new Date().toISOString(), pieces: state.pieces })); } catch {}
          renderAll();
        })
      );
      return;
    }

    if (state.page === "ai-studio") {
      const f = state.studio.form;
      const savedKey = localStorage.getItem(GEMINI_KEY_STORAGE) || "";
      const hasServerGem = Boolean(state.health?.geminiConfigured);
      ws.innerHTML = `
        <div class="page-head">
          <div>
            <h2>AI Image Studio — Create New Landing Page Item</h2>
            <p>Upload a raw wood branch photo OR describe a new lamp concept, generate gallery-grade studio angles, and publish straight to the landing page.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn" id="studioResetBtn">New Blank Piece</button>
            <button type="button" class="btn" data-goto="items">← Back to Items</button>
          </div>
        </div>

        <div class="studio-grid">
          <div class="panel">
            <div class="panel-head">
              <h3>1. Photo Input &amp; Lighting Setup</h3>
              <span class="badge ${hasServerGem || savedKey ? "badge-ok" : "badge-warn"}">
                ${hasServerGem ? "Server Gemini Ready" : savedKey ? "Browser Gemini Key Set" : "Enter Gemini Key"}
              </span>
            </div>

            ${!hasServerGem ? `
              <div class="field">
                <label for="stGeminiKey">Google Gemini API Key (saved locally in your browser, never committed)</label>
                <div style="display:flex;gap:8px;align-items:center;">
                  <input id="stGeminiKey" type="password" style="flex:1;min-width:0;" value="${esc(savedKey)}" placeholder="AIzaSy... (for Nano Banana / Gemini 3.1 Flash Image)" />
                  <button type="button" class="btn btn-sm" id="saveGemKeyBtn">Save Key</button>
                </div>
              </div>` : ""}

            <div class="field">
              <label>Raw Wood Branch Reference Photo (Optional — or leave blank to generate from prompt)</label>
              <label class="dropzone" for="branchFileInput">
                <div style="font-weight:600;font-size:0.86rem;">Click to upload or drop raw wood branch photo</div>
                <div style="font-size:0.75rem;color:var(--muted);margin-top:3px;">AI removes workshop background &amp; transforms branch into finished luminaire</div>
                ${state.studio.sourceDataUrl ? `<img src="${state.studio.sourceDataUrl}" alt="Raw wood reference" />` : ""}
              </label>
              <input id="branchFileInput" type="file" accept="image/*" class="hidden" />
            </div>

            <div class="field">
              <label for="stConcept">Concept / Custom Visual Notes (optional — required if no photo uploaded)</label>
              <textarea id="stConcept" placeholder="e.g. Sculptural 130cm curved dark bog-oak branch suspended over a Nordic dining table with 3 amber Edison bulbs">${esc(f.conceptPrompt)}</textarea>
            </div>

            <div class="form-2col">
              <div class="field">
                <label for="stMount">Mount Architecture</label>
                <select id="stMount">
                  <option value="ceiling" ${f.mount === "ceiling" ? "selected" : ""}>Suspended Ceiling Canopy</option>
                  <option value="wall" ${f.mount === "wall" ? "selected" : ""}>Wall Relief Sconce</option>
                  <option value="table" ${f.mount === "table" ? "selected" : ""}>Root-Standing Table/Console</option>
                </select>
              </div>
              <div class="field">
                <label for="stBulbStyle">Antique Bulb Style</label>
                <select id="stBulbStyle">
                  <option value="st64-amber" ${f.bulbStyle === "st64-amber" ? "selected" : ""}>ST64 Amber Edison</option>
                  <option value="g95-smoked" ${f.bulbStyle === "g95-smoked" ? "selected" : ""}>G95 Smoked Globe</option>
                  <option value="t45-tubular" ${f.bulbStyle === "t45-tubular" ? "selected" : ""}>T45 Brass Cage</option>
                  <option value="g125-spiral" ${f.bulbStyle === "g125-spiral" ? "selected" : ""}>G125 Spiral Globe</option>
                  <option value="none" ${f.bulbStyle === "none" ? "selected" : ""}>Pure LED Only (No Bulbs)</option>
                </select>
              </div>
            </div>

            <div class="form-3col">
              <div class="field">
                <label for="stBulbs">Bulbs (0–6)</label>
                <input id="stBulbs" type="number" min="0" max="6" value="${esc(f.bulbCount)}" />
              </div>
              <div class="field">
                <label for="stLed">LED Strip (cm)</label>
                <input id="stLed" type="number" min="0" max="240" step="10" value="${esc(f.ledStripCm)}" />
              </div>
              <div class="field">
                <label for="stCord">Linen Cord (cm)</label>
                <input id="stCord" type="number" min="0" max="250" step="10" value="${esc(f.cordLengthCm)}" />
              </div>
            </div>

            <div class="field">
              <label for="stBg">Studio Background</label>
              <select id="stBg">
                <option value="pure-white" ${f.backgroundStyle === "pure-white" ? "selected" : ""}>Pure White #FFFFFF (Gallery Cutout)</option>
                <option value="transparent" ${f.backgroundStyle === "transparent" ? "selected" : ""}>Transparent PNG (Auto White Removal)</option>
                <option value="warm-linen" ${f.backgroundStyle === "warm-linen" ? "selected" : ""}>Warm Alabaster Studio Sweep</option>
              </select>
            </div>

            <div class="field">
              <label>Studio Angles to Generate</label>
              <div class="studio-checks">
                ${["hero", "three-quarter", "detail", "profile"].map((ang) => `
                  <label class="check-chip">
                    <input type="checkbox" data-ang="${ang}" ${f.angles[ang] ? "checked" : ""} />
                    <span>${angleLabel(ang)}</span>
                  </label>`).join("")}
              </div>
            </div>

            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-amber" id="runGenBtn" ${state.studio.busy ? "disabled" : ""} style="flex:1 1 100%;">
                ${state.studio.busy ? "Generating Studio Images..." : "Generate Studio Photos (AI)"}
              </button>
              <button type="button" class="btn btn-dark" id="runDemoGenBtn" ${state.studio.busy ? "disabled" : ""} style="flex:1 1 140px;">Demo Render (No Key)</button>
              <button type="button" class="btn" id="runCopyBtn" ${state.studio.busy ? "disabled" : ""} style="flex:1 1 120px;">AI Draft Copy</button>
            </div>

            ${state.studio.statusMsg ? `<div class="status-bar ${state.studio.statusKind}">${esc(state.studio.statusMsg)}</div>` : ""}

            ${state.studio.gallery.length ? `
              <div class="gen-grid">
                ${state.studio.gallery.map((g, i) => `
                  <div class="gen-card">
                    <img src="${esc(g.dataUrl || resolveImgSrc(g.src))}" alt="${esc(g.label)}" />
                    <div class="gen-card-foot">
                      <strong>${esc(g.label || g.angle)}</strong>
                      <button type="button" class="btn btn-sm" data-rm-img="${i}">Remove</button>
                    </div>
                  </div>`).join("")}
              </div>` : ""}
          </div>

          <div class="panel">
            <div class="panel-head">
              <h3>2. Landing Page Listing Details</h3>
              <span class="badge badge-soft">${state.studio.editingId ? "Editing Existing Lot" : "New 1-of-1 Lot"}</span>
            </div>

            <div class="field">
              <label for="stName">Piece Title (displayed on landing page)</label>
              <input id="stName" type="text" value="${esc(f.name)}" placeholder="e.g. Venta Mist Arch · X" />
            </div>

            <div class="form-3col">
              <div class="field">
                <label for="stPrice">Price (EUR)</label>
                <input id="stPrice" type="number" min="250" step="50" value="${esc(f.price)}" />
              </div>
              <div class="field">
                <label for="stSize">Scale</label>
                <select id="stSize">
                  <option value="s" ${f.size === "s" ? "selected" : ""}>Scale S</option>
                  <option value="m" ${f.size === "m" ? "selected" : ""}>Scale M</option>
                  <option value="xl" ${f.size === "xl" ? "selected" : ""}>Scale XL</option>
                </select>
              </div>
              <div class="field">
                <label for="stSerial">Brass Serial</label>
                <input id="stSerial" type="text" value="${esc(f.serial)}" placeholder="#MF-2026-10" />
              </div>
            </div>

            <div class="field">
              <label for="stTimber">Timber Provenance</label>
              <input id="stTimber" type="text" value="${esc(f.timber)}" />
            </div>

            <div class="field">
              <label for="stForest">Forest Sanctuary Origin</label>
              <input id="stForest" type="text" value="${esc(f.forest)}" />
            </div>

            <div class="field">
              <label for="stDesc">Card Description</label>
              <textarea id="stDesc" placeholder="Concise Nordic collector description shown on the landing page card...">${esc(f.desc)}</textarea>
            </div>

            <div class="field">
              <label for="stCritique">Curator Dossier Critique</label>
              <textarea id="stCritique" placeholder="Shown inside the 1-of-1 Provenance Dossier modal...">${esc(f.critique)}</textarea>
            </div>

            <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px;">
              <button type="button" class="btn btn-amber" id="publishPieceBtn" ${state.studio.busy ? "disabled" : ""} style="flex:1;">
                Save &amp; Publish to Landing Page
              </button>
              <a href="../index.html" target="_blank" rel="noopener" class="btn">Preview Landing Page ↗</a>
            </div>
          </div>
        </div>
      `;

      const bindForm = () => {
        const keyInput = $("stGeminiKey");
        if (keyInput && keyInput.value.trim()) {
          localStorage.setItem(GEMINI_KEY_STORAGE, keyInput.value.trim());
        }
        f.conceptPrompt = $("stConcept")?.value || "";
        f.mount = $("stMount")?.value || "ceiling";
        f.bulbStyle = $("stBulbStyle")?.value || "st64-amber";
        f.bulbCount = Number($("stBulbs")?.value || 0);
        f.ledStripCm = Number($("stLed")?.value || 0);
        f.cordLengthCm = Number($("stCord")?.value || 0);
        f.backgroundStyle = $("stBg")?.value || "pure-white";
        f.name = $("stName")?.value || "";
        f.price = Number($("stPrice")?.value || 2450);
        f.size = $("stSize")?.value || "m";
        f.serial = $("stSerial")?.value || "";
        f.timber = $("stTimber")?.value || "";
        f.forest = $("stForest")?.value || "";
        f.desc = $("stDesc")?.value || "";
        f.critique = $("stCritique")?.value || "";
        ws.querySelectorAll("[data-ang]").forEach((cb) => { f.angles[cb.dataset.ang] = cb.checked; });
      };

      $("studioResetBtn")?.addEventListener("click", () => { resetStudioForNew(); renderPage(); });
      ws.querySelectorAll("[data-goto]").forEach((b) => b.addEventListener("click", () => navigate(b.dataset.goto)));
      $("saveGemKeyBtn")?.addEventListener("click", () => {
        bindForm();
        const val = ($("stGeminiKey")?.value || "").trim();
        if (val) localStorage.setItem(GEMINI_KEY_STORAGE, val);
        else localStorage.removeItem(GEMINI_KEY_STORAGE);
        state.studio.statusMsg = val ? "Gemini API key saved in browser localStorage." : "Gemini API key cleared.";
        state.studio.statusKind = "ok";
        renderPage();
      });
      $("runDemoGenBtn")?.addEventListener("click", async () => {
        bindForm();
        const angles = Object.keys(f.angles).filter((k) => f.angles[k]);
        if (!angles.length) {
          state.studio.statusMsg = "Select at least one studio angle.";
          state.studio.statusKind = "err";
          renderPage();
          return;
        }
        state.studio.busy = true;
        state.studio.statusMsg = `Building ${angles.length} studio preview render(s)...`;
        state.studio.statusKind = "";
        renderPage();
        try {
          for (const ang of angles) {
            const gen = await generateDemoAngle(ang);
            const idx = state.studio.gallery.findIndex((g) => g.angle === ang);
            if (idx >= 0) state.studio.gallery[idx] = gen;
            else state.studio.gallery.push(gen);
          }
          if (!f.name.trim()) f.name = `Mystery ${f.mount[0].toUpperCase() + f.mount.slice(1)} Luminaire · ${state.pieces.length + 1}`;
          state.studio.statusMsg = `Created ${angles.length} demo studio angle(s) ready to review & publish to the landing page.`;
          state.studio.statusKind = "ok";
        } catch (err) {
          state.studio.statusMsg = err.message || "Preview render failed";
          state.studio.statusKind = "err";
        } finally {
          state.studio.busy = false;
          renderPage();
        }
      });
      $("branchFileInput")?.addEventListener("change", async (e) => {
        bindForm();
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const resized = await resizeFileToDataUrl(file);
          state.studio.sourceDataUrl = resized.dataUrl;
          state.studio.sourceMime = resized.mimeType;
          state.studio.statusMsg = `Loaded raw wood reference: ${file.name}`;
          state.studio.statusKind = "ok";
        } catch (err) {
          state.studio.statusMsg = err.message;
          state.studio.statusKind = "err";
        }
        renderPage();
      });
      $("runGenBtn")?.addEventListener("click", async () => {
        bindForm();
        const angles = Object.keys(f.angles).filter((k) => f.angles[k]);
        if (!angles.length) {
          state.studio.statusMsg = "Select at least one studio angle.";
          state.studio.statusKind = "err";
          renderPage();
          return;
        }
        state.studio.busy = true;
        state.studio.statusMsg = `Generating ${angles.length} studio photo(s) with Gemini Image...`;
        state.studio.statusKind = "";
        renderPage();
        try {
          let heroRef = "";
          for (const ang of angles) {
            state.studio.statusMsg = `Rendering ${angleLabel(ang)}...`;
            renderPage();
            const gen = await generateSingleAngle(ang, ang === "hero" ? "" : heroRef);
            if (ang === "hero") heroRef = gen.dataUrl;
            const idx = state.studio.gallery.findIndex((g) => g.angle === ang);
            if (idx >= 0) state.studio.gallery[idx] = gen;
            else state.studio.gallery.push(gen);
          }
          state.studio.statusMsg = `Generated ${angles.length} studio angle(s). Review and click Save & Publish to Landing Page.`;
          state.studio.statusKind = "ok";
        } catch (err) {
          state.studio.statusMsg = err.message || "Generation failed";
          state.studio.statusKind = "err";
        } finally {
          state.studio.busy = false;
          renderPage();
        }
      });
      $("runCopyBtn")?.addEventListener("click", async () => {
        bindForm();
        const key = (localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim();
        if (!key) {
          if (!f.name.trim()) f.name = `Vidzeme ${f.mount[0].toUpperCase() + f.mount.slice(1)} Piece · ${state.pieces.length + 1}`;
          f.desc = `Singular 1-of-1 ${f.mount} luminaire handcrafted in Riga from ${f.timber}, featuring a ${f.ledStripCm} cm 2700K CRI 98 LED seam${f.bulbCount > 0 ? ` and ${f.bulbCount} vintage Edison bulbs` : ""}.`;
          f.critique = `Curator Review: Recovered from ${f.forest} and cured for 18 months to 7–9% MC for dry Nordic interiors.`;
          state.studio.statusMsg = "Drafted title, collector description & curator note (add Gemini key above for bespoke AI prose).";
          state.studio.statusKind = "ok";
          renderPage();
          return;
        }
        state.studio.busy = true;
        state.studio.statusMsg = "Drafting Nordic collector copy...";
        renderPage();
        try {
          const prompt = `Write JSON {"name","desc","critique"} for a 1-of-1 luxury Latvian sculptural wood lamp. Mount: ${f.mount}, timber: ${f.timber}, forest: ${f.forest}, lighting: ${f.ledStripCm}cm 2700K LED + ${f.bulbCount} ${f.bulbStyle} bulbs. Keep desc under 26 words and critique under 42 words. Return pure JSON only.`;
          const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json" } })
          });
          const j = await r.json();
          const txt = j?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
          const parsed = JSON.parse(txt);
          if (parsed.name && !f.name) f.name = parsed.name;
          if (parsed.desc) f.desc = parsed.desc;
          if (parsed.critique) f.critique = parsed.critique;
          state.studio.statusMsg = "AI drafted collector description & provenance critique.";
          state.studio.statusKind = "ok";
        } catch (err) {
          state.studio.statusMsg = err.message || "AI copy failed";
          state.studio.statusKind = "err";
        } finally {
          state.studio.busy = false;
          renderPage();
        }
      });
      $("publishPieceBtn")?.addEventListener("click", () => { bindForm(); publishStudioPiece(); });
      ws.querySelectorAll("[data-rm-img]").forEach((b) =>
        b.addEventListener("click", () => {
          bindForm();
          state.studio.gallery.splice(Number(b.dataset.rmImg), 1);
          renderPage();
        })
      );
      return;
    }

    if (state.page === "orders") {
      const rows = state.orders.filter((o) => !q || `${o.id} ${o.client} ${o.item} ${o.country} ${o.status}`.toLowerCase().includes(q));
      ws.innerHTML = `
        <div class="page-head">
          <div><h2>Orders &amp; 48h Private Holds</h2><p>Manage incoming landing-page holds, Nordic architect trade orders, and production status.</p></div>
          <button type="button" class="btn btn-amber" id="newOrderBtn">+ Add Manual Order</button>
        </div>
        <div class="panel">
          <div class="table-wrap">
            <table>
              <thead><tr><th>Order Ref</th><th>Client</th><th>Country / Tier</th><th>Piece</th><th>Allocation</th><th>Status</th><th>Date</th></tr></thead>
              <tbody>
                ${rows.map((o) => `
                  <tr>
                    <td class="tabular"><strong>${esc(o.id)}</strong></td>
                    <td>${esc(o.client)}<div style="font-size:0.74rem;color:var(--muted);">${esc(o.email)}</div></td>
                    <td>${esc(o.country)}<div style="font-size:0.74rem;color:var(--muted);">${esc(o.tier)}</div></td>
                    <td>${esc(o.item)}</td>
                    <td class="tabular"><strong>${eur(o.total)}</strong></td>
                    <td>
                      <select data-ord-id="${esc(o.id)}" style="padding:5px 8px;border:1px solid var(--border);border-radius:6px;font-size:0.78rem;">
                        ${["48h Hold", "Quoted", "In Production", "Crated", "Delivered"].map((st) => `<option ${o.status === st ? "selected" : ""}>${st}</option>`).join("")}
                      </select>
                    </td>
                    <td class="tabular">${esc(o.date)}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>`;
      ws.querySelectorAll("[data-ord-id]").forEach((sel) =>
        sel.addEventListener("change", () => {
          const target = state.orders.find((x) => x.id === sel.dataset.ordId);
          if (target) target.status = sel.value;
          saveStore(STORAGE.orders, state.orders);
          renderSidebar();
        })
      );
      $("newOrderBtn")?.addEventListener("click", () => {
        openQuickFormModal({
          title: "Add Manual Collector / Trade Order",
          submitLabel: "Create Order",
          fields: [
            { name: "client", label: "Client or Studio Name", placeholder: "e.g. Studio Nord Stockholm", required: true },
            { name: "email", label: "Client Email", type: "email", placeholder: "spec@studionord.se" },
            { name: "country", label: "Country", type: "select", value: "Sweden", options: ["Latvia", "Sweden", "Denmark", "Norway", "Finland", "Other EU"] },
            { name: "tier", label: "Pricing Tier", type: "select", value: "Nordic Architect (-20%)", options: ["Private Collector", "Nordic Architect (-20%)", "Gallery / Hospitality (-25%)"] },
            { name: "item", label: "1-of-1 Piece", type: "select", value: state.pieces[0]?.name || "Gauja Ravine Arch · II", options: state.pieces.map((p) => p.name) },
            { name: "total", label: "Total Allocation (EUR)", type: "number", value: 1960, required: true }
          ],
          onSubmit(vals) {
            state.orders.unshift({
              id: "KB-HOLD-2026-" + Math.floor(1000 + Math.random() * 9000),
              client: vals.client.trim(),
              email: (vals.email || "client@studio.eu").trim(),
              country: vals.country || "Sweden",
              tier: vals.tier || "Nordic Architect (-20%)",
              item: vals.item || (state.pieces[0]?.name || "Gauja Ravine Arch · II"),
              total: Number(vals.total) || 1960,
              status: "Quoted",
              date: new Date().toISOString().slice(0, 10)
            });
            saveStore(STORAGE.orders, state.orders);
            renderAll();
          }
        });
      });
      return;
    }

    if (state.page === "inventory") {
      const rows = state.inventory.filter((x) => !q || `${x.sku} ${x.name} ${x.category}`.toLowerCase().includes(q));
      ws.innerHTML = `
        <div class="page-head">
          <div><h2>Inventory (Timber Vault &amp; Electrical)</h2><p>Track cured Mystery Forest timber boughs, CRI 98 LED spools, DALI/Casambi drivers, and Riga brass hardware.</p></div>
          <button type="button" class="btn btn-amber" id="addInvBtn">+ Add Stock Item</button>
        </div>
        <div class="panel"><div class="table-wrap"><table>
          <thead><tr><th>SKU</th><th>Material / Component</th><th>Category</th><th>In Stock</th><th>Unit Cost</th><th>Health</th><th>Adjust</th></tr></thead>
          <tbody>
            ${rows.map((it) => `
              <tr>
                <td class="tabular"><code>${esc(it.sku)}</code></td>
                <td><strong>${esc(it.name)}</strong></td>
                <td>${esc(it.category)}</td>
                <td class="tabular"><strong>${it.qty}</strong> ${esc(it.unit)}</td>
                <td class="tabular">${eur(it.cost)}</td>
                <td><span class="badge ${it.qty <= it.min ? "badge-danger" : "badge-ok"}">${it.qty <= it.min ? "Low Stock" : "Healthy"}</span></td>
                <td>
                  <div style="display:inline-flex;gap:6px;">
                    <button type="button" class="btn btn-sm" data-inv-sku="${esc(it.sku)}" data-inv-delta="-1" aria-label="Decrease stock">−</button>
                    <button type="button" class="btn btn-sm" data-inv-sku="${esc(it.sku)}" data-inv-delta="1" aria-label="Increase stock">+</button>
                  </div>
                </td>
              </tr>`).join("")}
          </tbody>
        </table></div></div>`;
      ws.querySelectorAll("[data-inv-sku]").forEach((b) =>
        b.addEventListener("click", () => {
          const item = state.inventory.find((x) => x.sku === b.dataset.invSku);
          if (item) item.qty = Math.max(0, item.qty + Number(b.dataset.invDelta));
          saveStore(STORAGE.inventory, state.inventory);
          renderPage();
        })
      );
      $("addInvBtn")?.addEventListener("click", () => {
        openQuickFormModal({
          title: "Add Timber or Electrical Stock",
          submitLabel: "Add Stock",
          fields: [
            { name: "name", label: "Material / Component Name", placeholder: "e.g. Cured Vidzeme Bog Oak Limb", required: true },
            { name: "category", label: "Category", type: "select", value: "Timber", options: ["Timber", "Electrical", "Hardware", "Packaging"] },
            { name: "qty", label: "Initial Quantity", type: "number", value: 5, required: true },
            { name: "cost", label: "Unit Cost (EUR)", type: "number", value: 80, required: true }
          ],
          onSubmit(vals) {
            state.inventory.push({
              sku: "MAT-" + Math.floor(100 + Math.random() * 900),
              name: vals.name.trim(),
              category: vals.category || "Timber",
              qty: Math.max(0, Number(vals.qty) || 1),
              unit: "pcs",
              min: 2,
              cost: Math.max(0, Number(vals.cost) || 0)
            });
            saveStore(STORAGE.inventory, state.inventory);
            renderPage();
          }
        });
      });
      return;
    }

    if (state.page === "design-library") {
      ws.innerHTML = `
        <div class="page-head">
          <div><h2>Design Library</h2><p>Studio imagery archive across all 1-of-1 Mystery Forest sculptures and AI renders.</p></div>
          <button type="button" class="btn btn-amber" id="libAiBtn">+ Generate New Studio Render</button>
        </div>
        <div class="cards-grid">
          ${state.pieces.map((p) => `
            <div class="item-card">
              <div class="item-thumb"><img src="${esc(resolveImgSrc(p.img))}" alt="${esc(p.name)}" /></div>
              <div class="item-body">
                <div class="item-top"><h3 class="item-title">${esc(p.name)}</h3><span class="badge badge-soft">${esc(p.serial || "")}</span></div>
                <div class="item-meta">${esc(p.timber || "")} · ${esc(p.lighting || "")}</div>
              </div>
            </div>`).join("")}
        </div>`;
      $("libAiBtn")?.addEventListener("click", () => { resetStudioForNew(); navigate("ai-studio"); });
      return;
    }

    if (state.page === "invoices") {
      const rows = state.invoices
        .map((inv, idx) => ({ inv, idx }))
        .filter(({ inv }) => !q || `${inv.no} ${inv.client} ${inv.country} ${inv.status}`.toLowerCase().includes(q));
      ws.innerHTML = `
        <div class="page-head">
          <div><h2>Invoices</h2><p>Collector invoices (LV 21% PVN) and EU B2B Reverse-Charge Nordic architect invoices.</p></div>
          <button type="button" class="btn btn-amber" id="addInvDocBtn">+ Create Invoice</button>
        </div>
        <div class="panel"><div class="table-wrap"><table>
          <thead><tr><th>Invoice #</th><th>Client</th><th>Country</th><th>Net</th><th>VAT</th><th>Total</th><th>Status</th><th>Date</th></tr></thead>
          <tbody>
            ${rows.length ? rows.map(({ inv, idx }) => `
              <tr>
                <td class="tabular"><strong>${esc(inv.no)}</strong></td>
                <td>${esc(inv.client)}</td>
                <td>${esc(inv.country)}</td>
                <td class="tabular">${eur(inv.net)}</td>
                <td class="tabular">${eur(inv.vat)}</td>
                <td class="tabular"><strong>${eur(inv.total)}</strong></td>
                <td><button type="button" class="btn btn-sm" data-inv-toggle="${idx}">${esc(inv.status)}</button></td>
                <td class="tabular">${esc(inv.date)}</td>
              </tr>`).join("") : `<tr><td colspan="8" style="text-align:center;color:var(--muted);">No matching invoices.</td></tr>`}
          </tbody>
        </table></div></div>`;
      ws.querySelectorAll("[data-inv-toggle]").forEach((b) =>
        b.addEventListener("click", () => {
          const cycle = ["Draft", "Sent", "Paid"];
          const inv = state.invoices[Number(b.dataset.invToggle)];
          inv.status = cycle[(cycle.indexOf(inv.status) + 1) % cycle.length];
          saveStore(STORAGE.invoices, state.invoices);
          renderAll();
        })
      );
      $("addInvDocBtn")?.addEventListener("click", () => {
        openQuickFormModal({
          title: "Create Collector or Nordic Trade Invoice",
          submitLabel: "Create Invoice",
          fields: [
            { name: "client", label: "Client / Studio Name", placeholder: "e.g. Snøhetta Interiors", required: true },
            { name: "country", label: "Country", type: "select", value: "Sweden", options: ["Latvia", "Sweden", "Denmark", "Norway", "Finland", "Other EU"] },
            { name: "total", label: "Net Amount (EUR)", type: "number", value: 2450, required: true }
          ],
          onSubmit(vals) {
            const net = Math.max(0, Number(vals.total) || 0);
            const isLv = vals.country === "Latvia";
            const vat = isLv ? Math.round(net * 0.21) : 0;
            state.invoices.unshift({
              no: "INV-2026-0" + (20 + state.invoices.length),
              client: vals.client.trim(),
              country: vals.country || "Sweden",
              net,
              vat,
              total: net + vat,
              status: "Draft",
              date: new Date().toISOString().slice(0, 10)
            });
            saveStore(STORAGE.invoices, state.invoices);
            renderAll();
          }
        });
      });
      return;
    }

    if (state.page === "viewings") {
      const rows = state.viewings
        .map((v, idx) => ({ v, idx }))
        .filter(({ v }) => !q || `${v.id} ${v.client} ${v.city} ${v.country} ${v.item} ${v.status}`.toLowerCase().includes(q));
      ws.innerHTML = `
        <div class="page-head">
          <div><h2>Showroom &amp; Nordic Sample Coffers</h2><p>Manage complimentary 14-day Latvia home placements and 48h DHL Timber &amp; Brass Coffer dispatches.</p></div>
        </div>
        <div class="panel"><div class="table-wrap"><table>
          <thead><tr><th>Ref</th><th>Client / Studio</th><th>Location</th><th>Request</th><th>Status</th><th>Date</th></tr></thead>
          <tbody>
            ${rows.length ? rows.map(({ v, idx }) => `
              <tr>
                <td class="tabular"><strong>${esc(v.id)}</strong></td>
                <td>${esc(v.client)}<div style="font-size:0.74rem;color:var(--muted);">${esc(v.email)}</div></td>
                <td>${esc(v.city)}, ${esc(v.country)}</td>
                <td>${esc(v.item)}</td>
                <td>
                  <select data-vw-st="${idx}" style="padding:5px 8px;border:1px solid var(--border);border-radius:6px;font-size:0.78rem;">
                    ${["Requested", "Approved", "DHL Scheduled", "Delivered", "Completed"].map((st) => `<option ${v.status === st ? "selected" : ""}>${st}</option>`).join("")}
                  </select>
                </td>
                <td class="tabular">${esc(v.date)}</td>
              </tr>`).join("") : `<tr><td colspan="6" style="text-align:center;color:var(--muted);">No matching showroom requests.</td></tr>`}
          </tbody>
        </table></div></div>`;
      ws.querySelectorAll("[data-vw-st]").forEach((s) =>
        s.addEventListener("change", () => {
          state.viewings[Number(s.dataset.vwSt)].status = s.value;
          saveStore(STORAGE.viewings, state.viewings);
        })
      );
      return;
    }

    if (state.page === "collections") {
      const groups = [
        { key: "ceiling", title: "Suspended Canopies", range: "€1,450 – €4,400", desc: "Architectural ceiling branch chandeliers (75–165 cm) with CRI 98 LED & Edison filaments." },
        { key: "wall", title: "Wall Reliefs", range: "€950 – €2,600", desc: "Floating bark reliefs on solid Riga brass standoffs (45–110 cm) with indirect rear halo." },
        { key: "table", title: "Root-Standing Sculptures", range: "€1,250 – €3,400", desc: "Organic root-tripod desk and console light sculptures (H 38–78 cm) without artificial plinths." }
      ];
      ws.innerHTML = `
        <div class="page-head"><div><h2>Collections</h2><p>Three core Mystery Forest architectural lighting lines benchmarked for the Nordic market.</p></div></div>
        <div class="cards-grid">
          ${groups.map((g) => {
            const count = state.pieces.filter((p) => p.mount === g.key).length;
            return `<div class="panel" style="margin:0;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                <strong>${esc(g.title)}</strong>
                <span class="badge badge-warn tabular">${count} lots</span>
              </div>
              <div style="font-family:var(--font-mono);font-size:0.9rem;color:var(--amber-700);font-weight:700;margin-bottom:8px;">${g.range}</div>
              <p style="font-size:0.84rem;color:var(--muted);margin:0 0 14px;">${esc(g.desc)}</p>
              <button type="button" class="btn btn-sm" data-goto="items">Manage Lots →</button>
            </div>`;
          }).join("")}
        </div>`;
      ws.querySelectorAll("[data-goto]").forEach((b) => b.addEventListener("click", () => navigate(b.dataset.goto)));
      return;
    }

    if (state.page === "clients") {
      const rows = state.clients.filter((c) => !q || `${c.name} ${c.email} ${c.country} ${c.tier} ${c.notes}`.toLowerCase().includes(q));
      ws.innerHTML = `
        <div class="page-head">
          <div><h2>Clients &amp; Nordic Trade Directory</h2><p>Private collectors, Scandinavian interior architecture practices, and hospitality specifiers.</p></div>
          <button type="button" class="btn btn-amber" id="addClientBtn">+ Add Client</button>
        </div>
        <div class="panel"><div class="table-wrap"><table>
          <thead><tr><th>Client / Studio</th><th>Country</th><th>Tier</th><th>Lifetime Allocation</th><th>Notes</th></tr></thead>
          <tbody>
            ${rows.length ? rows.map((c) => `
              <tr>
                <td><strong>${esc(c.name)}</strong><div style="font-size:0.74rem;color:var(--muted);">${esc(c.email)}</div></td>
                <td>${esc(c.country)}</td>
                <td><span class="badge badge-soft">${esc(c.tier)}</span></td>
                <td class="tabular">${eur(c.spend)}</td>
                <td style="color:var(--muted);">${esc(c.notes)}</td>
              </tr>`).join("") : `<tr><td colspan="5" style="text-align:center;color:var(--muted);">No matching clients.</td></tr>`}
          </tbody>
        </table></div></div>`;
      $("addClientBtn")?.addEventListener("click", () => {
        openQuickFormModal({
          title: "Add Collector or Nordic Trade Studio",
          submitLabel: "Add Client",
          fields: [
            { name: "name", label: "Client or Architect Studio", placeholder: "e.g. Norm Architects", required: true },
            { name: "email", label: "Email", type: "email", placeholder: "spec@norm.dk" },
            { name: "country", label: "Country", type: "select", value: "Sweden", options: ["Latvia", "Sweden", "Denmark", "Norway", "Finland", "Other EU"] },
            { name: "tier", label: "Tier", type: "select", value: "Architect (-20%)", options: ["Private Collector", "Architect (-20%)", "Gallery / Hospitality (-25%)"] }
          ],
          onSubmit(vals) {
            state.clients.unshift({
              name: vals.name.trim(),
              email: (vals.email || "studio@nordic.eu").trim(),
              country: vals.country || "Sweden",
              tier: vals.tier || "Architect (-20%)",
              spend: 0,
              notes: "Added via Sundun Admin"
            });
            saveStore(STORAGE.clients, state.clients);
            renderPage();
          }
        });
      });
      return;
    }

    if (state.page === "purchases") {
      const rows = state.purchases
        .map((p, idx) => ({ p, idx }))
        .filter(({ p }) => !q || `${p.po} ${p.supplier} ${p.item} ${p.status}`.toLowerCase().includes(q));
      ws.innerHTML = `
        <div class="page-head">
          <div><h2>Purchases (Atelier Sourcing)</h2><p>Forestry recovery, kiln drying, CRI 98 electronics, and Riga metalworks supplier orders.</p></div>
          <button type="button" class="btn btn-amber" id="addPoBtn">+ New Purchase Order</button>
        </div>
        <div class="panel"><div class="table-wrap"><table>
          <thead><tr><th>PO #</th><th>Supplier</th><th>Description</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead>
          <tbody>
            ${rows.length ? rows.map(({ p, idx }) => `
              <tr>
                <td class="tabular"><strong>${esc(p.po)}</strong></td>
                <td>${esc(p.supplier)}</td>
                <td>${esc(p.item)}</td>
                <td class="tabular">${eur(p.amount)}</td>
                <td><button type="button" class="btn btn-sm" data-po-st="${idx}">${esc(p.status)}</button></td>
                <td class="tabular">${esc(p.date)}</td>
              </tr>`).join("") : `<tr><td colspan="6" style="text-align:center;color:var(--muted);">No matching purchase orders.</td></tr>`}
          </tbody>
        </table></div></div>`;
      ws.querySelectorAll("[data-po-st]").forEach((b) =>
        b.addEventListener("click", () => {
          const po = state.purchases[Number(b.dataset.poSt)];
          po.status = po.status === "Ordered" ? "Received" : "Ordered";
          saveStore(STORAGE.purchases, state.purchases);
          renderAll();
        })
      );
      $("addPoBtn")?.addEventListener("click", () => {
        openQuickFormModal({
          title: "New Atelier Purchase Order",
          submitLabel: "Create PO",
          fields: [
            { name: "supplier", label: "Supplier Name", placeholder: "e.g. Vidzeme Forestry Collective", required: true },
            { name: "item", label: "Materials / Components", placeholder: "e.g. Kiln-cured bog oak & brass sleeves", required: true },
            { name: "amount", label: "Cost (EUR)", type: "number", value: 450, required: true }
          ],
          onSubmit(vals) {
            state.purchases.unshift({
              po: "PO-2026-0" + (44 + state.purchases.length),
              supplier: vals.supplier.trim(),
              item: vals.item.trim(),
              amount: Math.max(0, Number(vals.amount) || 0),
              status: "Ordered",
              date: new Date().toISOString().slice(0, 10)
            });
            saveStore(STORAGE.purchases, state.purchases);
            renderAll();
          }
        });
      });
      return;
    }

    if (state.page === "blog") {
      const rows = state.blog
        .map((p, idx) => ({ p, idx }))
        .filter(({ p }) => !q || `${p.title} ${p.slug} ${p.excerpt} ${p.status}`.toLowerCase().includes(q));
      ws.innerHTML = `
        <div class="page-head">
          <div><h2>Blog &amp; Provenance Journal</h2><p>Editorial stories on Mystery Forest harvests, timber curing, and Nordic lighting projects.</p></div>
          <button type="button" class="btn btn-amber" id="addPostBtn">+ New Article</button>
        </div>
        <div class="panel"><div class="table-wrap"><table>
          <thead><tr><th>Title</th><th>Slug</th><th>Status</th><th>Date</th><th>Action</th></tr></thead>
          <tbody>
            ${rows.length ? rows.map(({ p, idx }) => `
              <tr>
                <td><strong>${esc(p.title)}</strong><div style="font-size:0.75rem;color:var(--muted);">${esc(p.excerpt)}</div></td>
                <td><code>/${esc(p.slug)}</code></td>
                <td><span class="badge ${p.status === "Published" ? "badge-ok" : "badge-warn"}">${esc(p.status)}</span></td>
                <td class="tabular">${esc(p.date)}</td>
                <td><button type="button" class="btn btn-sm" data-pub-post="${idx}">${p.status === "Published" ? "Unpublish" : "Publish"}</button></td>
              </tr>`).join("") : `<tr><td colspan="5" style="text-align:center;color:var(--muted);">No matching articles.</td></tr>`}
          </tbody>
        </table></div></div>`;
      ws.querySelectorAll("[data-pub-post]").forEach((b) =>
        b.addEventListener("click", () => {
          const post = state.blog[Number(b.dataset.pubPost)];
          post.status = post.status === "Published" ? "Draft" : "Published";
          saveStore(STORAGE.blog, state.blog);
          renderPage();
        })
      );
      $("addPostBtn")?.addEventListener("click", () => {
        openQuickFormModal({
          title: "New Provenance Journal Article",
          submitLabel: "Create Draft",
          fields: [
            { name: "title", label: "Article Title", placeholder: "e.g. Curing 3,200-Year Bog Oak for Dry Nordic Winters", required: true },
            { name: "excerpt", label: "Short Summary", placeholder: "Behind the 18-month kiln protocol in Vidzeme..." }
          ],
          onSubmit(vals) {
            const title = vals.title.trim();
            state.blog.unshift({
              id: "post-" + Date.now(),
              title,
              slug: title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
              status: "Draft",
              date: new Date().toISOString().slice(0, 10),
              excerpt: (vals.excerpt || "Drafted in Sundun Admin Panel.").trim()
            });
            saveStore(STORAGE.blog, state.blog);
            renderPage();
          }
        });
      });
      return;
    }

    if (state.page === "reviews") {
      const rows = state.reviews
        .map((r, idx) => ({ r, idx }))
        .filter(({ r }) => !q || `${r.author} ${r.piece} ${r.text} ${r.status}`.toLowerCase().includes(q));
      ws.innerHTML = `
        <div class="page-head"><div><h2>Reviews Moderation</h2><p>Approve collector and interior architect testimonials for the storefront.</p></div></div>
        <div class="panel"><div class="table-wrap"><table>
          <thead><tr><th>Author</th><th>Piece</th><th>Rating</th><th>Review</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            ${rows.length ? rows.map(({ r, idx }) => `
              <tr>
                <td><strong>${esc(r.author)}</strong></td>
                <td>${esc(r.piece)}</td>
                <td class="tabular">${r.rating}/5</td>
                <td style="max-width:360px;">${esc(r.text)}</td>
                <td><span class="badge ${r.status === "Published" ? "badge-ok" : "badge-warn"}">${esc(r.status)}</span></td>
                <td><button type="button" class="btn btn-sm" data-rev-tog="${idx}">${r.status === "Published" ? "Hide" : "Approve"}</button></td>
              </tr>`).join("") : `<tr><td colspan="6" style="text-align:center;color:var(--muted);">No matching reviews.</td></tr>`}
          </tbody>
        </table></div></div>`;
      ws.querySelectorAll("[data-rev-tog]").forEach((b) =>
        b.addEventListener("click", () => {
          const r = state.reviews[Number(b.dataset.revTog)];
          r.status = r.status === "Published" ? "Pending" : "Published";
          saveStore(STORAGE.reviews, state.reviews);
          renderPage();
        })
      );
      return;
    }

    if (state.page === "pages") {
      ws.innerHTML = `
        <div class="page-head">
          <div><h2>Landing Page Sections</h2><p>Inspect and jump directly to every live section of the KŪDRA &amp; BĒRZS storefront.</p></div>
          <a href="../index.html" target="_blank" rel="noopener" class="btn btn-amber">Open Live Landing Page ↗</a>
        </div>
        <div class="panel"><div class="table-wrap"><table>
          <thead><tr><th>Section</th><th>Anchor</th><th>Status</th><th>Open</th></tr></thead>
          <tbody>
            <tr><td><strong>Hero &amp; 1-of-1 Interactive Stage (€950 – €4,400)</strong></td><td><code>#top</code></td><td><span class="badge badge-ok">Live</span></td><td><a class="btn btn-sm" target="_blank" href="../index.html">View ↗</a></td></tr>
            <tr><td><strong>01 · Annual Collector Vault (${state.pieces.length} Lots)</strong></td><td><code>#collection</code></td><td><span class="badge badge-ok">Live</span></td><td><a class="btn btn-sm" target="_blank" href="../index.html#collection">View ↗</a></td></tr>
            <tr><td><strong>02 · LV Viewing &amp; Nordic 48h Sample Coffer</strong></td><td><code>#free-table-models</code></td><td><span class="badge badge-ok">Live</span></td><td><a class="btn btn-sm" target="_blank" href="../index.html#free-table-models">View ↗</a></td></tr>
            <tr><td><strong>03 · Solstice Timber Harvest Vote</strong></td><td><code>#rare-wood-vote</code></td><td><span class="badge badge-ok">Live</span></td><td><a class="btn btn-sm" target="_blank" href="../index.html#rare-wood-vote">View ↗</a></td></tr>
            <tr><td><strong>04 · Nordic Trade, CE &amp; Spec Estimator</strong></td><td><code>#trade-spec</code></td><td><span class="badge badge-ok">Live</span></td><td><a class="btn btn-sm" target="_blank" href="../index.html#trade-spec">View ↗</a></td></tr>
            <tr><td><strong>05 · Collector &amp; Architect FAQ</strong></td><td><code>#faq</code></td><td><span class="badge badge-ok">Live</span></td><td><a class="btn btn-sm" target="_blank" href="../index.html#faq">View ↗</a></td></tr>
          </tbody>
        </table></div></div>`;
      return;
    }

    if (state.page === "languages") {
      ws.innerHTML = `
        <div class="page-head"><div><h2>Languages &amp; Nordic Localization</h2><p>Manage storefront locales and regional currency readiness across Latvia and the Nordics.</p></div></div>
        <div class="panel"><div class="table-wrap"><table>
          <thead><tr><th>Code</th><th>Language</th><th>Currency</th><th>Coverage</th><th>Status</th></tr></thead>
          <tbody>
            ${state.languages.map((l, idx) => `
              <tr>
                <td><strong>${esc(l.code)}</strong></td>
                <td>${esc(l.name)}</td>
                <td>${esc(l.currency)}</td>
                <td class="tabular">${l.coverage}%</td>
                <td><button type="button" class="btn btn-sm" data-lang-st="${idx}">${esc(l.status)}</button></td>
              </tr>`).join("")}
          </tbody>
        </table></div></div>`;
      ws.querySelectorAll("[data-lang-st]").forEach((b) =>
        b.addEventListener("click", () => {
          const l = state.languages[Number(b.dataset.langSt)];
          l.status = l.status === "Active" ? "Planned" : "Active";
          saveStore(STORAGE.languages, state.languages);
          renderPage();
        })
      );
      return;
    }

    if (state.page === "roles") {
      const keys = ["orders", "inventory", "invoices", "viewings", "items", "aiStudio", "clients", "roles"];
      ws.innerHTML = `
        <div class="page-head"><div><h2>Roles &amp; Access Matrix</h2><p>Configure Sundun page-level permissions for atelier staff and Nordic sales partners.</p></div></div>
        <div class="panel"><div class="table-wrap roles-matrix-wrap"><table class="roles-matrix-table">
          <thead><tr><th>Role</th><th>Users</th>${keys.map((k) => `<th>${k}</th>`).join("")}</tr></thead>
          <tbody>
            ${state.roles.map((r, rIdx) => `
              <tr>
                <td><strong>${esc(r.role)}</strong></td>
                <td class="tabular">${r.members}</td>
                ${keys.map((k) => `<td><input type="checkbox" data-role-p="${rIdx}:${k}" ${r.perms[k] ? "checked" : ""} /></td>`).join("")}
              </tr>`).join("")}
          </tbody>
        </table></div></div>`;
      ws.querySelectorAll("[data-role-p]").forEach((cb) =>
        cb.addEventListener("change", () => {
          const [rIdx, k] = cb.dataset.roleP.split(":");
          state.roles[Number(rIdx)].perms[k] = cb.checked;
          saveStore(STORAGE.roles, state.roles);
        })
      );
      return;
    }

    if (state.page === "my-account") {
      ws.innerHTML = `
        <div class="page-head"><div><h2>My Account &amp; Credentials</h2><p>Update your admin login credentials, export a fresh hashed <code>auth-config.json</code>, or manage API keys.</p></div></div>
        <div class="two-col">
          <div class="panel">
            <div class="panel-head"><h3>Rotate Admin Credentials</h3></div>
            <p style="font-size:0.84rem;color:var(--muted);margin-top:0;">
              Your plaintext credentials live only in the gitignored <code>.env</code> file. To change them permanently across GitHub Pages and local/Vercel servers: update <code>ADMIN_USERNAME</code> and <code>ADMIN_PASSWORD</code> in <code>.env</code> and run <code>npm run sync-auth</code> — or rotate immediately below to generate a ready-to-save hashed <code>auth-config.json</code>.
            </p>
            <form id="rotateCredForm">
              <div class="field"><label for="newAdminUser">New Admin Username / Email</label><input id="newAdminUser" type="text" value="${esc(state.user?.email || "")}" required /></div>
              <div class="field"><label for="newAdminPass">New Admin Password (min 8 chars)</label><input id="newAdminPass" type="password" minlength="8" placeholder="Enter new strong password" required /></div>
              <button type="submit" class="btn btn-amber">Update Credentials &amp; Generate Hash</button>
            </form>
            <div id="rotateOut" class="status-bar hidden"></div>
          </div>

          <div class="panel">
            <div class="panel-head"><h3>Session &amp; System Status</h3></div>
            <div style="display:grid;gap:10px;font-size:0.86rem;">
              <div><strong>Signed in as:</strong> ${esc(state.user?.email || "")}</div>
              <div><strong>Auth Mode:</strong> ${esc(state.user?.mode || "")}</div>
              <div><strong>Private Portal URL:</strong> <code>/admin101</code></div>
              <div><strong>Gitignored Secrets File:</strong> <code>.env</code></div>
              <div style="padding-top:10px;display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-sm" id="resetPreviewBtn">Reset Local Catalog Preview</button>
                <button type="button" class="btn btn-sm btn-danger" id="accLogoutBtn">Log out</button>
              </div>
            </div>
          </div>
        </div>`;

      $("accLogoutBtn")?.addEventListener("click", logout);
      $("resetPreviewBtn")?.addEventListener("click", () => {
        localStorage.removeItem(PREVIEW_CAT_KEY);
        initData();
      });
      $("rotateCredForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const u = ($("newAdminUser").value || "").trim().toLowerCase();
        const p = $("newAdminPass").value || "";
        const salt = randomHex(16);
        const iterations = 100000;
        const digest = await pbkdf2Hex(`${u}:${p}`, salt, iterations);
        const payload = { algorithm: "PBKDF2-SHA256", iterations, salt, digest, updatedAt: new Date().toISOString() };
        localStorage.setItem(CUSTOM_AUTH_KEY, JSON.stringify(payload));
        const out = $("rotateOut");
        out.className = "status-bar ok";
        out.classList.remove("hidden");
        out.innerHTML = `<strong>Active in this browser now.</strong> Update <code>.env</code> with <code>ADMIN_USERNAME=${esc(u)}</code> and run <code>npm run sync-auth</code> to commit the new hash for all devices.`;
      });
      return;
    }
  }

  function downloadCatalogJson() {
    const blob = new Blob([JSON.stringify({ updatedAt: new Date().toISOString(), pieces: state.pieces }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "catalog.json";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // ── Global Event Wiring ───────────────────────────────────────
  $("loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = $("loginError");
    errEl.classList.add("hidden");
    $("loginSubmitBtn").disabled = true;
    $("loginSubmitBtn").textContent = "Verifying...";
    try {
      const user = await authenticate($("loginUser").value, $("loginPass").value);
      enterAdmin(user);
    } catch (err) {
      errEl.textContent = err.message || "Authentication failed.";
      errEl.classList.remove("hidden");
    } finally {
      $("loginSubmitBtn").disabled = false;
      $("loginSubmitBtn").textContent = "Sign In";
    }
  });

  $("logoutBtn").addEventListener("click", logout);
  $("sbProfileBtn").addEventListener("click", () => navigate("my-account"));
  $("quickAiBtn").addEventListener("click", () => {
    resetStudioForNew();
    navigate("ai-studio");
  });

  $("toggleSidebarBtn").addEventListener("click", () => {
    if (window.innerWidth <= 820) {
      $("sidebar").classList.toggle("mobile-open");
      $("sbOverlay").classList.toggle("open");
    } else {
      $("sidebar").classList.toggle("collapsed");
    }
  });
  $("sbOverlay").addEventListener("click", () => {
    $("sidebar").classList.remove("mobile-open");
    $("sbOverlay").classList.remove("open");
  });

  $("globalSearch").addEventListener("input", (e) => {
    state.search = e.target.value || "";
    const mobIn = $("mobileGlobalSearch");
    if (mobIn && mobIn.value !== state.search) mobIn.value = state.search;
    renderPage();
  });

  // Mobile Password Visibility Toggle
  $("togglePassVisBtn")?.addEventListener("click", () => {
    const inp = $("loginPass");
    if (!inp) return;
    const showing = inp.type === "text";
    inp.type = showing ? "password" : "text";
    $("togglePassVisBtn").textContent = showing ? "SHOW" : "HIDE";
    $("togglePassVisBtn").setAttribute("aria-label", showing ? "Show password" : "Hide password");
  });

  // Mobile Expandable Search Bar
  $("mobileSearchToggleBtn")?.addEventListener("click", () => {
    const bar = $("mobileSearchBar");
    if (!bar) return;
    const isOpen = bar.classList.toggle("open");
    $("mobileSearchToggleBtn").setAttribute("aria-expanded", String(isOpen));
    if (isOpen) $("mobileGlobalSearch")?.focus();
  });
  $("mobileGlobalSearch")?.addEventListener("input", (e) => {
    state.search = e.target.value || "";
    if ($("globalSearch") && $("globalSearch").value !== state.search) $("globalSearch").value = state.search;
    renderPage();
  });
  $("mobileSearchClearBtn")?.addEventListener("click", () => {
    state.search = "";
    if ($("globalSearch")) $("globalSearch").value = "";
    if ($("mobileGlobalSearch")) $("mobileGlobalSearch").value = "";
    $("mobileSearchBar")?.classList.remove("open");
    $("mobileSearchToggleBtn")?.setAttribute("aria-expanded", "false");
    renderPage();
  });

  // Mobile Persistent Bottom Navigation Bar (iOS Safari touchstart/touchend + click fallback)
  let mbTouchStart = null;
  let mbLastTrigger = 0;
  function handleMobileBottomAction(targetEl) {
    if (!targetEl || !targetEl.closest) return;
    const now = Date.now();
    if (now - mbLastTrigger < 280) return;
    const more = targetEl.closest("#mobMoreMenuBtn");
    if (more) {
      mbLastTrigger = now;
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      $("sidebar").classList.toggle("mobile-open");
      $("sbOverlay").classList.toggle("open");
      return;
    }
    const tab = targetEl.closest("[data-mb-nav]");
    if (!tab) return;
    mbLastTrigger = now;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    const target = tab.dataset.mbNav;
    if (target === "ai-studio" && state.page !== "ai-studio") {
      resetStudioForNew();
    }
    navigate(target);
  }
  const mobileBottomNavEl = $("mobileBottomNav");
  if (mobileBottomNavEl) {
    mobileBottomNavEl.addEventListener("touchstart", (e) => {
      const t = e.touches && e.touches[0];
      mbTouchStart = t ? { x: t.clientX, y: t.clientY } : null;
    }, { passive: true });
    mobileBottomNavEl.addEventListener("touchend", (e) => {
      const t = e.changedTouches && e.changedTouches[0];
      if (mbTouchStart && t) {
        const dx = Math.abs(t.clientX - mbTouchStart.x);
        const dy = Math.abs(t.clientY - mbTouchStart.y);
        mbTouchStart = null;
        if (dx > 14 || dy > 14) return;
      }
      const hit = t ? (document.elementFromPoint(t.clientX, t.clientY) || e.target) : e.target;
      if (hit && hit.closest && hit.closest(".mb-tab")) {
        e.preventDefault();
        handleMobileBottomAction(hit);
      }
    }, { passive: false });
    mobileBottomNavEl.addEventListener("click", (e) => {
      handleMobileBottomAction(e.target);
    });
  }

  window.addEventListener("hashchange", () => {
    const h = (window.location.hash || "").replace(/^#/, "");
    const flat = NAV_GROUPS.flatMap((g) => g.items);
    if (h && flat.some((x) => x.id === h) && state.page !== h && state.user) {
      navigate(h);
    }
  });

  // Reusable In-App Quick Form Modal
  $("quickModalCloseBtn")?.addEventListener("click", closeQuickFormModal);
  $("quickModalCancelBtn")?.addEventListener("click", closeQuickFormModal);
  $("quickModalBackdrop")?.addEventListener("click", (e) => {
    if (e.target === $("quickModalBackdrop")) closeQuickFormModal();
  });
  $("quickModalForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const vals = {};
    fd.forEach((v, k) => { vals[k] = String(v); });
    const fn = activeQuickModalSubmit;
    closeQuickFormModal();
    if (typeof fn === "function") fn(vals);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if ($("quickModalBackdrop")?.classList.contains("open")) closeQuickFormModal();
      if ($("sidebar")?.classList.contains("mobile-open")) {
        $("sidebar").classList.remove("mobile-open");
        $("sbOverlay").classList.remove("open");
      }
    }
  });

  // Auto-restore active session
  const existing = restoreSession();
  if (existing) {
    enterAdmin(existing);
  }
})();
