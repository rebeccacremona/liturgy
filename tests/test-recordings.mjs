// Which recordings the page offers and what it says when one is missing, checked
// with Node's built-in test runner (no packages).
// Run:  node --test tests/test-*.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../web/recordings.js";
import { SLOTS } from "../web/prayers.js";

const slot = (id) => SLOTS.find(s => s.id === id);
const OK = { divineoffice: "ok", singthehours: "ok", usccb: "ok", barroux: "ok", commuter: "ok" };
const TODAY = "2026-12-21";   // a Monday

test("a missing recording: source unavailable, not posted yet, or not found", () => {
  const lauds = slot("lauds");
  assert.equal(R.missingStatus(lauds, TODAY, { ...OK, singthehours: "error" }, TODAY).text, "Source unavailable right now");
  assert.equal(R.missingStatus(lauds, TODAY, OK, TODAY).text, "Not posted yet");
  assert.equal(R.missingStatus(lauds, "2026-12-25", OK, TODAY).kind, "pending");
  assert.equal(R.missingStatus(lauds, "2026-12-20", OK, TODAY).text, "Not found in the feed");
  assert.equal(R.missingStatus(lauds, "2026-12-20", OK, TODAY).kind, "missing");
});

test("Daily Commuter Rosary: weekends, an unavailable feed, not yet, or never posted", () => {
  const ok = { sourceOk: true, today: TODAY };
  assert.equal(R.commuterNote(TODAY, true, ok), null);
  assert.equal(R.commuterNote("2026-12-20", false, ok), "Daily Commuter Rosary posts on weekdays only.");
  assert.equal(R.commuterNote("2026-12-20", false, { ...ok, sourceOk: false }), "Daily Commuter Rosary posts on weekdays only.");
  assert.equal(R.commuterNote(TODAY, false, { ...ok, sourceOk: false }), "Daily Commuter Rosary is unavailable right now.");
  assert.equal(R.commuterNote(TODAY, false, ok), "Today’s Daily Commuter Rosary is not posted yet.");
  assert.equal(R.commuterNote("2026-12-22", false, ok), "This day’s Daily Commuter Rosary is not posted yet.",
    "a later day is not called today's");
  assert.equal(R.commuterNote("2026-12-18", false, ok), "No Daily Commuter Rosary was found for this date.");
});

test("choosing among a day's recordings: the default, the only one, or the menu's pick", () => {
  const a = { variant: "Vigil" }, b = { variant: "Day", default: true }, c = { variant: "Night" };
  assert.equal(R.chooseRecording([], null), null);
  assert.equal(R.chooseRecording([a], null), a);
  assert.equal(R.chooseRecording([a], "5"), a, "a single recording ignores a stale menu pick");
  assert.equal(R.chooseRecording([a, b, c], null), b);
  assert.equal(R.chooseRecording([a, c], null), null, "several and no default: none until one is picked");
  assert.equal(R.chooseRecording([a, b, c], "2"), c);
  assert.equal(R.chooseRecording([a, b, c], "0"), a);
  assert.equal(R.chooseRecording([a, b, c], "9"), b, "a pick from another day's list is ignored");
});

test("a Lauds that opens with the Invitatory marks it prayed too, and the rows say so", () => {
  const plain = { audio: "a" }, withInv = { audio: "b", invitatory: true };
  assert.deepEqual(R.prayedMark("2026-12-24", "lauds", withInv), { date: "2026-12-24", id: "lauds", also: ["invitatory"] });
  assert.deepEqual(R.prayedMark("2026-12-23", "lauds", plain), { date: "2026-12-23", id: "lauds" });
  assert.deepEqual(R.prayedMark("2026-12-24", "vespers", withInv), { date: "2026-12-24", id: "vespers" });
  assert.equal(R.laudsHasInvitatory({ lauds: [withInv] }, null), true);
  assert.equal(R.laudsHasInvitatory({ lauds: [plain] }, null), false);
  assert.equal(R.laudsHasInvitatory({}, null), false);
  assert.equal(R.laudsHasInvitatory(undefined, null), false);
  assert.equal(R.laudsHasInvitatory({ lauds: [plain, withInv] }, "1"), true, "the one picked from the menu");
});

test("the line under the title names the source, the variant, or nothing when the menu or placeholder does", () => {
  const mass = slot("mass"), one = { variant: "Vigil" };
  assert.deepEqual(R.recordingMeta(mass, [], null), []);
  assert.deepEqual(R.recordingMeta(mass, [one], one), ["Vigil"]);
  assert.deepEqual(R.recordingMeta(mass, [one, {}], one), []);
  assert.deepEqual(R.recordingMeta(mass, [one, {}], null), ["USCCB"]);
});

test("Le Barroux's stand-in is offered only once the night's recording is overdue", () => {
  const recent = { audio: "r.mp3", date: "2026-12-19" };
  for (const [state, offered] of [["waiting", false], ["stale", false], ["missing", true]])
    assert.equal(!!R.complineTracksFor(TODAY, { latin_recent: recent }, state).recent, offered, state);
  const t = R.complineTracksFor(TODAY, { latin: { audio: "l.mp3" }, latin_recent: recent }, "missing");
  assert.equal(t.recent, false, "never when that night's recording is there");
  assert.equal(t.latin.title, "Le Barroux · Compline in Latin · Monday, Dec 21");
  assert.equal(R.complineTracksFor(TODAY, { latin_recent: recent }, "missing").recent.date, "2026-12-19");
});

test("St. Helena's recordings: after Sing the Hours, before Divine Office", () => {
  const rec = { audio: "h.mp3" }, sth = [{ audio: "s.mp3" }], office = [{ audio: "d.mp3" }];
  assert.equal(R.stHelenaRec({ sthelena: { lauds: rec } }, "lauds"), rec);
  assert.equal(R.stHelenaRec({ sthelena: {} }, "lauds"), null);
  assert.equal(R.stHelenaRec({}, "lauds"), null, "a list built before St. Helena was added");
  assert.equal(R.stHelenaFirst(slot("readings")), true);
  assert.equal(R.stHelenaFirst(slot("lauds")), false);
  assert.equal(R.stHelenaFirst(slot("vespers")), false);
  // What the top plays: the first in that order with a recording.
  assert.equal(R.leadSource(slot("lauds"), { lauds: sth, sthelena: { lauds: rec } }), "own");
  assert.equal(R.leadSource(slot("lauds"), { lauds: [], sthelena: { lauds: rec } }), "sthelena", "Sing the Hours not posted");
  assert.equal(R.leadSource(slot("readings"), { readings: office, sthelena: { readings: rec } }), "sthelena");
  assert.equal(R.leadSource(slot("readings"), { readings: office, sthelena: {} }), "own");
  assert.equal(R.leadSource(slot("mass"), { mass: [] }), "own");
  const t = R.complineTracksFor(TODAY, { sthelena: rec }, "waiting");
  assert.equal(t.sthelena.title, "St. Helena Ministries · Night Prayer · Monday, Dec 21");
  assert.ok(!R.complineTracksFor(TODAY, {}, "waiting").sthelena);
});

test("the top button follows the remembered Compline choice when tonight has it", () => {
  const all = { latin: {}, recent: false, spoken: {}, sthelena: {} };
  assert.equal(R.shortcutChoice("sthelena", all), "sthelena");
  assert.equal(R.shortcutChoice("sthelena", { ...all, sthelena: null }), "sung");
  assert.equal(R.shortcutChoice("latin", all), "latin");
  assert.equal(R.shortcutChoice("latin", { latin: false, recent: {}, spoken: {} }), "recent");
  assert.equal(R.shortcutChoice("latin", { latin: false, recent: false, spoken: {} }), "sung");
  assert.equal(R.shortcutChoice("spoken", all), "spoken");
  assert.equal(R.shortcutChoice("spoken", { ...all, spoken: false }), "sung");
  assert.equal(R.shortcutChoice("sung", all), "sung");
  assert.equal(R.shortcutChoice(null, all), "sung");
});

test("Compline's notes: season unknown or Christmas, matched by weekday, no Divine Office", () => {
  const c = { season_known: true, season: "Advent", matched_by: "divineoffice", spoken: {} };
  assert.deepEqual(R.complineNotes(c), []);
  assert.match(R.complineNotes({ ...c, season_known: false, season: "Christmas" })[0], /^The season isn’t known/);
  assert.match(R.complineNotes({ ...c, season: "Christmas" })[0], /no Christmas set/);
  assert.match(R.complineNotes({ ...c, matched_by: "weekday" })[0], /picked by weekday only/);
  assert.deepEqual(R.complineNotes({ ...c, spoken: null }), ["Divine Office has not posted Night Prayer for this date."]);
  assert.equal(R.complineNotes({ season_known: false, matched_by: "weekday" }).length, 3);
});

test("Le Barroux's notes: unavailable, when to expect it, or missed (with any stand-in)", () => {
  const at = (o) => R.barrouxNotes(TODAY, {}, { sourceOk: true, barroux: "missing", today: TODAY, ...o });
  assert.deepEqual(R.barrouxNotes(TODAY, { latin: {} }, { sourceOk: false }), []);
  assert.deepEqual(at({ sourceOk: false }), ["Le Barroux’s Latin Compline is unavailable right now."]);
  assert.deepEqual(at({ barroux: "waiting" }), ["Le Barroux’s Latin Compline usually posts around 1:40 p.m. Boston time."]);
  assert.match(at({ barroux: "stale" })[0], /1:40 p\.m\. Boston time\. This list updates every three hours\.$/);
  assert.match(at({})[0], /^Tonight’s Le Barroux recording isn’t posted, and may not be; some nights are missed\.$/);
  assert.match(at({ today: "2026-12-22" })[0], /^No Le Barroux recording was found for this night\.$/);
  assert.match(at({ recentDate: "2026-12-19" })[0], /missed\. The December 19 recording is offered instead/);
});

test("antiphons after Compline: the season's then the Salve, or the Salve then the older custom", () => {
  assert.deepEqual(R.antiphonBlocks({ antiphon: "alma" }).map(b => b.key), ["alma", "salve"]);
  assert.equal(R.antiphonBlocks({ antiphon: "alma" })[0].heading, null);
  assert.equal(R.antiphonBlocks({ antiphon: "alma" })[1].heading, "Or, as Dominicans sing it every night");
  assert.deepEqual(R.antiphonBlocks({ antiphon: "salve" }), [{ key: "salve", heading: null }]);
  assert.deepEqual(R.antiphonBlocks({ antiphon: "salve", antiphon_older: "alma" }), [{ key: "salve", heading: null },
    { key: "alma", heading: "Or, by older custom until February 2" }]);
  assert.deepEqual(R.antiphonBlocks({ antiphon: "unknown" }).map(b => b.key), ["salve"]);
  assert.deepEqual(R.antiphonBlocks(undefined).map(b => b.key), ["salve"], "no Compline: the Salve alone");
});

test("the read-along text's publisher: USCCB for Mass, Divine Office for the Hours", () => {
  assert.equal(slot("mass").textAt, "USCCB");
  for (const id of ["invitatory", "readings", "lauds", "daytime", "vespers", "compline"])
    assert.equal(slot(id).textAt, "Divine Office", id);
});
