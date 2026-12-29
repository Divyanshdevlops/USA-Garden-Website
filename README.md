# USA Gardens In Town — Restaurant & Bar Website

A luxury fine-dine website for **USA Gardens In Town Restaurant & Bar, Ambala City** — royal maroon & gold design, separate Restaurant and Bar menus with the real printed-menu dishes and prices, online ordering, table booking, after-order feedback, Google Reviews and a full admin panel.

> **Live site:** https://usagardensambala.web.app
> **Screenshots:** _add screenshots here (home, restaurant menu, bar menu, admin panel)_

## Features

- 🏠 **Home** — hero, Restaurant/Bar entry cards, signature dishes, offers, Google Reviews (4.3 ★, 1,160+ reviews)
- 🍽️ **Separate Restaurant & Bar menus** — exact dishes/prices from all 9 printed menu files (restaurant menu, drinks menu, veg/non-veg buffet, combos, Khamba Deals, special deals)
- 🧭 **Sticky category chips** on both menus — tap to jump to a category, active category highlights while scrolling
- 🟢 **"Only Veg" slider** on top — hides every non-veg item site-wide (including chicken variants)
- 🔍 **Menu search** on both menus
- 🛒 **Cart + online ordering** — checkout with name/phone, takeaway or dine-in, pay at restaurant/UPI, optional Razorpay online payment
- ⭐ **After-order feedback** — star rating + comment on every order, with a Google Review prompt
- 📅 **Table booking** — date/time/guests/seating with instant confirmation screen
- 🛠️ **Admin panel** — orders (status + mark paid + WhatsApp customer), bookings (confirm/cancel + WhatsApp guest), feedback, settings (admin email, Razorpay Key ID, waiter/kitchen PINs)
- 🍽️ **Waiter Panel** (`/waiter`) — PIN login, table orders, running bill with GST, print bill/KOT
- 👨‍🍳 **Kitchen Dashboard** (`/kitchen`) — PIN login, live order queue with sound alerts, one-tap status
- 📱 Fully responsive, mobile-first; WhatsApp float button; Instagram/Facebook links

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, vanilla JavaScript (no build step) |
| Database | Firebase Firestore (free Spark plan) |
| Admin login | Firebase Authentication (Email/Password) |
| Hosting | Netlify (free plan, auto-deploy from GitHub) |
| Payments | Razorpay Checkout (optional, key-based) |
| Demo mode | localStorage — every feature works before Firebase is connected |

## Project Structure

```
├── index.html              # Single-page app: Home / Restaurant / Bar / Booking / Admin
├── css/
│   └── styles.css          # Royal maroon & gold theme, responsive
├── js/
│   ├── menu-data.js        # Full menu data (exact dishes & prices)
│   ├── firebase-config.js  # Firebase config placeholder + setup guide
│   └── app.js              # Routing, menus, cart, checkout, booking, admin
├── netlify.toml            # Netlify config (publish dir, headers, SPA fallback)
└── README.md
```

## Demo Mode vs Firebase Mode

The site works **out of the box in demo mode**: orders, bookings and feedback save to the browser's localStorage, and the admin panel logs in with the admin email + demo password (`admin123`, changeable in Admin → Settings).

Paste a real Firebase config into `js/firebase-config.js` and the same site switches to **Firebase mode** automatically — data saves to Firestore in real time and the admin panel uses Firebase Authentication. No other code changes needed.

## Setup & Deployment

### 1. Deploy on Netlify (free)

1. Push this repo to GitHub.
2. [app.netlify.com](https://app.netlify.com) → **Add new site → Import an existing project** → choose this repository.
3. Build settings are read from `netlify.toml` (no build command, publish directory = root). Click **Deploy**.
4. Your site is live at `https://<site-name>.netlify.app` — rename it under **Site settings → Change site name** (e.g. `usagardens`). No watermark, free forever on the starter plan.
5. Every `git push` to `main` auto-deploys.

### 2. Connect Firebase (free)

Full step-by-step instructions (including copy-paste Firestore security rules) are in the comments at the top of [`js/firebase-config.js`](js/firebase-config.js). Summary:

1. Create a project at [console.firebase.google.com](https://console.firebase.google.com).
2. Register a **Web app** and copy its `firebaseConfig` values into `js/firebase-config.js`.
3. Enable **Firestore Database** and **Authentication → Email/Password**.
4. Create the admin user in Authentication (admin email + strong password).
5. Paste the security rules from `firebase-config.js` into **Firestore → Rules** and publish. Customers can create orders/bookings/feedback; only the admin can read or change them.
6. Push to GitHub — Netlify redeploys and the site is live on Firebase.

### 3. Enable online payment with Razorpay (optional)

1. Create a [Razorpay](https://razorpay.com) account (needs PAN/bank KYC) and copy the **Key ID** from Dashboard → Settings → API Keys.
2. On the website: **Admin → Settings → Razorpay Key ID** → paste → Save. "Pay Online" appears at checkout immediately.
3. ⚠️ Never put the Razorpay **Key Secret** in frontend code. For production-grade payment verification, add a Netlify Function that verifies the Razorpay signature server-side.

### 4. Handover to the customer

- Change the admin email in **Admin → Settings**, create the matching Firebase Auth user, and update the email in the Firestore rules.
- Optionally connect a custom domain in Netlify (**Domain management**) — HTTPS is automatic and free.

## Business Details

- **Address:** 1140 Manauli House (Sector 1), Model Town Road, opposite Old Session Court, Ambala, Haryana 134003
- **Phone / WhatsApp:** +91 85720 10111
- **Hours:** Daily, 11:00 AM – 11:00 PM
- **Instagram:** [@usa_gardens](https://www.instagram.com/usa_gardens) · **Facebook:** [facebook.com/gardensusa](https://www.facebook.com/gardensusa)

## Author

Built by **Divyansh** ([@Divyanshdevlops](https://github.com/Divyanshdevlops)) — client project: requirements collection, menu digitisation from printed menus, design, development and deployment.

## Staging (test before going live)

Pushing to `main` auto-deploys the live site. To test a change first:

1. One-time: add the staging workflow to the repo as
   `.github/workflows/firebase-hosting-staging.yml` (content kept with the
   project files as `staging-workflow.yml`; it reuses the same
   `FIREBASE_SERVICE_ACCOUNT_USAGARDENAMBALA` secret as the live deploy).
2. Push your change to a branch named **`staging`** instead of `main`.
3. GitHub Actions deploys it to a Firebase Hosting **preview channel** and
   prints a temporary URL (like `https://usagardenambala--staging-xxxx.web.app`)
   in the run log. The preview expires after **7 days**; the live site is
   untouched.
4. Happy with it? Merge `staging` into `main` — that deploys live as usual.

Note: the staging preview uses the same Firebase database as live, so test
orders/bookings made on staging appear in the real admin panel. Mark them
completed/cancelled afterwards.

## Production hardening (all free)

- **Search debounce** (150ms) + suggestions; **WebP** images; skeleton
  loaders; image dimensions/aspect-ratios to prevent layout shift.
- **Anti-spam:** honeypot fields on order/booking/feedback forms, max 3 order
  and 3 booking submissions per 10 minutes per device, submit buttons disable
  while sending, duplicate order (same cart + phone within 60s) is blocked.
- **Timeouts:** Firestore calls time out after ~10s with a friendly retry
  message instead of hanging.
- **Error tracking:** JS errors are logged to the Firestore `errors`
  collection (max 5 per session, no personal data) and shown in
  **Admin → Site Errors**. Requires the `errors` rule in `firestore.rules`
  to be published in the Firebase console.
- **Backups:** **Admin → Settings → Download Backup** exports orders,
  bookings, feedback and settings as dated JSON. The admin panel reminds you
  monthly. (Firebase scheduled backups need the paid Blaze plan.)
- **Admin session:** visible Log Out + auto sign-out after 30 minutes idle.

## Waiter Panel & Kitchen Dashboard

- **Waiter Panel** (`/waiter` or `#waiter`) — PIN entry (default `1111`,
  change in Admin → Settings), pick Table 1–20 or Takeaway, search the full
  menu, tap +/− for quantity, add a kitchen note, **Send to Kitchen**.
  Running table bill shows all open orders for the table with GST total,
  **Request Bill**, **Print Bill**, **Print KOT**, mark **Served**, and
  **Paid — Close Table**. Waiters cannot see admin/reports/settings.
- **Kitchen Dashboard** (`/kitchen` or `#kitchen`) — PIN entry (default
  `2222`), live queue in three columns (New → Preparing → Ready), big cards
  with table, items, note and elapsed time, one-tap status buttons, KOT
  reprint, sound + flash highlight on new orders. Updates live via
  Firestore `onSnapshot` (demo mode polls localStorage).
- **Order status flow:** `New → Preparing → Ready → Served → Completed`
  (`Cancelled` from admin). Online and waiter orders both appear in the
  kitchen and in Admin → Orders with source/table shown.
- **Privacy model:** waiter/kitchen screens read only the `kitchenOrders`
  mirror collection (table, items, note, status, totals) — customer name
  and phone stay in the admin-only `orders` collection and are never shown
  to staff screens. PINs live in `settings` (public-read, needed for the
  PIN check), so a PIN is a staff convenience gate, not full security:
  anyone with the link + PIN can see current table orders (no personal
  data) and change order status. Change PINs in Admin → Settings if they
  leak, and never share the admin password with staff.
- **Setup:** publish the updated `firestore.rules` (adds `kitchenOrders`)
  in Firebase console → Firestore → Rules, then set real waiter/kitchen
  PINs in Admin → Settings. Orders placed before this update have no
  kitchen mirror and will not appear in the kitchen queue.
