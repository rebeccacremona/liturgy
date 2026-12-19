// The page's rules, checked with Node's built-in test runner (no packages).
// Run:  node --test tests/test-logic.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import * as L from "../web/logic.js";

const at = (utc) => L.bostonAt(new Date(utc));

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
  assert.equal(L.addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(L.addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(L.addDays("2026-03-07", 1), "2026-03-08");
  assert.equal(L.addDays("2026-11-01", 1), "2026-11-02");
});

test("the date in words, with the year only when it isn't this year", () => {
  assert.equal(L.longDate("2026-12-19", "2026-12-19"), "Saturday, the nineteenth of December");
  assert.equal(L.longDate("2027-01-01", "2026-12-19"), "Friday, the first of January, 2027");
  assert.equal(L.longDate("2026-12-31", "2026-12-19"), "Thursday, the thirty-first of December");
  assert.equal(L.monthDay("2026-12-18"), "December 18");
});

test("weekends: Saturday and Sunday only", () => {
  assert.equal(L.isWeekend("2026-12-19"), true);    // Saturday
  assert.equal(L.isWeekend("2026-12-20"), true);    // Sunday
  assert.equal(L.isWeekend("2026-12-18"), false);   // Friday
});

test("ordinals are spelled out, as liturgical books print them", () => {
  assert.equal(L.spellOrdinals("Saturday of the 3rd Week of Advent"), "Saturday of the Third Week of Advent");
  assert.equal(L.spellOrdinals("2nd Sunday of Easter"), "Second Sunday of Easter");
  assert.equal(L.spellOrdinals("Monday of the 25th Week in Ordinary Time"),
    "Monday of the Twenty-Fifth Week in Ordinary Time");
  assert.equal(L.spellOrdinals("Psalm 95"), "Psalm 95");   // plain numbers are left alone
});

test("durations in whole minutes, never zero", () => {
  assert.equal(L.mins("18:22"), "18 min");
  assert.equal(L.mins("1:02:05"), "62 min");
  assert.equal(L.mins("0:10"), "1 min");
  assert.equal(L.mins(null), null);
  assert.equal(L.dots("Spoken", null, "4 min", "", "plays here"), "Spoken · 4 min · plays here");
});

test("before 3 a.m., Compline is last night's, unless a date was chosen", () => {
  const twoThirty = { iso: "2026-12-20", hour: 2 }, three = { iso: "2026-12-20", hour: 3 };
  assert.equal(L.complineDate(twoThirty, "2026-12-20", false), "2026-12-19");
  assert.equal(L.complineDate(twoThirty, "2026-12-25", true), "2026-12-25");
  assert.equal(L.complineDate(three, "2026-12-20", false), "2026-12-20");
});

test("night colors from 8 p.m. to 5 a.m.; the Compline shortcut from 7 p.m. to 3 a.m.", () => {
  assert.deepEqual([19, 20, 4, 5].map(L.isNight), [false, true, true, false]);
  assert.deepEqual([18, 19, 2, 3].map(L.isEvening), [false, true, true, false]);
});

test("the Little Hour for the time of day, only for today", () => {
  const now = (hour) => ({ iso: "2026-12-19", hour });
  assert.equal(L.currentLittleHour("2026-12-19", now(11)), "midmorning");
  assert.equal(L.currentLittleHour("2026-12-19", now(12)), "midday");
  assert.equal(L.currentLittleHour("2026-12-19", now(14)), "midday");
  assert.equal(L.currentLittleHour("2026-12-19", now(15)), "midafternoon");
  assert.equal(L.currentLittleHour("2026-12-20", now(11)), null);
});

test("Le Barroux: waiting before 2 p.m., then stale or missing by when the list was built", () => {
  const p = (iso, hour) => ({ iso, hour });
  assert.equal(L.barrouxState("2026-12-19", p("2026-12-19", 13), p("2026-12-19", 13)), "waiting");
  assert.equal(L.barrouxState("2026-12-19", p("2026-12-19", 14), p("2026-12-19", 13)), "stale");
  assert.equal(L.barrouxState("2026-12-19", p("2026-12-19", 16), p("2026-12-19", 14)), "missing");
  assert.equal(L.barrouxState("2026-12-19", p("2026-12-20", 1), p("2026-12-19", 22)), "missing");
});

test("hourPassed: only today, only Hours with a set time", () => {
  const at = (hour) => ({ iso: "2026-12-19", hour });
  assert.equal(L.hourPassed("lauds", "2026-12-19", at(11)), false);
  assert.equal(L.hourPassed("lauds", "2026-12-19", at(12)), true);
  assert.equal(L.hourPassed("invitatory", "2026-12-19", at(12)), true);
  assert.equal(L.hourPassed("daytime", "2026-12-19", at(16)), false);
  assert.equal(L.hourPassed("daytime", "2026-12-19", at(17)), true);
  for (const id of ["readings", "mass", "rosary", "vespers", "compline", "toString"])
    assert.equal(L.hourPassed(id, "2026-12-19", at(23)), false, id);
  assert.equal(L.hourPassed("lauds", "2026-12-18", at(23)), false, "another day is never 'passed'");
  assert.equal(L.hourPassed("lauds", "2026-12-20", at(23)), false);
});
