import { toBn } from "./weight.js";

const MONTHS = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
const DAYS = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"];

export const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const dayKey = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

export const fmtDate = d => `${toBn(d.getDate())} ${MONTHS[d.getMonth()]}`;
export const fmtDateYear = d => `${fmtDate(d)} ${toBn(d.getFullYear())}`;
export const fmtWeekday = d => `${DAYS[d.getDay()]}, ${fmtDate(d)}`;

export function partOfDay(h) {
  if (h >= 5 && h < 12) return "সকাল";
  if (h >= 12 && h < 15) return "দুপুর";
  if (h >= 15 && h < 18) return "বিকাল";
  if (h >= 18 && h < 20) return "সন্ধ্যা";
  return "রাত";
}
export function fmtTime(d) {
  const h = d.getHours(), m = d.getMinutes();
  const h12 = h % 12 || 12;
  return `${partOfDay(h)} ${toBn(h12)}:${toBn(String(m).padStart(2, "0"))}`;
}

// "আজ · ২৮ নভেম্বর", "গতকাল · ২৭ নভেম্বর", else the date.
export function dayLabel(d, now = new Date()) {
  const t = startOfDay(now), x = startOfDay(d);
  if (+x === +t) return `আজ · ${fmtDate(d)}`;
  if (+x === +addDays(t, -1)) return `গতকাল · ${fmtDate(d)}`;
  return d.getFullYear() === now.getFullYear() ? fmtDate(d) : fmtDateYear(d);
}

// [from, to) for the history filter. The shop week starts on Saturday.
export function range(kind, now = new Date()) {
  const t = startOfDay(now);
  if (kind === "today") return [t, addDays(t, 1)];
  if (kind === "week") { const back = (t.getDay() + 1) % 7; return [addDays(t, -back), addDays(t, 1)]; }
  if (kind === "month") return [new Date(t.getFullYear(), t.getMonth(), 1), addDays(t, 1)];
  return [null, null];
}
