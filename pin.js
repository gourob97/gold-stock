// The PIN is a lock on this device's screen. The real login is Google; the PIN keeps someone who picks up
// the unlocked phone out. It is stored only as a salted PBKDF2 hash in the owner's own Firestore document.
export const PIN_LEN = 4;
export const MAX_FAILS = 5;
export const LOCK_MS = 5 * 60 * 1000;
const ITER = 150000;

const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

export async function hashPin(pin, saltB64 = null, iter = ITER) {
  const salt = saltB64 ? unb64(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, key, 256);
  return { hash: b64(bits), salt: b64(salt), iter };
}

export async function verifyPin(pin, stored) {
  if (!stored?.hash) return false;
  const { hash } = await hashPin(pin, stored.salt, stored.iter || ITER);
  return hash === stored.hash;
}

// Wrong-try counter: after MAX_FAILS wrong PINs, wait LOCK_MS before trying again.
export const lockedFor = (state, now) => Math.max(0, (state?.until || 0) - now);
export function afterTry(state, ok, now) {
  if (ok) return { fails: 0, until: 0 };
  const fails = (state?.fails || 0) + 1;
  return fails >= MAX_FAILS ? { fails: 0, until: now + LOCK_MS } : { fails, until: 0 };
}
