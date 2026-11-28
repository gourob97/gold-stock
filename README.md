# সোনার স্টক

A Bangla-only stock and sales ledger for a gold shop. One or more owners share a shop, each on their own phone and Google account. Phone-first, online only.
Vanilla JS PWA on GitHub Pages, Firebase Auth (Google) + Firestore. Same setup as `expense-tracker`.

## What it does
- **শুরুর স্টক:** first-run bulk entry of the stock already in the shop.
- **স্টক যোগ / বিক্রি:** item × category (২২K, ২১K, দেশি), pieces and weight (ভরি-আনা-রতি-পয়েন্ট or grams). Sales also record the total price, and can't take more than the bucket holds.
- **স্টক:** worked out from the entries, never stored.
- **হিসাব:** filter by date, type, item and category, with totals. Entries can be deleted with confirmation; a delete that would push stock below zero is blocked.
- **মালিক (owners):** any owner can invite a partner by Gmail address from Settings. The app sends no email itself. After inviting, a sheet offers a ready Bangla message (app link, which Gmail to log in with, "যোগ দিন") to send through the phone's share menu, WhatsApp, email, or copy. "জানান" on a pending invite opens it again. The partner logs in with that Google account and sees a "যোগ দিন" (join) screen. All owners are equal: anyone can add or delete entries, rename the shop, change the item list, invite, or remove another owner. Each entry records who wrote it. Someone who isn't in a shop yet first chooses "নতুন দোকান খুলুন" (open a shop) or "অংশীদারের দোকানে যোগ দিন" (join a partner's). Joining shows their Gmail address to share or copy, and the invite shows up there live. Someone already in a shop gets the invite as a banner at the top of Settings, and joining keeps their other shops.
- **Several shops:** one person can be in any number of shops. Tap the shop name on হোম (or সেটিংস → দোকান বদলান) to switch or start another. The current shop's name shows on every screen. The current shop is saved on the person's account, so it's the same on all their phones. If they're removed from the shop that's open, the app opens another of their shops.
- **PIN lock:** a 4-digit PIN after Google login, auto-lock after 1/5/15 idle minutes (PIN, lock time and ভরি/গ্রাম choice are each person's own), 5 wrong tries = 5-minute wait, and "PIN ভুলে গেছেন?" re-checks the Google account.
- **Other:** offline banner (nothing saves offline), and light/dark/auto theme.

Weight rules live in `weight.js`: 1 ভরি = 16 আনা = 96 রতি = 960 পয়েন্ট = 11.664 g. Weights are stored as whole milligrams.

## Setup (once)
1. **Firebase:** create a new project in the [Firebase console](https://console.firebase.google.com).
   - **Authentication → Sign-in method:** enable **Google**.
   - **Authentication → Settings → Authorized domains:** add `gourob97.github.io`.
   - **Firestore Database:** create it in production mode, then paste `firestore.rules` into **Rules** and publish. Do this again whenever `firestore.rules` changes; pushing to GitHub doesn't update the rules.
   - **Project settings → Your apps → Web app:** copy the config into `firebaseConfig` at the top of `app.js`.
2. **GitHub:** under Settings → Pages, set Source to **GitHub Actions**. Every push to `main` runs the checks and tests, then deploys.

## Develop
```
python3 -m http.server 8000     # open http://localhost:8000
node --test tests/*.test.mjs     # unit tests
cd tests/rules && npm install && npm test   # Firestore rules tests on the emulator (needs Java; not run in CI)
```
Data:
- `users/{uid}`: that person's current shopId, pin hash, unitPref, lockMinutes. Only they can read it.
- `shops/{shopId}`: shopName, items, itemIcons, setupDone, memberUids, members (uid → name, email), invites (email → byName). Members only. A person's shops are found with `memberUids array-contains uid`.
- `shops/{shopId}/entries/{id}`: type `opening|in|out`, item, cat `22|21|deshi`, pieces, mg, price, at, byUid, byName. Members only.
- `invites/{email}`: shopId, shopName, byName. Readable by that Gmail address. A non-member with an invite may add only themselves to that shop.

## Known limits
- The PIN is checked in the browser against a salted hash. It stops someone holding the unlocked phone, not a technical attacker; the Google login and Firestore rules protect the data itself.
- Old entries can be deleted but not edited yet.
- Two owners selling from the same stock at the same moment can still oversell. The stock check runs on each phone, and there's no transaction.
- An owner who leaves a shop where they're the only member leaves its data with nobody. The app warns first.
- Data saved under `users/{uid}/entries` by the single-owner version is no longer read.
