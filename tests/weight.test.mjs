import { test } from "node:test";
import assert from "node:assert/strict";
import { partsToMg, mgToParts, fmtVori, fmtGram, gramsToMg, cleanNum, num, toBn, toEn, fmtTaka, fmtWeight } from "../weight.js";

test("one ভরি is 11.664 g", () => {
  assert.equal(partsToMg({ vori: 1 }), 11664);
  assert.deepEqual(mgToParts(11664), { neg: false, vori: 1, ana: 0, rati: 0, point: 0 });
});

test("parts round-trip through milligrams", () => {
  const p = { vori: 3, ana: 9, rati: 3, point: 7 };
  assert.deepEqual(mgToParts(partsToMg(p)), { neg: false, ...p });
});

test("16 আনা, 6 রতি, 10 পয়েন্ট", () => {
  assert.equal(partsToMg({ ana: 16 }), partsToMg({ vori: 1 }));
  assert.equal(partsToMg({ rati: 6 }), partsToMg({ ana: 1 }));
  assert.equal(partsToMg({ point: 10 }), partsToMg({ rati: 1 }));
});

test("formats ভরি text and grams", () => {
  assert.equal(fmtVori(142880), "১২ ভরি ৪ আনা");
  assert.equal(fmtVori(8000), "১০ আনা ৫ রতি");
  assert.equal(fmtVori(8000, { points: true }), "১০ আনা ৫ রতি ৮ পয়েন্ট");
  assert.equal(fmtVori(0), "০");
  assert.equal(fmtVori(30), "২ পয়েন্ট");
  assert.equal(fmtVori(-11664), "−১ ভরি");
  assert.equal(fmtGram(8000), "৮.০০ গ্রাম");
  assert.equal(fmtGram(-500, "g"), "−০.৫০ g");
  assert.deepEqual(fmtWeight(11664, "gram"), ["১১.৬৬ গ্রাম", "১ ভরি"]);
});

test("typed numbers: Bangla digits, junk, decimals", () => {
  assert.equal(toEn("১২.৫"), "12.5");
  assert.equal(toBn(2026), "২০২৬");
  assert.equal(cleanNum("১২a৩"), "123");
  assert.equal(cleanNum("8.005", 3), "8.005");
  assert.equal(cleanNum("8.0.5", 2), "8.05");
  assert.equal(cleanNum("1.5"), "15");
  assert.equal(num("৮.৫", 3), 8.5);
  assert.equal(num(""), 0);
  assert.equal(gramsToMg(8.005), 8005);
});

test("taka uses Indian grouping and Bangla digits", () => {
  assert.equal(fmtTaka(120000), "৳ ১,২০,০০০");
  assert.equal(fmtTaka(999.6), "৳ ১,০০০");
});
