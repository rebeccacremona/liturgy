// The page's sense of time: dates in Boston time, which night's Compline to show,
// the times of day. Nothing here reads the page, storage or the network, so
// tests/test-time.mjs can check every rule in Node.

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

// The button at the top: what to pray next. Each prayer it may suggest, in order, with the
// clock hours when it does: [from, until), wrapping past midnight for Compline. The page's
// own choices, not rubrics. Lauds from the 3 a.m. cutoff until noon; then, once Lauds is
// prayed, the Mass readings and the Rosary (the standard recording) until noon; Vespers from
// 5 p.m.; Compline from 7 p.m. until the cutoff. Vespers gives way to Compline at 9 p.m., so
// a late night goes straight to bed. Daytime Prayer and the Office of Readings are never
// suggested.
export const SUGGEST_HOURS = { lauds: [3, 12], mass: [3, 12], rosary: [3, 12], vespers: [17, 21], compline: [19, 3] };
export const AFTER_LAUDS = ["mass", "rosary"];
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

// The Little Hour for the time of day: Terce before noon, Sext until 3 p.m., then None.
export const littleHourAt = (hour) => hour < 12 ? "midmorning" : hour < 15 ? "midday" : "midafternoon";

// When nothing is suggested, a short menu to pick from instead, in this order: the Mass
// readings, the Rosary, the Little Hour for the time of day (until 5 p.m., when Vespers
// begins), as "daytime/<hour>", and last the Office of Readings. Each leaves once it is
// prayed (`prayed`, as above; the Little Hour also once Daytime Prayer is). None after
// Compline's hours begin (7 p.m.), when the day is closing: once Compline is prayed, nothing
// is offered until 3 a.m.
export const CHOICES = ["mass", "rosary", "readings"];
export function choices(now, prayed, laudsHasInvitatory = false) {
  if (suggestions(now, prayed, laudsHasInvitatory).length || within(now.hour, SUGGEST_HOURS.compline)) return [];
  const list = CHOICES.filter(id => !prayed(id));
  const hour = "daytime/" + littleHourAt(now.hour);
  if (now.hour < 17 && !prayed("daytime") && !prayed(hour))
    list.splice(list.indexOf("readings") < 0 ? list.length : list.indexOf("readings"), 0, hour);
  return list;
}

// Where night `cd`'s Le Barroux recording stands, when it isn't in the list:
// "waiting" (not due yet), "stale" (due, but the list was built before it), "missing".
export function barrouxStateAt(cd, now, built) {
  const after = (p) => p.iso > cd || (p.iso === cd && p.hour >= BARROUX_POSTED_HOUR);
  if (!after(now)) return "waiting";
  return after(built) ? "missing" : "stale";
}
