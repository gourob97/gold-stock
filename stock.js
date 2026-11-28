// Stock is never stored: it is worked out from the entries.
// An entry is { id, type: "opening" | "in" | "out", item, cat: "22" | "21" | "deshi", pieces, mg, price?, at: Date }.
export const CATS = ["22", "21", "deshi"];
export const CAT_BADGE = { "22": "২২", "21": "২১", deshi: "দেশি" };
export const CAT_SHORT = { "22": "২২ ক্যারেট", "21": "২১ ক্যারেট", deshi: "দেশি" };
export const CAT_NAME = { "22": "২২ ক্যারেট", "21": "২১ ক্যারেট", deshi: "দেশি" };
export const TYPE_NAME = { opening: "শুরুর স্টক", in: "যোগ", out: "বিক্রি" };

// What one unit of an item is called. Earrings are counted in pairs.
const PAIR_ITEMS = new Set(["কানের দুল"]);
export const countUnit = item => (PAIR_ITEMS.has(item) ? "জোড়া" : "পিস");

const sign = e => (e.type === "out" ? -1 : 1);
const key = (cat, item) => `${cat}|${item}`;

export function buckets(entries) {
  const m = new Map();
  for (const e of entries) {
    const k = key(e.cat, e.item);
    const b = m.get(k) || { cat: e.cat, item: e.item, pieces: 0, mg: 0 };
    b.pieces += sign(e) * e.pieces;
    b.mg += sign(e) * e.mg;
    m.set(k, b);
  }
  return m;
}

export function bucket(entries, cat, item) {
  return buckets(entries).get(key(cat, item)) || { cat, item, pieces: 0, mg: 0 };
}

export function catTotals(entries) {
  const t = Object.fromEntries(CATS.map(c => [c, { pieces: 0, mg: 0 }]));
  for (const b of buckets(entries).values()) {
    if (!t[b.cat]) continue;
    t[b.cat].pieces += b.pieces;
    t[b.cat].mg += b.mg;
  }
  return t;
}

// Why a sale can't be saved, or null if it can.
export function checkSale(entries, { cat, item, pieces, mg }) {
  if (!item) return "জিনিস বাছুন";
  if (!cat) return "ক্যাটাগরি বাছুন";
  const u = countUnit(item);
  if (!(pieces >= 1)) return `কমপক্ষে ১ ${u} দিন`;
  if (!(mg > 0)) return "ওজন দিন";
  const b = bucket(entries, cat, item);
  if (b.pieces <= 0) return "এই জিনিস স্টকে নেই";
  if (pieces > b.pieces) return `স্টকে এত ${u} নেই`;
  if (mg > b.mg) return "স্টকে এত ওজন নেই";
  return null;
}

export function checkAdd({ item, pieces, mg }) {
  if (!item) return "জিনিস বাছুন";
  if (!(pieces >= 1)) return `কমপক্ষে ১ ${countUnit(item)} দিন`;
  if (!(mg > 0)) return "ওজন দিন";
  return null;
}

// What deleting an entry does to its bucket. Deleting a stock-in can't push the bucket below zero.
export function deleteEffect(entries, entry) {
  const before = bucket(entries, entry.cat, entry.item);
  const after = { ...before, pieces: before.pieces - sign(entry) * entry.pieces, mg: before.mg - sign(entry) * entry.mg };
  const error = after.pieces < 0 || after.mg < 0 ? "এটা মুছলে স্টক শূন্যের নিচে যাবে — আগে এর পরের বিক্রি মুছুন" : null;
  return { before, after, error };
}

export function summarize(entries) {
  const s = { inPieces: 0, inMg: 0, outPieces: 0, outMg: 0, outPrice: 0, priced: 0 };
  for (const e of entries) {
    if (e.type === "out") {
      s.outPieces += e.pieces; s.outMg += e.mg;
      if (typeof e.price === "number") { s.outPrice += e.price; s.priced++; }
    } else { s.inPieces += e.pieces; s.inMg += e.mg; }
  }
  return s;
}

// type: "all" | "in" (stock-in and opening) | "out"
export function filterEntries(entries, { from = null, to = null, type = "all", item = "", cat = "" } = {}) {
  return entries.filter(e =>
    (!from || e.at >= from) && (!to || e.at < to) &&
    (type === "all" || (type === "out" ? e.type === "out" : e.type !== "out")) &&
    (!item || e.item === item) && (!cat || e.cat === cat));
}
