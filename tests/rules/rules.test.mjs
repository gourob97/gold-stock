// Firestore rules tests. Needs Java; run from this folder: npm install && npm test
import { test, before, after, beforeEach } from "node:test";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch, collection, getDocs, query, where, arrayUnion, arrayRemove, deleteField, FieldPath } from "firebase/firestore";

let env;
const A = { uid: "ua", email: "a@gmail.com" }, B = { uid: "ub", email: "b@gmail.com" }, C = { uid: "uc", email: "c@gmail.com" };
const as = p => env.authenticatedContext(p.uid, { email: p.email, email_verified: true }).firestore();
const entry = (by, extra = {}) => ({ type: "in", item: "চুড়ি", cat: "22", pieces: 1, mg: 1000, at: new Date(), byUid: by.uid, byName: "x", ...extra });
const shopData = () => ({ shopName: "দোকান", items: ["চুড়ি"], itemIcons: {}, setupDone: false, memberUids: [A.uid], members: { [A.uid]: { name: "A", email: A.email } }, invites: {} });

before(async () => {
  env = await initializeTestEnvironment({ projectId: "demo-gold-stock", firestore: { rules: readFileSync(new URL("../../firestore.rules", import.meta.url), "utf8") } });
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx => { await setDoc(doc(ctx.firestore(), "shops/s1"), shopData()); });
});

const invite = async (to) => {
  const db = as(A), b = writeBatch(db);
  b.set(doc(db, "invites", to.email), { shopId: "s1", shopName: "দোকান", byName: "A" });
  b.update(doc(db, "shops/s1"), new FieldPath("invites", to.email), { byName: "A" });
  await b.commit();
};
const join = (p) => {
  const db = as(p), b = writeBatch(db);
  b.update(doc(db, "shops/s1"), "memberUids", arrayUnion(p.uid), new FieldPath("members", p.uid), { name: "B", email: p.email }, new FieldPath("invites", p.email), deleteField());
  b.set(doc(db, "users", p.uid), { shopId: "s1" }, { merge: true });
  b.delete(doc(db, "invites", p.email));
  return b.commit();
};

test("own user doc only", async () => {
  await assertSucceeds(setDoc(doc(as(A), "users/ua"), { unitPref: "gram" }));
  await assertFails(getDoc(doc(as(B), "users/ua")));
});

test("create a shop with only yourself in it", async () => {
  const db = as(B);
  await assertSucceeds(setDoc(doc(db, "shops/s2"), { ...shopData(), memberUids: [B.uid], members: { [B.uid]: { name: "B" } } }));
  await assertFails(setDoc(doc(db, "shops/s3"), { ...shopData(), memberUids: [B.uid, C.uid], members: {} }));
  await assertFails(setDoc(doc(db, "shops/s4"), shopData()));
});

test("outsiders can't see or touch a shop", async () => {
  await assertFails(getDoc(doc(as(B), "shops/s1")));
  await assertFails(updateDoc(doc(as(B), "shops/s1"), { shopName: "x" }));
  await assertFails(updateDoc(doc(as(B), "shops/s1"), { memberUids: arrayUnion(B.uid) }));
  await assertFails(getDocs(collection(as(B), "shops/s1/entries")));
  await assertFails(setDoc(doc(as(B), "shops/s1/entries/e1"), entry(B)));
});

test("member reads, changes, adds and deletes entries", async () => {
  const db = as(A);
  await assertSucceeds(getDoc(doc(db, "shops/s1")));
  await assertSucceeds(updateDoc(doc(db, "shops/s1"), { shopName: "নতুন" }));
  await assertSucceeds(setDoc(doc(db, "shops/s1/entries/e1"), entry(A)));
  await assertSucceeds(getDocs(collection(db, "shops/s1/entries")));
  await assertSucceeds(deleteDoc(doc(db, "shops/s1/entries/e1")));
});

test("entries must name who made them, with the old field checks", async () => {
  const db = as(A);
  await assertFails(setDoc(doc(db, "shops/s1/entries/e1"), entry(B)));
  const { byUid, ...noBy } = entry(A);
  await assertFails(setDoc(doc(db, "shops/s1/entries/e2"), noBy));
  await assertFails(setDoc(doc(db, "shops/s1/entries/e3"), entry(A, { type: "out" })));
  await assertSucceeds(setDoc(doc(db, "shops/s1/entries/e4"), entry(A, { type: "out", price: 5000 })));
  await assertFails(setDoc(doc(db, "shops/s1/entries/e5"), entry(A, { mg: 0 })));
});

test("400 opening entries in one batch", async () => {
  const db = as(A), b = writeBatch(db);
  for (let i = 0; i < 400; i++) b.set(doc(db, `shops/s1/entries/o${i}`), entry(A, { type: "opening" }));
  await assertSucceeds(b.commit());
});

test("invite, then join", async () => {
  await assertSucceeds(invite(B));
  await assertSucceeds(getDoc(doc(as(B), "invites", B.email)));
  await assertFails(getDoc(doc(as(C), "invites", B.email)));
  await assertSucceeds(join(B));
  await assertSucceeds(getDoc(doc(as(B), "shops/s1")));
  await assertSucceeds(setDoc(doc(as(B), "shops/s1/entries/e1"), entry(B)));
  // a new member can invite too
  await assertSucceeds(invite(C));
});

test("can't join without an invite, or for someone else", async () => {
  await assertFails(join(B));
  await invite(B);
  const db = as(B);
  await assertFails(updateDoc(doc(db, "shops/s1"), { memberUids: arrayUnion(B.uid, C.uid) }));
  await assertFails(updateDoc(doc(db, "shops/s1"), { memberUids: arrayUnion(B.uid), shopName: "হ্যাক" }));
  await assertFails(updateDoc(doc(db, "shops/s1"), { memberUids: arrayRemove(A.uid) }));
  await assertFails(getDoc(doc(db, "shops/s1")));
  await assertFails(join(C));
});

test("unverified email can't use an invite", async () => {
  await invite(B);
  const db = env.authenticatedContext(B.uid, { email: B.email, email_verified: false }).firestore();
  await assertFails(getDoc(doc(db, "invites", B.email)));
  await assertFails(updateDoc(doc(db, "shops/s1"), "memberUids", arrayUnion(B.uid)));
});

test("decline removes only your own invite", async () => {
  await invite(B); await invite(C);
  const db = as(B);
  await assertFails(updateDoc(doc(db, "shops/s1"), new FieldPath("invites", C.email), deleteField()));
  await assertSucceeds(updateDoc(doc(db, "shops/s1"), new FieldPath("invites", B.email), deleteField()));
  await assertSucceeds(deleteDoc(doc(db, "invites", B.email)));
  await assertFails(deleteDoc(doc(db, "invites", C.email)));
});

test("invites: only members of that shop write them, address must look like an email", async () => {
  await assertFails(setDoc(doc(as(B), "invites", C.email), { shopId: "s1" }));
  await assertFails(setDoc(doc(as(A), "invites", "not-an-email"), { shopId: "s1" }));
  await assertFails(setDoc(doc(as(A), "invites", "Big@Gmail.com"), { shopId: "s1" }));
  await assertSucceeds(setDoc(doc(as(A), "invites", C.email), { shopId: "s1" }));
  await assertSucceeds(getDoc(doc(as(A), "invites", C.email)));
  await assertSucceeds(deleteDoc(doc(as(A), "invites", C.email)));
});

test("a removed member loses access", async () => {
  await invite(B); await join(B);
  await assertSucceeds(updateDoc(doc(as(A), "shops/s1"), "memberUids", arrayRemove(B.uid), new FieldPath("members", B.uid), deleteField()));
  await assertFails(getDoc(doc(as(B), "shops/s1")));
  await assertFails(getDocs(collection(as(B), "shops/s1/entries")));
});

test("list the shops you belong to, and only yours", async () => {
  await invite(B); await join(B);
  await setDoc(doc(as(B), "shops/s2"), { ...shopData(), memberUids: [B.uid], members: { [B.uid]: { name: "B" } } });
  const mine = await assertSucceeds(getDocs(query(collection(as(B), "shops"), where("memberUids", "array-contains", B.uid))));
  if (mine.docs.map(d => d.id).sort().join() !== "s1,s2") throw new Error("expected s1,s2 got " + mine.docs.map(d => d.id));
  await assertFails(getDocs(query(collection(as(C), "shops"), where("memberUids", "array-contains", B.uid))));
  await assertFails(getDocs(collection(as(B), "shops")));
});
