/* ============================================================
   USA Gardens In Town — Firebase configuration
   ------------------------------------------------------------
   The site runs in DEMO MODE (localStorage) until a real
   Firebase config is pasted below. No code changes needed
   anywhere else — paste the config and reload.

   HOW TO CONNECT FIREBASE (free Spark plan, ~5 minutes):
   1. Go to https://console.firebase.google.com and create a
      project (e.g. "usa-gardens").
   2. In the project, click the Web icon (</>) to register a
      web app. Firebase shows a `firebaseConfig` object —
      copy its values into FIREBASE_CONFIG below.
   3. Build → Firestore Database → Create database
      (production mode, any nearby region).
   4. Build → Authentication → Get started → enable the
      "Email/Password" sign-in provider.
   5. Authentication → Users → Add user: create the admin
      account with the admin email (pvtdivyansh9@gmail.com)
      and a strong password. This is the admin panel login.
   6. Firestore → Rules → paste these rules and Publish:

        rules_version = '2';
        service cloud.firestore {
          match /databases/{database}/documents {
            function isAdmin() {
              return request.auth != null
                && request.auth.token.email == 'pvtdivyansh9@gmail.com';
            }
            // Customers can create orders / bookings / feedback,
            // but only the admin can read or change them.
            match /orders/{id}   { allow create: if true;
                                   allow read, update, delete: if isAdmin(); }
            match /bookings/{id} { allow create: if true;
                                   allow read, update, delete: if isAdmin(); }
            match /feedback/{id} { allow create: if true;
                                   allow read, update, delete: if isAdmin(); }
            // Site error log (Admin → Site Errors)
            match /errors/{id}   { allow create: if true;
                                   allow read, delete: if isAdmin(); }
            match /settings/{id} { allow read: if true;
                                   allow write: if isAdmin(); }
          }
        }

      (When the admin email changes to the customer's, update
       the email in the rule above and in Admin → Settings.)
   7. Redeploy / reload the site. Orders, bookings and
      feedback now save to Firestore in real time, and the
      admin panel logs in with Firebase Authentication.

   NOTE: A Firebase web apiKey is NOT a secret — it only
   identifies the project. Security comes from the Firestore
   rules above. Never put a Razorpay Key SECRET or any
   private key in this file or anywhere in frontend code.
   ============================================================ */

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyD4L7X4o5KFy4PmP5g5-bL_tiVbM_oTs28",
  authDomain: "usagardenambala.firebaseapp.com",
  projectId: "usagardenambala",
  storageBucket: "usagardenambala.firebasestorage.app",
  messagingSenderId: "311951544511",
  appId: "1:311951544511:web:67e6fe582c3db1907ff60a",
  measurementId: "G-6ZXLJ6N54Q"
};

/* Default admin email (changeable later in Admin → Settings).
   In Firebase mode this must match the Auth user + rules. */
const DEFAULT_ADMIN_EMAIL = "pvtdivyansh9@gmail.com";
