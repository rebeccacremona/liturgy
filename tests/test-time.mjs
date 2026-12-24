// The page's sense of time, checked with Node's built-in test runner (no packages).
// Run:  node --test tests/test-*.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "../web/time.js";

const at = (utc) => T.bostonAt(new Date(utc));

test("Boston time: the date changes at Boston's midnight, not UTC's", () => {
  assert.deepEqual(at("2026-12-19T04:30:00Z"), { iso: "2026-12-18", hour: 23 });   // EST, UTC-5
  assert.deepEqual(at("2026-12-19T05:00:00Z"), { iso: "2026-12-19", hour: 0 });
  assert.deepEqual(at("2026-07-01T03:30:00Z"), { iso: "2026-06-30", hour: 23 });   // EDT, UTC-4
});

test("Boston time: across the spring daylight-saving change (8 March 2026)", () => {
  assert.deepEqual(at("2026-03-08T06:59:00Z"), { iso: "2026-03-08", hour: 1 });    // 1:59 a.m. EST
  assert.deepEqual(at("2026-03-08T07:00:00Z"), { iso: "2026-03-08", hour: 3 });    // 3:00 a.m. EDT
});

test("adding days crosses months, years and daylight-saving changes", () => {
  assert.equal(T.addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(T.addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(T.addDays("2026-03-07", 1), "2026-03-08");
  assert.equal(T.addDays("2026-11-01", 1), "2026-11-02");
});

test("weekends: Saturday and Sunday only", () => {
  assert.equal(T.isWeekend("2026-12-19"), true);    // Saturday
  assert.equal(T.isWeekend("2026-12-20"), true);    // Sunday
  assert.equal(T.isWeekend("2026-12-18"), false);   // Friday
});

test("before 3 a.m., Compline is last night's, unless a date was chosen", () => {
  const twoThirty = { iso: "2026-12-20", hour: 2 }, three = { iso: "2026-12-20", hour: 3 };
  assert.equal(T.complineDateAt(twoThirty, "2026-12-20", false), "2026-12-19");
  assert.equal(T.complineDateAt(twoThirty, "2026-12-25", true), "2026-12-25");
  assert.equal(T.complineDateAt(three, "2026-12-20", false), "2026-12-20");
});

test("night colors from 8 p.m. to 5 a.m.", () => {
  assert.deepEqual([19, 20, 4, 5].map(T.isNight), [false, true, true, false]);
});

test("the top button: the Invitatory first, then the Hour for the time of day", () => {
  const at = (hour, ...prayed) => T.suggestions({ iso: "2026-12-19", hour }, id => prayed.includes(id));
  assert.deepEqual(at(7), ["invitatory", "lauds"]);
  assert.deepEqual(at(7, "invitatory"), ["lauds"], "Matins and Mass wait for Lauds");
  assert.deepEqual(at(7, "invitatory", "lauds"), ["readings", "mass"]);
  assert.deepEqual(at(10, "invitatory", "lauds", "readings"), ["mass"]);
  assert.deepEqual(at(10, "invitatory", "lauds", "mass"), ["readings"]);
  assert.deepEqual(at(10, "invitatory", "lauds", "readings", "mass"), [], "nothing until Vespers");
  assert.deepEqual(at(12, "invitatory", "lauds"), [], "past noon, nothing until Vespers");
  assert.deepEqual(at(12), [], "Lauds unprayed by noon: nothing until Vespers");
  assert.deepEqual(at(18, "invitatory"), ["vespers"]);
  assert.deepEqual(at(19, "invitatory"), ["vespers", "compline"]);
  assert.deepEqual(at(20, "invitatory", "vespers"), ["compline"]);
  assert.deepEqual(at(21), ["compline"], "from 9 p.m., Compline; the Invitatory never opens it");
  assert.deepEqual(at(1), ["compline"], "before 3 a.m., last night's Compline");
  assert.deepEqual(at(1, "compline"), []);
  assert.deepEqual(at(3, "compline"), ["invitatory", "lauds"]);
});

test("the top button, when Lauds opens with the Invitatory: straight to Lauds", () => {
  const at = (hour, ...prayed) => T.suggestions({ iso: "2026-12-24", hour }, id => prayed.includes(id), true);
  assert.deepEqual(at(7), ["lauds"]);
  assert.deepEqual(at(7, "lauds"), ["readings", "mass"], "Lauds ticked by hand: its Invitatory was prayed with it");
  assert.deepEqual(at(18), ["invitatory", "vespers"], "Lauds not prayed: the Invitatory still opens the day's first Hour");
  assert.deepEqual(at(18, "lauds"), ["vespers"]);
});

test("the Little Hour for the time of day, only for today", () => {
  const now = (hour) => ({ iso: "2026-12-19", hour });
  assert.equal(T.currentLittleHour("2026-12-19", now(11)), "midmorning");
  assert.equal(T.currentLittleHour("2026-12-19", now(12)), "midday");
  assert.equal(T.currentLittleHour("2026-12-19", now(14)), "midday");
  assert.equal(T.currentLittleHour("2026-12-19", now(15)), "midafternoon");
  assert.equal(T.currentLittleHour("2026-12-20", now(11)), null);
});

test("Le Barroux: waiting before 2 p.m., then stale or missing by when the list was built", () => {
  const p = (iso, hour) => ({ iso, hour });
  assert.equal(T.barrouxStateAt("2026-12-19", p("2026-12-19", 13), p("2026-12-19", 13)), "waiting");
  assert.equal(T.barrouxStateAt("2026-12-19", p("2026-12-19", 14), p("2026-12-19", 13)), "stale");
  assert.equal(T.barrouxStateAt("2026-12-19", p("2026-12-19", 16), p("2026-12-19", 14)), "missing");
  assert.equal(T.barrouxStateAt("2026-12-19", p("2026-12-20", 1), p("2026-12-19", 22)), "missing");
});

test("hourPassed: only today, only Hours with a set time", () => {
  const at = (hour) => ({ iso: "2026-12-19", hour });
  assert.equal(T.hourPassed("lauds", "2026-12-19", at(11)), false);
  assert.equal(T.hourPassed("lauds", "2026-12-19", at(12)), true);
  assert.equal(T.hourPassed("daytime", "2026-12-19", at(16)), false);
  assert.equal(T.hourPassed("daytime", "2026-12-19", at(17)), true);
  for (const id of ["invitatory", "readings", "mass", "rosary", "vespers", "compline", "toString"])
    assert.equal(T.hourPassed(id, "2026-12-19", at(23)), false, id);
  assert.equal(T.hourPassed("lauds", "2026-12-18", at(23)), false, "another day is never 'passed'");
  assert.equal(T.hourPassed("lauds", "2026-12-20", at(23)), false);
});
