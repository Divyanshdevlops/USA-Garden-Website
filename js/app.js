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

  function itemHTML(item, menuKey) {
    const variants = visibleVariants(item);
    const isVegShown = variants ? variants.every((v) => v.veg) : item.veg;
    let side = "";
    if (item.price === null && !variants) {
      side = `<div class="menu-item-side"><span class="ask-server">Ask server</span></div>`;
    } else if (variants) {
      const opts = variants.map((v, i) =>
        `<option value="${i}">${esc(v.label)} — ${inr(v.price)}</option>`).join("");
      side = `<div class="menu-item-side">
        <select class="variant-select" aria-label="Choose option for ${esc(item.name)}">${opts}</select><br>
        <button class="add-btn" data-add data-menu="${menuKey}" data-name="${esc(item.name)}">ADD +</button>
      </div>`;
    } else {
      side = `<div class="menu-item-side">
        <span class="price">${inr(item.price)}</span><br>
        <button class="add-btn" data-add data-menu="${menuKey}" data-name="${esc(item.name)}">ADD +</button>
      </div>`;
    }
    return `<article class="menu-item">
      <div class="menu-item-info">
        <div class="menu-item-name"><span class="veg-dot ${isVegShown ? "veg-dot--veg" : "veg-dot--nonveg"}" title="${isVegShown ? "Veg" : "Non-veg"}"></span>${esc(item.name)}</div>
        ${item.desc ? `<p class="menu-item-desc">${esc(item.desc)}</p>` : ""}
      </div>
      ${side}
    </article>`;
  }

  const menuState = { restaurant: { query: "" }, bar: { query: "" } };
  let spyObserver = null;

  function renderMenu(menuKey) {
    const body = $("#" + menuKey + "Menu");
    const chipsBar = $("#" + menuKey + "Cats");
    const query = menuState[menuKey].query.trim().toLowerCase();
    let html = "";
    let chips = "";
    MENU[menuKey].forEach((cat) => {
      const items = cat.items.map(normalizeItem).filter((it) => itemVisible(it, query));
      if (!items.length) return;
      chips += `<button class="cat-chip" data-chip="${menuKey}:${cat.id}">${esc(cat.title)}</button>`;
      html += `<section class="menu-category" id="cat-${menuKey}-${cat.id}">
        <div class="menu-category-head"><h3>${esc(cat.title)}</h3>
        ${cat.note ? `<span class="cat-note">${esc(cat.note)}</span>` : ""}</div>
        <div class="menu-items">${items.map((it) => itemHTML(it, menuKey)).join("")}</div>
      </section>`;
    });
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
    const sections = $$("#" + menuKey + "Menu .menu-category");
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

  /* ---------------- Signature dishes (home) ---------------- */
  const SIGNATURES = [
    { name: "Butter Chicken", price: 365, veg: 0, desc: "Old-Delhi style, tomato-makhani gravy", img: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=800&q=80" },
    { name: "Paneer Tikka", price: 285, veg: 1, desc: "Charred cottage cheese, mint chutney", img: "https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=800&q=80" },
    { name: "Hyderabadi Chicken Dum Biryani", price: 365, veg: 0, desc: "Sealed handi, saffron, served with raita", img: "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80" },
    { name: "Dal Makhani", price: 245, veg: 1, desc: "Slow-simmered black dal, white butter", img: "https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80" }
  ];
  function renderSignatures() {
    const grid = $("#signatureGrid");
    const list = vegOnly ? SIGNATURES.filter((s) => s.veg) : SIGNATURES;
    grid.innerHTML = list.map((s) => `
      <article class="signature-card">
        <img src="${s.img}" alt="${esc(s.name)}" loading="lazy">
        <div class="signature-card-body">
          <h3><span class="veg-dot ${s.veg ? "veg-dot--veg" : "veg-dot--nonveg"}"></span>${esc(s.name)}</h3>
          <p>${esc(s.desc)}</p>
          <div class="signature-foot">
            <span class="price">${inr(s.price)}</span>
            <button class="add-btn" data-add-signature="${esc(s.name)}" data-price="${s.price}" data-veg="${s.veg}">ADD +</button>
          </div>
        </div>
      </article>`).join("");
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
    toast(`${name}${variant ? " (" + variant + ")" : ""} added to your order`);
  }

  function renderCart() {
    const count = $("#cartCount");
    count.textContent = cartQty();
    count.hidden = cartQty() === 0;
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
        <div>
          <div class="cart-line-name"><span class="veg-dot ${l.veg ? "veg-dot--veg" : "veg-dot--nonveg"}"></span> ${esc(l.name)}</div>
          ${l.variant ? `<div class="cart-line-variant">${esc(l.variant)}</div>` : ""}
          <div class="cart-line-variant">${inr(l.price)} each</div>
        </div>
        <div class="qty-controls">
          <button data-qty="-1" data-key="${esc(l.key)}" aria-label="Decrease quantity">−</button>
          <strong>${l.qty}</strong>
          <button data-qty="1" data-key="${esc(l.key)}" aria-label="Increase quantity">+</button>
        </div>
        <strong>${inr(l.price * l.qty)}</strong>
      </div>`).join("");
    foot.innerHTML = `
      <div class="cart-total-row"><span>Total</span><span>${inr(cartTotal())}</span></div>
      <p class="cart-tax-note">Taxes extra as applicable, payable at the restaurant.</p>
      <button class="btn btn-gold btn-block" id="checkoutBtn">Proceed to Checkout</button>`;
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
    $("#checkoutSummary").innerHTML =
      cart.map((l) => `<div class="checkout-line"><span>${esc(l.name)}${l.variant ? " (" + esc(l.variant) + ")" : ""} × ${l.qty}</span><span>${inr(l.price * l.qty)}</span></div>`).join("") +
      `<div class="checkout-total"><span>Total</span><span>${inr(cartTotal())}</span></div>`;
    $("#payOnlineOption").hidden = !settings.razorpayKeyId;
    $("#checkoutError").hidden = true;
    $("#checkoutModal").hidden = false;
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
    $("#checkoutModal").hidden = true;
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
          <a class="btn btn-sm" style="border:1.5px solid var(--gold);color:var(--maroon-800)" target="_blank" rel="noopener"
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
          <a class="btn btn-sm" style="border:1.5px solid var(--gold);color:var(--maroon-800)" target="_blank" rel="noopener"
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
    form.adminEmail.value = settings.adminEmail;
    form.razorpayKeyId.value = settings.razorpayKeyId || "";
    form.demoPassword.value = settings.demoPassword || "";
    $("#demoPasswordField").style.display = FIREBASE_MODE ? "none" : "";
    $("#demoPasswordNote").style.display = FIREBASE_MODE ? "none" : "";
  }

  /* ---------------- Routing ---------------- */
  const VIEWS = ["home", "restaurant", "bar", "booking", "admin"];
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
    VIEWS.forEach((v) => { $("#view-" + v).hidden = v !== view; });
    $$(".main-nav a").forEach((a) => a.classList.toggle("active", a.dataset.nav === view));
    $("#mainNav").classList.remove("open");
    $("#menuBtn").setAttribute("aria-expanded", "false");
    if (view === "restaurant" || view === "bar") renderMenu(view);
    if (view === "admin") showAdmin();
  }

  /* ---------------- Events ---------------- */
  function bindEvents() {
    window.addEventListener("hashchange", route);

    $("#menuBtn").addEventListener("click", () => {
      const nav = $("#mainNav");
      const open = nav.classList.toggle("open");
      $("#menuBtn").setAttribute("aria-expanded", String(open));
    });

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

      const addBtn = e.target.closest("[data-add]");
      if (addBtn) {
        const menuKey = addBtn.dataset.menu;
        const name = addBtn.dataset.name;
        let found = null;
        MENU[menuKey].forEach((cat) => cat.items.forEach((raw) => {
          const item = normalizeItem(raw);
          if (item.name === name) found = item;
        }));
        if (!found) return;
        const variants = visibleVariants(found);
        if (variants) {
          const select = addBtn.closest(".menu-item").querySelector(".variant-select");
          const v = variants[Number(select.value) || 0];
          addToCart(found.name, v.label, v.price, v.veg);
        } else {
          addToCart(found.name, "", found.price, found.veg);
        }
        return;
      }
      const sigBtn = e.target.closest("[data-add-signature]");
      if (sigBtn) {
        addToCart(sigBtn.dataset.addSignature, "", Number(sigBtn.dataset.price), sigBtn.dataset.veg === "1");
        return;
      }
      const qtyBtn = e.target.closest("[data-qty]");
      if (qtyBtn) {
        const line = cart.find((l) => l.key === qtyBtn.dataset.key);
        if (line) {
          line.qty += Number(qtyBtn.dataset.qty);
          if (line.qty <= 0) cart = cart.filter((l) => l !== line);
          saveCart(); renderCart();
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
    $("#cartClose").addEventListener("click", closeCart);
    $("#drawerBackdrop").addEventListener("click", closeCart);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeCart();
        $("#checkoutModal").hidden = true;
        $("#successModal").hidden = true;
      }
    });

    $("#checkoutForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const form = e.target;
      const err = $("#checkoutError");
      const phone = validPhone(form.phone.value);
      if (!form.name.value.trim()) { err.textContent = "Please enter your name."; err.hidden = false; return; }
      if (!phone) { err.textContent = "Please enter a valid 10-digit mobile number."; err.hidden = false; return; }
      err.hidden = true;
      const btn = $("#placeOrderBtn");
      btn.disabled = true;
      btn.textContent = "Placing order…";
      try {
        lastOrder = await placeOrder({
          name: form.name.value.trim(),
          phone,
          orderType: form.orderType.value,
          notes: form.notes.value.trim(),
          payment: form.payment.value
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
          comment: e.target.comment.value.trim()
        });
        $("#successModal").hidden = true;
        toast("Thank you for your feedback! ★");
      } catch (ex) {
        toast("Feedback could not be saved. Please try again.");
      }
    });

    $("#bookingForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const form = e.target;
      const err = $("#bookingError");
      const phone = validPhone(form.phone.value);
      if (!form.name.value.trim()) { err.textContent = "Please enter your name."; err.hidden = false; return; }
      if (!phone) { err.textContent = "Please enter a valid 10-digit mobile number."; err.hidden = false; return; }
      if (!form.date.value || !form.time.value || !form.guests.value) {
        err.textContent = "Please choose date, time and number of guests."; err.hidden = false; return;
      }
      err.hidden = true;
      try {
        const booking = await DB.add("bookings", {
          name: form.name.value.trim(),
          phone,
          date: form.date.value,
          time: form.time.value,
          guests: form.guests.value,
          seating: form.seating.value,
          notes: form.notes.value.trim(),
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
        await adminLogin(form.email.value.trim(), form.password.value);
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
          adminEmail: form.adminEmail.value.trim() || settings.adminEmail,
          razorpayKeyId: form.razorpayKeyId.value.trim(),
          demoPassword: form.demoPassword.value || settings.demoPassword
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
