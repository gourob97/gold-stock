import { test } from "node:test";
import assert from "node:assert/strict";
import { normEmail, validEmail, memberList, inviteList, inviteError, pendingInvite, lastMember, personName } from "../members.js";

const shop = {
  memberUids: ["u2", "u1"],
  members: { u1: { name: "রহিম", email: "rahim@gmail.com" }, u2: { name: "করিম", email: "Karim@gmail.com" } },
  invites: { "z@gmail.com": { byName: "রহিম" }, "a@gmail.com": {} }
};

test("normEmail / validEmail", () => {
  assert.equal(normEmail("  Foo@Gmail.COM "), "foo@gmail.com");
  assert.equal(normEmail(null), "");
  assert.ok(validEmail("a@b.co"));
  for (const bad of ["", "a", "a@b", "a b@c.d", "a@@b.c", "x".repeat(95) + "@b.com"]) assert.ok(!validEmail(bad), bad);
});

test("memberList puts you first", () => {
  const l = memberList(shop, "u2");
  assert.deepEqual(l.map(m => [m.uid, m.me]), [["u2", true], ["u1", false]]);
  assert.equal(memberList(null, "u1").length, 0);
  assert.equal(memberList({ memberUids: ["u9"] }, "u1")[0].name, "");
});

test("inviteList", () => {
  assert.deepEqual(inviteList(shop), [{ email: "a@gmail.com", byName: "" }, { email: "z@gmail.com", byName: "রহিম" }]);
  assert.deepEqual(inviteList({}), []);
});

test("inviteError", () => {
  assert.equal(inviteError(shop, ""), "Gmail ঠিকানা দিন");
  assert.equal(inviteError(shop, "nope"), "ঠিকানাটা ঠিক নেই");
  assert.equal(inviteError(shop, "karim@gmail.com"), "উনি আগেই এই দোকানে আছেন");
  assert.equal(inviteError(shop, "z@gmail.com"), "এই ঠিকানায় আগেই আমন্ত্রণ পাঠানো হয়েছে");
  assert.equal(inviteError(shop, "new@gmail.com"), null);
});

test("pendingInvite", () => {
  assert.equal(pendingInvite(null, "s1"), null);
  assert.equal(pendingInvite({ shopId: "s1" }, "s1"), null);
  assert.deepEqual(pendingInvite({ shopId: "s2" }, "s1"), { shopId: "s2" });
  assert.deepEqual(pendingInvite({ shopId: "s2" }, undefined), { shopId: "s2" });
});

test("lastMember / personName", () => {
  assert.ok(lastMember({ memberUids: ["u1"] }, "u1"));
  assert.ok(!lastMember(shop, "u1"));
  assert.equal(personName({ displayName: "", email: "a@b.c" }), "a@b.c");
  assert.equal(personName(null), "");
});

test("sortShops / nextShop", async () => {
  const { sortShops, nextShop } = await import("../members.js");
  const shops = [{ id: "c", shopName: "খ দোকান" }, { id: "a", shopName: "ক দোকান" }, { id: "b" }];
  assert.deepEqual(sortShops(shops).map(s => s.id), ["b", "a", "c"]);
  assert.equal(shops[0].id, "c"); // not changed in place
  assert.equal(nextShop(shops, "b").id, "a");
  assert.equal(nextShop([{ id: "x", shopName: "x" }], "x"), null);
  assert.equal(nextShop(null, "x"), null);
});

test("inviteMessage names the shop, the Gmail and the link", async () => {
  const { inviteMessage } = await import("../members.js");
  const m = inviteMessage({ shopName: "মা জুয়েলার্স", email: "k@gmail.com", url: "https://x.io/app/", byName: "রহিম" });
  assert.ok(m.startsWith("রহিম আপনাকে “মা জুয়েলার্স”"));
  assert.ok(m.includes("https://x.io/app/") && m.includes("k@gmail.com"));
  assert.ok(inviteMessage({ shopName: "x", email: "e", url: "u", byName: "" }).startsWith("আপনাকে"));
});
