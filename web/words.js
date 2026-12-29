// Small wording helpers: dates in words, spelled-out ordinals, durations and
// " · "-joined parts. Nothing here reads the page, storage or the network, so
// tests/test-words.mjs can check them in Node.

const day = (iso, options) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", ...options });

export const ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth",
  "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth",
  "eighteenth", "nineteenth", "twentieth", "twenty-first", "twenty-second", "twenty-third",
  "twenty-fourth", "twenty-fifth", "twenty-sixth", "twenty-seventh", "twenty-eighth", "twenty-ninth",
  "thirtieth", "thirty-first"];

// "Saturday, the nineteenth of December", as a calendar or breviary says it.
// The year is added only when it isn't the current one.
export function longDate(iso, todayIso) {
  const year = iso.slice(0, 4) === todayIso.slice(0, 4) ? "" : `, ${iso.slice(0, 4)}`;
  return `${day(iso, { weekday: "long" })}, the ${ORDINALS[+iso.slice(8, 10) - 1]} of ${day(iso, { month: "long" })}${year}`;
}
export const monthDay = (iso) => day(iso, { month: "long", day: "numeric" });               // "December 18"
export const shortDate = (iso) => day(iso, { weekday: "long", month: "short", day: "numeric" }); // "Saturday, Dec 19"

// "3rd Week" -> "Third Week", as liturgical books print it.
export const spellOrdinals = (s) => s.replace(/\b(\d{1,2})(?:st|nd|rd|th)\b/g, (m, n) =>
  (ORDINALS[n - 1] || m).replace(/(^|-)([a-z])/g, (x, a, b) => a + b.toUpperCase()));

// "18:22" or "1:02:05" -> "18 min" / "62 min"; never "0 min".
export function mins(duration) {
  if (!duration) return null;
  const t = duration.split(":").map(Number).reduce((a, b) => a * 60 + b, 0);
  return `${Math.max(1, Math.round(t / 60))} min`;
}
// "English · 4 min · plays here", skipping empty parts.
export const dots = (...parts) => parts.filter(Boolean).join(" · ");
