// night.js (a plain script run before the first paint) repeats time.js's night rule.
// This checks the copy still matches, so the two can't drift apart unnoticed.
// Run:  node --test tests/test-*.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TZ, NIGHT_HOURS } from "../web/time.js";

const src = readFileSync(new URL("../web/night.js", import.meta.url), "utf8");

test("night.js uses time.js's time zone", () => {
  const zones = [...src.matchAll(/timeZone:\s*"([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(zones, [TZ]);
});

test("night.js uses time.js's night hours", () => {
  const m = /hour\s*>=\s*(\d+)\s*\|\|\s*hour\s*<\s*(\d+)/.exec(src);
  assert.ok(m, "night.js should test `hour >= N || hour < M`");
  assert.deepEqual([+m[1], +m[2]], NIGHT_HOURS);
});
