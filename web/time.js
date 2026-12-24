// The page's sense of time: dates in Boston time, which night's Compline to show,
// the times of day, and when each Hour's time has passed. Nothing here reads the
// page, storage or the network, so tests/test-time.mjs can check every rule in Node.

export const TZ = "America/New_York";
export const BEDTIME_CUTOFF_HOUR = 3;     // before 3 a.m., Compline means last night's
export const NIGHT_HOURS = [20, 5];       // night colors from 8 p.m. to 5 a.m. (night.js repeats it)
// Le Barroux's Compline is posted right after the monks sing it, about 1:40 p.m.
// Boston time (checked over two weeks in December 2026). Past 2 p.m. it is late.
export const BARROUX_POSTED_HOUR = 14;

// A moment as Boston sees it: { iso: "2026-12-19", hour: 0–23 }.
export function bostonAt(when) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23"
  }).formatToParts(when).map(x => [x.type, x.value]));
  return { iso: `${p.year}-${p.month}-${p.day}`, hour: +p.hour };
}

// Calendar arithmetic on "YYYY-MM-DD" (noon UTC, so no daylight-saving edge).
export function addDays(iso, n) {
  const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const isWeekend = (iso) => new Date(iso + "T12:00:00Z").getUTCDay() % 6 === 0;

// The night whose Compline to show. Before 3 a.m. it is last night's, unless a date was chosen.
export function complineDateAt(now, viewDate, chosen) {
  return !chosen && now.hour < BEDTIME_CUTOFF_HOUR ? addDays(now.iso, -1) : viewDate;
}
export const isNight = (hour) => hour >= NIGHT_HOURS[0] || hour < NIGHT_HOURS[1];

// The Little Hour for the time of day, only when viewing today:
// Terce before noon, Sext until 3 p.m., then None.
export function currentLittleHour(iso, now) {
  if (iso !== now.iso) return null;
  return now.hour < 12 ? "midmorning" : now.hour < 15 ? "midday" : "midafternoon";
}

// Whether an Hour's customary time has passed, today only (Boston time). A general custom,
// not a rubric: Lauds by noon; the Little Hours by 5 p.m., when Vespers begins. Vespers keeps
// until the day ends and Compline until the 3 a.m. cutoff. The Invitatory is simply the day's
// first prayer, whenever that is; the Office of Readings, Mass readings and the Rosary have
// no set hour.
export const PASSED_AT = { lauds: 12, daytime: 17 };
export const hourPassed = (id, iso, now) =>
  iso === now.iso && Object.hasOwn(PASSED_AT, id) && now.hour >= PASSED_AT[id];

// The button at the top: what to pray next. Each prayer it may suggest, in order, with the
// clock hours when it does: [from, until), wrapping past midnight for Compline. The page's
// own choices, not rubrics. Lauds from the 3 a.m. cutoff until noon; then, once Lauds is
// prayed, the Office of Readings and the Mass readings until noon; Vespers from 5 p.m.;
// Compline from 7 p.m. until the cutoff. Vespers gives way to Compline at 9 p.m., so a late
// night goes straight to bed. Daytime Prayer and the Rosary are never suggested.
export const SUGGEST_HOURS = { lauds: [3, 12], readings: [3, 12], mass: [3, 12], vespers: [17, 21], compline: [19, 3] };
export const AFTER_LAUDS = ["readings", "mass"];
const within = (hour, [from, until]) => from < until ? hour >= from && hour < until : hour >= from || hour < until;

// What the button may suggest at `now`, best first: those open now that aren't marked Prayed
// (`prayed(id)`), in the order above. The Invitatory goes before them, until it is prayed,
// unless the first is Compline, which the Invitatory never opens. `laudsHasInvitatory`: the
// day's Lauds recording opens with the Invitatory, so it isn't offered on its own before
// Lauds, nor once Lauds is prayed. The page offers the first that has a recording; none (an
// empty list) hides the button.
export function suggestions(now, prayed, laudsHasInvitatory = false) {
  const open = Object.keys(SUGGEST_HOURS).filter(id => within(now.hour, SUGGEST_HOURS[id]) && !prayed(id)
    && (!AFTER_LAUDS.includes(id) || prayed("lauds")));
  const inLauds = laudsHasInvitatory && (open[0] === "lauds" || prayed("lauds"));
  if (open.length && open[0] !== "compline" && !prayed("invitatory") && !inLauds) open.unshift("invitatory");
  return open;
}

// Where night `cd`'s Le Barroux recording stands, when it isn't in the list:
// "waiting" (not due yet), "stale" (due, but the list was built before it), "missing".
export function barrouxStateAt(cd, now, built) {
  const after = (p) => p.iso > cd || (p.iso === cd && p.hour >= BARROUX_POSTED_HOUR);
  if (!after(now)) return "waiting";
  return after(built) ? "missing" : "stale";
}
