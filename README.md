# সোনার স্টক

A Bangla-only stock and sales ledger for a gold shop. One owner, phone-first, online only.
Vanilla JS PWA on GitHub Pages, Firebase Auth (Google) + Firestore. Same setup as `expense-tracker`.

## What it does
- **শুরুর স্টক:** first-run bulk entry of the stock already in the shop.
- **স্টক যোগ / বিক্রি:** item × category (২২K, ২১K, দেশি), pieces and weight (ভরি-আনা-রতি-পয়েন্ট or grams). Sales also record the total price, and can't take more than the bucket holds.
- **স্টক:** worked out from the entries, never stored.
- **হিসাব:** filter by date, type, item and category, with totals. Entries can be deleted with confirmation; a delete that would push stock below zero is blocked.
- **PIN lock:** a 4-digit PIN after Google login, auto-lock after 1/5/15 idle minutes, 5 wrong tries = 5-minute wait, and "PIN ভুলে গেছেন?" re-checks the Google account.
- **Other:** offline banner (nothing saves offline), and light/dark/auto theme.

Weight rules live in `weight.js`: 1 ভরি = 16 আনা = 96 রতি = 960 পয়েন্ট = 11.664 g. Weights are stored as whole milligrams.

## Setup (once)
1. **Firebase:** create a new project in the [Firebase console](https://console.firebase.google.com).
   - **Authentication → Sign-in method:** enable **Google**.
   - **Authentication → Settings → Authorized domains:** add `gourob97.github.io`.
   - **Firestore Database:** create it in production mode, then paste `firestore.rules` into **Rules** and publish. To let only the owner in, add their email where the comment says.
   - **Project settings → Your apps → Web app:** copy the config into `firebaseConfig` at the top of `app.js`.
2. **GitHub:** under Settings → Pages, set Source to **GitHub Actions**. Every push to `main` runs the checks and tests, then deploys.

## Develop
```
python3 -m http.server 8000     # open http://localhost:8000
node --test tests/*.test.mjs     # unit tests
```
Data: `users/{uid}` (shopName, items, unitPref, lockMinutes, setupDone, pin hash) and `users/{uid}/entries/{id}` (type `opening|in|out`, item, cat `22|21|deshi`, pieces, mg, price, at).

## Known limits
- The PIN is checked in the browser against a salted hash. It stops someone holding the unlocked phone, not a technical attacker; the Google login and Firestore rules protect the data itself.
- Old entries can be deleted but not edited yet.
