// Weights are stored as whole milligrams. Shops talk in ভরি/আনা/রতি/পয়েন্ট:
// 1 ভরি = 16 আনা, 1 আনা = 6 রতি, 1 রতি = 10 পয়েন্ট (so 1 ভরি = 960 পয়েন্ট), 1 ভরি = 11.664 গ্রাম.
// Confirm these with the shop before relying on them; change them only here.
export const GRAM_PER_VORI = 11.664;
export const POINTS_PER = { vori: 960, ana: 60, rati: 10, point: 1 };

const BN = "০১২৩৪৫৬৭৮৯";
export const toBn = s => String(s).replace(/[0-9]/g, d => BN[d]);
export const toEn = s => String(s).replace(/[০-৯]/g, d => String(BN.indexOf(d)));

// Clean typed text into a plain number string: Bangla digits allowed, one decimal point, at most `decimals` after it.
export function cleanNum(str, decimals = 0) {
  let s = toEn(str ?? "").replace(/[^\d.]/g, "");
  if (decimals === 0) return s.replace(/\./g, "");
  const i = s.indexOf(".");
  if (i >= 0) s = s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, "").slice(0, decimals);
  return s;
}
export const num = (str, decimals = 0) => { const n = parseFloat(cleanNum(str, decimals)); return Number.isFinite(n) ? n : 0; };

export function partsToMg({ vori = 0, ana = 0, rati = 0, point = 0 }) {
  const p = vori * 960 + ana * 60 + rati * 10 + point;
  return Math.round(p * GRAM_PER_VORI / 960 * 1000);
}
export const gramsToMg = g => Math.round(g * 1000);

export function mgToParts(mg) {
  let p = Math.round(mg / 1000 / GRAM_PER_VORI * 960);
  const neg = p < 0;
  p = Math.abs(p);
  return { neg, vori: Math.floor(p / 960), ana: Math.floor((p % 960) / 60), rati: Math.floor((p % 60) / 10), point: p % 10 };
}

// "১২ ভরি ৪ আনা". Points only when asked for, or when the weight is under one রতি.
export function fmtVori(mg, { points = false } = {}) {
  const x = mgToParts(mg);
  const out = [];
  if (x.vori) out.push(`${toBn(x.vori)} ভরি`);
  if (x.ana) out.push(`${toBn(x.ana)} আনা`);
  if (x.rati) out.push(`${toBn(x.rati)} রতি`);
  if (x.point && (points || !out.length)) out.push(`${toBn(x.point)} পয়েন্ট`);
  return (x.neg ? "−" : "") + (out.join(" ") || "০");
}
export const fmtGram = (mg, unit = "গ্রাম") => `${mg < 0 ? "−" : ""}${toBn((Math.abs(mg) / 1000).toFixed(2))} ${unit}`;

// Primary and secondary weight text, by the owner's preferred unit.
export function fmtWeight(mg, pref = "vori") {
  return pref === "gram" ? [fmtGram(mg), fmtVori(mg)] : [fmtVori(mg), fmtGram(mg)];
}

export function fmtTaka(n) {
  return "৳ " + toBn(Math.round(n).toLocaleString("en-IN"));
}
