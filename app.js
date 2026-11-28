import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, reauthenticateWithPopup } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, collection, setDoc, updateDoc, deleteDoc, onSnapshot, query, orderBy, where, writeBatch,
  serverTimestamp, Timestamp, arrayUnion, arrayRemove, deleteField, FieldPath
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { toBn, cleanNum, num, partsToMg, gramsToMg, mgToParts, fmtVori, fmtGram, fmtWeight, fmtTaka } from "./weight.js";
import { CATS, CAT_BADGE, CAT_SHORT, CAT_NAME, TYPE_NAME, countUnit, buckets, bucket, catTotals, checkSale, checkAdd, deleteEffect, summarize, filterEntries } from "./stock.js";
import { fmtTime, fmtWeekday, dayLabel, dayKey, range, startOfDay, addDays } from "./dates.js";
import { PIN_LEN, hashPin, verifyPin, afterTry, lockedFor } from "./pin.js";
import { ICONS, ICON_KEYS, iconFor, FALLBACK_ICON, ICON_CREDITS } from "./icons.js";
import { normEmail, memberList, inviteList, inviteError, pendingInvite, lastMember, personName, sortShops, nextShop, inviteMessage } from "./members.js";

// ===== FIREBASE WEB CONFIG (Firebase console → Project settings → Your apps → Web) =====
const firebaseConfig = {
  apiKey: "AIzaSyAz-Zc0DcY1Y35C6R67ZOmzOimAKKdwPjc",
  authDomain: "gold-stock-a33e1.firebaseapp.com",
  projectId: "gold-stock-a33e1",
  appId: "1:122173366828:web:af956b48f73490f4f22789"
};
// ======================================================================================

const DEFAULT_ITEMS = ["চুড়ি", "আংটি", "চেইন", "কানের দুল", "নেকলেস"];
const LOCK_CHOICES = [1, 5, 15];
const SAVE_TIMEOUT = 15000;

const $ = id => document.getElementById(id);
const app = $("app");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const IC = {
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  cart: '<path d="M6 6h15l-1.5 9h-12z"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/><path d="M6 6L5 3H2"/>',
  clock: '<path d="M12 8v4l3 2"/><circle cx="12" cy="12" r="9"/>', chev: '<path d="M9 6l6 6-6 6"/>', back: '<path d="M15 18l-6-6 6-6"/>',
  check: '<path d="M5 12l5 5 9-10"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', del: '<path d="M10 5a2 2 0 0 0-1.34.52l-6.33 5.74a1 1 0 0 0 0 1.48l6.33 5.74A2 2 0 0 0 10 19h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z"/><path d="m12 9 6 6"/><path d="m18 9-6 6"/>',
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  box: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  gear: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  star: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
  scale: '<path d="M12 3v17M7 20h10M4 7h16"/><path d="M4 7l-2.5 6a2.5 2.5 0 0 0 5 0zM20 7l-2.5 6a2.5 2.5 0 0 0 5 0z"/>',
  gem: '<path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20M10 3l-2 6 4 12 4-12-2-6"/>',
  coins: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>',
  hash: '<path d="M5 9h14M5 15h14M10 4L8 20M16 4l-2 16"/>', taka: '<path d="M8 4c2 0 3 1 3 3v10a3 3 0 0 0 6 0M5 10h10"/>',
  tray: '<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 3h6l1-3h5"/>', filter: '<path d="M3 5h18M6 12h12M10 19h4"/>',
  out: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l-5-5 5-5M5 12h11"/>',
  store: '<path d="M3 9l1.5-5h15L21 9"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M5 12v8h14v-8M10 20v-5h4v5"/>',
  caret: '<path d="M6 9l6 6 6-6"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>'
};
const svg = (k, s = 24, w = 1.8) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${IC[k]}</svg>`;
const badge = (cat, sz = "") => `<span class="badge${sz === true ? " sm" : sz ? " " + sz : ""} c${cat}">${CAT_BADGE[cat]}</span>`;
const iconSvg = (key, size) => { const d = ICONS[key] || ICONS[FALLBACK_ICON]; return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="${d.vb}">${d.body}</svg>`; };
const itemIcon = n => iconFor(n, shop?.itemIcons || {});
const ibox = (item, size = 44) => `<span class="ibox" style="width:${size}px;height:${size}px">${iconSvg(itemIcon(item), Math.round(size * 0.6))}</span>`;
const dirDot = (type, size = 22) => `<span class="dir ${type}" style="width:${size}px;height:${size}px">${svg(type === "out" ? "up" : type === "in" ? "down" : "star", Math.round(size * 0.6), 2.4)}</span>`;
const labT = (ic, text) => `<span class="lab-t"><span class="lab-ic">${svg(ic, 18, 1.8)}</span>${text}</span>`;
const emptyState = (title, hint = true) => `<div class="empty-state"><span class="es-ic">${svg("tray", 48, 1.4)}</span><div class="es-t">${title}</div>${hint ? `<div class="es-h">নিচের <span class="es-plus">${svg("plus", 16, 2.4)}</span> চাপুন</div>` : ""}</div>`;

// ===== State =====
let auth, db, provider;
let user;               // undefined while Firebase is starting, then null or the signed-in user
let me = null;          // users/{uid}: this person's shopId, PIN, unit, lock minutes
let shop = null;        // shops/{shopId}: name, items, members, invites
let shopGone = false;   // me.shopId is set but the shop can't be read (removed from it)
let watchedShop = null; // the shopId the shop and entries listeners are on
let shopUnsubs = [];
let myShops = [];       // every shop this person is in: [{ id, shopName, memberUids, ... }]
let invite = null;      // invites/{my email}, if any
let startMode = null;   // no shop yet: null (choose), "new" (name a shop) or "join" (wait for an invite)
let inviteReady = false;
let entries = [];       // shops/{shopId}/entries, newest first
let entriesReady = false;
let lastSync = null;
let unsubs = [];
let locked = true;
let pinFlow = null;     // PIN screen state
let lastSaved = null;   // { id, text } for the home "সেভ হয়েছে · বাতিল" line
let online = navigator.onLine;
let lastActive = Date.now(), hiddenAt = null;
let screen = null;      // name of the screen on show
let form = null;        // the entry form on show, if any
let actions = {}, inputs = {};
let stockTab = "all";
const hist = { range: "month", from: "", to: "", type: "all", item: "", cat: "" };
let histFilterOpen = false;
let drafts = [];        // opening-stock list being typed, kept on the phone per shop

const pref = () => me?.unitPref || "vori";
const W = mg => fmtWeight(mg, pref());
const items = () => shop?.items?.length ? shop.items : DEFAULT_ITEMS;
const userDoc = () => doc(db, "users", user.uid);
const shopDoc = (id = me.shopId) => doc(db, "shops", id);
const entriesCol = () => collection(db, "shops", me.shopId, "entries");
const myEmail = () => normEmail(user?.email);
const inviteDoc = em => doc(db, "invites", em);
const myName = () => personName(user);
const lockMs = () => (me?.lockMinutes || 5) * 60000;

// ===== Small UI helpers =====
let toastTimer;
function toast(msg, err = false) {
  const t = $("toast");
  t.textContent = msg;
  t.className = "toast" + (err ? " err" : "");
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, err ? 4500 : 2500);
}

// A bottom sheet. Buttons with data-v resolve with that value; Esc or the backdrop resolves null.
function sheet(html, read = null) {
  const dlg = $("dlg"), body = $("dlgBody");
  body.innerHTML = html;
  return new Promise(resolve => {
    const done = v => { dlg.close(); body.onclick = null; dlg.oncancel = null; dlg.onclick = null; resolve(v); };
    body.onclick = e => {
      const b = e.target.closest("[data-v]");
      if (!b) return;
      const v = b.dataset.v;
      done(v === "ok" ? (read ? read(body) : true) : v === "no" ? null : v);
    };
    dlg.oncancel = e => { e.preventDefault(); done(null); };
    dlg.onclick = e => { if (e.target === dlg) done(null); };
    dlg.showModal();
    body.querySelector("input")?.focus();
  });
}
// Every entry delete asks first, showing what goes and how the stock changes
const confirmEntryDelete = (e, eff, title, ok) => confirmSheet({
  title, danger: true, ok,
  body: `${esc(e.item)} · ${CAT_SHORT[e.cat]} · ${toBn(e.pieces)} ${countUnit(e.item)} · ${W(e.mg)[0]} ${TYPE_NAME[e.type]}`,
  extra: `<div class="info tint"><span class="sub">স্টক বদলাবে</span><b>${toBn(eff.before.pieces)} → ${toBn(eff.after.pieces)} ${countUnit(e.item)}<br>${W(eff.before.mg)[0]} → ${W(eff.after.mg)[0]}</b></div>`
});
const confirmSheet = ({ title, body = "", extra = "", ok, danger = false, cancel = "না, থাক" }) => sheet(`
  <h2>${title}</h2>${body ? `<p>${body}</p>` : ""}${extra}
  <button type="button" class="btn ${danger ? "danger" : "primary"}" data-v="ok">${ok}</button>
  <button type="button" class="btn ghost sm" data-v="no">${cancel}</button>`);
const promptSheet = ({ title, label, value = "", ok = "সেভ করুন" }) => sheet(`
  <h2>${title}</h2>
  <label class="lab" style="flex-direction:column;align-items:stretch;gap:8px">${label}<input class="field left" id="dlgInput" value="${esc(value)}" maxlength="40" autocomplete="off"></label>
  <button type="button" class="btn primary" data-v="ok">${ok}</button>
  <button type="button" class="btn ghost sm" data-v="no">বাতিল</button>`, b => b.querySelector("#dlgInput").value.trim() || null);
const alertSheet = (title, body) => sheet(`<h2>${title}</h2><p>${body}</p><button type="button" class="btn primary" data-v="no">ঠিক আছে</button>`);

const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);

async function busy(btn, fn) {
  if (btn.disabled) return;
  const label = btn.innerHTML;
  btn.disabled = true;
  btn.textContent = "সেভ হচ্ছে…";
  try { return await fn(); }
  finally { if (btn.isConnected) { btn.disabled = false; btn.innerHTML = label; } }
}

function needNet() {
  if (online) return true;
  toast("ইন্টারনেট নেই — সংযোগ ফিরলে আবার চেষ্টা করুন", true);
  return false;
}

// ===== Theme =====
const themePref = () => { try { const v = localStorage.getItem("theme"); return v === "dark" || v === "auto" ? v : "light"; } catch (e) { return "light"; } };
const darkMq = matchMedia("(prefers-color-scheme: dark)");
function applyTheme() {
  const p = themePref();
  const th = p === "auto" ? (darkMq.matches ? "dark" : "light") : p;
  document.documentElement.dataset.theme = th;
  document.querySelector('meta[name="theme-color"]').content = th === "dark" ? "#0F0E0D" : "#FFFDF9";
}
function setTheme(p) {
  try { localStorage.setItem("theme", p); } catch (e) {}
  applyTheme();
}
darkMq.addEventListener("change", applyTheme);
applyTheme();

// ===== Delegated events: each screen fills `actions` (click) and `inputs` (input/change) =====
app.addEventListener("click", e => {
  if (form?.padOpen() && !e.target.closest(".numpad, [data-pad]")) form.closePad();
  const el = e.target.closest("[data-act]");
  if (el && actions[el.dataset.act]) actions[el.dataset.act](el, e);
});
const onField = e => {
  const el = e.target.closest("[data-in]");
  if (el && inputs[el.dataset.in]) inputs[el.dataset.in](el, e);
};
app.addEventListener("input", onField);
addEventListener("keydown", e => {
  if (!form?.padOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.replace(/[০-৯]/g, d => String("০১২৩৪৫৬৭৮৯".indexOf(d)));
  const key = /^\d$/.test(k) ? k : k === "Backspace" ? "del" : k === "Enter" || k === "Tab" ? "next" : k === "Escape" ? "close" : k === "." ? "dot" : null;
  if (!key) return;
  e.preventDefault();
  form.pressPad(key);
});
app.addEventListener("change", onField);

// ===== Routing =====
const route = () => { const [name = "home", arg = ""] = location.hash.slice(1).split("/"); return { name: name || "home", arg: decodeURIComponent(arg) }; };
const go = h => { if (location.hash === h) render(); else location.hash = h; };
window.addEventListener("hashchange", () => render());

function show(name, html) {
  document.body.classList.remove("pad-open");
  screen = name;
  actions = {}; inputs = {}; form = null;
  app.innerHTML = html;
  window.scrollTo(0, 0);
}

function render() {
  if (!auth) return;
  if (user === undefined) return show("boot", `<section class="screen center"><div class="spinner" aria-hidden="true"></div><div class="sub">লোড হচ্ছে…</div></section>`);
  if (!user) return loginScreen();
  const loading = () => show("boot", `<section class="screen center"><div class="spinner" aria-hidden="true"></div><div class="sub">ডেটা আনা হচ্ছে…</div></section>`);
  if (!me || !inviteReady) return loading();
  if (!me.pin) return pinScreen("set");
  if (locked) return pinScreen("unlock");
  const inShop = me.shopId && !shopGone;
  if (inShop && (!shop || !entriesReady)) return loading();
  if (!inShop) {
    // Not in any shop: an invite takes the whole screen. Otherwise it's a banner in Settings.
    const inv = pendingInvite(invite, null);
    return inv ? inviteScreen(inv) : newShopScreen();
  }
  if (route().name === "newshop") return newShopScreen();
  if (!shop.setupDone && !entries.length) return setupScreen();
  const { name, arg } = route();
  const screens = { home: homeScreen, add: () => entryScreen("in"), sale: () => entryScreen("out"), stock: stockScreen, history: historyScreen, detail: () => detailScreen(arg), settings: settingsScreen };
  (screens[name] || homeScreen)();
}

// New data arrived: forms keep what was typed and only refresh their stock lines; other screens redraw.
function refresh() {
  if (form) return form.update();
  if (["home", "stock", "history", "detail", "settings", "invite", "newshop"].includes(screen) || screen === "boot") render();
}

// Which shop you're in, on every screen. On the tab screens it opens the shop list.
const shopTag = (tap = false) => shop ? (tap
  ? `<button type="button" class="shop-tag tap" data-act="switchShop" aria-label="দোকান: ${esc(shop.shopName)} — বদলাতে চাপুন">${svg("store", 15, 1.8)}<span>${esc(shop.shopName)}</span>${svg("caret", 14, 2)}</button>`
  : `<span class="shop-tag">${svg("store", 15, 1.8)}<span>${esc(shop.shopName)}</span></span>`) : "";
const appbar = (title, back = "#home", tap = !back) => `<div class="appbar">${back ? `<a class="icon-btn back" href="${back}" aria-label="পেছনে">${svg("back", 24, 2)}</a>` : ""}<h1${back ? "" : ' style="padding:6px 0"'}>${title}</h1>${shopTag(tap)}</div>`;

// ===== Login =====
function loginScreen() {
  const inApp = /FBAN|FBAV|FB_IAB|Instagram|Messenger|; wv\)/.test(navigator.userAgent);
  show("login", `<section class="screen center login">
    <div class="brandmark" aria-hidden="true">স</div>
    <h1>সোনার স্টক</h1>
    <p>দোকানের মালিকের Google অ্যাকাউন্ট দিয়ে লগইন করুন।</p>
    ${inApp ? `<p class="warn">Facebook বা Messenger-এর ভেতর থেকে লগইন হবে না। লিংকটা Chrome-এ খুলুন।</p>` : ""}
    <button type="button" class="btn primary" data-act="login">Google দিয়ে লগইন</button>
  </section>`);
  actions.login = async () => {
    try { await signInWithPopup(auth, provider); }
    catch (e) {
      if (e.code === "auth/popup-closed-by-user" || e.code === "auth/cancelled-popup-request") return;
      const why = {
        "auth/unauthorized-domain": "এই ঠিকানা Firebase-এ অনুমোদিত নয় (Authorized domains-এ যোগ করুন)",
        "auth/operation-not-allowed": "Firebase-এ Google লগইন চালু করা নেই",
        "auth/popup-blocked": "পপআপ আটকে গেছে — ব্রাউজারে পপআপ চালু করে আবার চাপুন",
        "auth/network-request-failed": "ইন্টারনেট সংযোগ নেই",
        "auth/internal-error": "ভেতরের সমস্যা — Chrome-এ খুলে আবার চেষ্টা করুন"
      }[e.code] || "লগইন হয়নি — আবার চেষ্টা করুন";
      alertSheet("লগইন হয়নি", `${why}<br><span class="muted-sm">${esc(e.code || e.message || "")}</span>`);
    }
  };
}

// ===== PIN =====
const loadTries = () => { try { return JSON.parse(localStorage.getItem("pinTries")) || {}; } catch (e) { return {}; } };
const saveTries = s => { try { localStorage.setItem("pinTries", JSON.stringify(s)); } catch (e) {} };

function lock() {
  if (locked || !me?.pin) return;
  locked = true;
  render();
}

// mode: "set" (new PIN), "unlock", "change" (check current, then set a new one)
function pinScreen(mode) {
  if (!pinFlow || pinFlow.mode !== mode || screen !== "pin") pinFlow = { mode, step: mode === "set" ? "new" : "check", buf: "", first: "", msg: "", err: false };
  const f = pinFlow;
  const title = { check: mode === "change" ? "বর্তমান PIN দিন" : "PIN দিন", new: "নতুন PIN দিন", again: "PIN আবার দিন" }[f.step];
  const hint = f.msg || (f.step === "new" ? `${toBn(PIN_LEN)} সংখ্যার PIN — অ্যাপ খুলতে লাগবে` : f.step === "again" ? "মিলিয়ে দেখতে আরেকবার" : "");
  const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-act="key" data-k="${n}">${toBn(n)}</button>`).join("")
    + `<button type="button" class="blank" tabindex="-1" aria-hidden="true"></button><button type="button" data-act="key" data-k="0">০</button><button type="button" class="bare" data-act="key" data-k="del" aria-label="মুছুন">${svg("del", 26, 1.8)}</button>`;
  show("pin", `<section class="screen center">
    <div class="brandmark" aria-hidden="true">স</div>
    <h1 style="margin:0;font-size:24px">${title}</h1>
    <div class="pin-dots" id="dots" aria-label="${toBn(f.buf.length)} সংখ্যা দেওয়া হয়েছে">${Array.from({ length: PIN_LEN }, (_, i) => `<span class="${i < f.buf.length ? "on" : ""}"></span>`).join("")}</div>
    <div class="pin-msg${f.err ? " err" : ""}" id="pinMsg" role="status">${esc(hint)}</div>
    <div class="keypad">${keys}</div>
    ${mode === "unlock" ? `<button type="button" class="linkbtn" data-act="forgot">PIN ভুলে গেছেন?</button>` : ""}
    ${mode === "change" ? `<button type="button" class="linkbtn" data-act="cancelPin">বাতিল</button>` : ""}
  </section>`);
  actions.key = el => pinKey(el.dataset.k);
  actions.forgot = forgotPin;
  actions.cancelPin = () => { pinFlow = null; settingsScreen(); };
  if (mode === "unlock") showLockWait();
}

function showLockWait() {
  const wait = lockedFor(loadTries(), Date.now());
  if (!wait) return;
  const m = Math.ceil(wait / 60000);
  const msg = $("pinMsg");
  if (msg) { msg.textContent = `অনেকবার ভুল হয়েছে — ${toBn(m)} মিনিট পরে চেষ্টা করুন`; msg.className = "pin-msg err"; }
}

let pinBusy = false;
async function pinKey(k) {
  const f = pinFlow;
  if (!f || pinBusy) return;
  if (f.mode === "unlock" && lockedFor(loadTries(), Date.now())) return showLockWait();
  if (k === "del") f.buf = f.buf.slice(0, -1);
  else if (f.buf.length < PIN_LEN) f.buf += k;
  f.msg = ""; f.err = false;
  if (f.buf.length < PIN_LEN) return pinScreen(f.mode);
  pinScreen(f.mode);
  pinBusy = true;
  try { await pinComplete(f); } finally { pinBusy = false; }
}

async function pinComplete(f) {
  const pin = f.buf;
  f.buf = "";
  if (f.step === "check") {
    const ok = await verifyPin(pin, me.pin);
    if (f.mode === "unlock") {
      const st = afterTry(loadTries(), ok, Date.now());
      saveTries(st);
      if (ok) { locked = false; pinFlow = null; lastActive = Date.now(); return render(); }
      f.msg = st.until ? "" : "ভুল PIN"; f.err = true;
      pinScreen(f.mode); shake();
      return;
    }
    if (!ok) { f.msg = "ভুল PIN"; f.err = true; pinScreen(f.mode); return shake(); }
    f.step = "new";
    return pinScreen(f.mode);
  }
  if (f.step === "new") { f.first = pin; f.step = "again"; return pinScreen(f.mode); }
  if (pin !== f.first) { f.step = "new"; f.first = ""; f.msg = "মেলেনি — আবার নতুন PIN দিন"; f.err = true; pinScreen(f.mode); return shake(); }
  if (!needNet()) { f.step = "new"; return pinScreen(f.mode); }
  try {
    const pinData = await hashPin(pin);
    await withTimeout(updateDoc(userDoc(), { pin: pinData }), SAVE_TIMEOUT);
    me.pin = pinData;
    saveTries({});
    const changed = f.mode === "change";
    locked = false; pinFlow = null; lastActive = Date.now();
    toast(changed ? "PIN বদলানো হয়েছে" : "PIN সেট হয়েছে");
    if (changed) go("#settings"); else render();
  } catch (e) {
    f.step = "new"; f.msg = "সেভ হয়নি — আবার চেষ্টা করুন"; f.err = true; pinScreen(f.mode);
  }
}
const shake = () => { const d = $("dots"); if (d) { d.classList.remove("shake"); void d.offsetWidth; d.classList.add("shake"); } };

async function forgotPin() {
  const ok = await confirmSheet({ title: "PIN ভুলে গেছেন?", body: "আবার Google দিয়ে লগইন করে নতুন PIN দিতে পারবেন।", ok: "Google দিয়ে যাচাই" });
  if (!ok) return;
  try {
    await reauthenticateWithPopup(user, provider);
    saveTries({});
    // Still locked; the "set" flow unlocks once the new PIN is saved.
    pinFlow = null;
    pinScreen("set");
  } catch (e) { toast("যাচাই হয়নি", true); }
}

// ===== No shop yet: start one, or wait for a partner's invite =====
// First a choice between the two, so nobody opens a shop when they meant to join one.
function newShopScreen() {
  const another = !!(me.shopId && !shopGone && shop);   // already in a shop, adding one from the shop list
  if (!another && startMode === "join") return joinWaitScreen();
  if (!another && startMode !== "new") return startChoiceScreen();
  // Pre-fill from the name an older version kept on the user doc
  const keep = $("shopIn")?.value ?? (another ? "" : me.shopName ?? "");
  show("newshop", `<section class="screen center login">
    ${another ? `<a class="icon-btn back" href="#home" aria-label="পেছনে" style="position:absolute;top:14px;left:12px">${svg("back", 24, 2)}</a>`
      : `<button type="button" class="icon-btn back" data-act="startBack" aria-label="পেছনে" style="position:absolute;top:14px;left:12px">${svg("back", 24, 2)}</button>`}
    <div class="brandmark" aria-hidden="true">স</div>
    <h1>নতুন দোকান</h1>
    <p>অ্যাপের উপরে এই নাম দেখাবে। পরে সেটিংস থেকে বদলাতে পারবেন।</p>
    <input class="field left" id="shopIn" maxlength="40" placeholder="যেমন: মা জুয়েলার্স" style="max-width:320px" autocomplete="off" value="${esc(keep)}">
    <button type="button" class="btn primary needs-net" data-act="saveShop">পরের ধাপ</button>
    ${another ? `<p class="muted-sm" style="max-width:320px">“${esc(shop.shopName)}” থেকেও বের হবেন না — দুটো দোকানই থাকবে, উপরের নাম চেপে বদলাতে পারবেন।</p>` : ""}
  </section>`);
  actions.startBack = () => { startMode = null; render(); };
  actions.saveShop = async btn => {
    const v = $("shopIn").value.trim();
    if (!v) return toast("দোকানের নাম দিন", true);
    if (!needNet()) return;
    await busy(btn, async () => {
      try {
        const ref = doc(collection(db, "shops"));
        const b = writeBatch(db);
        b.set(ref, {
          shopName: v, items: DEFAULT_ITEMS, itemIcons: {}, setupDone: false,
          memberUids: [user.uid], members: { [user.uid]: { name: myName(), email: myEmail() } }, invites: {},
          createdAt: serverTimestamp()
        });
        b.update(userDoc(), { shopId: ref.id });
        await withTimeout(b.commit(), SAVE_TIMEOUT);
        if (another) { toast(`“${v}” খোলা হয়েছে`); go("#home"); }
      } catch (e) { toast("সেভ হয়নি — আবার চেষ্টা করুন", true); }
    });
  };
}

function startChoiceScreen() {
  show("newshop", `<section class="screen center login">
    <div class="brandmark" aria-hidden="true">স</div>
    ${shopGone ? `<p class="warn">আপনাকে আগের দোকান থেকে সরানো হয়েছে।</p>` : ""}
    <h1>আপনি কী করবেন?</h1>
    <div class="choices">
      <button type="button" class="choice" data-act="startNew"><span class="ch-ic">${svg("store", 28, 1.8)}</span>
        <span><span class="ch-t">নতুন দোকান খুলুন</span><span class="ch-s">আপনি নিজের দোকানের হিসাব রাখবেন। পরে অংশীদার যোগ করতে পারবেন।</span></span></button>
      <button type="button" class="choice" data-act="startJoin"><span class="ch-ic">${svg("mail", 28, 1.8)}</span>
        <span><span class="ch-t">অংশীদারের দোকানে যোগ দিন</span><span class="ch-s">দোকান আগেই খোলা আছে, অংশীদার আপনাকে আমন্ত্রণ পাঠাবেন।</span></span></button>
    </div>
  </section>`);
  actions.startNew = () => { startMode = "new"; render(); };
  actions.startJoin = () => { startMode = "join"; render(); };
}

// Waiting for a partner's invite. When it arrives, render() shows the join screen by itself.
function joinWaitScreen() {
  const em = myEmail();
  const msg = `সোনার স্টক অ্যাপে আমাকে আপনার দোকানে যোগ করুন।\nসেটিংস → মালিক → “+ অংশীদার যোগ করুন”-এ এই Gmail দিন:\n${em}`;
  show("newshop", `<section class="screen center login">
    <button type="button" class="icon-btn back" data-act="startBack" aria-label="পেছনে" style="position:absolute;top:14px;left:12px">${svg("back", 24, 2)}</button>
    <div class="brandmark" aria-hidden="true">স</div>
    <h1>অংশীদারের দোকানে যোগ দিন</h1>
    <p>অংশীদারকে বলুন অ্যাপের <b>সেটিংস → মালিক → “+ অংশীদার যোগ করুন”</b>-এ আপনার এই Gmail দিতে:</p>
    <div class="my-email">${esc(em)}</div>
    <div class="row2" style="width:100%;max-width:320px">
      ${typeof navigator.share === "function" ? `<button type="button" class="btn outline sm" data-act="shareEmail">শেয়ার করুন</button>` : `<a class="btn outline sm" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">WhatsApp</a>`}
      <button type="button" class="btn outline sm" data-act="copyEmail">কপি করুন</button>
    </div>
    <div class="waiting" role="status"><div class="spinner sm" aria-hidden="true"></div>আমন্ত্রণের অপেক্ষায়… এলে এখানে নিজে থেকেই দেখাবে।</div>
    <p class="muted-sm" style="max-width:320px">অন্য Gmail দিয়ে আমন্ত্রণ পাঠালে এখানে আসবে না — তখন সেই Gmail দিয়ে লগইন করুন।</p>
    <button type="button" class="linkbtn" data-act="logout">অন্য Gmail দিয়ে লগইন</button>
  </section>`);
  actions.startBack = () => { startMode = null; render(); };
  actions.shareEmail = async () => { try { await navigator.share({ text: msg }); } catch (e) { if (e.name !== "AbortError") toast("শেয়ার হয়নি — কপি করে পাঠান", true); } };
  actions.copyEmail = async () => { try { await navigator.clipboard.writeText(em); toast("কপি হয়েছে"); } catch (e) { toast("কপি হয়নি", true); } };
  actions.logout = async () => { location.hash = ""; await signOut(auth); };
}

// ===== A partner invited this Gmail address =====
// Full screen only for someone with no shop yet; otherwise the same choice is a banner in Settings.
const inviteText = inv => `${inv.byName ? `<b>${esc(inv.byName)}</b> আপনাকে` : "আপনাকে"} <b>${esc(inv.shopName || "একটি দোকান")}</b>-এ যোগ দিতে বলেছেন।`;
function inviteScreen(inv) {
  show("invite", `<section class="screen center login">
    <div class="brandmark" aria-hidden="true">স</div>
    <h1>দোকানে যোগ দিন</h1>
    <p>${inviteText(inv)} যোগ দিলে একই স্টক আর হিসাব দেখবেন ও লিখবেন।</p>
    <button type="button" class="btn primary needs-net" data-act="join">যোগ দিন</button>
    <button type="button" class="btn ghost sm needs-net" data-act="decline">না, থাক</button>
  </section>`);
  actions.join = btn => joinInvite(btn, inv);
  actions.decline = btn => declineInvite(btn, inv);
}

// Join and open that shop. Any other shops you're in stay.
const joinInvite = (btn, inv) => busy(btn, async () => {
  if (!needNet()) return;
  const em = myEmail();
  try {
    const b = writeBatch(db);
    b.update(shopDoc(inv.shopId), "memberUids", arrayUnion(user.uid), new FieldPath("members", user.uid), { name: myName(), email: em }, new FieldPath("invites", em), deleteField());
    b.update(userDoc(), { shopId: inv.shopId });
    b.delete(inviteDoc(em));
    await withTimeout(b.commit(), SAVE_TIMEOUT);
    // Re-joining the shop you were removed from: shopId doesn't change, but the refused listeners have stopped
    if (watchedShop === inv.shopId) { stopShop(); watchShop(inv.shopId); }
    toast(`“${inv.shopName || "দোকান"}”-এ যোগ দিয়েছেন`);
    go("#home");
  } catch (e) { toast("যোগ দেওয়া যায়নি — আমন্ত্রণ হয়তো বাতিল হয়েছে", true); }
});

async function declineInvite(btn, inv) {
  const ok = await confirmSheet({ title: "আমন্ত্রণ বাদ দেবেন?", body: "পরে যোগ দিতে চাইলে আবার আমন্ত্রণ পাঠাতে বলতে হবে।", ok: "বাদ দিন", danger: true });
  if (!ok || !needNet()) return;
  await busy(btn, async () => {
    const em = myEmail();
    // Clear it from the shop's pending list first; the rules allow that only while the invite exists
    try { await withTimeout(updateDoc(shopDoc(inv.shopId), new FieldPath("invites", em), deleteField()), SAVE_TIMEOUT); } catch (e) {}
    try { await withTimeout(deleteDoc(inviteDoc(em)), SAVE_TIMEOUT); }
    catch (e) { toast("হয়নি — আবার চেষ্টা করুন", true); }
  });
}

// ===== Tell the invited person =====
// The invite is only a record in Firestore; nothing reaches their inbox. This hands a ready message to the
// owner's own WhatsApp / email / SMS, so it costs nothing and needs no email service.
async function shareInvite(email, justSent = false) {
  const url = location.origin + location.pathname;
  const msg = inviteMessage({ shopName: shop.shopName, email, url, byName: myName() });
  const subject = `“${shop.shopName}” দোকানে আমন্ত্রণ`;
  const canShare = typeof navigator.share === "function";
  const v = await sheet(`<h2>${justSent ? "আমন্ত্রণ পাঠানো হয়েছে" : "আমন্ত্রণের কথা জানান"}</h2>
    <p>অ্যাপ নিজে কোনো মেইল পাঠায় না। ওঁকে এই মেসেজটা পাঠিয়ে দিন:</p>
    <div class="share-msg">${esc(msg).replace(/\n/g, "<br>")}</div>
    ${canShare ? `<button type="button" class="btn primary" data-v="share">শেয়ার করুন</button>` : ""}
    <div class="row2">
      <a class="btn outline sm" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener" data-v="no">WhatsApp</a>
      <a class="btn outline sm" href="mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(msg)}" data-v="no">ইমেইল</a>
    </div>
    <button type="button" class="btn outline sm" data-v="copy">মেসেজ কপি করুন</button>
    <button type="button" class="btn ghost sm" data-v="no">পরে</button>`);
  if (v === "share") {
    try { await navigator.share({ title: subject, text: msg }); }
    catch (e) { if (e.name !== "AbortError") toast("শেয়ার হয়নি — কপি করে পাঠান", true); }
  } else if (v === "copy") {
    try { await navigator.clipboard.writeText(msg); toast("কপি হয়েছে"); }
    catch (e) { toast("কপি হয়নি", true); }
  }
}

// ===== Shop list: switch, or start another =====
async function shopSwitcher() {
  const list = sortShops(myShops);
  const count = sh => (sh.memberUids || []).length;
  const v = await sheet(`<h2>আপনার দোকান</h2>
    <div class="shop-list">${list.map(sh => `<button type="button" class="set-row tap" data-v="s:${esc(sh.id)}" aria-pressed="${sh.id === me.shopId}">
      <span class="ibox" style="width:40px;height:40px;color:var(--gt)">${svg("store", 22, 1.8)}</span>
      <span style="flex:1;min-width:0;text-align:left"><span style="display:block;font-weight:600">${esc(sh.shopName || "—")}</span><span class="muted-sm">${toBn(count(sh))} জন মালিক</span></span>
      ${sh.id === me.shopId ? `<span class="shop-ck">${svg("check", 20, 2.4)}</span>` : ""}</button>`).join("")}</div>
    <button type="button" class="btn outline sm" style="margin-top:6px;border-style:dashed" data-v="new">+ নতুন দোকান</button>
    <button type="button" class="btn ghost sm" data-v="no">বন্ধ করুন</button>`);
  if (!v) return;
  if (v === "new") return go("#newshop");
  const id = v.slice(2);
  if (id === me.shopId || !needNet()) return;
  const name = myShops.find(x => x.id === id)?.shopName || "";
  try { await withTimeout(updateDoc(userDoc(), { shopId: id }), SAVE_TIMEOUT); toast(`“${name}” খোলা হয়েছে`); go("#home"); }
  catch (e) { toast("বদলানো যায়নি — আবার চেষ্টা করুন", true); }
}

// ===== Item name + icon sheet =====
// New item: { } → { name, icon }. Existing item: { name, icon, existing: true } → { icon } or { remove: true }.
function itemSheet({ name = "", icon = FALLBACK_ICON, existing = false }) {
  const dlg = $("dlg"), body = $("dlgBody");
  let pick = icon;
  const grid = () => ICON_KEYS.map(k => `<button type="button" data-icon="${k}" aria-pressed="${k === pick}" aria-label="ছবি">${iconSvg(k, 30)}</button>`).join("");
  body.innerHTML = `<h2>${existing ? esc(name) : "নতুন জিনিস"}</h2>
    ${existing ? "" : `<label class="lab" style="flex-direction:column;align-items:stretch;gap:8px">নাম<input class="field left" id="dlgInput" maxlength="40" autocomplete="off" placeholder="যেমন: নাকফুল"></label>`}
    <div class="lab">ছবি বাছুন</div><div class="icon-grid" id="iconGrid">${grid()}</div>
    <button type="button" class="btn primary" data-v="ok">${existing ? "সেভ করুন" : "যোগ করুন"}</button>
    ${existing ? `<button type="button" class="btn dangerline sm" data-v="remove">তালিকা থেকে বাদ দিন</button>` : `<button type="button" class="btn ghost sm" data-v="no">বাতিল</button>`}`;
  return new Promise(resolve => {
    const done = v => { dlg.close(); body.onclick = null; dlg.oncancel = null; dlg.onclick = null; resolve(v); };
    body.onclick = e => {
      const ic = e.target.closest("[data-icon]");
      if (ic) { pick = ic.dataset.icon; $("iconGrid").innerHTML = grid(); return; }
      const b = e.target.closest("[data-v]");
      if (!b) return;
      if (b.dataset.v === "no") return done(null);
      if (b.dataset.v === "remove") return done({ remove: true });
      if (existing) return done({ icon: pick });
      const n = $("dlgInput").value.trim();
      if (!n) { $("dlgInput").focus(); return toast("নাম দিন", true); }
      done({ name: n, icon: pick });
    };
    dlg.oncancel = e => { e.preventDefault(); done(null); };
    dlg.onclick = e => { if (e.target === dlg) done(null); };
    dlg.showModal();
    $("dlgInput")?.focus();
  });
}

async function addItem(name, icon) {
  if (!needNet()) return false;
  try {
    await withTimeout(updateDoc(shopDoc(), "items", shop.items ? arrayUnion(name) : [...DEFAULT_ITEMS, name], new FieldPath("itemIcons", name), icon), SAVE_TIMEOUT);
    if (!shop.items?.includes(name)) shop.items = [...items(), name];
    shop.itemIcons = { ...(shop.itemIcons || {}), [name]: icon };
    toast("যোগ হয়েছে");
    return true;
  } catch (e) { toast("যোগ হয়নি — আবার চেষ্টা করুন", true); return false; }
}

// ===== Entry form (stock-in, sale, opening stock) =====
function makeForm(mode) {
  const s = { item: lsGet("lastItem") || items()[0], cat: lsGet("lastCat") || "22", pieces: 1, unit: pref(), parts: { vori: "", ana: "", rati: "", point: "" }, gram: "", price: "", tried: false };
  if (!items().includes(s.item)) s.item = items()[0];
  if (!CATS.includes(s.cat)) s.cat = "22";
  const out = mode === "out";
  // A sale must name its item and category every time, so it never comes out of the wrong bucket by habit
  if (out) { s.item = null; s.cat = null; }
  const stockOf = (item, cat) => bucket(entries, cat, item).pieces;
  const itemHasStock = n => CATS.some(c => stockOf(n, c) > 0);
  const max = { vori: 999, ana: 15, rati: 5, point: 9 };

  const mg = () => s.unit === "gram" ? gramsToMg(num(s.gram, 3)) : partsToMg({ vori: num(s.parts.vori), ana: num(s.parts.ana), rati: num(s.parts.rati), point: num(s.parts.point) });
  const value = () => ({ item: s.item, cat: s.cat, pieces: s.pieces, mg: mg(), price: out ? (s.price === "" ? null : num(s.price)) : null });
  const chipsHtml = () => items().map(n => `<button type="button" class="itile" data-act="fItem" data-v="${esc(n)}" aria-pressed="${n === s.item}">${iconSvg(itemIcon(n), 30)}<span>${esc(n)}</span></button>`).join("")
    + (out ? "" : `<button type="button" class="itile new" data-act="fNewItem">${svg("plus", 26, 2)}<span>নতুন</span></button>`);
  const PADATTR = 'readonly inputmode="none" autocomplete="off" data-act="padOpen"';
  const wbox = (k, label) => `<label><input class="field" data-in="fPart" data-k="${k}" data-pad="${k}" ${PADATTR} placeholder="০" aria-label="${label}">${label}</label>`;

  // Three parts: what (item, category, count), how much (weight, price), then the result.
  // Each label sits close to its own control, with more room between groups.
  const html = `<div class="form">
    <div class="fsec">
      <div class="fgrp"><div class="lab">${labT("gem", "জিনিস")}</div><div class="itiles" id="fChips">${chipsHtml()}</div></div>
      <div class="fgrp"><div class="lab">${labT("coins", "ক্যাটাগরি")}</div>
        <div class="cats">${CATS.map(c => `<button type="button" class="catbtn" data-act="fCat" data-v="${c}" aria-pressed="${c === s.cat}">${badge(c, true)}<span>${CAT_NAME[c]}</span></button>`).join("")}</div>
        ${out ? `<div class="info" id="fHave"></div>` : ""}</div>
      <div class="stepper"><div class="lab">${labT("hash", '<span id="fCountLab">পিস</span>')}</div><div class="ctl">
        <button type="button" class="round" data-act="fStep" data-v="-1" aria-label="একটা কম">${svg("minus", 20, 2)}</button>
        <div class="count" id="fPieces" aria-live="polite"></div>
        <button type="button" class="round" data-act="fStep" data-v="1" aria-label="একটা বেশি">${svg("plus", 20, 2)}</button></div></div>
    </div>
    <div class="fsec">
      <div class="fgrp"><div class="lab">${labT("scale", out ? "বিক্রির ওজন" : mode === "opening" ? "মোট ওজন" : "ওজন")}<div class="seg" role="group" aria-label="ওজনের একক">
        <button type="button" data-act="fUnit" data-v="vori">ভরি</button><button type="button" data-act="fUnit" data-v="gram">গ্রাম</button></div></div>
        <div class="wboxes" id="fVori">${wbox("vori", "ভরি")}${wbox("ana", "আনা")}${wbox("rati", "রতি")}${wbox("point", "পয়েন্ট")}</div>
        <div id="fGram"><input class="field left" data-in="fGram" data-pad="gram" ${PADATTR} placeholder="০.০০ গ্রাম" aria-label="ওজন গ্রামে"></div>
        <div class="muted-sm" id="fEq"></div></div>
      ${out ? `<label class="fgrp"><span class="lab">${labT("taka", "দাম (মোট)")}</span><span class="money"><span>৳</span><input data-in="fPrice" data-pad="price" ${PADATTR} placeholder="০" aria-label="মোট দাম টাকায়"></span></label>` : ""}
    </div>
    ${mode !== "opening" ? `<div class="info tint result" id="fAfter"></div>` : ""}
    <div class="info err" id="fErr" role="alert" hidden></div>
  </div>
  <div class="numpad" id="numpad" hidden role="group" aria-label="সংখ্যা লিখুন">
    <div class="np-head"><span id="npLabel"></span><button type="button" class="icon-btn" data-act="np" data-np="close" aria-label="বন্ধ করুন">${svg("x", 20, 2)}</button></div>
    <div class="np-grid">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-act="np" data-np="${n}">${toBn(n)}</button>`).join("")}<button type="button" data-act="np" data-np="extra" id="npExtra"></button><button type="button" data-act="np" data-np="0">০</button><button type="button" data-act="np" data-np="del" aria-label="মুছুন">${svg("del", 26, 1.8)}</button></div>
    <button type="button" class="btn primary np-next" data-act="np" data-np="next" id="npNext">পরের</button>
  </div>`;

  function error() {
    const v = value();
    if (out) {
      if (!v.item) return s.tried ? "জিনিস বাছুন" : null;
      if (!v.cat) return s.tried ? "ক্যাটাগরি বাছুন" : null;
      const e = checkSale(entries, v);
      if (e) return e === "ওজন দিন" && !s.tried ? null : e;
      if (v.price === null || v.price <= 0) return s.tried ? "দাম দিন" : null;
      return null;
    }
    const e = checkAdd(v);
    return e && (s.tried || e !== "ওজন দিন") ? e : null;
  }

  function update() {
    document.querySelectorAll('[data-act="fItem"]').forEach(b => b.setAttribute("aria-pressed", b.dataset.v === s.item));
    document.querySelectorAll('[data-act="fCat"]').forEach(b => b.setAttribute("aria-pressed", b.dataset.v === s.cat));
    document.querySelectorAll('[data-act="fUnit"]').forEach(b => b.setAttribute("aria-pressed", b.dataset.v === s.unit));
    if (out) {
      document.querySelectorAll('[data-act="fItem"]').forEach(b => { b.disabled = !itemHasStock(b.dataset.v); });
      document.querySelectorAll('[data-act="fCat"]').forEach(b => { b.disabled = !!s.item && stockOf(s.item, b.dataset.v) <= 0; });
    }
    const u = countUnit(s.item);
    $("fCountLab").textContent = u;
    $("fPieces").textContent = toBn(s.pieces);
    $("fVori").hidden = s.unit !== "vori";
    $("fGram").hidden = s.unit !== "gram";
    const m = mg();
    $("fEq").textContent = m ? (s.unit === "vori" ? `= ${fmtGram(m)}` : `= ${fmtVori(m, { points: true })}`) : "";
    const b = bucket(entries, s.cat, s.item);
    const tag = `${esc(s.item)} · ${CAT_SHORT[s.cat]}`;
    const picked = !!(s.item && s.cat);
    const boxL = t => `<span class="info-l">${svg("box", 20, 1.8)}<span class="sub">${t}</span></span>`;
    if (out) $("fHave").innerHTML = picked ? `${boxL("স্টকে আছে")}<b><span class="info-n">${toBn(b.pieces)}</span> ${u} · ${W(b.mg)[0]}</b>`
      : boxL(s.item ? "ক্যাটাগরি বাছুন" : "জিনিস আর ক্যাটাগরি বাছুন");
    if ($("fAfter")) $("fAfter").hidden = !picked;
    if ($("fAfter") && picked) {
      if (out) {
        const p = b.pieces - s.pieces, w = b.mg - m;
        const left = p === 0 && w > 0 && m > 0 ? `<span class="info-l warn">${svg("box", 20, 1.8)}${u} শেষ, কিন্তু ${W(w)[0]} বাকি</span>` : boxL("বাকি থাকবে");
        $("fAfter").innerHTML = `${left}<b><span class="info-n">${toBn(Math.max(p, 0))}</span> ${u} · ${W(Math.max(w, 0))[0]}</b>`;
      } else {
        $("fAfter").innerHTML = `${boxL("স্টকে হবে")}<b>${toBn(b.pieces)} → ${toBn(b.pieces + s.pieces)} ${u}<br>${W(b.mg)[0]} → ${W(b.mg + m)[0]}</b>`;
      }
    }
    const err = error();
    $("fErr").hidden = !err;
    $("fErr").textContent = err || "";
  }

  function bind() {
    actions.fItem = el => {
      s.item = el.dataset.v; lsSet("lastItem", s.item);
      if (out && s.cat && stockOf(s.item, s.cat) <= 0) s.cat = null;
      update();
    };
    actions.fCat = el => { s.cat = el.dataset.v; lsSet("lastCat", s.cat); update(); };
    actions.fStep = el => { s.pieces = Math.max(1, Math.min(9999, s.pieces + Number(el.dataset.v))); update(); };
    actions.fUnit = el => {
      if (s.unit === el.dataset.v) return;
      const m = mg();
      s.unit = el.dataset.v;
      // Carry the typed weight across so switching units never loses it
      if (m) {
        if (s.unit === "gram") s.gram = (m / 1000).toFixed(2);
        else { const p = mgToParts(m); s.parts = { vori: p.vori ? String(p.vori) : "", ana: p.ana ? String(p.ana) : "", rati: p.rati ? String(p.rati) : "", point: p.point ? String(p.point) : "" }; }
      }
      fillInputs(); update();
      if (s.padField && !padOrder().includes(s.padField)) openPad(padOrder()[0]);
    };
    actions.fNewItem = async () => {
      const r = await itemSheet({});
      if (!r) return;
      if (items().includes(r.name)) { s.item = r.name; return update(); }
      if (await addItem(r.name, r.icon)) {
        s.item = r.name; lsSet("lastItem", r.name);
        $("fChips").innerHTML = chipsHtml(); update();
      }
    };
    actions.padOpen = el => openPad(el.dataset.pad);
    actions.np = el => pressPad(el.dataset.np);
    inputs.fPart = el => {
      const k = el.dataset.k;
      let v = cleanNum(el.value).slice(0, 3);
      if (v && Number(v) > max[k]) v = String(max[k]);
      s.parts[k] = v; el.value = toBn(v); update();
    };
    inputs.fGram = el => { s.gram = cleanNum(el.value, 3).slice(0, 9); el.value = toBn(s.gram); update(); };
    inputs.fPrice = el => { s.price = cleanNum(el.value).slice(0, 10); el.value = s.price ? toBn(Number(s.price).toLocaleString("en-IN")) : ""; update(); };
  }

  // ----- Number pad: the app's own Bangla keypad instead of the phone keyboard
  const PAD_NAME = { vori: "ভরি", ana: "আনা", rati: "রতি", point: "পয়েন্ট", gram: "গ্রাম", price: "দাম (৳)" };
  const PAD_MAX = { vori: 999, ana: 15, rati: 5, point: 9 };
  const padOrder = () => (s.unit === "gram" ? ["gram"] : ["vori", "ana", "rati", "point"]).concat(out ? ["price"] : []);
  const getPad = k => k === "gram" ? s.gram : k === "price" ? s.price : s.parts[k];
  function setPad(k, v) {
    if (k === "gram") s.gram = v; else if (k === "price") s.price = v; else s.parts[k] = v;
    const el = document.querySelector(`[data-pad="${k}"]`);
    if (el) el.value = k === "price" ? (v ? toBn(Number(v).toLocaleString("en-IN")) : "") : toBn(v);
    update();
  }
  function openPad(k) { s.padField = k; renderPad(true); }
  function closePad() { if (!s.padField) return; s.padField = null; renderPad(); }
  function renderPad(scroll = false) {
    const pad = $("numpad");
    if (!pad) return;
    const k = s.padField;
    pad.hidden = !k;
    document.body.classList.toggle("pad-open", !!k);
    document.querySelectorAll("[data-pad]").forEach(i => {
      const on = i.dataset.pad === k;
      i.classList.toggle("active", on);
      i.closest(".money")?.classList.toggle("active", on);
    });
    if (!k) return;
    $("npLabel").textContent = `${PAD_NAME[k]} লিখুন`;
    const extra = $("npExtra");
    extra.textContent = k === "gram" ? "." : k === "price" ? "০০০" : "";
    extra.style.visibility = k === "gram" || k === "price" ? "visible" : "hidden";
    const o = padOrder();
    $("npNext").textContent = o.indexOf(k) === o.length - 1 ? "হয়েছে" : "পরের →";
    if (scroll) document.querySelector(`[data-pad="${k}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }
  function nextPad() {
    const o = padOrder(), i = o.indexOf(s.padField);
    if (i < 0 || i === o.length - 1) closePad(); else openPad(o[i + 1]);
  }
  function pressPad(key) {
    const k = s.padField;
    if (!k) return;
    if (key === "close") return closePad();
    if (key === "next") return nextPad();
    if (key === "dot") { if (k !== "gram") return; key = "extra"; }
    let v = getPad(k);
    if (key === "del") v = v.slice(0, -1);
    else if (key === "extra") {
      if (k === "gram" && !v.includes(".")) v = (v || "0") + ".";
      else if (k === "price" && v && v !== "0") v = (v + "000").slice(0, 10);
      else return;
    } else if (k === "gram") {
      const nv = v === "0" ? key : v + key, dot = nv.indexOf(".");
      if (nv.length > 9 || (dot >= 0 && nv.length - dot - 1 > 3)) return;
      v = nv;
    } else if (k === "price") {
      if (v.length >= 10) return;
      v = v === "0" ? key : v + key;
    } else {
      let nv = v === "0" ? key : v + key;
      if (Number(nv) > PAD_MAX[k]) { if (Number(key) <= PAD_MAX[k]) nv = key; else return; }
      v = nv;
    }
    setPad(k, v);
    // A box that can't take another digit moves on by itself
    if (/^\d$/.test(key) && (k === "rati" || k === "point" || (k === "ana" && (v.length >= 2 || Number(v) >= 2)))) nextPad();
  }

  function fillInputs() {
    document.querySelectorAll('[data-in="fPart"]').forEach(i => { i.value = toBn(s.parts[i.dataset.k]); });
    const g = document.querySelector('[data-in="fGram"]'); if (g) g.value = toBn(s.gram);
  }

  function reset() {
    s.pieces = 1; s.parts = { vori: "", ana: "", rati: "", point: "" }; s.gram = ""; s.price = ""; s.tried = false;
    document.querySelectorAll(".form input").forEach(i => { i.value = ""; });
    update();
  }

  // Validate for saving: returns the value or null after showing why not
  function take() {
    closePad();
    s.tried = true;
    update();
    const err = error();
    if (err) { $("fErr").scrollIntoView({ block: "center", behavior: "smooth" }); return null; }
    return value();
  }

  return { html, bind, update, reset, take, s, closePad, pressPad, padOpen: () => !!s.padField };
}

// Who made an entry
const by = () => ({ byUid: user.uid, byName: myName() });
const byLabel = e => e.byUid === user.uid ? "আপনি" : (shop?.members?.[e.byUid]?.name || e.byName || "");

// Save one entry. The document id is picked once and reused on retry, so a slow save that went through
// is never saved twice.
async function saveEntry(f, type) {
  const v = f.take();
  if (!v || !needNet()) return null;
  f.pending = f.pending || { ref: doc(entriesCol()), at: new Date() };
  const data = { type, item: v.item, cat: v.cat, pieces: v.pieces, mg: v.mg, at: Timestamp.fromDate(f.pending.at), createdAt: serverTimestamp(), ...by() };
  if (type === "out") data.price = v.price;
  try {
    await withTimeout(setDoc(f.pending.ref, data), SAVE_TIMEOUT);
    const id = f.pending.ref.id;
    f.pending = null;
    lastSaved = { at: Date.now(), id, text: `${v.item} · ${CAT_SHORT[v.cat]} · ${toBn(v.pieces)} ${countUnit(v.item)} ${type === "out" ? "বিক্রি" : "যোগ"}` };
    return id;
  } catch (e) {
    toast(e.message === "timeout" ? "সেভ নিশ্চিত হয়নি — ইন্টারনেট দেখে আবার চাপুন" : "সেভ হয়নি — আবার চেষ্টা করুন", true);
    return null;
  }
}

function entryScreen(type) {
  const f = makeForm(type);
  const out = type === "out";
  show(out ? "sale" : "add", `<section class="screen">${appbar(out ? "বিক্রি" : "স্টক যোগ")}${f.html}
    <div class="footer">
      <button type="button" class="btn primary needs-net" data-act="save">${out ? "বিক্রি সেভ করুন" : "সেভ করুন"}</button>
      ${out ? "" : `<button type="button" class="btn outline sm needs-net" data-act="saveMore">সেভ করে আরেকটা</button>`}
    </div></section>`);
  form = f;
  f.bind();
  f.update();
  actions.save = btn => busy(btn, async () => { if (await saveEntry(f, type)) go("#home"); });
  actions.saveMore = btn => busy(btn, async () => { if (await saveEntry(f, type)) { toast(`সেভ হয়েছে · ${lastSaved.text}`); f.reset(); window.scrollTo(0, 0); } });
}

// ===== Opening stock (first run) =====
// Per shop, so a half-typed opening stock can't end up in another shop
function loadDrafts(id) { try { return JSON.parse(localStorage.getItem("setupDrafts:" + id)) || []; } catch (e) { return []; } }
function saveDrafts() { if (!watchedShop) return; try { localStorage.setItem("setupDrafts:" + watchedShop, JSON.stringify(drafts)); } catch (e) {} }

function setupScreen() {
  const f = makeForm("opening");
  const listHtml = () => drafts.length ? drafts.map((d, i) => `<div class="irow">${ibox(d.item)}<div class="mid"><div class="t">${esc(d.item)}${badge(d.cat, "xs")}</div><div class="muted-sm">${toBn(d.pieces)} ${countUnit(d.item)}</div></div>
      <div class="right"><div style="font-weight:600">${W(d.mg)[0]}</div><div class="muted-sm">${W(d.mg)[1]}</div></div>
      <button type="button" class="icon-btn" data-act="rmDraft" data-i="${i}" aria-label="${esc(d.item)} বাদ দিন">${svg("x", 18, 2)}</button></div>`).join("")
    : `<div class="empty-state" style="margin:20px 0"><span class="es-ic" style="width:64px;height:64px">${svg("tray", 32, 1.4)}</span><div class="muted-sm">এখনো কিছু যোগ হয়নি</div></div>`;
  show("setup", `<section class="screen">
    <div style="margin:0 20px;padding:20px 0 14px;border-bottom:1px solid var(--line);display:flex;flex-direction:column;gap:4px">
      <div style="display:flex;justify-content:space-between;align-items:center"><div style="font-size:13px;color:var(--gt);font-weight:600;letter-spacing:0.5px">প্রথমবার · একবারই</div><button type="button" class="linkbtn" style="color:var(--sub);font-weight:400" data-act="skip">পরে করব</button></div>
      <h1 style="margin:0;font-size:26px">শুরুর স্টক</h1>${shopTag()}
      <p style="margin:0;font-size:15px;color:var(--sub);line-height:1.5">দোকানে এখন যা আছে, একরকম জিনিস একসাথে লিখুন।</p>
    </div>
    ${f.html.replace('<div class="info err" id="fErr" role="alert" hidden></div>', '<div class="info err" id="fErr" role="alert" hidden></div><button type="button" class="btn outline sm" data-act="addDraft">+ তালিকায় যোগ করুন</button>')}
    <div style="padding:16px 20px 0;display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0;font-size:18px">যোগ হয়েছে</h2><div class="muted-sm" id="dCount">${toBn(drafts.length)}টা</div></div>
    <div class="list" id="dList">${listHtml()}</div>
    <div class="footer"><button type="button" class="btn primary needs-net" data-act="saveAll" id="saveAll">সব সেভ করুন (${toBn(drafts.length)}টা)</button></div>
  </section>`);
  form = f;
  f.bind();
  f.update();
  const redraw = () => {
    $("dList").innerHTML = listHtml();
    $("dCount").textContent = `${toBn(drafts.length)}টা`;
    $("saveAll").textContent = `সব সেভ করুন (${toBn(drafts.length)}টা)`;
    $("saveAll").disabled = !drafts.length;
  };
  $("saveAll").disabled = !drafts.length;
  actions.addDraft = () => {
    const v = f.take();
    if (!v) return;
    drafts.push({ item: v.item, cat: v.cat, pieces: v.pieces, mg: v.mg });
    saveDrafts(); redraw(); f.reset();
    toast(`যোগ হয়েছে · ${v.item} · ${CAT_SHORT[v.cat]}`);
  };
  actions.rmDraft = async el => {
    const i = Number(el.dataset.i), d = drafts[i];
    if (!d) return;
    const ok = await confirmSheet({ title: "তালিকা থেকে বাদ দেবেন?", body: `${esc(d.item)} · ${CAT_SHORT[d.cat]} · ${toBn(d.pieces)} ${countUnit(d.item)} · ${W(d.mg)[0]}`, ok: "বাদ দিন", danger: true });
    // The list may have changed while the sheet was open; remove this same draft, not whatever is now at i
    const at = drafts.indexOf(d);
    if (!ok || at < 0) return;
    drafts.splice(at, 1); saveDrafts(); redraw();
  };
  actions.skip = async () => {
    const ok = await confirmSheet({ title: "শুরুর স্টক পরে দেবেন?", body: drafts.length ? "তালিকায় যা যোগ করেছেন তা সেভ হবে না।" : "পরে 'স্টক যোগ' দিয়ে দিতে পারবেন।", ok: "হ্যাঁ, পরে" });
    if (!ok || !needNet()) return;
    try { await withTimeout(updateDoc(shopDoc(), { setupDone: true }), SAVE_TIMEOUT); shop.setupDone = true; drafts = []; saveDrafts(); go("#home"); }
    catch (e) { toast("সেভ হয়নি — আবার চেষ্টা করুন", true); }
  };
  actions.saveAll = btn => busy(btn, async () => {
    if (!drafts.length || !needNet()) return;
    try {
      // Fixed ids, so retrying after a timeout overwrites instead of duplicating
      drafts.forEach(d => { if (!d.id) d.id = doc(entriesCol()).id; });
      saveDrafts();
      const at = Timestamp.fromDate(new Date());
      for (let i = 0; i < drafts.length; i += 400) {
        const batch = writeBatch(db);
        drafts.slice(i, i + 400).forEach(d => batch.set(doc(entriesCol(), d.id), { type: "opening", item: d.item, cat: d.cat, pieces: d.pieces, mg: d.mg, at, createdAt: serverTimestamp(), ...by() }));
        await withTimeout(batch.commit(), SAVE_TIMEOUT * 2);
      }
      await withTimeout(updateDoc(shopDoc(), { setupDone: true }), SAVE_TIMEOUT);
      shop.setupDone = true;
      toast(`${toBn(drafts.length)}টা সেভ হয়েছে`);
      drafts = []; saveDrafts();
      go("#home");
    } catch (e) { toast("সেভ হয়নি — ইন্টারনেট দেখে আবার চাপুন", true); }
  });
}

// ===== Tab bar (home, stock, history, settings) with the + in the middle =====
function tabbar(active) {
  const tab = (href, ic, label, key) => `<a href="${href}" class="tab${key === active ? " on" : ""}"${key === active ? ' aria-current="page"' : ""}><span class="tab-ic">${svg(ic, 22, 1.8)}</span>${label}</a>`;
  return `<nav class="tabbar" aria-label="প্রধান মেনু">
    ${tab("#home", "home", "হোম", "home")}${tab("#stock", "box", "স্টক", "stock")}
    <div class="tab-mid"><button type="button" class="fab" data-act="plus" aria-label="স্টক যোগ বা বিক্রি">${svg("plus", 28, 2.2)}</button></div>
    ${tab("#history", "clock", "হিসাব", "history")}${tab("#settings", "gear", "সেটিংস", "settings")}
  </nav>`;
}
function bindTabbar() {
  actions.switchShop = shopSwitcher;
  actions.plus = async () => {
    const v = await sheet(`<h2>কী করবেন?</h2>
      <div class="row2">
        <button type="button" class="tile add" data-v="add"><span>${svg("plus", 26, 2)}</span>স্টক যোগ</button>
        <button type="button" class="tile sale" data-v="sale"><span>${svg("cart", 24, 1.8)}</span>বিক্রি</button>
      </div>`);
    if (v) go("#" + v);
  };
}

// One entry in a list (home and history): item picture with a ↓ (into stock) / ↑ (sold out) corner, big ± count
const entryRow = e => `<a class="irow" href="#detail/${encodeURIComponent(e.id)}">
    <span class="ibox-wrap">${ibox(e.item)}<span class="dir-pos">${dirDot(e.type)}</span></span>
    <div class="mid"><div class="t">${esc(e.item)}${badge(e.cat, "xs")}</div>
      <div class="muted-sm">${W(e.mg)[0]}${e.type === "out" && typeof e.price === "number" ? ` · ${fmtTaka(e.price)}` : ""}${(shop?.memberUids?.length > 1 || (e.byUid && e.byUid !== user.uid)) && byLabel(e) ? ` · ${esc(byLabel(e))}` : ""}</div></div>
    <div class="big-n ${e.type}">${e.type === "out" ? "−" : "+"}${toBn(e.pieces)}<span class="u"> ${countUnit(e.item)}</span></div></a>`;

// "১২ ভরি ৪ আনা" → big "১২" + "ভরি ৪ আনা"
const bigFirst = txt => { const i = txt.indexOf(" "); return i > 0 ? `<b>${txt.slice(0, i)}</b> ${txt.slice(i + 1)}` : `<b>${txt}</b>`; };
// Stock card weight in two fixed rows: big number, then the rest ("ভরি ৪ আনা"); empty shows ০ / ভরি
const cardWeight = mg => {
  const txt = W(mg)[0], i = txt.indexOf(" ");
  const big = i > 0 ? txt.slice(0, i) : txt, rest = i > 0 ? txt.slice(i + 1) : (pref() === "gram" ? "গ্রাম" : "ভরি");
  return `<span class="ss-big">${big}</span><span class="ss-rest">${rest}</span>`;
};

// ===== Home =====
function homeScreen() {
  const [from, to] = range("today");
  // First-run stock isn't today's business
  const todays = filterEntries(entries, { from, to }).filter(e => e.type !== "opening");
  const t = catTotals(entries);
  const today = summarize(todays);
  const UNDO_MS = 2 * 60000;
  const saved = lastSaved && Date.now() - lastSaved.at < UNDO_MS && entries.some(e => e.id === lastSaved.id);
  if (saved) setTimeout(() => { if (screen === "home") homeScreen(); }, UNDO_MS - (Date.now() - lastSaved.at) + 50);
  show("home", `<section class="screen with-tabs">
    <div class="home-top">
      <div style="min-width:0"><h1 class="shop"><button type="button" class="shop-btn" data-act="switchShop" aria-label="দোকান: ${esc(shop.shopName)} — বদলাতে চাপুন"><span class="shop-nm">${esc(shop.shopName)}</span>${svg("caret", 20, 2.2)}</button></h1>
        <div class="status">${online ? `<span class="dot"></span>অনলাইন${lastSync ? ` · শেষ আপডেট ${fmtTime(lastSync)}` : ""}` : `<span class="dot off"></span>অফলাইন`}</div></div>
    </div>
    <a class="stock-strip" href="#stock" aria-label="স্টক দেখুন">
      ${CATS.map(c => `<span class="ss">${badge(c, true)}<span class="ss-w">${cardWeight(t[c].mg)}</span><span class="ss-n">${svg("box", 14, 1.8)}${toBn(t[c].pieces)}টি</span></span>`).join("")}
    </a>
    ${saved ? `<div class="saved" role="status"><span class="ck">${svg("check", 16, 2.2)}</span>
      <div style="flex:1;min-width:0"><div style="font-size:15px;font-weight:600">সেভ হয়েছে</div><div class="muted-sm">${esc(lastSaved.text)}</div></div>
      <button type="button" class="linkbtn needs-net" data-act="undo">বাতিল</button></div>` : ""}
    ${todays.length ? `<div class="today2">
      <div class="tb in">${dirDot("in", 40)}<div class="tb-t"><div class="tb-n">+${toBn(today.inPieces)}</div><div class="tb-l">আজ যোগ</div><div class="tb-d">${today.inPieces ? W(today.inMg)[0] : "—"}</div></div></div>
      <div class="tb out">${dirDot("out", 40)}<div class="tb-t"><div class="tb-n">−${toBn(today.outPieces)}</div><div class="tb-l">আজ বিক্রি</div><div class="tb-d">${today.priced ? fmtTaka(today.outPrice) : today.outPieces ? W(today.outMg)[0] : "—"}</div></div></div>
    </div>
    <div class="group"><div class="group-h"><span class="serif" style="font-size:18px;color:var(--tx)">আজ</span><a href="#history" class="gold-link" style="text-decoration:none">সব হিসাব${svg("chev", 16, 2)}</a></div>
      ${todays.map(entryRow).join("")}
    </div>` : emptyState("আজ এখনো কিছু হয়নি")}
  </section>${tabbar("home")}`);
  bindTabbar();
  actions.undo = async () => {
    const e = entries.find(x => x.id === lastSaved?.id);
    if (!e || !needNet()) return;
    const eff = deleteEffect(entries, e);
    if (eff.error) return alertSheet("বাতিল করা যাবে না", eff.error);
    if (!await confirmEntryDelete(e, eff, "এই এন্ট্রি বাতিল করবেন?", "হ্যাঁ, বাতিল করুন") || !needNet()) return;
    if (!entries.some(x => x.id === e.id)) return;
    try { await withTimeout(deleteDoc(doc(entriesCol(), e.id)), SAVE_TIMEOUT); lastSaved = null; toast("বাতিল হয়েছে"); }
    catch (err) { toast("বাতিল হয়নি — আবার চেষ্টা করুন", true); }
  };
}

// ===== Stock =====
function stockScreen() {
  const all = [...buckets(entries).values()].filter(b => b.pieces !== 0 || b.mg !== 0);
  const order = items();
  const pos = n => { const i = order.indexOf(n); return i < 0 ? 999 : i; };
  const cats = stockTab === "all" ? CATS : [stockTab];
  const secs = cats.map(c => {
    const rows = all.filter(b => b.cat === c).sort((a, b) => pos(a.item) - pos(b.item) || a.item.localeCompare(b.item));
    const p = rows.reduce((n, b) => n + b.pieces, 0), mg = rows.reduce((n, b) => n + b.mg, 0);
    return `<div class="cat-sec"><div class="head"><h2 class="cat-h">${badge(c, "xs")}${CAT_NAME[c]}</h2><div class="muted-sm">${toBn(p)}টি · ${W(mg)[0]}</div></div>
      ${rows.length ? rows.map(b => `<div class="irow">${ibox(b.item)}<div class="mid"><div class="t">${esc(b.item)}</div>
        <div class="muted-sm${b.pieces <= 0 ? " warn" : ""}" style="display:flex;align-items:center;gap:4px">${b.pieces <= 0 ? `${countUnit(b.item)} শেষ · ওজন বাকি` : `${svg("box", 14, 1.8)}${toBn(b.pieces)} ${countUnit(b.item)}`}</div></div>
        <div class="right"><div class="w-big">${bigFirst(W(b.mg)[0])}</div><div class="muted-sm">${W(b.mg)[1]}</div></div></div>`).join("")
      : `<div class="muted-sm" style="padding:14px 0">কিছু নেই</div>`}</div>`;
  }).join("");
  const tabs = [["all", "সব"], ...CATS.map(c => [c, CAT_BADGE[c]])];
  show("stock", `<section class="screen with-tabs">${appbar("স্টক", null)}
    <div class="tabs4" role="group" aria-label="ক্যাটাগরি">${tabs.map(([k, l]) => `<button type="button" data-act="tab" data-v="${k}" aria-pressed="${k === stockTab}">${l}</button>`).join("")}</div>
    ${all.length ? secs : emptyState("এখনো কোনো স্টক নেই")}
    <div style="height:24px"></div></section>${tabbar("stock")}`);
  bindTabbar();
  actions.tab = el => { stockTab = el.dataset.v; stockScreen(); };
}

// ===== History =====
function histRange() {
  if (hist.range === "custom") {
    const from = hist.from ? startOfDay(new Date(hist.from + "T00:00")) : null;
    const to = hist.to ? addDays(new Date(hist.to + "T00:00"), 1) : null;
    return [from, to];
  }
  return range(hist.range);
}

function historyScreen() {
  const [from, to] = histRange();
  const list = filterEntries(entries, { from, to, type: hist.type, item: hist.item, cat: hist.cat });
  const s = summarize(list);
  const groups = [];
  for (const e of list) {
    const k = dayKey(e.at);
    if (!groups.length || groups[groups.length - 1].k !== k) groups.push({ k, d: e.at, rows: [] });
    groups[groups.length - 1].rows.push(e);
  }
  const allItems = [...new Set([...items(), ...entries.map(e => e.item)])];
  const ranges = [["today", "আজ"], ["week", "এই সপ্তাহ"], ["month", "এই মাস"], ["all", "সব সময়"], ["custom", "তারিখ"]];
  const row = entryRow;
  const nFilters = (hist.item ? 1 : 0) + (hist.cat ? 1 : 0);
  show("history", `<section class="screen with-tabs">
    <div class="hist-top"><div style="display:flex;align-items:center;gap:8px;min-width:0"><h1>হিসাব</h1>${shopTag(true)}</div>
      <button type="button" class="filter-btn${nFilters ? " on" : ""}" data-act="hFilter" aria-expanded="${histFilterOpen}">${svg("filter", 16, 2)}ফিল্টার${nFilters ? ` (${toBn(nFilters)})` : ""}</button></div>
    <div class="pills" role="group" aria-label="সময়">${ranges.map(([k, l]) => `<button type="button" class="pill" data-act="hRange" data-v="${k}" aria-pressed="${k === hist.range}">${l}</button>`).join("")}</div>
    ${hist.range === "custom" ? `<div class="dates"><label>থেকে<input type="date" data-in="hFrom" value="${esc(hist.from)}"></label><label>পর্যন্ত<input type="date" data-in="hTo" value="${esc(hist.to)}"></label></div>` : ""}
    <div class="seg3" role="group" aria-label="ধরন">${[["all", "সব", ""], ["in", "যোগ", "down"], ["out", "বিক্রি", "up"]].map(([k, l, ic]) => `<button type="button" data-act="hType" data-v="${k}" aria-pressed="${k === hist.type}">${ic ? svg(ic, 16, 2.2) : ""}${l}</button>`).join("")}</div>
    <div class="selects"${histFilterOpen || nFilters ? "" : " hidden"}>
      <select data-in="hItem" aria-label="জিনিস" class="${hist.item ? "on" : ""}"><option value="">জিনিস: সব</option>${allItems.map(n => `<option value="${esc(n)}"${n === hist.item ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>
      <select data-in="hCat" aria-label="ক্যাটাগরি" class="${hist.cat ? "on" : ""}"><option value="">ক্যাটাগরি: সব</option>${CATS.map(c => `<option value="${c}"${c === hist.cat ? " selected" : ""}>${CAT_SHORT[c]}</option>`).join("")}</select>
    </div>
    <div class="today2 sm">
      <div class="tb in">${dirDot("in", 32)}<div class="tb-t"><div class="tb-n">+${toBn(s.inPieces)}</div><div class="tb-d">${s.inPieces ? W(s.inMg)[0] : "—"}</div></div></div>
      <div class="tb out">${dirDot("out", 32)}<div class="tb-t"><div class="tb-n">−${toBn(s.outPieces)}</div><div class="tb-d">${s.priced ? fmtTaka(s.outPrice) : s.outPieces ? W(s.outMg)[0] : "—"}</div></div></div>
    </div>
    ${groups.length ? groups.map(g => `<div class="group"><div class="group-h"><span>${dayLabel(g.d)}</span><span>${toBn(g.rows.length)}টি</span></div>${g.rows.map(row).join("")}</div>`).join("") : emptyState("এই সময়ে কিছু নেই", false)}
    <div style="height:24px"></div></section>${tabbar("history")}`);
  bindTabbar();
  actions.hRange = el => { hist.range = el.dataset.v; historyScreen(); };
  actions.hFilter = () => { histFilterOpen = !histFilterOpen; historyScreen(); };
  actions.hType = el => { hist.type = el.dataset.v; historyScreen(); };
  inputs.hItem = (el, e) => { if (e.type === "change") { hist.item = el.value; historyScreen(); } };
  inputs.hCat = (el, e) => { if (e.type === "change") { hist.cat = el.value; historyScreen(); } };
  inputs.hFrom = (el, e) => { if (e.type === "change") { hist.from = el.value; historyScreen(); } };
  inputs.hTo = (el, e) => { if (e.type === "change") { hist.to = el.value; historyScreen(); } };
}

// ===== Entry detail =====
function detailScreen(id) {
  const e = entries.find(x => x.id === id);
  if (!e) return show("detail", `<section class="screen">${appbar("এন্ট্রির বিস্তারিত", "#history")}<div class="empty">এন্ট্রি পাওয়া যায়নি — হয়তো মুছে ফেলা হয়েছে।</div></section>`);
  const kv = (k, v) => `<div class="kv"><span class="k">${k}</span><span class="v">${v}</span></div>`;
  show("detail", `<section class="screen">${appbar("এন্ট্রির বিস্তারিত", "#history")}
    <div style="margin:8px 20px 0">
      ${kv("ধরন", `<span style="display:inline-flex;align-items:center;gap:8px">${dirDot(e.type, 24)}${TYPE_NAME[e.type]}</span>`)}
      ${kv("তারিখ", `${fmtWeekday(e.at)}<br><span class="muted-sm" style="font-weight:400">${fmtTime(e.at)}</span>`)}
      ${kv("জিনিস", `<span style="display:inline-flex;align-items:center;gap:10px">${ibox(e.item, 36)}${esc(e.item)}</span>`)}
      ${kv("ক্যাটাগরি", badge(e.cat, true))}
      ${kv(countUnit(e.item), toBn(e.pieces))}
      ${kv("ওজন", `${fmtVori(e.mg, { points: true })}<br><span class="muted-sm" style="font-weight:400">${fmtGram(e.mg)}</span>`)}
      ${e.type === "out" ? kv("দাম", typeof e.price === "number" ? fmtTaka(e.price) : "—") : ""}
      ${kv("লিখেছেন", esc(byLabel(e)) || "—")}
    </div>
    <div style="margin:20px 20px 24px"><button type="button" class="btn dangerline sm needs-net" data-act="del">মুছুন</button></div>
  </section>`);
  actions.del = async () => {
    const eff = deleteEffect(entries, e);
    if (eff.error) return alertSheet("মোছা যাবে না", eff.error);
    if (!await confirmEntryDelete(e, eff, "এই এন্ট্রি মুছবেন?", "হ্যাঁ, মুছুন") || !needNet()) return;
    try {
      await withTimeout(deleteDoc(doc(entriesCol(), e.id)), SAVE_TIMEOUT);
      if (lastSaved?.id === e.id) lastSaved = null;
      toast("মুছে ফেলা হয়েছে");
      go("#history");
    } catch (err) { toast("মোছা হয়নি — আবার চেষ্টা করুন", true); }
  };
}

// ===== Settings =====
function settingsScreen() {
  const seg = (act, opts, on) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${v === on}">${l}</button>`).join("")}</div>`;
  const inv = pendingInvite(invite, me.shopId);
  show("settings", `<section class="screen with-tabs">${appbar("সেটিংস", null)}
    ${inv ? `<div class="invite-banner" role="status"><div style="display:flex;gap:10px;align-items:flex-start"><span class="ib-ic">${svg("mail", 20, 1.8)}</span><div><div style="font-weight:600">নতুন আমন্ত্রণ</div><div class="sub" style="font-size:14px;line-height:1.5">${inviteText(inv)} যোগ দিলেও “${esc(shop.shopName)}” থাকবে।</div></div></div>
      <div class="row2"><button type="button" class="btn primary sm needs-net" data-act="join">যোগ দিন</button><button type="button" class="btn ghost sm needs-net" data-act="decline">না, থাক</button></div></div>` : ""}
    <div class="set-sec"><div class="set-h">দোকান</div>
      <button type="button" class="set-row tap" data-act="switchShop"><span>দোকান বদলান</span><span class="sub" style="display:flex;align-items:center;gap:4px">${toBn(myShops.length)}টি দোকান${svg("chev", 18, 1.8)}</span></button>
      <button type="button" class="set-row tap" data-act="shop"><span>দোকানের নাম</span><span class="sub" style="display:flex;align-items:center;gap:4px">${esc(shop.shopName)}${svg("chev", 18, 1.8)}</span></button></div>
    <div class="set-sec"><div class="set-h">মালিক</div>
      ${memberList(shop, user.uid).map(m => `<div class="set-row"><span style="flex:1;min-width:0"><span style="display:block">${esc(m.name) || "—"}${m.me ? ` <span class="muted-sm">(আপনি)</span>` : ""}</span><span class="muted-sm" style="display:block;word-break:break-all">${esc(m.email)}</span></span>
        ${m.me ? "" : `<button type="button" class="linkbtn needs-net" style="color:var(--danger)" data-act="rmMember" data-v="${esc(m.uid)}">সরান</button>`}</div>`).join("")}
      ${inviteList(shop).map(i => `<div class="set-row"><span style="flex:1;min-width:0"><span style="display:block;word-break:break-all">${esc(i.email)}</span><span class="muted-sm" style="display:block">আমন্ত্রণ পাঠানো হয়েছে · এখনো যোগ দেননি</span></span>
        <button type="button" class="linkbtn" data-act="shareInvite" data-v="${esc(i.email)}">জানান</button>
        <button type="button" class="linkbtn needs-net" style="color:var(--sub)" data-act="rmInvite" data-v="${esc(i.email)}">বাতিল</button></div>`).join("")}
      <button type="button" class="btn outline sm needs-net" style="margin-top:10px;border-style:dashed" data-act="invite">+ অংশীদার যোগ করুন</button>
      <button type="button" class="btn ghost sm needs-net" style="margin-top:4px;color:var(--danger)" data-act="leave">দোকান ছেড়ে দিন</button></div>
    <div class="set-sec"><div class="set-h">জিনিসের তালিকা</div>
      ${items().map(n => `<button type="button" class="set-row tap" data-act="editItem" data-v="${esc(n)}">${ibox(n, 40)}<span style="flex:1">${esc(n)}</span><span class="sub" style="display:flex">${svg("chev", 18, 1.8)}</span></button>`).join("")}
      <button type="button" class="btn outline sm needs-net" style="margin-top:10px;border-style:dashed" data-act="addItem">+ নতুন জিনিস</button></div>
    <div class="set-sec"><div class="set-h">দেখানো</div>
      <div class="set-row"><span>ওজন আগে দেখাবে</span>${seg("unit", [["vori", "ভরি"], ["gram", "গ্রাম"]], pref())}</div>
      <div class="set-row"><span>থিম</span>${seg("theme", [["light", "লাইট"], ["dark", "ডার্ক"], ["auto", "অটো"]], themePref())}</div></div>
    <div class="set-sec"><div class="set-h">নিরাপত্তা</div>
      <button type="button" class="set-row tap" data-act="pin"><span>PIN বদলান</span><span class="sub" style="display:flex">${svg("chev", 18, 1.8)}</span></button>
      <div class="set-row"><span>নিজে থেকে লক</span>${seg("lockMin", LOCK_CHOICES.map(m => [String(m), `${toBn(m)} মি.`]), String(me.lockMinutes || 5))}</div></div>
    <div style="margin:28px 20px 8px"><button type="button" class="btn ghost sm" style="color:var(--danger)" data-act="logout">${svg("out", 20, 1.8)}লগ আউট</button></div>
    <div class="muted-sm" style="text-align:center;margin:0 20px 8px">${esc(user.email || "")}</div>
    <div class="credits">${ICON_CREDITS}</div>
  </section>${tabbar("settings")}`);
  bindTabbar();
  if (inv) { actions.join = btn => joinInvite(btn, inv); actions.decline = btn => declineInvite(btn, inv); }
  // Shop settings (shared by all owners) go to the shop; unit and lock are each person's own
  const write = async (ref, args, okMsg) => {
    if (!needNet()) return false;
    try { await withTimeout(updateDoc(ref, ...args), SAVE_TIMEOUT); if (okMsg) toast(okMsg); return true; }
    catch (e) { toast("সেভ হয়নি — আবার চেষ্টা করুন", true); return false; }
  };
  const save = (data, okMsg) => write(shopDoc(), [data], okMsg);
  const saveMine = (data, okMsg) => write(userDoc(), [data], okMsg);
  actions.shop = async () => {
    const v = await promptSheet({ title: "দোকানের নাম", label: "নাম", value: shop.shopName });
    if (v && v !== shop.shopName && await save({ shopName: v }, "নাম বদলানো হয়েছে")) { shop.shopName = v; settingsScreen(); }
  };
  actions.invite = async () => {
    const v = await sheet(`<h2>অংশীদার যোগ করুন</h2>
      <p>যাঁকে যোগ করবেন তাঁর Gmail দিন। উনি সেই Google অ্যাকাউন্ট দিয়ে লগইন করলে যোগ দেওয়ার প্রশ্ন দেখবেন। যোগ দিলে সব স্টক আর হিসাব দেখতে, লিখতে ও মুছতে পারবেন।</p>
      <label class="lab" style="flex-direction:column;align-items:stretch;gap:8px">Gmail<input class="field left" id="dlgInput" type="email" inputmode="email" maxlength="100" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="name@gmail.com"></label>
      <button type="button" class="btn primary" data-v="ok">আমন্ত্রণ পাঠান</button>
      <button type="button" class="btn ghost sm" data-v="no">বাতিল</button>`, b => normEmail(b.querySelector("#dlgInput").value));
    if (v === null) return;
    const err = inviteError(shop, v);
    if (err) return toast(err, true);
    if (!needNet()) return;
    try {
      const b = writeBatch(db);
      b.set(inviteDoc(v), { shopId: me.shopId, shopName: shop.shopName, byName: myName(), at: serverTimestamp() });
      b.update(shopDoc(), new FieldPath("invites", v), { byName: myName(), at: serverTimestamp() });
      await withTimeout(b.commit(), SAVE_TIMEOUT);
      await shareInvite(v, true);
    } catch (e) { toast("পাঠানো যায়নি — আবার চেষ্টা করুন", true); }
  };
  actions.shareInvite = el => shareInvite(el.dataset.v);
  actions.rmInvite = async el => {
    const em = el.dataset.v;
    const ok = await confirmSheet({ title: "আমন্ত্রণ বাতিল করবেন?", body: esc(em), ok: "বাতিল করুন", danger: true, cancel: "না" });
    if (!ok || !await write(shopDoc(), [new FieldPath("invites", em), deleteField()], "বাতিল হয়েছে")) return;
    // The invite doc may already point at another shop (someone else invited them later); then it isn't ours to delete
    try { await withTimeout(deleteDoc(inviteDoc(em)), SAVE_TIMEOUT); } catch (e) {}
  };
  actions.rmMember = async el => {
    const m = memberList(shop, user.uid).find(x => x.uid === el.dataset.v);
    if (!m) return;
    const ok = await confirmSheet({ title: `${esc(m.name || m.email)}-কে সরাবেন?`, body: "উনি আর এই দোকানের স্টক বা হিসাব দেখতে পারবেন না। ওঁর লেখা এন্ট্রিগুলো থেকে যাবে।", ok: "সরান", danger: true });
    if (ok) await write(shopDoc(), ["memberUids", arrayRemove(m.uid), new FieldPath("members", m.uid), deleteField()], "সরানো হয়েছে");
  };
  actions.leave = async () => {
    const alone = lastMember(shop, user.uid);
    const next = nextShop(myShops, me.shopId);
    const ok = await confirmSheet({
      title: "দোকান ছেড়ে দেবেন?", danger: true, ok: "ছেড়ে দিন",
      body: alone ? "আপনি এই দোকানের একমাত্র মালিক। ছেড়ে দিলে এই দোকানের স্টক আর হিসাব আর কেউ দেখতে পাবে না।" : "এই দোকানের স্টক আর হিসাব আর দেখতে পারবেন না। আবার যোগ দিতে অন্য মালিককে আমন্ত্রণ পাঠাতে বলতে হবে।"
    });
    if (!ok || !needNet()) return;
    try {
      const b = writeBatch(db);
      b.update(userDoc(), { shopId: next ? next.id : deleteField() });
      b.update(shopDoc(), "memberUids", arrayRemove(user.uid), new FieldPath("members", user.uid), deleteField());
      await withTimeout(b.commit(), SAVE_TIMEOUT);
      if (next) toast(`“${next.shopName}” খোলা হয়েছে`);
      location.hash = "";
    } catch (e) { toast("হয়নি — আবার চেষ্টা করুন", true); }
  };
  actions.addItem = async () => {
    const r = await itemSheet({});
    if (!r) return;
    if (items().includes(r.name)) return toast("এই নাম আগেই আছে", true);
    if (await addItem(r.name, r.icon)) settingsScreen();
  };
  actions.editItem = async el => {
    const n = el.dataset.v;
    const r = await itemSheet({ name: n, icon: itemIcon(n), existing: true });
    if (!r) return;
    if (r.icon) {
      if (r.icon !== itemIcon(n) && await write(shopDoc(), [new FieldPath("itemIcons", n), r.icon], "ছবি বদলানো হয়েছে")) {
        shop.itemIcons = { ...(shop.itemIcons || {}), [n]: r.icon }; settingsScreen();
      }
      return;
    }
    const left = [...buckets(entries).values()].some(b => b.item === n && (b.pieces > 0 || b.mg > 0));
    if (left) return alertSheet("বাদ দেওয়া যাবে না", `${esc(n)} এখনো স্টকে আছে। আগে বিক্রি করুন বা এন্ট্রি মুছুন।`);
    if (items().length <= 1) return toast("অন্তত একটা জিনিস রাখতে হবে", true);
    const ok = await confirmSheet({ title: `${esc(n)} বাদ দেবেন?`, body: "আগের হিসাবে এই নাম থেকে যাবে, শুধু নতুন এন্ট্রিতে দেখাবে না।", ok: "বাদ দিন", danger: true });
    if (!ok) return;
    if (!shop.items) await save({ items: DEFAULT_ITEMS.filter(x => x !== n) });
    else await save({ items: arrayRemove(n) });
  };
  actions.unit = async el => { if (el.dataset.v !== pref()) await saveMine({ unitPref: el.dataset.v }); };
  actions.theme = el => { setTheme(el.dataset.v); settingsScreen(); };
  actions.lockMin = async el => { const m = Number(el.dataset.v); if (m !== me.lockMinutes) await saveMine({ lockMinutes: m }); };
  actions.pin = () => { pinFlow = null; pinScreen("change"); };
  actions.logout = async () => {
    const ok = await confirmSheet({ title: "লগ আউট করবেন?", body: "আবার ঢুকতে Google দিয়ে লগইন করতে হবে।", ok: "লগ আউট", danger: true });
    if (ok) { location.hash = ""; await signOut(auth); }
  };
}

// ===== Data =====
const loadFail = () => toast("ডেটা আনা যায়নি — ইন্টারনেট দেখে রিফ্রেশ করুন", true);

function stopShop() {
  shopUnsubs.forEach(u => u());
  shopUnsubs = [];
  watchedShop = null; shop = null; shopGone = false; entries = []; entriesReady = false; lastSaved = null;
  drafts = [];
  hist.item = ""; // that item may not exist in the next shop
}

function stopData() {
  unsubs.forEach(u => u());
  unsubs = [];
  stopShop();
  me = null; myShops = []; invite = null; inviteReady = false; lastSync = null; startMode = null;
}

// The shop doc and its entries, for whichever shop users/{uid}.shopId names
function watchShop(id) {
  if (id === watchedShop) return;
  stopShop();
  watchedShop = id;
  if (!id) return;
  drafts = loadDrafts(id);
  // Removed from the shop (or it's gone): reads are refused from then on.
  // Open another of your shops if you have one; otherwise the new-shop screen says what happened.
  const gone = e => {
    if (watchedShop !== id || shopGone) return;
    if (e && e.code !== "permission-denied") return loadFail();
    const name = shop?.shopName || myShops.find(x => x.id === id)?.shopName || "";
    shopGone = true; shop = null; entries = []; entriesReady = false;
    const next = nextShop(myShops, id);
    if (next) {
      toast(`আপনাকে “${name}” থেকে সরানো হয়েছে — “${next.shopName}” খোলা হলো`, true);
      updateDoc(userDoc(), { shopId: next.id }).catch(() => {});
    }
    render();
  };
  shopUnsubs.push(onSnapshot(shopDoc(id), snap => {
    if (!snap.exists()) return gone();
    const first = !shop;
    shop = snap.data();
    shopGone = false;
    lastSync = new Date();
    if (first || screen === "boot") render(); else refresh();
  }, gone));
  shopUnsubs.push(onSnapshot(query(collection(db, "shops", id, "entries"), orderBy("at", "desc")), snap => {
    entries = snap.docs.map(d => { const x = d.data(); return { id: d.id, ...x, at: x.at?.toDate?.() || new Date() }; });
    entriesReady = true;
    lastSync = new Date();
    refresh();
  }, gone));
}

let creating = false;
function startData() {
  // With metadata changes, so we also hear when the server has confirmed a write
  unsubs.push(onSnapshot(userDoc(), { includeMetadataChanges: true }, snap => {
    if (!snap.exists()) {
      if (creating) return;
      creating = true;
      setDoc(userDoc(), { unitPref: "vori", lockMinutes: 5, createdAt: serverTimestamp() })
        .catch(() => toast("প্রোফাইল তৈরি হয়নি — রিফ্রেশ করুন", true))
        .finally(() => { creating = false; });
      return;
    }
    const first = !me;
    me = snap.data();
    lastSync = new Date();
    // Only move to a new shop once the server has the write (creating or joining it): until then the
    // shop's rules still say no, and a refused read would look like being removed
    const switched = (me.shopId || null) !== watchedShop && !snap.metadata.hasPendingWrites;
    if (switched) watchShop(me.shopId || null);
    if (first || switched || screen === "boot") render(); else refresh();
  }, loadFail));

  // Every shop this person is in, for the shop list
  unsubs.push(onSnapshot(query(collection(db, "shops"), where("memberUids", "array-contains", user.uid)), snap => {
    myShops = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    refresh();
  }, () => { myShops = []; }));

  // An invite for this Gmail address shows up live, whether or not this person is in a shop yet
  const em = myEmail();
  if (!em) { inviteReady = true; return; }
  unsubs.push(onSnapshot(inviteDoc(em), snap => {
    invite = snap.exists() ? snap.data() : null;
    const first = !inviteReady;
    inviteReady = true;
    if (first || screen === "boot") render(); else refresh();
  }, () => { invite = null; inviteReady = true; render(); }));
}

// ===== Online / offline, idle lock =====
function setOnline(v) {
  online = v;
  $("offline").hidden = v;
  document.body.toggleAttribute("data-offline", !v);
  if (screen === "home") render();
}
window.addEventListener("online", () => setOnline(true));
window.addEventListener("offline", () => setOnline(false));
setOnline(navigator.onLine);

["pointerdown", "keydown"].forEach(ev => addEventListener(ev, () => { lastActive = Date.now(); }, { passive: true }));
setInterval(() => { if (user && !locked && Date.now() - lastActive > lockMs()) lock(); }, 20000);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (hiddenAt && user && Date.now() - hiddenAt > lockMs()) lock();
});

// ===== Start =====
if (firebaseConfig.apiKey.startsWith("YOUR_")) {
  app.innerHTML = `<section class="screen center"><h1 style="margin:0">Firebase সেটআপ বাকি</h1><p class="sub">app.js-এ firebaseConfig বসান (README দেখুন)।</p></section>`;
} else {
  const fb = initializeApp(firebaseConfig);
  auth = getAuth(fb);
  db = getFirestore(fb);
  provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  onAuthStateChanged(auth, u => {
    stopData();
    user = u;
    locked = true;
    pinFlow = null;
    if (u) startData();
    render();
  });
  render();
}

if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
