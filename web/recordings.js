// Which recordings each prayer offers, and what the page says when one is missing
// or late: the status where a recording should be, the Rosary and Le Barroux notes,
// the pick among several recordings, Compline's notes and its Marian antiphons, and
// which recording the evening shortcut opens. Nothing here reads the page, storage
// or the network (the caller passes in today, the feeds' status and any saved
// choice), so tests/test-recordings.mjs can check every rule in Node.
import { ANTIPHONS } from "./prayers.js";
import { isWeekend } from "./time.js";
import { monthDay, shortDate } from "./words.js";

// Where a prayer's recording should be, when there is none: its feed failed,
// it is today's or later (not posted yet), or an earlier day's that never came.
export function missingStatus(slot, iso, sources, today) {
  if (slot.feed && sources[slot.feed] !== "ok") return { kind: "error", text: "Source unavailable right now" };
  if (iso >= today) return { kind: "pending", text: "Not posted yet" };
  return { kind: "missing", text: "Not found in the feed" };
}

// Why there is no Daily Commuter Rosary for `iso`, or null when there is one.
export function commuterNote(iso, hasEpisode, { sourceOk, today }) {
  if (hasEpisode) return null;
  if (isWeekend(iso)) return "Daily Commuter Rosary posts on weekdays only.";
  if (!sourceOk) return "Daily Commuter Rosary is unavailable right now.";
  return iso >= today ? "Today’s Daily Commuter Rosary is not posted yet."
                      : "No Daily Commuter Rosary was found for this date.";
}

// Among a day’s recordings of one prayer (none: null): the one marked default, else the only one;
// with several, the one chosen from the menu this visit (`saved`, its index) wins.
// Null when there are several and none is picked yet.
export function chooseRecording(recs, saved) {
  let chosen = recs.find(r => r.default) || (recs.length === 1 ? recs[0] : null);
  if (recs.length > 1 && saved != null && recs[+saved]) chosen = recs[+saved];
  return chosen;
}
// The line under the title: the source when there's no recording (the button names it
// otherwise), and the variant ("Vespers I") unless the menu already names it.
export const recordingMeta = (slot, recs, chosen) =>
  !chosen ? [slot.source] : recs.length > 1 ? [] : [chosen.variant];

// Night `cd`'s Compline recordings that play in the page. `barroux` is barrouxState(cd)
// from time.js. Le Barroux's most recent night stands in only once `cd`'s is overdue.
export function complineTracksFor(cd, c, barroux) {
  return {
    latin: c.latin && { src: c.latin.audio, title: `Le Barroux · Compline in Latin · ${shortDate(cd)}`,
      artist: "Abbaye Sainte-Madeleine du Barroux" },
    recent: !c.latin && c.latin_recent && barroux === "missing" && { src: c.latin_recent.audio,
      title: `Le Barroux · Compline in Latin · ${shortDate(c.latin_recent.date)} recording`,
      artist: "Abbaye Sainte-Madeleine du Barroux", date: c.latin_recent.date },
    spoken: c.spoken && { src: c.spoken.audio, title: `Divine Office · Night Prayer · ${shortDate(cd)}`,
      artist: "Divine Office" },
  };
}

// What the evening shortcut opens: the remembered Compline choice (`pref`) when
// tonight has it ("latin", or Le Barroux's stand-in "recent"; "spoken"), else "sung".
export function shortcutChoice(pref, tracks) {
  if (pref === "latin" && tracks.latin) return "latin";
  if (pref === "latin" && tracks.recent) return "recent";
  if (pref === "spoken" && tracks.spoken) return "spoken";
  return "sung";
}

// Small print under Compline about the Sing the Hours video and Divine Office.
export function complineNotes(c) {
  const notes = [];
  if (!c.season_known)
    notes.push("The season isn’t known right now, so this is Sing the Hours’ year-round Compline.");
  else if (c.season === "Christmas")
    notes.push("Sing the Hours has no Christmas set of Compline videos, so this is the year-round one.");
  if (c.matched_by === "weekday")
    notes.push("Sing the Hours video picked by weekday only. On a feast or solemnity, check that this is the right night.");
  if (!c.spoken) notes.push("Divine Office has not posted spoken Night Prayer for this date.");
  return notes;
}

// What to say about Le Barroux for night `cd` (none when its recording is there).
// `barroux` is barrouxState(cd); `recentDate` is the stand-in's date, if one is offered.
export function barrouxNotes(cd, c, { sourceOk, barroux, today, recentDate }) {
  if (c.latin) return [];
  if (!sourceOk) return ["Le Barroux’s Latin Compline is unavailable right now."];
  const usual = "Le Barroux’s Latin Compline usually posts around 1:40 p.m. Boston time.";
  if (barroux === "waiting") return [usual];
  if (barroux === "stale") return [usual + " This list updates every three hours."];
  const gone = cd === today ? "Tonight’s Le Barroux recording isn’t posted, and may not be; some nights are missed."
                            : "No Le Barroux recording was found for this night.";
  return [recentDate ? `${gone} The ${monthDay(recentDate)} recording is offered instead: monastic Compline is nearly the same every night.` : gone];
}

// The Marian antiphons after Compline, in order: { key, heading }, where heading
// null means the antiphon's own heading. The season's antiphon first; Dominicans sing
// the Salve every night, so it is always offered. Where the Salve is the season's,
// the older custom's antiphon (the Alma until February 2) may follow it.
export function antiphonBlocks(c) {
  const ant = c && ANTIPHONS[c.antiphon] && c.antiphon !== "salve" ? c.antiphon : null;
  if (ant) return [{ key: ant, heading: null },
    { key: "salve", heading: "Or the Salve Regina, as Dominicans sing it every night" }];
  const blocks = [{ key: "salve", heading: null }];
  if (c && c.antiphon_older)
    blocks.push({ key: c.antiphon_older, heading: `Or, by older custom until February 2: ${ANTIPHONS[c.antiphon_older].name}` });
  return blocks;
}

// Whether any antiphon offered opens Apple Music (it plays whole tracks only with a subscription).
export const offersAppleMusic = (blocks) => blocks.some(b =>
  ANTIPHONS[b.key].options.some(([, , url]) => new URL(url).hostname === "music.apple.com"));
