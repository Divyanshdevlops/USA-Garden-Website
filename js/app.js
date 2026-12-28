/* ============================================================
   USA Gardens In Town — App logic
   Demo mode (localStorage) by default; Firebase Firestore +
   Auth activate automatically when a real config is pasted
   into js/firebase-config.js. Razorpay activates when a
   Key ID is saved in Admin → Settings.
   ============================================================ */
(function () {
  "use strict";

  /* ---------------- Helpers ---------------- */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const inr = (n) => "₹" + Number(n).toLocaleString("en-IN");
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const nowISO = () => new Date().toISOString();
  const fmtDate = (iso) => {
    const d = new Date(iso);
    return isNaN(d) ? "" : d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  };
  const fv = (form, name) => form.elements.namedItem(name);
  function validPhone(raw) {
    const digits = String(raw || "").replace(/\D/g, "").slice(-10);
    return /^[6-9]\d{9}$/.test(digits) ? digits : null;
  }
  const debounce = (fn, ms) => { let h; return (...a) => { clearTimeout(h); h = setTimeout(() => fn(...a), ms); }; };
  // Reject if a network call hangs (~10s) so the UI never spins forever.
  function withTimeout(promise, ms, label) {
    let h;
    const timeout = new Promise((_, reject) => {
      h = setTimeout(() => reject(new Error(
        "Connection is slow — " + (label || "that") + " timed out. Please check your internet and try again, or call +91 85720 10111.")), ms || 10000);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(h));
  }
  // Client-side anti-spam throttle: max N submissions per window per device.
  const THROTTLE = { limit: 3, windowMs: 10 * 60 * 1000 };
  function throttleCheck(kind) {
    try {
      const now = Date.now();
      const key = "ug_submit_" + kind;
      const hits = (JSON.parse(localStorage.getItem(key) || "[]"))
        .filter((ts) => now - ts < THROTTLE.windowMs);
      if (hits.length >= THROTTLE.limit) {
        return Math.ceil((THROTTLE.windowMs - (now - hits[0])) / 60000);
      }
      hits.push(now);
      localStorage.setItem(key, JSON.stringify(hits));
      return 0;
    } catch (e) { return 0; }
  }
  // Honeypot: hidden field only bots fill. Returns true if filled.
  const honeypotTripped = (form) => {
    const hp = form && form.elements.namedItem("website");
    return !!(hp && hp.value.trim());
  };
  let toastTimer = null;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 2800);
  }

  /* ---------------- Restaurant constants ---------------- */
  const RESTAURANT = {
    name: "USA Gardens In Town Restaurant & Bar",
    address: "1140 Manauli House (Sector 1), Model Town Road, opposite Old Session Court, Ambala, Haryana 134003",
    phoneDisplay: "+91 85720 10111",
    whatsapp: "918572010111"
  };
  // Google listing (Maps search opens the USA Gardens In Town listing,
  // where the Write a review button lives; no ChIJ place_id is published).
  const GOOGLE_REVIEW_URL =
    "https://www.google.com/maps/search/?api=1&query=USA+Gardens+In+Town+Restaurant+%26+Bar+Model+Town+Road+Ambala";
  const GST_RATE = 0.05; // 5% total: CGST 2.5% + SGST 2.5% (menu prices are taxes-extra)
  const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  const money = (n) => "₹" + Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function gstBreakdown(subtotal) {
    const sub = round2(subtotal);
    const gst = round2(sub * GST_RATE);
    const cgst = round2(gst / 2);
    const sgst = round2(gst - cgst);
    return { subtotal: sub, cgst, sgst, gst, grandTotal: round2(sub + gst) };
  }
  function makeBillNo(date) {
    const d = date || new Date();
    const ymd = d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0");
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, "0");
    const tail = Date.now().toString(36).slice(-2).toUpperCase();
    return "UG-" + ymd + "-" + rand + tail;
  }
  function billText(order) {
    const b = gstBreakdown(order.subtotal != null ? order.subtotal
      : (order.items || []).reduce((s, i) => s + i.price * i.qty, 0));
    const when = new Date(order.createdAt || Date.now()).toLocaleString("en-IN",
      { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
    const lines = [
      "*" + RESTAURANT.name + "*",
      RESTAURANT.address,
      "Phone: " + RESTAURANT.phoneDisplay,
      "--------------------------------",
      "*TAX INVOICE / BILL*",
      "Bill No: " + (order.billNo || "—"),
      "Date: " + when,
      "Customer: " + order.customerName + " (" + order.phone + ")",
      "Order type: " + order.orderType,
      "--------------------------------"
    ];
    (order.items || []).forEach((i) => {
      lines.push(i.name + (i.variant ? " (" + i.variant + ")" : "") +
        "  x" + i.qty + "  @ " + money(i.price) + "  =  " + money(i.price * i.qty));
    });
    lines.push(
      "--------------------------------",
      "Subtotal: " + money(b.subtotal),
      "CGST (2.5%): " + money(b.cgst),
      "SGST (2.5%): " + money(b.sgst),
      "*Grand Total (incl. GST): " + money(b.grandTotal) + "*",
      "Payment: " + order.paymentMethod + " — " + order.paymentStatus,
      "--------------------------------",
      "Thank you for dining with us! 🙏",
      "Please visit again — USA Gardens In Town, Ambala City"
    );
    return lines.join("\n");
  }
  function invoiceHTML(order) {
    const b = gstBreakdown(order.subtotal != null ? order.subtotal
      : (order.items || []).reduce((s, i) => s + i.price * i.qty, 0));
    const when = new Date(order.createdAt || Date.now()).toLocaleString("en-IN",
      { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
    return `
    <div class="invoice-card" id="invoiceCard">
      <div class="invoice-head">
        <div class="invoice-brand">USA Gardens <em>In Town</em></div>
        <div class="invoice-sub">Restaurant &amp; Bar · Ambala City</div>
        <p>${esc(RESTAURANT.address)}<br>Phone / WhatsApp: ${esc(RESTAURANT.phoneDisplay)}</p>
      </div>
      <div class="invoice-title">Tax Invoice / Bill</div>
      <div class="invoice-meta">
        <span>Bill No: <strong>${esc(order.billNo || "—")}</strong></span>
        <span>${esc(when)}</span>
        <span>Customer: <strong>${esc(order.customerName)}</strong> · ${esc(order.phone)}</span>
        <span>${esc(order.orderType)}</span>
      </div>
      <table class="invoice-table">
        <thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead>
        <tbody>${(order.items || []).map((i) => `<tr>
          <td>${esc(i.name)}${i.variant ? " (" + esc(i.variant) + ")" : ""}</td>
          <td>${i.qty}</td><td>${money(i.price)}</td><td>${money(i.price * i.qty)}</td></tr>`).join("")}
        </tbody>
      </table>
      <div class="invoice-totals">
        <div><span>Subtotal</span><span>${money(b.subtotal)}</span></div>
        <div><span>CGST (2.5%)</span><span>${money(b.cgst)}</span></div>
        <div><span>SGST (2.5%)</span><span>${money(b.sgst)}</span></div>
        <div class="invoice-grand"><span>Grand Total (incl. GST)</span><span>${money(b.grandTotal)}</span></div>
      </div>
      <p class="invoice-pay">Payment: ${esc(order.paymentMethod)} — ${esc(order.paymentStatus)}</p>
      <p class="invoice-thanks">Thank you for dining with us! 🙏 Please visit again.</p>
    </div>`;
  }

  /* ---------------- Settings ---------------- */
  const DEFAULT_SETTINGS = {
    adminEmail: (typeof DEFAULT_ADMIN_EMAIL !== "undefined" ? DEFAULT_ADMIN_EMAIL : "pvtdivyansh9@gmail.com"),
    razorpayKeyId: "",
    demoPassword: "admin123"
  };
  let settings = Object.assign({}, DEFAULT_SETTINGS);
  try {
    const saved = JSON.parse(localStorage.getItem("ug_settings") || "null");
    if (saved) settings = Object.assign({}, DEFAULT_SETTINGS, saved);
  } catch (e) { /* ignore */ }

  /* ---------------- Firebase / DB layer ---------------- */
  const firebaseConfigured =
    typeof FIREBASE_CONFIG !== "undefined" &&
    FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.apiKey.indexOf("YOUR_") !== 0 &&
    typeof firebase !== "undefined";
  let fbAuth = null, fbDb = null;
  if (firebaseConfigured) {
    try {
      firebase.initializeApp(FIREBASE_CONFIG);
      fbAuth = firebase.auth();
      fbDb = firebase.firestore();
    } catch (e) {
      fbAuth = null; fbDb = null;
    }
  }
  const FIREBASE_MODE = !!(fbAuth && fbDb);

  const localStore = {
    read(coll) {
      try { return JSON.parse(localStorage.getItem("ug_" + coll) || "[]"); }
      catch (e) { return []; }
    },
    write(coll, rows) { localStorage.setItem("ug_" + coll, JSON.stringify(rows)); }
  };

  const DB = {
    async add(coll, data) {
      const record = Object.assign({ id: uid(), createdAt: nowISO() }, data);
      if (FIREBASE_MODE) {
        await withTimeout(fbDb.collection(coll).doc(record.id).set(record), 10000, "saving");
      } else {
        const rows = localStore.read(coll);
        rows.unshift(record);
        localStore.write(coll, rows);
      }
      return record;
    },
    async list(coll) {
      if (FIREBASE_MODE) {
        const snap = await withTimeout(fbDb.collection(coll).get(), 10000, "loading");
        const rows = snap.docs.map((d) => Object.assign({ id: d.id }, d.data()));
        rows.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        return rows;
      }
      return localStore.read(coll);
    },
    async update(coll, id, patch) {
      if (FIREBASE_MODE) {
        await withTimeout(fbDb.collection(coll).doc(id).update(patch), 10000, "updating");
      } else {
        const rows = localStore.read(coll);
        const row = rows.find((r) => r.id === id);
        if (row) { Object.assign(row, patch); localStore.write(coll, rows); }
      }
    },
    async remove(coll, id) {
      if (FIREBASE_MODE) {
        await withTimeout(fbDb.collection(coll).doc(id).delete(), 10000, "deleting");
      } else {
        localStore.write(coll, localStore.read(coll).filter((r) => r.id !== id));
      }
    },
    async loadSettings() {
      if (FIREBASE_MODE) {
        try {
          const doc = await withTimeout(fbDb.collection("settings").doc("site").get(), 10000, "loading settings");
          if (doc.exists) {
            settings = Object.assign({}, DEFAULT_SETTINGS, settings, doc.data());
          }
        } catch (e) { /* settings doc may not exist yet */ }
      }
      return settings;
    },
    async saveSettings(next) {
      settings = Object.assign({}, settings, next);
      localStorage.setItem("ug_settings", JSON.stringify(settings));
      if (FIREBASE_MODE) {
        await withTimeout(fbDb.collection("settings").doc("site").set({
          adminEmail: settings.adminEmail,
          razorpayKeyId: settings.razorpayKeyId
        }, { merge: true }), 10000, "saving settings");
      }
      return settings;
    }
  };

  /* ---------------- Error tracking (free, self-hosted) ----------------
     Logs JS errors to Firestore `errors` (create-only for public,
     admin-only read/delete) so the owner sees site problems in
     Admin → Site Errors. Throttled to 5/session, deduped, and
     NEVER includes personal data (no names/phones/form values). */
  let errorsLogged = 0;
  const errorsSeen = new Set();
  function logSiteError(message, source) {
    try {
      const msg = String(message || "Unknown error").slice(0, 300);
      if (errorsLogged >= 5 || errorsSeen.has(msg)) return;
      errorsSeen.add(msg);
      errorsLogged += 1;
      const record = {
        id: uid(),
        createdAt: nowISO(),
        message: msg,
        source: String(source || "").slice(0, 120),
        page: (location.pathname + location.hash).slice(0, 120),
        userAgent: navigator.userAgent.slice(0, 160)
      };
      if (FIREBASE_MODE) {
        withTimeout(fbDb.collection("errors").doc(record.id).set(record), 8000, "error log")
          .catch(() => { /* never surface logging failures */ });
      } else {
        const rows = localStore.read("errors");
        rows.unshift(record);
        localStore.write("errors", rows.slice(0, 50));
      }
    } catch (e) { /* ignore */ }
  }
  window.addEventListener("error", (e) => {
    if (e && e.message) logSiteError(e.message, e.filename ? e.filename.split("/").pop() + ":" + e.lineno : "window.onerror");
  });
  window.addEventListener("unhandledrejection", (e) => {
    const r = e && e.reason;
    logSiteError(r && r.message ? r.message : String(r || "Unhandled rejection"), "unhandledrejection");
  });

  /* ---------------- State ---------------- */
  let vegOnly = localStorage.getItem("ug_vegOnly") === "1";
  let cart = [];
  try { cart = JSON.parse(localStorage.getItem("ug_cart") || "[]"); } catch (e) { cart = []; }
  let currentView = "home";
  let pendingCategory = null; // "restaurant:buffet"
  let lastOrder = null;
  let feedbackRating = 0;
  let adminAuthed = false;
  let adminOrdersById = {};

  /* ---------------- Menu rendering ---------------- */
  const NONVEG_WORD = /chicken|mutton|fish|egg/i;

  function normalizeItem(raw) {
    const [name, price, veg, desc] = raw;
    const variants = Array.isArray(price)
      ? price.map(([label, p]) => ({ label, price: p, veg: !!veg && !NONVEG_WORD.test(label) }))
      : null;
    return { name, price: variants ? null : price, variants, veg: !!veg, desc: desc || "" };
  }

  function visibleVariants(item) {
    if (!item.variants) return null;
    return vegOnly ? item.variants.filter((v) => v.veg) : item.variants;
  }
  function itemVisible(item, query) {
    if (vegOnly && !item.veg && !visibleVariants(item)?.length) return false;
    if (vegOnly && item.variants && !visibleVariants(item).length) return false;
    if (query) {
      const hay = (item.name + " " + item.desc).toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  }

  function vegMarkHTML(isVeg) {
    return `<span class="veg-mark ${isVeg ? "veg-mark--veg" : "veg-mark--nonveg"}" title="${isVeg ? "Veg" : "Non-veg"}" aria-label="${isVeg ? "Vegetarian" : "Non-vegetarian"}"><span></span></span>`;
  }
  function cartQtyFor(name, variant) {
    const line = cart.find((l) => l.key === name + "|" + (variant || ""));
    return line ? line.qty : 0;
  }
  // Maroon "Add" pill that becomes a − qty + stepper once in the cart
  function addControlHTML(name, variant, price, veg) {
    const qty = cartQtyFor(name, variant);
    if (!qty) {
      return `<button class="add-btn" data-add-item data-name="${esc(name)}" data-variant="${esc(variant || "")}" data-price="${price}" data-veg="${veg ? 1 : 0}">Add</button>`;
    }
    return `<span class="stepper">
      <button type="button" data-step="-1" data-name="${esc(name)}" data-variant="${esc(variant || "")}" aria-label="Remove one ${esc(name)}">−</button>
      <strong>${qty}</strong>
      <button type="button" data-step="1" data-name="${esc(name)}" data-variant="${esc(variant || "")}" data-price="${price}" data-veg="${veg ? 1 : 0}" aria-label="Add one more ${esc(name)}">+</button>
    </span>`;
  }

  // Selected variant per item name (first visible variant by default)
  const selectedVariant = {};
  function itemHTML(item, menuKey, catId) {
    const variants = visibleVariants(item);
    const isVegShown = variants ? variants.every((v) => v.veg) : item.veg;
    let side = "";
    let chips = "";
    if (item.price === null && !variants) {
      side = `<div class="menu-item-side"><span class="ask-server">Ask server</span></div>`;
    } else if (variants) {
      let sel = variants.findIndex((v) => v.label === selectedVariant[item.name]);
      if (sel < 0) sel = 0;
      const chosen = variants[sel];
      chips = `<div class="variant-chips">${variants.map((v, i) =>
        `<button type="button" class="variant-chip${i === sel ? " selected" : ""}" data-variant-chip data-name="${esc(item.name)}" data-variant="${esc(v.label)}" data-menu="${menuKey}">${esc(v.label)} · ${inr(v.price)}</button>`).join("")}</div>`;
      side = `<div class="menu-item-side">
        <span class="price">${inr(chosen.price)}</span>
        ${addControlHTML(item.name, chosen.label, chosen.price, chosen.veg)}
      </div>`;
    } else {
      side = `<div class="menu-item-side">
        <span class="price">${inr(item.price)}</span>
        ${addControlHTML(item.name, "", item.price, item.veg)}
      </div>`;
    }
    return `<article class="menu-item" id="item-${menuKey}-${catId}-${slugify(item.name)}">
      <img class="menu-item-thumb" src="${itemThumb(item.name, catId)}" alt="${esc(item.name)}" loading="lazy" width="68" height="68">
      <div class="menu-item-info">
        <div class="menu-item-name">${vegMarkHTML(isVegShown)}${esc(item.name)}</div>
        ${item.desc ? `<p class="menu-item-desc">${esc(item.desc)}</p>` : ""}
        ${chips}
      </div>
      ${side}
    </article>`;
  }

  const BUFFET_PANEL_HTML = `
    <section class="buffet-panel damask-band" id="cat-restaurant-buffet">
      <p class="kicker kicker--center kicker--on-dark">Celebrations</p>
      <h3>Buffets &amp; Party Halls</h3>
      <div class="gold-rule" aria-hidden="true"><span></span></div>
      <div class="buffet-grid">
        <article class="buffet-card">
          <h3>Veg Buffet</h3>
          <ul class="diamond-list">
            <li>Soft beverages — choose any two</li>
            <li>Appetizers — choose any three + one premium</li>
            <li>Soup of your choice</li>
            <li>Paneer &amp; dal of your choice, seasonal veg</li>
            <li>Rice, assorted breads, salad, raita &amp; papad</li>
            <li>Gulab Jamun, ice cream &amp; sweet of the day</li>
          </ul>
        </article>
        <article class="buffet-card">
          <h3>Non-Veg Buffet</h3>
          <ul class="diamond-list">
            <li>Soft beverages — choose any two</li>
            <li>Tandoori &amp; Chinese appetizers — choose any three + one premium</li>
            <li>Soup of your choice</li>
            <li>Chicken main, paneer &amp; dal of your choice</li>
            <li>Rice / biryani, assorted breads, salad, raita &amp; papad</li>
            <li>Gulab Jamun, ice cream &amp; sweet of the day</li>
          </ul>
        </article>
      </div>
      <div class="buffet-panel-cta"><a class="btn btn-gold" href="#booking">Enquire &amp; Book</a></div>
      <p class="footnote footnote--on-dark">Per-person buffet pricing on enquiry — call +91 85720 10111. Taxes extra, T&amp;C apply.</p>
    </section>`;


  /* ---------------- Item imagery (Unsplash, mapped by keyword/category) ---------------- */
  const UIMG = (id, w) => `https://images.unsplash.com/photo-${id}?q=80&w=${w || 300}&fm=webp&fit=crop`; // WebP: smaller, faster
  const IMG = {
    thali: "1626777552726-4a6b54c97e46", spread: "1585937421612-70a008356fbe",
    curryNaan: "1565557623262-b51c2513a641", butterChicken: "1631452180519-c014fe946bc7",
    curryPan: "1596797038530-2c107229654b", paneer: "1567188040759-fb8a883dc6d8",
    biryani: "1589302168068-964664d93dc0", biryaniBowl: "1563379091339-03b21ab4a4f8",
    rice: "1512058564366-18510be2db19", noodles: "1585032226651-759b368d7246",
    noodlesPan: "1612929633738-8fe44f7ec841", soupTomato: "1547592166-23ac45744acd",
    soupGreen: "1626200419199-391ae4be7a41", salad: "1512621776951-a57141f2eefd",
    saladBowl: "1546069901-ba9599a7e63c", kebab: "1603360946369-dc9bb6258143",
    grillPlatter: "1555939594-58d7cb561ad1", samosa: "1601050690597-df0568f70950",
    friedChicken: "1626082896492-766af4eb6501", chickenPlate: "1610057099443-fde8c4d50f91",
    fish: "1580476262798-bddd9f4b7369", salmon: "1519708227418-c8fd9a32b7a2",
    meatBoard: "1544025162-d76694265947", buns: "1606491956689-2ea866880c84",
    southLeaf: "1625398407796-82650a8c135f", idli: "1589301760014-d929f3979dbc",
    pasta: "1621996346565-e3dbc646d9a9", pizza: "1565299624946-b28f40a0ae38",
    burger: "1571091718767-18b5b1457add", gulabJamun: "1666190092159-3171cf0fbb12",
    brownie: "1551024506-0bccd828d307", cake: "1565958011703-44f9829ba187",
    dessertCups: "1488477181946-6428a0291777", sundae: "1563805042-7684c019e1cb",
    coffee: "1495474472287-4d71bcdd2085", coffeeCup: "1610632380989-680fe40816c6",
    shake: "1572490122747-3968b75cc699", shakeDark: "1577805947697-89e18249d767",
    juice: "1613478223719-2ab802602423", smoothie: "1553530666-ba11a7da3888",
    mojito: "1551538827-9c037cb4f32a", mojitoGlass: "1513558161293-cdaf765ed2fd",
    cocktail: "1536935338788-846bb9981813", cocktailsTrio: "1551024709-8f23befc6f87",
    martini: "1544145945-f90425340c7e", pinkCocktail: "1556855810-ac404aa91e85",
    orangeMartini: "1587223962930-cb7f31384c19", whiskyPour: "1470337458703-46ad1756a187",
    whiskyBottle: "1569529465841-dfecdab7503b", oldFashioned: "1514362545857-3bc16c4c7d1b",
    icedTea: "1556679343-c7306c1976bc", ginTonic: "1546171753-97d7676e4602",
    beerDraught: "1535958636474-b021ee887b13", beerMug: "1608270586620-248524c67de9",
    beerFoam: "1571613316887-6f8d5cbf7ef7", beerToast: "1575037614876-c38a4d44f5b8",
    wineToast: "1510812431401-41d2bd2722f3", wineVineyard: "1506377247377-2a5b3b417ebb",
    chaat: "1610192244261-3f33de3f55e4"
  };
  // Ordered keyword rules: first match wins. [regex, imageKey]
  const IMG_RULES = [
    [/gulab jamun|kunafa|rasmalai|shahi tukda|gajrela|halwa|kulfi/, "gulabJamun"],
    [/brownie/, "brownie"], [/ice cream/, "sundae"],
    [/biryani/, "biryani"], [/pulao|jeera rice|steamed rice|fried rice/, "rice"],
    [/noodles|talumein/, "noodles"], [/pasta/, "pasta"], [/pizza/, "pizza"],
    [/burger|sandwich/, "burger"], [/dosa|uttapam|vada/, "southLeaf"], [/idli/, "idli"],
    [/paneer tikka|paneer.*dry|chilli paneer/, "paneer"], [/paneer/, "butterChicken"],
    [/butter chicken|chicken lababdar|chicken tikka masala/, "butterChicken"],
    [/fish/, "fish"], [/egg/, "biryaniBowl"],
    [/seekh kebab|kebab|chaap tikka|tikka/, "kebab"],
    [/tandoori platter|platter/, "grillPlatter"],
    [/wings|lollipop|crispy chicken|fried/, "friedChicken"],
    [/spring roll|samosa|papad|fries|cheese finger|kurkura|sholay|rolls/, "samosa"],
    [/soup/, "soupTomato"], [/salad|raita/, "salad"],
    [/naan|roti|paratha|kulcha|bread/, "buns"],
    [/dal|rajma|chole|kofta|korma|handi|masala|curry|rogan|keema|bharta|aloo|gobi|bhindi|mix veg|kolhapuri|navratan|diwani|mushroom|soya|palak|matar/, "curryPan"],
    [/chicken|mutton|murgh/, "chickenPlate"],
    [/manchurian|schezwan|hot garlic|chilli|honey|crispy corn|baby corn|cauliflower|potato/, "chaat"],
    [/combo|buffet|family/, "thali"],
    [/mojito|shikanji|lime|anaar|jamun|achar|colada|picante|punch|mocktail/, "mojito"],
    [/iced tea/, "icedTea"], [/cold coffee/, "shakeDark"],
    [/shake/, "shake"], [/juice|colada/, "juice"], [/smoothie/, "smoothie"],
    [/coffee/, "coffee"], [/tea|milk/, "coffeeCup"],
    [/cola|cold drink|aerated|red bull|tonic|ginger ale|soda|water|ice bucket/, "mojitoGlass"],
    [/liit|l\.i\.i\.t/, "mojito"], [/margarita|cosmopolitan|kamikaze/, "pinkCocktail"],
    [/old fashioned|whiskey sour|whisky sour/, "oldFashioned"],
    [/bloody mary|screwdriver|cuba libre|sangria/, "cocktailsTrio"],
    [/shot|jäger|jager|b-52/, "orangeMartini"],
    [/wine|rosé|rose/, "wineToast"],
    [/beer|draught|kingfisher|heineken|budweiser|corona|bira|tuborg|carlsberg|hoegaarden/, "beerMug"],
    [/gin|bombay|tanqueray|gordon|beefeater|greater than/, "ginTonic"],
    [/vodka|absolut|grey goose|smirnoff|magic moments|ketel|belvedere|xclamation/, "martini"],
    [/tequila|cuervo|camino|don julio/, "orangeMartini"],
    [/rum|bacardi|old monk|captain morgan|havana/, "oldFashioned"],
    [/hennessy|martell|remy|brandy|baileys|kahlua|cointreau|sambuca|triple sec|jagermeister/, "whiskyPour"],
    [/whisky|whiskey|single malt|glen|singleton|talisker|macallan|chivas|johnnie|jw |black dog|teacher|jameson|jack daniel|jim beam|blender|royal stag|signature|antiquity|100 pipers|ballantine|indri|khamba|black & white|dewar|agori|whistler|royal salute/, "whiskyBottle"],
    [/cocktail/, "cocktail"]
  ];
  const CAT_IMG = {
    combos: "thali", buffet: "spread", soups: "soupGreen", salads: "saladBowl",
    "veg-starters": "paneer", "nonveg-starters": "kebab", "veg-main": "curryNaan",
    "nonveg-main": "butterChicken", chinese: "noodlesPan", biryani: "biryaniBowl",
    breads: "buns", "south-continental": "southLeaf", mocktails: "cocktailsTrio",
    desserts: "cake", "special-deals": "cocktail", khamba: "whiskyPour",
    "single-malts": "whiskyPour", "rare-whisky": "whiskyBottle",
    "deluxe-whisky": "whiskyBottle", "regular-whisky": "oldFashioned",
    "vodka-gin": "ginTonic", "rum-tequila": "orangeMartini", wines: "wineVineyard",
    beer: "beerDraught", cocktails: "cocktail"
  };
  function itemImageKey(name, catId) {
    const n = name.toLowerCase();
    for (const [re, key] of IMG_RULES) if (re.test(n)) return key;
    return CAT_IMG[catId] || "spread";
  }
  function itemThumb(name, catId, w) { return UIMG(IMG[itemImageKey(name, catId)], w); }
  const slugify = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  const menuState = { restaurant: { query: "" }, bar: { query: "" } };
  let spyObserver = null;
  const menuRenderedOnce = { restaurant: false, bar: false };
  const menuSkeletonPending = { restaurant: false, bar: false };
  const skeletonCard = () => `<div class="skeleton-card" aria-hidden="true">
      <div class="skeleton skeleton--title"></div>
      <div class="skeleton-row"><div class="skeleton skeleton--thumb"></div><div class="skeleton-lines"><div class="skeleton skeleton--line"></div><div class="skeleton skeleton--line short"></div></div></div>
      <div class="skeleton-row"><div class="skeleton skeleton--thumb"></div><div class="skeleton-lines"><div class="skeleton skeleton--line"></div><div class="skeleton skeleton--line short"></div></div></div>
      <div class="skeleton-row"><div class="skeleton skeleton--thumb"></div><div class="skeleton-lines"><div class="skeleton skeleton--line"></div><div class="skeleton skeleton--line short"></div></div></div>
    </div>`;
  function showMenuSkeleton(menuKey) {
    $("#" + menuKey + "Menu").innerHTML =
      `<div class="menu-grid" role="status" aria-label="Loading menu">${skeletonCard()}${skeletonCard()}</div>`;
  }
  function showFavouritesSkeleton() {
    $("#signatureGrid").innerHTML = Array.from({ length: 6 }, () => `
      <div class="skeleton-card" aria-hidden="true">
        <div class="skeleton skeleton--media"></div>
        <div class="skeleton skeleton--title"></div>
        <div class="skeleton skeleton--line"></div>
        <div class="skeleton skeleton--line short"></div>
      </div>`).join("");
  }

  function renderMenu(menuKey) {
    const body = $("#" + menuKey + "Menu");
    const chipsBar = $("#" + menuKey + "Cats");
    const query = menuState[menuKey].query.trim().toLowerCase();
    let cards = "";
    let chips = "";
    MENU[menuKey].forEach((cat) => {
      if (menuKey === "restaurant" && cat.id === "buffet") {
        // Buffet renders as the damask panel after the grid, not a plain card
        if (!query || "buffet party halls veg non-veg".includes(query)) {
          chips += `<button class="cat-chip" data-chip="${menuKey}:${cat.id}">${esc(cat.title)}</button>`;
        }
        return;
      }
      const items = cat.items.map(normalizeItem).filter((it) => itemVisible(it, query));
      if (!items.length) return;
      chips += `<button class="cat-chip" data-chip="${menuKey}:${cat.id}">${esc(cat.title)}</button>`;
      cards += `<section class="menu-category" id="cat-${menuKey}-${cat.id}">
        <h3>${esc(cat.title)}</h3>
        <div class="gold-rule" aria-hidden="true"><span></span></div>
        ${cat.note ? `<span class="cat-note">${esc(cat.note)}</span>` : ""}
        <div class="menu-items">${items.map((it) => itemHTML(it, menuKey, cat.id)).join("")}</div>
      </section>`;
    });
    let html = cards ? `<div class="menu-grid">${cards}</div>` : "";
    if (menuKey === "restaurant" && (!query || "buffet party halls veg non-veg".includes(query))) {
      html += BUFFET_PANEL_HTML;
    }
    body.innerHTML = html || `<p class="menu-empty">No items match${query ? ` “${esc(query)}”` : ""}${vegOnly ? " in Only Veg mode" : ""}. Try another search.</p>`;
    chipsBar.innerHTML = chips;
    setupScrollSpy(menuKey);
  }

  function setActiveChip(menuKey, catId) {
    $$("#" + menuKey + "Cats .cat-chip").forEach((chip) => {
      const active = chip.dataset.chip === menuKey + ":" + catId;
      chip.classList.toggle("active", active);
      if (active) chip.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
    });
  }

  function setupScrollSpy(menuKey) {
    if (spyObserver) spyObserver.disconnect();
    const sections = $$("#" + menuKey + "Menu .menu-category, #" + menuKey + "Menu .buffet-panel");
    if (!sections.length || !("IntersectionObserver" in window)) return;
    spyObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          setActiveChip(menuKey, entry.target.id.replace("cat-" + menuKey + "-", ""));
        }
      });
    }, { rootMargin: "-180px 0px -65% 0px" });
    sections.forEach((s) => spyObserver.observe(s));
  }

  function scrollToCategory(menuKey, catId) {
    const el = document.getElementById("cat-" + menuKey + "-" + catId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      setActiveChip(menuKey, catId);
    }
  }


  /* ---------------- Search suggestions ---------------- */
  function searchSuggestions(menuKey, rawQuery) {
    const q = rawQuery.trim().toLowerCase();
    if (!q) return [];
    const starts = [], contains = [];
    MENU[menuKey].forEach((cat) => {
      cat.items.map(normalizeItem).forEach((it) => {
        if (vegOnly && !it.veg && !visibleVariants(it)?.length) return;
        const name = it.name.toLowerCase();
        const hit = { item: it, catId: cat.id, catTitle: cat.title };
        if (name.startsWith(q) || name.split(/[^a-z0-9]+/).some((w) => w.startsWith(q))) starts.push(hit);
        else if (name.includes(q) || it.desc.toLowerCase().includes(q)) contains.push(hit);
      });
    });
    return starts.concat(contains).slice(0, 8);
  }
  function suggestionPrice(it) {
    if (it.variants?.length) return inr(Math.min(...it.variants.map((v) => v.price))) + "+";
    return it.price === null ? "Ask server" : inr(it.price);
  }
  function renderSuggestions(menuKey) {
    const box = $("#" + menuKey + "Suggest");
    const input = $("#" + menuKey + "Search");
    const hits = searchSuggestions(menuKey, input.value);
    if (!input.value.trim()) { box.hidden = true; box.innerHTML = ""; return; }
    box.innerHTML = hits.length ? hits.map((h, i) => `
      <button type="button" class="search-suggest-item${i === 0 ? " active" : ""}" data-suggest="${menuKey}" data-cat="${h.catId}" data-name="${esc(h.item.name)}">
        <img src="${itemThumb(h.item.name, h.catId, 200)}" alt="" loading="lazy" width="42" height="42">
        <span class="search-suggest-main">
          <span class="search-suggest-name">${vegMarkHTML(h.item.veg)}${esc(h.item.name)}</span>
          <span class="search-suggest-cat">${esc(h.catTitle)}</span>
        </span>
        <span class="search-suggest-price">${suggestionPrice(h.item)}</span>
      </button>`).join("")
      : `<div class="search-suggest-empty">No matches for “${esc(input.value.trim())}”</div>`;
    box.hidden = false;
  }
  function hideSuggestions(menuKey) {
    const box = $("#" + menuKey + "Suggest");
    if (box) { box.hidden = true; }
  }
  function jumpToItem(menuKey, catId, name) {
    const input = $("#" + menuKey + "Search");
    input.value = ""; menuState[menuKey].query = "";
    hideSuggestions(menuKey);
    renderMenu(menuKey);
    requestAnimationFrame(() => {
      const el = document.getElementById(`item-${menuKey}-${catId}-${slugify(name)}`);
      if (!el) { scrollToCategory(menuKey, catId); return; }
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("menu-item--highlight");
      setTimeout(() => el.classList.remove("menu-item--highlight"), 2200);
    });
  }

  /* ---------------- House favourites (home) ---------------- */
  const SIGNATURES = [
    { name: "Family Combo (Veg, serves 4)", label: "Family Combo Veg", img: "https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?q=80&w=800&fm=webp&fit=crop", alt: "Vegetarian Indian thali with curries, rice and breads", price: 1199, veg: 1, desc: "Assorted starters, two mains, dal, rice/biryani, breads, dessert & soft drinks — a feast for four." },
    { name: "Family Combo (Non-Veg, serves 4)", label: "Family Combo Non-Veg", img: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?q=80&w=800&fm=webp&fit=crop", alt: "Indian curries and rice spread", price: 1499, veg: 0, desc: "Assorted starters, two mains, dal, rice/biryani, breads, dessert & soft drinks — a feast for four." },
    { name: "Grub-Shub LIIT + Snacks", label: "Grub-Shub LIIT + Snacks", img: "https://images.unsplash.com/photo-1551538827-9c037cb4f32a?q=80&w=800&fm=webp&fit=crop", alt: "Tall LIIT cocktail being poured over ice and mint", price: 599, veg: 1, desc: "A 500 ml L.I.I.T. (Classic / Cranberry / Masala / Spicy Jamun) with spring rolls, fries, onion rings or crackling corn." },
    { name: "Paneer Tikka", label: "Paneer Tikka", img: "https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?q=80&w=800&fm=webp&fit=crop", alt: "Charred paneer tikka on a sizzler plate", price: 285, veg: 1, desc: "Charred cottage cheese — Classic, Malai, Hariyali or Achari, straight from the tandoor." },
    { name: "Butter Chicken", label: "Butter Chicken", img: "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?q=80&w=800&fm=webp&fit=crop", alt: "Butter chicken curry in a copper bowl with rice", price: 365, veg: 0, desc: "Old-Delhi style chicken in a silky tomato-makhani gravy. The house legend." },
    { name: "Kunafa Gulab Jamun", label: "Kunafa Gulab Jamun", img: "https://images.unsplash.com/photo-1666190092159-3171cf0fbb12?q=80&w=800&fm=webp&fit=crop", alt: "Golden gulab jamun dessert", price: 195, veg: 1, desc: "Warm gulab jamun wrapped in crisp kunafa — the sweet ending Ambala talks about." }
  ];
  function renderSignatures() {
    const grid = $("#signatureGrid");
    const list = vegOnly ? SIGNATURES.filter((s) => s.veg) : SIGNATURES;
    grid.innerHTML = list.map((s) => `
      <article class="fav-card">
        <div class="fav-media"><img src="${s.img}" alt="${esc(s.alt)}" loading="lazy" width="800" height="450"></div>
        <div class="fav-body">
          <h3>${vegMarkHTML(!!s.veg)}${esc(s.label)}</h3>
          <p>${esc(s.desc)}</p>
          <div class="fav-foot">
            <span class="price">${inr(s.price)}</span>
            ${addControlHTML(s.name, "", s.price, !!s.veg)}
          </div>
        </div>
      </article>`).join("");
  }
  // Re-render whichever Add/stepper controls are on screen after cart changes
  function refreshAddControls() {
    renderSignatures();
    if (currentView === "restaurant" || currentView === "bar") renderMenu(currentView);
  }

  /* ---------------- Cart ---------------- */
  function saveCart() { localStorage.setItem("ug_cart", JSON.stringify(cart)); }
  function cartTotal() { return cart.reduce((sum, l) => sum + l.price * l.qty, 0); }
  function cartQty() { return cart.reduce((sum, l) => sum + l.qty, 0); }

  function addToCart(name, variant, price, veg) {
    const key = name + "|" + (variant || "");
    const line = cart.find((l) => l.key === key);
    if (line) line.qty += 1;
    else cart.push({ key, name, variant: variant || "", price, qty: 1, veg: !!veg });
    saveCart();
    renderCart();
    refreshAddControls();
    toast(`${name}${variant ? " (" + variant + ")" : ""} added to your order`);
  }

  function renderCart() {
    ["#cartCount", "#cartCountMobile"].forEach((sel) => {
      const el = $(sel);
      if (!el) return;
      el.textContent = cartQty();
      el.hidden = cartQty() === 0;
    });
    const wrap = $("#cartItems");
    const foot = $("#cartFoot");
    if (!cart.length) {
      wrap.innerHTML = `<div class="cart-empty"><p style="font-size:2.4rem">🍽️</p>
        <p>Your order is empty.<br>Browse the <a href="#restaurant">Restaurant</a> or <a href="#bar">Bar</a> menu and add something delicious.</p></div>`;
      foot.innerHTML = "";
      return;
    }
    wrap.innerHTML = cart.map((l) => `
      <div class="cart-line">
        <div class="cart-line-info">
          <div class="cart-line-name">${vegMarkHTML(l.veg)}${esc(l.name)}</div>
          ${l.variant ? `<div class="cart-line-variant">${esc(l.variant)}</div>` : ""}
          <div class="cart-line-variant">${inr(l.price)} each</div>
        </div>
        <div class="qty-controls">
          <button data-qty="-1" data-key="${esc(l.key)}" aria-label="Decrease quantity">−</button>
          <strong>${l.qty}</strong>
          <button data-qty="1" data-key="${esc(l.key)}" aria-label="Increase quantity">+</button>
        </div>
        <span class="cart-line-total">${inr(l.price * l.qty)}</span>
      </div>`).join("");
    const totals = gstBreakdown(cartTotal());
    foot.innerHTML = `
      <div class="cart-total-row"><span>Subtotal</span><span>${money(totals.subtotal)}</span></div>
      <div class="cart-total-row cart-total-row--tax"><span>GST (5%)</span><span>${money(totals.gst)}</span></div>
      <div class="cart-total-row cart-total-row--grand"><span>Total (incl. GST)</span><span>${money(totals.grandTotal)}</span></div>
      <button class="btn btn-gold btn-block" id="checkoutBtn">Proceed to Checkout · ${money(totals.grandTotal)}</button>`;
    $("#checkoutBtn").addEventListener("click", openCheckout);
  }

  function openCart() {
    $("#cartDrawer").classList.add("open");
    $("#cartDrawer").setAttribute("aria-hidden", "false");
    $("#drawerBackdrop").hidden = false;
  }
  function closeCart() {
    $("#cartDrawer").classList.remove("open");
    $("#cartDrawer").setAttribute("aria-hidden", "true");
    $("#drawerBackdrop").hidden = true;
  }

  /* ---------------- Checkout & orders ---------------- */
  function openCheckout() {
    if (!cart.length) return;
    closeCart();
    location.hash = "#checkout";
  }
  function renderCheckout() {
    const totals = gstBreakdown(cartTotal());
    $("#checkoutSummary").innerHTML =
      cart.map((l) => `<div class="checkout-line"><span>${esc(l.name)}${l.variant ? " (" + esc(l.variant) + ")" : ""} × ${l.qty}</span><span>${money(l.price * l.qty)}</span></div>`).join("") +
      `<div class="checkout-line checkout-line--sub"><span>Subtotal</span><span>${money(totals.subtotal)}</span></div>
       <div class="checkout-line checkout-line--tax"><span>CGST (2.5%)</span><span>${money(totals.cgst)}</span></div>
       <div class="checkout-line checkout-line--tax"><span>SGST (2.5%)</span><span>${money(totals.sgst)}</span></div>
       <div class="checkout-total"><span>Grand Total (incl. GST)</span><span>${money(totals.grandTotal)}</span></div>`;
    $("#placeOrderBtn").textContent = "Place Order · " + money(totals.grandTotal);
    $("#payOnlineOption").hidden = !settings.razorpayKeyId;
    $("#checkoutError").hidden = true;
  }

  let orderInFlight = false;
  async function placeOrder(formData) {
    if (orderInFlight) throw new Error("Your order is already being placed — please wait a moment.");
    // Idempotency: same cart + phone within 60s = same order, no duplicate.
    const fingerprint = formData.phone + "|" + cart.map((l) => l.key + "x" + l.qty).sort().join(",");
    try {
      const last = JSON.parse(localStorage.getItem("ug_last_order") || "null");
      if (last && last.fingerprint === fingerprint && Date.now() - last.at < 60000) {
        throw new Error("This exact order was just placed (Bill " + (last.billNo || "") +
          "). If you need another, please wait a minute or call +91 85720 10111.");
      }
    } catch (e) { if (e.message && e.message.startsWith("This exact")) throw e; }
    orderInFlight = true;
    try {
    const totals = gstBreakdown(cartTotal());
    const order = {
      billNo: makeBillNo(),
      customerName: formData.name,
      phone: formData.phone,
      orderType: formData.orderType,
      notes: formData.notes || "",
      items: cart.map((l) => ({ name: l.name, variant: l.variant, price: l.price, qty: l.qty })),
      subtotal: totals.subtotal,
      cgst: totals.cgst,
      sgst: totals.sgst,
      gst: totals.gst,
      grandTotal: totals.grandTotal,
      total: totals.grandTotal,
      paymentMethod: formData.payment,
      paymentStatus: "Pending",
      razorpayPaymentId: "",
      status: "New"
    };
    if (formData.payment === "Online (Razorpay)") {
      const paymentId = await payWithRazorpay(order);
      order.razorpayPaymentId = paymentId;
      order.paymentStatus = "Paid (verify in Razorpay dashboard)";
    }
    const saved = await DB.add("orders", order);
    try {
      localStorage.setItem("ug_last_order", JSON.stringify(
        { fingerprint, at: Date.now(), billNo: saved.billNo }));
    } catch (e) { /* ignore */ }
    cart = [];
    saveCart();
    renderCart();
    refreshAddControls();
    return saved;
    } finally {
      orderInFlight = false;
    }
  }

  function payWithRazorpay(order) {
    return new Promise((resolve, reject) => {
      if (typeof Razorpay === "undefined") {
        reject(new Error("Online payment could not load. Please choose Pay at Restaurant / UPI."));
        return;
      }
      const rzp = new Razorpay({
        key: settings.razorpayKeyId,
        amount: Math.round((order.grandTotal || order.total) * 100),
        currency: "INR",
        name: "USA Gardens In Town",
        description: "Restaurant & Bar order",
        prefill: { name: order.customerName, contact: order.phone },
        theme: { color: "#4a0e12" },
        handler: (resp) => resolve(resp.razorpay_payment_id),
        modal: { ondismiss: () => reject(new Error("Payment cancelled. Your order was not placed.")) }
      });
      rzp.on("payment.failed", () => reject(new Error("Payment failed. Please try again or pay at the restaurant.")));
      rzp.open();
    });
  }

  function showOrderSuccess(order) {
    location.hash = "#home";
    const bill = encodeURIComponent(billText(order));
    $("#successBody").innerHTML = `
      <div class="order-success-icon">🎉</div>
      <h3>Order Received!</h3>
      <p>Thank you, ${esc(order.customerName)}. Your ${esc(order.orderType.toLowerCase())} order is confirmed.
      Bill No: <strong>${esc(order.billNo || "")}</strong></p>
      ${invoiceHTML(order)}
      <div class="invoice-actions">
        <a class="btn btn-wa-solid" target="_blank" rel="noopener"
           href="https://wa.me/${RESTAURANT.whatsapp}?text=${encodeURIComponent("Hi USA Gardens In Town, here is my bill — please confirm my order:\n\n" + billText(order))}">Get Bill on WhatsApp</a>
        <a class="btn btn-outline-gold btn-outline-gold--adaptive" target="_blank" rel="noopener"
           href="https://wa.me/?text=${bill}">Share Bill</a>
        <button type="button" class="btn btn-outline-gold btn-outline-gold--adaptive" id="printInvoice">Print / Save PDF</button>
        <button type="button" class="btn btn-outline-gold btn-outline-gold--adaptive" id="downloadInvoice">Download Bill</button>
      </div>
      <p class="form-note">We may call/WhatsApp you on ${esc(order.phone)} to confirm.</p>`;
    $("#printInvoice").addEventListener("click", () => printBill(order, false));
    $("#downloadInvoice").addEventListener("click", () => {
      const blob = new Blob([billText(order).replace(/\*/g, "")], { type: "text/plain;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "USA-Gardens-Bill-" + (order.billNo || "order") + ".txt";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
    feedbackRating = 0;
    reviewSeed = 0;
    reviewEdited = false;
    selectedKeywords.clear();
    paintStars();
    renderReviewChips();
    $("#feedbackForm").reset();
    $("#reviewText").value = "";
    updateReviewUI();
    $("#successModal").hidden = false;
    $("#successModal .modal").scrollTop = 0;
  }

  function printBill(order, kot) {
    let area = $("#printArea");
    if (!area) {
      area = document.createElement("div");
      area.id = "printArea";
      document.body.appendChild(area);
    }
    const b = gstBreakdown(order.subtotal != null ? order.subtotal
      : (order.items || []).reduce((s, i) => s + i.price * i.qty, 0));
    const when = new Date(order.createdAt || Date.now()).toLocaleString("en-IN",
      { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
    const itemRows = (order.items || []).map((i) => kot
      ? `<tr><td>${esc(i.name)}${i.variant ? " (" + esc(i.variant) + ")" : ""}</td><td class="r"><strong>x ${i.qty}</strong></td></tr>`
      : `<tr><td>${esc(i.name)}${i.variant ? " (" + esc(i.variant) + ")" : ""}<br><small>${i.qty} x ${money(i.price)}</small></td><td class="r">${money(i.price * i.qty)}</td></tr>`
    ).join("");
    area.innerHTML = `
      <div class="thermal">
        <div class="t-center t-brand">USA Gardens In Town</div>
        <div class="t-center">Restaurant &amp; Bar, Ambala City</div>
        ${kot ? "" : `<div class="t-center t-small">${esc(RESTAURANT.address)}<br>Phone: ${esc(RESTAURANT.phoneDisplay)}</div>`}
        <div class="t-rule"></div>
        <div class="t-center t-title">${kot ? "KOT — Kitchen Order" : "TAX INVOICE / BILL"}</div>
        <div class="t-meta">
          <div>Bill No: <strong>${esc(order.billNo || "—")}</strong></div>
          <div>${esc(when)}</div>
          <div>${esc(order.orderType || "")}</div>
          <div>${esc(order.customerName || "")} · ${esc(order.phone || "")}</div>
        </div>
        <div class="t-rule"></div>
        <table class="t-table"><tbody>${itemRows}</tbody></table>
        ${order.notes ? `<div class="t-rule"></div><div><strong>Note:</strong> ${esc(order.notes)}</div>` : ""}
        ${kot ? "" : `
        <div class="t-rule"></div>
        <table class="t-table t-totals"><tbody>
          <tr><td>Subtotal</td><td class="r">${money(b.subtotal)}</td></tr>
          <tr><td>CGST (2.5%)</td><td class="r">${money(b.cgst)}</td></tr>
          <tr><td>SGST (2.5%)</td><td class="r">${money(b.sgst)}</td></tr>
          <tr class="t-grand"><td>GRAND TOTAL</td><td class="r">${money(b.grandTotal)}</td></tr>
        </tbody></table>
        <div class="t-rule"></div>
        <div>Payment: ${esc(order.paymentMethod || "")} — ${esc(order.paymentStatus || "")}</div>`}
        <div class="t-rule"></div>
        <div class="t-center">${kot ? "— Kitchen copy —" : "Thank you! Visit again 🙏"}</div>
      </div>`;
    document.body.classList.add("printing-bill");
    window.print();
    setTimeout(() => document.body.classList.remove("printing-bill"), 600);
  }

  /* ---------------- Review generation (client-side templates) ---------------- */
  const REVIEW_KEYWORDS = [
    { id: "tasty", label: "Tasty food", phrases: ["the food was absolutely delicious", "every bite was full of flavour", "the taste was spot on"] },
    { id: "ambience", label: "Great ambience", phrases: ["the ambience is lovely and relaxing", "beautiful interiors and a great vibe", "the place has a warm, royal feel"] },
    { id: "quick", label: "Quick service", phrases: ["service was quick and smooth", "our order came without any long wait", "everything was served promptly"] },
    { id: "staff", label: "Polite staff", phrases: ["the staff is polite and courteous", "everyone there treats you like family", "the team was warm and helpful throughout"] },
    { id: "value", label: "Value for money", phrases: ["great value for money", "totally worth every rupee", "good quantity and quality for the price"] },
    { id: "family", label: "Family friendly", phrases: ["perfect for a family outing", "a great spot to come with family", "comfortable seating for the whole family"] },
    { id: "bar", label: "Great bar", phrases: ["the bar has a great selection of drinks", "loved the bar and lounge vibe", "drinks were well made and reasonably priced"] },
    { id: "clean", label: "Clean & hygienic", phrases: ["the place is clean and hygienic", "neat, clean and well maintained", "hygiene is clearly taken seriously here"] },
    { id: "visit", label: "Must visit", phrases: ["a must-visit place in Ambala", "highly recommended if you are in Ambala City", "one of the best places to eat in Ambala"] }
  ];
  const selectedKeywords = new Set();
  let reviewSeed = 0;
  let reviewEdited = false;
  const pick = (arr, seed) => arr[Math.abs(seed) % arr.length];

  function dishNames(order) {
    if (!order || !order.items) return [];
    return [...new Set(order.items.map((i) => i.name))].slice(0, 3);
  }
  function joinList(list) {
    if (list.length <= 1) return list[0] || "";
    return list.slice(0, -1).join(", ") + " and " + list[list.length - 1];
  }
  function generateReview() {
    const rating = feedbackRating || 5;
    const dishes = dishNames(lastOrder);
    const seed = reviewSeed;
    const stars = "⭐".repeat(rating);
    if (rating <= 2) {
      const lows = [
        "Honest feedback for USA Gardens In Town: my experience this time was not up to the mark" +
          (dishes.length ? " with the " + joinList(dishes) : "") +
          ". I hope the team looks into it, because the place has potential. Sharing this directly with the restaurant so they can improve.",
        "Visited USA Gardens In Town and felt things could be better" +
          (dishes.length ? ", especially the " + dishes[0] : "") +
          ". Service and consistency need attention. Would love to give it another try once it improves."
      ];
      return pick(lows, seed);
    }
    const clauses = REVIEW_KEYWORDS
      .filter((k) => selectedKeywords.has(k.id))
      .map((k, i) => pick(k.phrases, seed + i * 3));
    const dishClause = dishes.length
      ? pick([
          "Loved the " + joinList(dishes) + " — easily the best in the restaurant!",
          "The " + dishes[0] + " was the star of our meal, a must-try here.",
          "We ordered the " + joinList(dishes) + " and everything was fresh and tasty.",
          "Special mention for the " + dishes[0] + ", it was outstanding."
        ], seed + 1)
      : "";
    const openers5 = [
      "Amazing experience at USA Gardens In Town!",
      "Had a wonderful time at USA Gardens In Town, Ambala.",
      "One of our best dining experiences in Ambala!",
      "Truly impressed with USA Gardens In Town."
    ];
    const openers4 = [
      "Really good experience at USA Gardens In Town.",
      "Enjoyed our visit to USA Gardens In Town, Ambala.",
      "A very pleasant meal at USA Gardens In Town."
    ];
    const openers3 = [
      "Decent experience at USA Gardens In Town.",
      "Visited USA Gardens In Town, Ambala — overall it was okay with some good moments."
    ];
    const closers = [
      "Will definitely come back again!",
      "Highly recommended. " + stars,
      "Keep it up, team USA Gardens! " + stars,
      "Looking forward to our next visit. " + stars
    ];
    const opener = pick(rating >= 5 ? openers5 : rating === 4 ? openers4 : openers3, seed);
    const middle = [];
    if (dishClause && (selectedKeywords.has("dish") || !clauses.length)) middle.push(dishClause);
    if (clauses.length) {
      const cap = clauses.map((c) => c.charAt(0).toUpperCase() + c.slice(1));
      middle.push(cap.join(". ") + ".");
    }
    if (!middle.length) middle.push("Good food, good service and a nice place to spend time with family.");
    return [opener, ...middle, rating >= 4 ? pick(closers, seed + 2) : ""].filter(Boolean).join(" ");
  }
  function renderReviewChips() {
    const wrap = $("#reviewChips");
    if (!wrap) return;
    const dishes = dishNames(lastOrder);
    const dishChip = dishes.length
      ? [{ id: "dish", label: "Best " + dishes[0].toLowerCase(), dish: true }]
      : [];
    wrap.innerHTML = [...dishChip, ...REVIEW_KEYWORDS].map((k) =>
      `<button type="button" class="review-chip${selectedKeywords.has(k.id) ? " selected" : ""}" data-keyword="${k.id}">${esc(k.label)}</button>`
    ).join("");
    $$(".review-chip", wrap).forEach((chip) => {
      chip.addEventListener("click", () => {
        const id = chip.dataset.keyword;
        if (selectedKeywords.has(id)) selectedKeywords.delete(id);
        else selectedKeywords.add(id);
        chip.classList.toggle("selected");
        if (!reviewEdited) $("#reviewText").value = generateReview();
      });
    });
  }
  function updateReviewUI() {
    const low = feedbackRating > 0 && feedbackRating <= 2;
    const box = $("#googleReviewBox");
    if (box) box.hidden = low;
    const note = $("#googleReviewNote");
    if (note) note.textContent = low
      ? "Sorry we missed the mark — please send this to us directly so we can fix it."
      : "We'll copy your review text — just paste it on Google and tap Post.";
    const submit = $("#submitFeedbackBtn");
    if (submit) submit.textContent = low ? "Send Feedback to Restaurant" : "Submit Feedback to Restaurant";
  }
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      const ta = $("#reviewText");
      ta.focus(); ta.select();
      try { return document.execCommand("copy"); } catch (err) { return false; }
    }
  }

  /* ---------------- Feedback ---------------- */
  function paintStars() {
    $$("#starPicker button").forEach((b) => {
      b.classList.toggle("lit", Number(b.dataset.star) <= feedbackRating);
    });
  }

  /* ---------------- Booking ---------------- */
  function initBookingForm() {
    const timeSel = $("#bookingTime");
    let opts = `<option value="">Select time</option>`;
    for (let h = 11; h <= 22; h++) {
      ["00", "30"].forEach((m) => {
        const label = new Date(2000, 0, 1, h, Number(m)).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
        opts += `<option value="${label}">${label}</option>`;
      });
    }
    timeSel.innerHTML = opts;
    const dateInput = $('#bookingForm input[name="date"]');
    dateInput.min = new Date().toISOString().slice(0, 10);
    const gv = $("#guestsValue");
    if (gv) gv.textContent = $("#guestsInput").value || "2";
  }

  /* ---------------- Admin ---------------- */
  function showAdmin() {
    $("#adminLoginWrap").hidden = adminAuthed;
    $("#adminPanel").hidden = !adminAuthed;
    $("#adminModeNote").textContent = FIREBASE_MODE
      ? "Firebase mode: log in with the admin email & password from Firebase Authentication."
      : "Demo mode: log in with the admin email and demo password (default: admin123 — change it in Settings). Connect Firebase for real security.";
    $("#adminModeBadge").textContent = FIREBASE_MODE ? "● Firebase live" : "● Demo mode (localStorage)";
    if (adminAuthed) refreshAdmin();
  }

  async function adminLogin(email, password) {
    if (FIREBASE_MODE) {
      const cred = await withTimeout(fbAuth.signInWithEmailAndPassword(email, password), 10000, "login");
      if (cred.user.email.toLowerCase() !== settings.adminEmail.toLowerCase()) {
        await fbAuth.signOut();
        throw new Error("This account is not the admin. Use " + settings.adminEmail);
      }
    } else {
      if (email.toLowerCase() !== settings.adminEmail.toLowerCase() || password !== settings.demoPassword) {
        throw new Error("Wrong admin email or password.");
      }
      sessionStorage.setItem("ug_admin", "1");
    }
    adminAuthed = true;
  }

  let adminDataCache = { orders: [], bookings: [], feedback: [] };
  async function refreshAdmin() {
    const [orders, bookings, feedback, siteErrors] = await Promise.all([
      DB.list("orders"), DB.list("bookings"), DB.list("feedback"),
      DB.list("errors").catch(() => [])
    ]);
    adminDataCache = { orders, bookings, feedback };
    // Monthly backup reminder (free path: manual JSON export)
    const lastBackup = Number(localStorage.getItem("ug_last_backup") || 0);
    const backupDue = !lastBackup || Date.now() - lastBackup > 30 * 24 * 60 * 60 * 1000;
    const banner = $("#backupBanner");
    if (banner) {
      banner.hidden = !backupDue;
      banner.textContent = lastBackup
        ? "⚠️ Last data backup was over a month ago. Download a fresh backup from Settings → Backup."
        : "⚠️ No data backup yet. Download one from Settings → Backup — it takes 5 seconds.";
    }
    const revenue = orders.reduce((s, o) => s + (Number(o.total) || 0), 0);
    const avg = feedback.length
      ? (feedback.reduce((s, f) => s + (Number(f.rating) || 0), 0) / feedback.length).toFixed(1)
      : "—";
    $("#adminStats").innerHTML = `
      <div class="stat-card"><strong>${orders.length}</strong><span>Total orders</span></div>
      <div class="stat-card"><strong>${inr(revenue)}</strong><span>Order value</span></div>
      <div class="stat-card"><strong>${bookings.length}</strong><span>Table bookings</span></div>
      <div class="stat-card"><strong>${avg} ★</strong><span>Avg. feedback (${feedback.length})</span></div>`;

    adminOrdersById = {};
    orders.forEach((o) => { adminOrdersById[o.id] = o; });
    $("#adminTab-orders").innerHTML = orders.length ? orders.map((o) => `
      <article class="admin-record">
        <div class="admin-record-head">
          <strong>${esc(o.customerName)} · ${money(o.grandTotal != null ? o.grandTotal : o.total)}</strong>
          <span class="status-pill ${String(o.paymentStatus).startsWith("Paid") ? "paid" : "pending"}">${esc(o.paymentStatus)}</span>
        </div>
        <p class="meta">${o.billNo ? "Bill " + esc(o.billNo) + " · " : ""}${fmtDate(o.createdAt)} · ${esc(o.orderType)} · ${esc(o.phone)} · ${esc(o.paymentMethod)}${o.razorpayPaymentId ? " · " + esc(o.razorpayPaymentId) : ""}</p>
        <ul>${(o.items || []).map((i) => `<li>${esc(i.name)}${i.variant ? " (" + esc(i.variant) + ")" : ""} × ${i.qty} — ${money(i.price * i.qty)}</li>`).join("")}</ul>
        ${o.subtotal != null ? `<p class="meta">Subtotal ${money(o.subtotal)} · CGST ${money(o.cgst)} · SGST ${money(o.sgst)} · <strong>Total ${money(o.grandTotal)}</strong></p>` : ""}
        ${o.notes ? `<p class="meta">Note: ${esc(o.notes)}</p>` : ""}
        <div class="admin-actions">
          <span class="status-pill">${esc(o.status || "New")}</span>
          ${o.status !== "Completed" ? `<button data-order-status="Preparing" data-id="${esc(o.id)}">Mark Preparing</button>
          <button data-order-status="Completed" data-id="${esc(o.id)}">Mark Completed</button>` : ""}
          ${!String(o.paymentStatus).startsWith("Paid") ? `<button data-order-paid="${esc(o.id)}">Mark Paid</button>` : ""}
          <button data-print-bill="${esc(o.id)}">🖨 Print Bill</button>
          <button data-print-kot="${esc(o.id)}">Print KOT</button>
          <a class="btn-wa" target="_blank" rel="noopener"
             href="https://wa.me/91${esc(o.phone)}?text=${encodeURIComponent(billText(o))}">WhatsApp Bill</a>
          <a class="btn-wa" target="_blank" rel="noopener"
             href="https://wa.me/91${esc(o.phone)}?text=${encodeURIComponent("Hello " + o.customerName + ", your USA Gardens In Town order is confirmed!")}">WhatsApp Customer</a>
        </div>
      </article>`).join("")
      : `<p class="admin-empty">No orders yet. New orders will appear here instantly.</p>`;

    $("#adminTab-bookings").innerHTML = bookings.length ? bookings.map((b) => `
      <article class="admin-record">
        <div class="admin-record-head">
          <strong>${esc(b.name)} · ${esc(b.guests)} guests</strong>
          <span class="status-pill">${esc(b.status || "Requested")}</span>
        </div>
        <p class="meta">${esc(b.date)} at ${esc(b.time)} · ${esc(b.phone)}${b.seating ? " · " + esc(b.seating) : ""} · booked ${fmtDate(b.createdAt)}</p>
        ${b.notes ? `<p class="meta">Request: ${esc(b.notes)}</p>` : ""}
        <div class="admin-actions">
          ${b.status !== "Confirmed" ? `<button data-booking-status="Confirmed" data-id="${esc(b.id)}">Confirm</button>` : ""}
          ${b.status !== "Cancelled" ? `<button data-booking-status="Cancelled" data-id="${esc(b.id)}">Cancel</button>` : ""}
          <a class="btn-wa" target="_blank" rel="noopener"
             href="https://wa.me/91${esc(b.phone)}?text=${encodeURIComponent("Hello " + b.name + ", your table at USA Gardens In Town is confirmed for " + b.date + " at " + b.time + ".")}">WhatsApp Guest</a>
        </div>
      </article>`).join("")
      : `<p class="admin-empty">No table bookings yet.</p>`;

    $("#adminTab-feedback").innerHTML = feedback.length ? feedback.map((f) => `
      <article class="admin-record">
        <div class="admin-record-head">
          <strong>${esc(f.name || "Guest")}</strong>
          <span class="feedback-stars">${"★".repeat(Number(f.rating) || 0)}${"☆".repeat(5 - (Number(f.rating) || 0))}</span>
        </div>
        <p class="meta">${fmtDate(f.createdAt)}${f.orderId ? " · Order " + esc(String(f.orderId).slice(-8).toUpperCase()) : ""}</p>
        ${f.comment ? `<p>${esc(f.comment)}</p>` : ""}
      </article>`).join("")
      : `<p class="admin-empty">No feedback yet. After-order feedback will appear here.</p>`;

    const errTab = $("#adminTab-errors");
    if (errTab) {
      errTab.innerHTML = siteErrors.length ? siteErrors.slice(0, 50).map((er) => `
        <article class="admin-record">
          <div class="admin-record-head"><strong>${esc(er.message || "Error")}</strong>
          <span class="status-pill pending">${esc(er.source || "")}</span></div>
          <p class="meta">${fmtDate(er.createdAt)} · ${esc(er.page || "")}</p>
          <p class="meta">${esc(er.userAgent || "")}</p>
          <div class="admin-actions"><button data-delete-error="${esc(er.id)}">Dismiss</button></div>
        </article>`).join("")
        : `<p class="admin-empty">No site errors logged. 🎉 If customers hit a problem, it will appear here.</p>`;
    }

    const form = $("#settingsForm");
    fv(form, "adminEmail").value = settings.adminEmail;
    fv(form, "razorpayKeyId").value = settings.razorpayKeyId || "";
    fv(form, "demoPassword").value = settings.demoPassword || "";
    $("#demoPasswordField").style.display = FIREBASE_MODE ? "none" : "";
    $("#demoPasswordNote").style.display = FIREBASE_MODE ? "none" : "";
  }

  /* ---------------- Backup (free manual export) ----------------
     Firebase scheduled backups need the paid Blaze plan, so the
     free path is this one-tap JSON export from the admin panel. */
  async function downloadBackup() {
    const [orders, bookings, feedback] = await Promise.all([
      DB.list("orders"), DB.list("bookings"), DB.list("feedback")
    ]);
    const payload = {
      exportedAt: nowISO(),
      restaurant: RESTAURANT.name,
      version: 1,
      counts: { orders: orders.length, bookings: bookings.length, feedback: feedback.length },
      orders, bookings, feedback,
      settings: { adminEmail: settings.adminEmail, razorpayKeyId: settings.razorpayKeyId || "" }
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "usa-gardens-backup-" + new Date().toISOString().slice(0, 10) + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    localStorage.setItem("ug_last_backup", String(Date.now()));
    const banner = $("#backupBanner");
    if (banner) banner.hidden = true;
    toast("Backup downloaded — keep it safe 📦");
  }

  /* ---------------- Routing ---------------- */
  const VIEWS = ["home", "restaurant", "bar", "booking", "checkout", "admin"];
  function route() {
    let hash = (location.hash || "").replace("#", "");
    // Clean admin URL: /admin (Firebase SPA rewrite serves index.html there)
    if (!hash && /\/admin\/?$/.test(location.pathname)) hash = "admin";
    if (!hash) hash = "home";
    if (hash === "reviews" || hash === "contact") {
      showView("home");
      currentView = "home";
      const target = document.getElementById(hash);
      if (target) setTimeout(() => target.scrollIntoView({ behavior: "smooth" }), 60);
      return;
    }
    if (!VIEWS.includes(hash)) hash = "home";
    showView(hash);
    if (pendingCategory) {
      const [menuKey, catId] = pendingCategory.split(":");
      pendingCategory = null;
      if (menuKey === hash) setTimeout(() => scrollToCategory(menuKey, catId), 80);
    } else if (hash !== currentView) {
      window.scrollTo({ top: 0 });
    }
    currentView = hash;
  }
  function showView(view) {
    if (view === "checkout" && !cart.length) view = "home";
    VIEWS.forEach((v) => { $("#view-" + v).hidden = v !== view; });
    $$("[data-nav]").forEach((a) => a.classList.toggle("active", a.dataset.nav === view));
    if (view === "restaurant" || view === "bar") {
      if (!menuRenderedOnce[view]) {
        menuRenderedOnce[view] = true;
        menuSkeletonPending[view] = true;
        showMenuSkeleton(view);
        setTimeout(() => {
          menuSkeletonPending[view] = false;
          if (currentView === view) renderMenu(view);
        }, 350);
      } else if (!menuSkeletonPending[view]) {
        renderMenu(view);
      }
    }
    if (view === "checkout") renderCheckout();
    if (view === "admin") showAdmin();
  }

  /* ---------------- Events ---------------- */
  function bindEvents() {
    window.addEventListener("hashchange", route);

    const vegToggle = $("#vegToggle");
    vegToggle.checked = vegOnly;
    $("#vegBanner").hidden = !vegOnly;
    vegToggle.addEventListener("change", () => {
      vegOnly = vegToggle.checked;
      localStorage.setItem("ug_vegOnly", vegOnly ? "1" : "0");
      $("#vegBanner").hidden = !vegOnly;
      renderSignatures();
      if (currentView === "restaurant" || currentView === "bar") renderMenu(currentView);
      toast(vegOnly ? "Only Veg ON — non-veg items hidden" : "Only Veg OFF — full menu shown");
    });

    ["restaurant", "bar"].forEach((menuKey) => {
      const input = $("#" + menuKey + "Search");
      const debouncedSearch = debounce(() => {
        renderMenu(menuKey);
        renderSuggestions(menuKey);
      }, 150);
      input.addEventListener("input", (e) => {
        menuState[menuKey].query = e.target.value;
        debouncedSearch();
      });
      input.addEventListener("focus", () => renderSuggestions(menuKey));
      input.addEventListener("keydown", (e) => {
        const box = $("#" + menuKey + "Suggest");
        const items = $$(".search-suggest-item", box);
        if (e.key === "Escape") { hideSuggestions(menuKey); return; }
        if (!items.length || box.hidden) return;
        let idx = items.findIndex((el) => el.classList.contains("active"));
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          idx = e.key === "ArrowDown" ? Math.min(idx + 1, items.length - 1) : Math.max(idx - 1, 0);
          items.forEach((el, i) => el.classList.toggle("active", i === idx));
          items[idx].scrollIntoView({ block: "nearest" });
        } else if (e.key === "Enter") {
          e.preventDefault();
          const el = items[Math.max(idx, 0)];
          jumpToItem(menuKey, el.dataset.cat, el.dataset.name);
        }
      });
      document.addEventListener("click", (e) => {
        if (!e.target.closest(".search-wrap")) hideSuggestions(menuKey);
      });
    });

    document.addEventListener("click", async (e) => {
      const suggest = e.target.closest("[data-suggest]");
      if (suggest) {
        jumpToItem(suggest.dataset.suggest, suggest.dataset.cat, suggest.dataset.name);
        return;
      }
      const chip = e.target.closest("[data-chip]");
      if (chip) {
        const [menuKey, catId] = chip.dataset.chip.split(":");
        scrollToCategory(menuKey, catId);
        return;
      }
      const goto = e.target.closest("[data-goto-cat]");
      if (goto) { pendingCategory = goto.dataset.gotoCat; return; }

      const variantChip = e.target.closest("[data-variant-chip]");
      if (variantChip) {
        selectedVariant[variantChip.dataset.name] = variantChip.dataset.variant;
        renderMenu(variantChip.dataset.menu);
        return;
      }
      const addBtn = e.target.closest("[data-add-item]");
      if (addBtn) {
        addToCart(addBtn.dataset.name, addBtn.dataset.variant,
          Number(addBtn.dataset.price), addBtn.dataset.veg === "1");
        return;
      }
      const stepBtn = e.target.closest("[data-step]");
      if (stepBtn) {
        const key = stepBtn.dataset.name + "|" + (stepBtn.dataset.variant || "");
        const line = cart.find((l) => l.key === key);
        if (Number(stepBtn.dataset.step) > 0) {
          addToCart(stepBtn.dataset.name, stepBtn.dataset.variant,
            Number(stepBtn.dataset.price), stepBtn.dataset.veg === "1");
        } else if (line) {
          line.qty -= 1;
          if (line.qty <= 0) cart = cart.filter((l) => l !== line);
          saveCart(); renderCart(); refreshAddControls();
        }
        return;
      }
      const qtyBtn = e.target.closest("[data-qty]");
      if (qtyBtn) {
        const line = cart.find((l) => l.key === qtyBtn.dataset.key);
        if (line) {
          line.qty += Number(qtyBtn.dataset.qty);
          if (line.qty <= 0) cart = cart.filter((l) => l !== line);
          saveCart(); renderCart(); refreshAddControls();
        }
        return;
      }
      const closeBtn = e.target.closest("[data-close-modal]");
      if (closeBtn) { $("#" + closeBtn.dataset.closeModal).hidden = true; return; }

      const orderStatus = e.target.closest("[data-order-status]");
      if (orderStatus) {
        await DB.update("orders", orderStatus.dataset.id, { status: orderStatus.dataset.orderStatus });
        refreshAdmin(); toast("Order updated");
        return;
      }
      const orderPaid = e.target.closest("[data-order-paid]");
      if (orderPaid) {
        await DB.update("orders", orderPaid.dataset.orderPaid, { paymentStatus: "Paid" });
        refreshAdmin(); toast("Order marked paid");
        return;
      }
      const printBillBtn = e.target.closest("[data-print-bill]");
      if (printBillBtn) {
        const o = adminOrdersById[printBillBtn.dataset.printBill];
        if (o) printBill(o, false);
        return;
      }
      const printKotBtn = e.target.closest("[data-print-kot]");
      if (printKotBtn) {
        const o = adminOrdersById[printKotBtn.dataset.printKot];
        if (o) printBill(o, true);
        return;
      }
      const bookingStatus = e.target.closest("[data-booking-status]");
      if (bookingStatus) {
        await DB.update("bookings", bookingStatus.dataset.id, { status: bookingStatus.dataset.bookingStatus });
        refreshAdmin(); toast("Booking updated");
        return;
      }
      const delErr = e.target.closest("[data-delete-error]");
      if (delErr) {
        await DB.remove("errors", delErr.dataset.deleteError);
        refreshAdmin(); toast("Error dismissed");
      }
    });

    $("#cartBtn").addEventListener("click", openCart);
    $("#cartBtnMobile").addEventListener("click", openCart);
    $("#cartClose").addEventListener("click", closeCart);
    $("#drawerBackdrop").addEventListener("click", closeCart);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeCart();
        $("#successModal").hidden = true;
      }
    });

    // Guests stepper (booking form)
    const guestsInput = $("#guestsInput");
    const guestsValue = $("#guestsValue");
    const setGuests = (n) => {
      const v = Math.min(20, Math.max(1, n));
      guestsInput.value = v;
      guestsValue.textContent = v;
    };
    $("#guestsMinus").addEventListener("click", () => setGuests(Number(guestsInput.value) - 1));
    $("#guestsPlus").addEventListener("click", () => setGuests(Number(guestsInput.value) + 1));

    $("#checkoutForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const form = e.target;
      if (honeypotTripped(form)) { form.reset(); toast("Thank you!"); return; }
      const err = $("#checkoutError");
      const phone = validPhone(fv(form, "phone").value);
      if (!fv(form, "name").value.trim()) { err.textContent = "Please enter your name."; err.hidden = false; return; }
      if (!phone) { err.textContent = "Please enter a valid 10-digit mobile number."; err.hidden = false; return; }
      const waitMin = throttleCheck("orders");
      if (waitMin) {
        err.textContent = "Too many order attempts from this device. Please wait " + waitMin +
          " minute(s), or call +91 85720 10111 to order.";
        err.hidden = false; return;
      }
      err.hidden = true;
      const btn = $("#placeOrderBtn");
      btn.disabled = true;
      btn.textContent = "Placing order…";
      try {
        lastOrder = await placeOrder({
          name: fv(form, "name").value.trim(),
          phone,
          orderType: fv(form, "orderType").value,
          notes: fv(form, "notes").value.trim(),
          payment: fv(form, "payment").value
        });
        form.reset();
        showOrderSuccess(lastOrder);
      } catch (ex) {
        err.textContent = ex.message || "Something went wrong. Please try again or call +91 85720 10111.";
        err.hidden = false;
      } finally {
        btn.disabled = false;
        btn.textContent = cart.length
          ? "Place Order · " + money(gstBreakdown(cartTotal()).grandTotal)
          : "Place Order";
      }
    });

    $$("#starPicker button").forEach((b) => {
      b.addEventListener("click", () => {
        feedbackRating = Number(b.dataset.star);
        paintStars();
        updateReviewUI();
        if (!reviewEdited) $("#reviewText").value = generateReview();
      });
    });
    $("#reviewText").addEventListener("input", () => { reviewEdited = true; });
    $("#regenReview").addEventListener("click", () => {
      reviewSeed += 1;
      reviewEdited = false;
      $("#reviewText").value = generateReview();
    });
    $("#postGoogleReview").addEventListener("click", async () => {
      if (!feedbackRating) { toast("Please tap the stars first"); return; }
      let text = $("#reviewText").value.trim();
      if (!text) { text = generateReview(); $("#reviewText").value = text; }
      const copied = await copyText(text);
      toast(copied
        ? "Review copied — just paste it on Google ★"
        : "Opening Google — copy your review text and paste it there");
      window.open(GOOGLE_REVIEW_URL, "_blank", "noopener");
    });
    $("#feedbackForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (honeypotTripped(e.target)) { $("#successModal").hidden = true; return; }
      if (!feedbackRating) { toast("Please tap the stars to rate us"); return; }
      const fbBtn = $("#submitFeedbackBtn");
      if (fbBtn.disabled) return;
      fbBtn.disabled = true;
      try {
        await DB.add("feedback", {
          orderId: lastOrder ? lastOrder.id : "",
          name: lastOrder ? lastOrder.customerName : "Guest",
          phone: lastOrder ? lastOrder.phone : "",
          rating: feedbackRating,
          comment: fv(e.target, "comment").value.trim()
        });
        if (feedbackRating >= 3) {
          // Keep the modal open and push the Google step.
          $("#googleReviewNote").textContent =
            "Thank you! One last step — tap below, your review text will be copied, just paste it on Google.";
          $("#postGoogleReview").scrollIntoView({ behavior: "smooth", block: "center" });
          toast("Feedback saved! Now post it on Google ★");
        } else {
          $("#successModal").hidden = true;
          toast("Thank you — we will work on it. 🙏");
        }
      } catch (ex) {
        toast("Feedback could not be saved. Please try again.");
      } finally {
        fbBtn.disabled = false;
      }
    });

    // Standalone feedback form (booking page)
    let feedbackRating2 = 0;
    const paintStars2 = () => {
      $$("#starPicker2 button").forEach((b) => {
        b.classList.toggle("lit", Number(b.dataset.star) <= feedbackRating2);
      });
    };
    $$("#starPicker2 button").forEach((b) => {
      b.addEventListener("click", () => {
        feedbackRating2 = Number(b.dataset.star);
        paintStars2();
      });
    });
    $("#feedbackForm2").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (honeypotTripped(e.target)) { e.target.reset(); return; }
      if (!feedbackRating2) { toast("Please tap the stars to rate us"); return; }
      const fb2Btn = e.target.querySelector('button[type="submit"]');
      if (fb2Btn.disabled) return;
      fb2Btn.disabled = true;
      try {
        await DB.add("feedback", {
          orderId: "",
          name: fv(e.target, "name").value.trim() || "Guest",
          phone: "",
          rating: feedbackRating2,
          comment: fv(e.target, "comment").value.trim()
        });
        e.target.reset();
        feedbackRating2 = 0;
        paintStars2();
        toast("Thank you for your feedback! ★");
      } catch (ex) {
        toast("Feedback could not be saved. Please try again.");
      } finally {
        fb2Btn.disabled = false;
      }
    });

    $("#bookingForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const form = e.target;
      if (honeypotTripped(form)) { form.reset(); toast("Thank you!"); return; }
      const err = $("#bookingError");
      const phone = validPhone(fv(form, "phone").value);
      if (!fv(form, "name").value.trim()) { err.textContent = "Please enter your name."; err.hidden = false; return; }
      if (!phone) { err.textContent = "Please enter a valid 10-digit mobile number."; err.hidden = false; return; }
      if (!fv(form, "date").value || !fv(form, "time").value || !fv(form, "guests").value) {
        err.textContent = "Please choose date, time and number of guests."; err.hidden = false; return;
      }
      const waitMinB = throttleCheck("bookings");
      if (waitMinB) {
        err.textContent = "Too many booking attempts from this device. Please wait " + waitMinB +
          " minute(s), or call +91 85720 10111 to book.";
        err.hidden = false; return;
      }
      err.hidden = true;
      const bookBtn = form.querySelector('button[type="submit"]');
      if (bookBtn.disabled) return;
      bookBtn.disabled = true;
      bookBtn.textContent = "Sending request…";
      try {
        const booking = await DB.add("bookings", {
          name: fv(form, "name").value.trim(),
          phone,
          date: fv(form, "date").value,
          time: fv(form, "time").value,
          guests: fv(form, "guests").value,
          seating: fv(form, "seating").value,
          notes: fv(form, "notes").value.trim(),
          status: "Requested"
        });
        form.reset();
        initBookingForm();
        const niceDate = new Date(booking.date + "T00:00:00").toLocaleDateString("en-IN",
          { weekday: "long", day: "numeric", month: "long" });
        const box = $("#bookingSuccess");
        box.innerHTML = `<h3>Table Request Received! 🎉</h3>
          <p>${esc(booking.name)}, table for <strong>${esc(booking.guests)}</strong> on
          <strong>${esc(niceDate)}</strong> at <strong>${esc(booking.time)}</strong>.</p>
          <p class="form-note">We will confirm on WhatsApp (${esc(booking.phone)}) shortly.
          For anything urgent call <a href="tel:+918572010111">+91 85720 10111</a>.</p>`;
        box.hidden = false;
        box.scrollIntoView({ behavior: "smooth", block: "center" });
      } catch (ex) {
        err.textContent = (ex && ex.message) || "Booking could not be saved. Please call +91 85720 10111.";
        err.hidden = false;
      } finally {
        bookBtn.disabled = false;
        bookBtn.textContent = "Request Booking";
      }
    });

    $("#adminLoginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const form = e.target;
      const err = $("#adminLoginError");
      err.hidden = true;
      try {
        await adminLogin(fv(form, "email").value.trim(), fv(form, "password").value);
        form.reset();
        showAdmin();
        toast("Welcome back, Admin");
      } catch (ex) {
        err.textContent = ex.message || "Login failed.";
        err.hidden = false;
      }
    });
    const doAdminLogout = async (idle) => {
      if (FIREBASE_MODE) { try { await fbAuth.signOut(); } catch (e) { /* ignore */ } }
      sessionStorage.removeItem("ug_admin");
      adminAuthed = false;
      showAdmin();
      if (idle) toast("Signed out after 30 minutes idle — log in again to continue");
    };
    $("#adminLogout").addEventListener("click", () => doAdminLogout(false));
    // Idle auto sign-out (30 min) — basic hygiene on shared devices.
    let idleTimer = null;
    const armIdleTimer = () => {
      clearTimeout(idleTimer);
      if (!adminAuthed) return;
      idleTimer = setTimeout(() => { if (adminAuthed) doAdminLogout(true); }, 30 * 60 * 1000);
    };
    ["click", "keydown", "touchstart"].forEach((ev) =>
      document.addEventListener(ev, armIdleTimer, { passive: true }));
    setInterval(armIdleTimer, 60000);
    const backupBtn = $("#downloadBackupBtn");
    if (backupBtn) backupBtn.addEventListener("click", async () => {
      backupBtn.disabled = true;
      try { await downloadBackup(); }
      catch (ex) { toast("Backup failed: " + (ex.message || ex)); }
      finally { backupBtn.disabled = false; }
    });
    $$(".admin-tabs button").forEach((btn) => {
      btn.addEventListener("click", () => {
        $$(".admin-tabs button").forEach((b) => b.classList.toggle("active", b === btn));
        ["orders", "bookings", "feedback", "errors", "settings"].forEach((tab) => {
          $("#adminTab-" + tab).hidden = tab !== btn.dataset.adminTab;
        });
      });
    });
    $("#settingsForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const form = e.target;
      try {
        await DB.saveSettings({
          adminEmail: fv(form, "adminEmail").value.trim() || settings.adminEmail,
          razorpayKeyId: fv(form, "razorpayKeyId").value.trim(),
          demoPassword: fv(form, "demoPassword").value || settings.demoPassword
        });
        toast(settings.razorpayKeyId
          ? "Settings saved — online payment is now ON at checkout"
          : "Settings saved");
        refreshAdmin();
      } catch (ex) {
        toast("Settings could not be saved: " + (ex.message || ex));
      }
    });
  }

  /* ---------------- Keyboard awareness (mobile) ---------------- */
  function initKeyboardAwareness() {
    const vv = window.visualViewport;
    function onResize() {
      const kbOpen = vv ? (window.innerHeight - vv.height > 120) : false;
      document.body.classList.toggle("kb-open", kbOpen);
      document.documentElement.style.setProperty("--kb-h", kbOpen ? (window.innerHeight - vv.height) + "px" : "0px");
    }
    if (vv) { vv.addEventListener("resize", onResize); vv.addEventListener("scroll", onResize); }
    document.addEventListener("focusin", (e) => {
      const el = e.target;
      if (el && /INPUT|TEXTAREA|SELECT/.test(el.tagName)) {
        setTimeout(() => { try { el.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (err) {} }, 300);
      }
    });
  }

  /* ---------------- Init ---------------- */
  async function init() {
    $("#year").textContent = new Date().getFullYear();
    showFavouritesSkeleton();
    setTimeout(renderSignatures, 350);
    renderCart();
    initBookingForm();
    initKeyboardAwareness();
    bindEvents();
    await DB.loadSettings();
    if (FIREBASE_MODE) {
      fbAuth.onAuthStateChanged((user) => {
        adminAuthed = !!user && user.email.toLowerCase() === settings.adminEmail.toLowerCase();
        if (currentView === "admin") showAdmin();
      });
    } else if (sessionStorage.getItem("ug_admin") === "1") {
      adminAuthed = true;
    }
    route();
  }
  document.addEventListener("DOMContentLoaded", init);
})();
