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
  let toastTimer = null;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 2800);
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
        const ref = await fbDb.collection(coll).add(record);
        record.id = ref.id;
        await ref.update({ id: ref.id });
      } else {
        const rows = localStore.read(coll);
        rows.unshift(record);
        localStore.write(coll, rows);
      }
      return record;
    },
    async list(coll) {
      if (FIREBASE_MODE) {
        const snap = await fbDb.collection(coll).get();
        const rows = snap.docs.map((d) => Object.assign({ id: d.id }, d.data()));
        rows.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        return rows;
      }
      return localStore.read(coll);
    },
    async update(coll, id, patch) {
      if (FIREBASE_MODE) {
        await fbDb.collection(coll).doc(id).update(patch);
      } else {
        const rows = localStore.read(coll);
        const row = rows.find((r) => r.id === id);
        if (row) { Object.assign(row, patch); localStore.write(coll, rows); }
      }
    },
    async loadSettings() {
      if (FIREBASE_MODE) {
        try {
          const doc = await fbDb.collection("settings").doc("site").get();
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
        await fbDb.collection("settings").doc("site").set({
          adminEmail: settings.adminEmail,
          razorpayKeyId: settings.razorpayKeyId
        }, { merge: true });
      }
      return settings;
    }
  };

  /* ---------------- State ---------------- */
  let vegOnly = localStorage.getItem("ug_vegOnly") === "1";
  let cart = [];
  try { cart = JSON.parse(localStorage.getItem("ug_cart") || "[]"); } catch (e) { cart = []; }
  let currentView = "home";
  let pendingCategory = null; // "restaurant:buffet"
  let lastOrder = null;
  let feedbackRating = 0;
  let adminAuthed = false;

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
  function itemHTML(item, menuKey) {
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
    return `<article class="menu-item">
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

  const menuState = { restaurant: { query: "" }, bar: { query: "" } };
  let spyObserver = null;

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
        <div class="menu-items">${items.map((it) => itemHTML(it, menuKey)).join("")}</div>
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

  /* ---------------- House favourites (home) ---------------- */
  const SIGNATURES = [
    { name: "Family Combo (Veg, serves 4)", label: "Family Combo Veg", price: 1199, veg: 1, desc: "Assorted starters, two mains, dal, rice/biryani, breads, dessert & soft drinks — a feast for four." },
    { name: "Family Combo (Non-Veg, serves 4)", label: "Family Combo Non-Veg", price: 1499, veg: 0, desc: "Assorted starters, two mains, dal, rice/biryani, breads, dessert & soft drinks — a feast for four." },
    { name: "Grub-Shub LIIT + Snacks", label: "Grub-Shub LIIT + Snacks", price: 599, veg: 1, desc: "A 500 ml L.I.I.T. (Classic / Cranberry / Masala / Spicy Jamun) with spring rolls, fries, onion rings or crackling corn." },
    { name: "Paneer Tikka", label: "Paneer Tikka", price: 285, veg: 1, desc: "Charred cottage cheese — Classic, Malai, Hariyali or Achari, straight from the tandoor." },
    { name: "Butter Chicken", label: "Butter Chicken", price: 365, veg: 0, desc: "Old-Delhi style chicken in a silky tomato-makhani gravy. The house legend." },
    { name: "Kunafa Gulab Jamun", label: "Kunafa Gulab Jamun", price: 195, veg: 1, desc: "Warm gulab jamun wrapped in crisp kunafa — the sweet ending Ambala talks about." }
  ];
  function renderSignatures() {
    const grid = $("#signatureGrid");
    const list = vegOnly ? SIGNATURES.filter((s) => s.veg) : SIGNATURES;
    grid.innerHTML = list.map((s) => `
      <article class="fav-card">
        <h3>${vegMarkHTML(!!s.veg)}${esc(s.label)}</h3>
        <p>${esc(s.desc)}</p>
        <div class="fav-foot">
          <span class="price">${inr(s.price)}</span>
          ${addControlHTML(s.name, "", s.price, !!s.veg)}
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
    foot.innerHTML = `
      <div class="cart-total-row"><span>Subtotal</span><span>${inr(cartTotal())}</span></div>
      <p class="cart-tax-note">Taxes extra as applicable, payable at the restaurant.</p>
      <button class="btn btn-gold btn-block" id="checkoutBtn">Proceed to Checkout · ${inr(cartTotal())}</button>`;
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
    $("#checkoutSummary").innerHTML =
      cart.map((l) => `<div class="checkout-line"><span>${esc(l.name)}${l.variant ? " (" + esc(l.variant) + ")" : ""} × ${l.qty}</span><span>${inr(l.price * l.qty)}</span></div>`).join("") +
      `<div class="checkout-total"><span>Total</span><span>${inr(cartTotal())}</span></div>`;
    $("#payOnlineOption").hidden = !settings.razorpayKeyId;
    $("#checkoutError").hidden = true;
  }

  async function placeOrder(formData) {
    const order = {
      customerName: formData.name,
      phone: formData.phone,
      orderType: formData.orderType,
      notes: formData.notes || "",
      items: cart.map((l) => ({ name: l.name, variant: l.variant, price: l.price, qty: l.qty })),
      total: cartTotal(),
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
    cart = [];
    saveCart();
    renderCart();
    refreshAddControls();
    return saved;
  }

  function payWithRazorpay(order) {
    return new Promise((resolve, reject) => {
      if (typeof Razorpay === "undefined") {
        reject(new Error("Online payment could not load. Please choose Pay at Restaurant / UPI."));
        return;
      }
      const rzp = new Razorpay({
        key: settings.razorpayKeyId,
        amount: Math.round(order.total * 100),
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
    $("#successBody").innerHTML = `
      <div class="order-success-icon">🎉</div>
      <h3>Order Received!</h3>
      <p>Thank you, ${esc(order.customerName)}. Your ${esc(order.orderType.toLowerCase())} order of
      <strong>${inr(order.total)}</strong> is confirmed.</p>
      <p class="form-note">Order ID: ${esc(String(order.id).slice(-8).toUpperCase())} ·
      ${esc(order.paymentMethod)}${order.razorpayPaymentId ? " · Payment ID " + esc(order.razorpayPaymentId) : ""}<br>
      We may call/WhatsApp you on ${esc(order.phone)} to confirm.</p>`;
    feedbackRating = 0;
    paintStars();
    $("#feedbackForm").reset();
    $("#successModal").hidden = false;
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
      const cred = await fbAuth.signInWithEmailAndPassword(email, password);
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

  async function refreshAdmin() {
    const [orders, bookings, feedback] = await Promise.all([
      DB.list("orders"), DB.list("bookings"), DB.list("feedback")
    ]);
    const revenue = orders.reduce((s, o) => s + (Number(o.total) || 0), 0);
    const avg = feedback.length
      ? (feedback.reduce((s, f) => s + (Number(f.rating) || 0), 0) / feedback.length).toFixed(1)
      : "—";
    $("#adminStats").innerHTML = `
      <div class="stat-card"><strong>${orders.length}</strong><span>Total orders</span></div>
      <div class="stat-card"><strong>${inr(revenue)}</strong><span>Order value</span></div>
      <div class="stat-card"><strong>${bookings.length}</strong><span>Table bookings</span></div>
      <div class="stat-card"><strong>${avg} ★</strong><span>Avg. feedback (${feedback.length})</span></div>`;

    $("#adminTab-orders").innerHTML = orders.length ? orders.map((o) => `
      <article class="admin-record">
        <div class="admin-record-head">
          <strong>${esc(o.customerName)} · ${inr(o.total)}</strong>
          <span class="status-pill ${String(o.paymentStatus).startsWith("Paid") ? "paid" : "pending"}">${esc(o.paymentStatus)}</span>
        </div>
        <p class="meta">${fmtDate(o.createdAt)} · ${esc(o.orderType)} · ${esc(o.phone)} · ${esc(o.paymentMethod)}${o.razorpayPaymentId ? " · " + esc(o.razorpayPaymentId) : ""}</p>
        <ul>${(o.items || []).map((i) => `<li>${esc(i.name)}${i.variant ? " (" + esc(i.variant) + ")" : ""} × ${i.qty} — ${inr(i.price * i.qty)}</li>`).join("")}</ul>
        ${o.notes ? `<p class="meta">Note: ${esc(o.notes)}</p>` : ""}
        <div class="admin-actions">
          <span class="status-pill">${esc(o.status || "New")}</span>
          ${o.status !== "Completed" ? `<button data-order-status="Preparing" data-id="${esc(o.id)}">Mark Preparing</button>
          <button data-order-status="Completed" data-id="${esc(o.id)}">Mark Completed</button>` : ""}
          ${!String(o.paymentStatus).startsWith("Paid") ? `<button data-order-paid="${esc(o.id)}">Mark Paid</button>` : ""}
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

    const form = $("#settingsForm");
    fv(form, "adminEmail").value = settings.adminEmail;
    fv(form, "razorpayKeyId").value = settings.razorpayKeyId || "";
    fv(form, "demoPassword").value = settings.demoPassword || "";
    $("#demoPasswordField").style.display = FIREBASE_MODE ? "none" : "";
    $("#demoPasswordNote").style.display = FIREBASE_MODE ? "none" : "";
  }

  /* ---------------- Routing ---------------- */
  const VIEWS = ["home", "restaurant", "bar", "booking", "checkout", "admin"];
  function route() {
    let hash = (location.hash || "#home").replace("#", "");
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
    if (view === "restaurant" || view === "bar") renderMenu(view);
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
      $("#" + menuKey + "Search").addEventListener("input", (e) => {
        menuState[menuKey].query = e.target.value;
        renderMenu(menuKey);
      });
    });

    document.addEventListener("click", async (e) => {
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
      const bookingStatus = e.target.closest("[data-booking-status]");
      if (bookingStatus) {
        await DB.update("bookings", bookingStatus.dataset.id, { status: bookingStatus.dataset.bookingStatus });
        refreshAdmin(); toast("Booking updated");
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
      const err = $("#checkoutError");
      const phone = validPhone(fv(form, "phone").value);
      if (!fv(form, "name").value.trim()) { err.textContent = "Please enter your name."; err.hidden = false; return; }
      if (!phone) { err.textContent = "Please enter a valid 10-digit mobile number."; err.hidden = false; return; }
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
        btn.textContent = "Place Order";
      }
    });

    $$("#starPicker button").forEach((b) => {
      b.addEventListener("click", () => {
        feedbackRating = Number(b.dataset.star);
        paintStars();
      });
    });
    $("#feedbackForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!feedbackRating) { toast("Please tap the stars to rate us"); return; }
      try {
        await DB.add("feedback", {
          orderId: lastOrder ? lastOrder.id : "",
          name: lastOrder ? lastOrder.customerName : "Guest",
          phone: lastOrder ? lastOrder.phone : "",
          rating: feedbackRating,
          comment: fv(e.target, "comment").value.trim()
        });
        $("#successModal").hidden = true;
        toast("Thank you for your feedback! ★");
      } catch (ex) {
        toast("Feedback could not be saved. Please try again.");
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
      if (!feedbackRating2) { toast("Please tap the stars to rate us"); return; }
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
      }
    });

    $("#bookingForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const form = e.target;
      const err = $("#bookingError");
      const phone = validPhone(fv(form, "phone").value);
      if (!fv(form, "name").value.trim()) { err.textContent = "Please enter your name."; err.hidden = false; return; }
      if (!phone) { err.textContent = "Please enter a valid 10-digit mobile number."; err.hidden = false; return; }
      if (!fv(form, "date").value || !fv(form, "time").value || !fv(form, "guests").value) {
        err.textContent = "Please choose date, time and number of guests."; err.hidden = false; return;
      }
      err.hidden = true;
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
        err.textContent = "Booking could not be saved. Please call +91 85720 10111.";
        err.hidden = false;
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
    $("#adminLogout").addEventListener("click", async () => {
      if (FIREBASE_MODE) { try { await fbAuth.signOut(); } catch (e) { /* ignore */ } }
      sessionStorage.removeItem("ug_admin");
      adminAuthed = false;
      showAdmin();
    });
    $$(".admin-tabs button").forEach((btn) => {
      btn.addEventListener("click", () => {
        $$(".admin-tabs button").forEach((b) => b.classList.toggle("active", b === btn));
        ["orders", "bookings", "feedback", "settings"].forEach((tab) => {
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

  /* ---------------- Init ---------------- */
  async function init() {
    $("#year").textContent = new Date().getFullYear();
    renderSignatures();
    renderCart();
    initBookingForm();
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
