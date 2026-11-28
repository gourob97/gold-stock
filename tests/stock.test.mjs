import { test } from "node:test";
import assert from "node:assert/strict";
import { countUnit, bucket, catTotals, checkSale, checkAdd, deleteEffect, summarize, filterEntries } from "../stock.js";

const d = s => new Date(s);
const E = [
  { id: "a", type: "opening", item: "আংটি", cat: "22", pieces: 10, mg: 50000, at: d("2026-11-01T10:00") },
  { id: "b", type: "in", item: "চুড়ি", cat: "22", pieces: 2, mg: 11664, at: d("2026-11-28T10:45") },
  { id: "c", type: "out", item: "আংটি", cat: "22", pieces: 1, mg: 8000, price: 20000, at: d("2026-11-28T12:10") },
  { id: "e", type: "opening", item: "আংটি", cat: "21", pieces: 3, mg: 9000, at: d("2026-11-01T10:00") },
];

test("bucket = stock-in minus sales, per item and category", () => {
  assert.deepEqual(bucket(E, "22", "আংটি"), { cat: "22", item: "আংটি", pieces: 9, mg: 42000 });
  assert.deepEqual(bucket(E, "deshi", "আংটি"), { cat: "deshi", item: "আংটি", pieces: 0, mg: 0 });
});

test("category totals", () => {
  const t = catTotals(E);
  assert.deepEqual(t["22"], { pieces: 11, mg: 53664 });
  assert.deepEqual(t["21"], { pieces: 3, mg: 9000 });
  assert.deepEqual(t.deshi, { pieces: 0, mg: 0 });
});

test("a sale can't take more than the bucket has", () => {
  assert.equal(checkSale(E, { cat: "22", item: "আংটি", pieces: 1, mg: 8000 }), null);
  assert.equal(checkSale(E, { cat: "22", item: "আংটি", pieces: 10, mg: 8000 }), "স্টকে এত পিস নেই");
  assert.equal(checkSale(E, { cat: "22", item: "আংটি", pieces: 1, mg: 42001 }), "স্টকে এত ওজন নেই");
  assert.equal(checkSale(E, { cat: "deshi", item: "আংটি", pieces: 1, mg: 1 }), "এই জিনিস স্টকে নেই");
  assert.equal(checkSale(E, { cat: "22", item: "আংটি", pieces: 0, mg: 1 }), "কমপক্ষে ১ পিস দিন");
  assert.equal(checkSale(E, { cat: "22", item: "আংটি", pieces: 1, mg: 0 }), "ওজন দিন");
});

test("adding needs an item, pieces and weight", () => {
  assert.equal(checkAdd({ item: "চেইন", pieces: 1, mg: 1 }), null);
  assert.equal(checkAdd({ item: "", pieces: 1, mg: 1 }), "জিনিস বাছুন");
});

test("deleting a sale puts stock back; deleting stock-in can't go below zero", () => {
  const sale = deleteEffect(E, E[2]);
  assert.equal(sale.error, null);
  assert.deepEqual([sale.before.pieces, sale.after.pieces, sale.after.mg], [9, 10, 50000]);
  const opening = deleteEffect(E, E[0]);
  assert.ok(opening.error);
  assert.equal(deleteEffect(E, E[3]).error, null);
});

test("summary and filters", () => {
  const today = filterEntries(E, { from: d("2026-11-28T00:00"), to: d("2026-11-29T00:00") });
  assert.deepEqual(today.map(e => e.id), ["b", "c"]);
  assert.deepEqual(filterEntries(E, { type: "in" }).map(e => e.id), ["a", "b", "e"]);
  assert.deepEqual(filterEntries(E, { type: "out", cat: "22" }).map(e => e.id), ["c"]);
  assert.deepEqual(filterEntries(E, { item: "চুড়ি" }).map(e => e.id), ["b"]);
  const s = summarize(today);
  assert.deepEqual(s, { inPieces: 2, inMg: 11664, outPieces: 1, outMg: 8000, outPrice: 20000, priced: 1 });
});

test("earrings are counted in pairs", () => {
  assert.equal(countUnit("কানের দুল"), "জোড়া");
  assert.equal(countUnit("আংটি"), "পিস");
  const ear = [{ type: "in", item: "কানের দুল", cat: "22", pieces: 2, mg: 4000, at: new Date() }];
  assert.equal(checkSale(ear, { cat: "22", item: "কানের দুল", pieces: 3, mg: 1000 }), "স্টকে এত জোড়া নেই");
  assert.equal(checkAdd({ item: "কানের দুল", pieces: 0, mg: 1 }), "কমপক্ষে ১ জোড়া দিন");
});

test("a sale needs a category", () => {
  assert.equal(checkSale(E, { cat: null, item: "আংটি", pieces: 1, mg: 1 }), "ক্যাটাগরি বাছুন");
});
