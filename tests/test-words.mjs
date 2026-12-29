// The page's wording helpers, checked with Node's built-in test runner (no packages).
// Run:  node --test tests/test-*.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import * as W from "../web/words.js";

test("the date in words, with the year only when it isn't this year", () => {
  assert.equal(W.longDate("2026-12-19", "2026-12-19"), "Saturday, the nineteenth of December");
  assert.equal(W.longDate("2027-01-01", "2026-12-19"), "Friday, the first of January, 2027");
  assert.equal(W.longDate("2026-12-31", "2026-12-19"), "Thursday, the thirty-first of December");
  assert.equal(W.monthDay("2026-12-18"), "December 18");
});

test("ordinals are spelled out, as liturgical books print them", () => {
  assert.equal(W.spellOrdinals("Saturday of the 3rd Week of Advent"), "Saturday of the Third Week of Advent");
  assert.equal(W.spellOrdinals("2nd Sunday of Easter"), "Second Sunday of Easter");
  assert.equal(W.spellOrdinals("Monday of the 25th Week in Ordinary Time"),
    "Monday of the Twenty-Fifth Week in Ordinary Time");
  assert.equal(W.spellOrdinals("Psalm 95"), "Psalm 95");   // plain numbers are left alone
});

test("durations in whole minutes, never zero", () => {
  assert.equal(W.mins("18:22"), "18 min");
  assert.equal(W.mins("1:02:05"), "62 min");
  assert.equal(W.mins("0:10"), "1 min");
  assert.equal(W.mins(null), null);
  assert.equal(W.dots("English", null, "4 min", "", "plays here"), "English · 4 min · plays here");
});
