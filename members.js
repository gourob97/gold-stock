// Shop members and invites. All members are equal: anyone can invite, remove, or change shop settings.
// Invites are keyed by lower-case Gmail address (the rules check request.auth.token.email.lower()).

export const normEmail = s => String(s ?? "").trim().toLowerCase();
export const validEmail = s => s.length <= 100 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s);

// [{ uid, name, email, me }], yourself first, then by name
export function memberList(shop, myUid) {
  const m = shop?.members || {};
  return (shop?.memberUids || [])
    .map(uid => ({ uid, name: m[uid]?.name || m[uid]?.email || "", email: m[uid]?.email || "", me: uid === myUid }))
    .sort((a, b) => (b.me - a.me) || a.name.localeCompare(b.name));
}

// [{ email, byName }], by email
export const inviteList = shop => Object.entries(shop?.invites || {})
  .map(([email, v]) => ({ email, byName: v?.byName || "" }))
  .sort((a, b) => a.email.localeCompare(b.email));

// Bangla error text, or null if this address can be invited
export function inviteError(shop, email) {
  if (!email) return "Gmail ঠিকানা দিন";
  if (!validEmail(email)) return "ঠিকানাটা ঠিক নেই";
  if (memberList(shop).some(m => normEmail(m.email) === email)) return "উনি আগেই এই দোকানে আছেন";
  if (shop?.invites?.[email]) return "এই ঠিকানায় আগেই আমন্ত্রণ পাঠানো হয়েছে";
  return null;
}

// The invite to show, or null: none, or it's for the shop you're already in
export const pendingInvite = (invite, myShopId) => invite?.shopId && invite.shopId !== myShopId ? invite : null;

// Leaving a shop where you're the only member leaves its data with nobody
export const lastMember = (shop, myUid) => (shop?.memberUids || []).filter(u => u !== myUid).length === 0;

export const personName = user => (user?.displayName || user?.email || "").slice(0, 100);

// Your shops by name
export const sortShops = shops => [...(shops || [])].sort((a, b) => (a.shopName || "").localeCompare(b.shopName || "") || a.id.localeCompare(b.id));

// The shop to open when you leave or lose this one: the first other one by name, or null
export const nextShop = (shops, leavingId) => sortShops(shops).find(s => s.id !== leavingId) || null;

// The message the owner sends the invited person themselves (WhatsApp, email, SMS).
// The url already contains the address the app lives at; the text tells them which Gmail to log in with.
export const inviteMessage = ({ shopName, email, url, byName }) =>
  `${byName ? byName + " " : ""}আপনাকে “${shopName}” দোকানের সোনার স্টক অ্যাপে যোগ করেছেন।\n` +
  `১. এই লিংক খুলুন: ${url}\n` +
  `২. ${email} Gmail দিয়ে লগইন করুন\n` +
  `৩. “যোগ দিন” চাপুন`;
