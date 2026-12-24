// What the page keeps on the phone (web/storage.js), checked against a stand-in for the
// browser's storage. Run:  node --test tests/test-*.mjs
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

// A minimal stand-in for localStorage / sessionStorage, installed before storage.js is used.
class FakeStorage {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
  clear() { this.m.clear(); }
}
for (const name of ["localStorage", "sessionStorage"])
  Object.defineProperty(globalThis, name, { value: new Proxy(new FakeStorage(), {
    // Object.keys(localStorage) lists the stored keys, as in a browser.
    ownKeys: (s) => [...s.m.keys()],
    getOwnPropertyDescriptor: (s, k) => s.m.has(k) ? { value: s.m.get(k), enumerable: true, configurable: true } : undefined,
  }), configurable: true });
const S = await import("../web/storage.js");
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });

test("only the four kinds of key the README lists are kept on the phone", () => {
  S.prefer("rosary", "scriptural");
  S.chooseTheme("night");
  S.markPrayed("2026-12-19", "lauds", true);
  S.savePlace("https://example.org/a.mp3", 75.9, "2026-12-19");
  assert.deepEqual(Object.keys(localStorage).sort(),
    ["pos:https://example.org/a.mp3", "prayed:2026-12-19:lauds", "pref:rosary", "theme"]);
});

test("Day or Night is remembered; Auto, or anything else, is forgotten", () => {
  assert.equal(S.themeChoice(), null);
  S.chooseTheme("day");
  assert.equal(S.themeChoice(), "day");
  S.chooseTheme("auto");
  assert.equal(S.themeChoice(), null);
  assert.deepEqual(Object.keys(localStorage), []);
  localStorage.setItem("theme", "sepia");
  assert.equal(S.themeChoice(), null);
});

test("a remembered choice is read back", () => {
  assert.equal(S.preferred("compline"), null);
  S.prefer("compline", "latin");
  assert.equal(S.preferred("compline"), "latin");
});

test("Prayed marks are set, cleared, and forgotten once their day leaves the page", () => {
  S.markPrayed("2026-12-16", "lauds", true);
  S.markPrayed("2026-12-17", "vespers", true);
  S.markPrayed("2026-12-19", "compline", true);
  S.markPrayed("2026-12-19", "compline", false);
  assert.equal(S.isPrayed("2026-12-19", "compline"), false);
  S.prefer("rosary", "standard");
  S.forgetPrayedBefore("2026-12-17");
  assert.equal(S.isPrayed("2026-12-16", "lauds"), false);
  assert.equal(S.isPrayed("2026-12-17", "vespers"), true);
  assert.equal(S.preferred("rosary"), "standard", "other keys are left alone");
});

test("a recording heard to its end ticks its row; Daytime Prayer waits for all three Hours", () => {
  const hours = ["midmorning", "midday", "midafternoon"];
  S.heard("2026-12-19", "lauds", undefined, hours);
  assert.equal(S.isPrayed("2026-12-19", "lauds"), true);
  S.heard("2026-12-19", "daytime", "midday", hours);
  S.heard("2026-12-19", "daytime", "midmorning", hours);
  assert.equal(S.isPrayed("2026-12-19", "daytime"), false);
  S.heard("2026-12-19", "daytime", "midafternoon", hours);
  assert.equal(S.isPrayed("2026-12-19", "daytime"), true);
  // Unticked by hand: it starts over, so one more Hour heard doesn't tick it again.
  S.markPrayed("2026-12-19", "daytime", false);
  S.heard("2026-12-19", "daytime", "midday", hours);
  assert.equal(S.isPrayed("2026-12-19", "daytime"), false);
  // The Hours heard are forgotten with their day, like any mark.
  S.forgetPrayedBefore("2026-12-20");
  assert.deepEqual(Object.keys(localStorage), []);
});

test("where you left off: whole seconds, forgotten at the end or after its date", () => {
  const a = "https://example.org/a.mp3", b = "https://example.org/b.mp3";
  assert.equal(S.savedPlace(a), 0);
  S.savePlace(a, 75.9, "2026-10-01");
  S.savePlace(b, 12, "2026-12-19");
  assert.equal(S.savedPlace(a), 75);
  S.forgetPlacesBefore("2026-10-20");
  assert.equal(S.savedPlace(a), 0);
  assert.equal(S.savedPlace(b), 12);
  S.forgetPlace(b);
  assert.equal(S.savedPlace(b), 0);
});

test("a damaged saved place reads as the start, and is forgotten", () => {
  localStorage.setItem("pos:https://example.org/x.mp3", "not json");
  assert.equal(S.savedPlace("https://example.org/x.mp3"), 0);
  S.forgetPlacesBefore("2026-01-01");
  assert.deepEqual(Object.keys(localStorage), []);
});

test("a menu's pick lasts this visit only (session storage)", () => {
  S.pickFromMenu("2026-12-25", "mass", "2");
  assert.equal(S.menuPick("2026-12-25", "mass"), "2");
  assert.equal(S.menuPick("2026-12-24", "mass"), null);
  assert.deepEqual(Object.keys(localStorage), []);
});
