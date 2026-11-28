import { test } from "node:test";
import assert from "node:assert/strict";
import { hashPin, verifyPin, afterTry, lockedFor, MAX_FAILS, LOCK_MS } from "../pin.js";
import { range, dayLabel, fmtTime, fmtWeekday } from "../dates.js";

test("PIN hash verifies the right PIN only", async () => {
  const s = await hashPin("4821", null, 1000);
  assert.equal(await verifyPin("4821", s), true);
  assert.equal(await verifyPin("4820", s), false);
  assert.equal(await verifyPin("4821", null), false);
  const again = await hashPin("4821", null, 1000);
  assert.notEqual(again.hash, s.hash); // fresh salt each time
});

test("wrong PINs lock for a while, a right one resets", () => {
  let st = { fails: 0, until: 0 };
  for (let i = 1; i < MAX_FAILS; i++) { st = afterTry(st, false, 1000); assert.equal(st.fails, i); }
  st = afterTry(st, false, 1000);
  assert.equal(lockedFor(st, 1000), LOCK_MS);
  assert.equal(lockedFor(st, 1000 + LOCK_MS), 0);
  assert.deepEqual(afterTry({ fails: 3, until: 0 }, true, 5), { fails: 0, until: 0 });
});

test("date ranges; the week starts on Saturday", () => {
  const sat = new Date(2026, 10, 28, 14, 0); // Saturday
  assert.deepEqual(range("week", sat)[0], new Date(2026, 10, 28));
  const fri = new Date(2026, 10, 27, 9, 0);
  assert.deepEqual(range("week", fri)[0], new Date(2026, 10, 21));
  assert.deepEqual(range("month", sat)[0], new Date(2026, 10, 1));
  assert.deepEqual(range("today", sat), [new Date(2026, 10, 28), new Date(2026, 10, 29)]);
});

test("Bangla date and time text", () => {
  const now = new Date(2026, 10, 28, 14, 0);
  assert.equal(dayLabel(new Date(2026, 10, 28, 9), now), "আজ · ২৮ নভেম্বর");
  assert.equal(dayLabel(new Date(2026, 10, 27, 9), now), "গতকাল · ২৭ নভেম্বর");
  assert.equal(dayLabel(new Date(2025, 0, 3), now), "৩ জানুয়ারি ২০২৫");
  assert.equal(fmtTime(new Date(2026, 10, 28, 12, 10)), "দুপুর ১২:১০");
  assert.equal(fmtTime(new Date(2026, 10, 28, 21, 5)), "রাত ৯:০৫");
  assert.equal(fmtWeekday(now), "শনিবার, ২৮ নভেম্বর");
});
