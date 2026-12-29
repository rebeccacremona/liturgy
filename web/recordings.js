// Which recordings each prayer offers, and what the page says when one is missing
// or late: the status where a recording should be, the Rosary and Le Barroux notes,
// the pick among several recordings, Compline's notes and its Marian antiphons, and
// which Compline recording the button at the top opens. Nothing here reads the page, storage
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
  if (iso === today) return "Today’s Daily Commuter Rosary is not posted yet.";
  if (iso > today) return "This day’s Daily Commuter Rosary is not posted yet.";
  return "No Daily Commuter Rosary was found for this date.";
}

// Among a day's recordings of one prayer (none: null): the one marked default, else the only one;
// with several, the one chosen from the menu this visit (`saved`, its index) wins.
// Null when there are several and none is picked yet.
export function chooseRecording(recs, saved) {
  let chosen = recs.find(r => r.default) || (recs.length === 1 ? recs[0] : null);
  if (recs.length > 1 && saved != null && recs[+saved]) chosen = recs[+saved];
  return chosen;
}
// What a recording's Play button marks Prayed when it plays to its end: its own row, and the
// Invitatory too when it is a Lauds that opens with it (Sing the Hours, on some feasts).
export const prayedMark = (iso, id, rec) =>
  ({ date: iso, id, ...(id === "lauds" && rec && rec.invitatory ? { also: ["invitatory"] } : {}) });
// Whether day `day`'s Lauds (the one its row plays; `saved` is the menu's pick) opens with the Invitatory.
export const laudsHasInvitatory = (day, saved) =>
  !!(chooseRecording((day || {}).lauds || [], saved) || {}).invitatory;
// Small print saying so, under the Invitatory and under Lauds.
export const INVITATORY_IN_LAUDS = {
  invitatory: "This day’s Lauds from Sing the Hours opens with the Invitatory, so you can go straight to Lauds.",
  lauds: "This recording opens with the Invitatory (Psalm 95). Played to the end, it marks the Invitatory prayed too.",
};

// St. Helena Ministries records the Office of Readings, Lauds, Vespers and Compline, so
// those rows may have two or three publishers' recordings. They are listed in this order
// (the page's own choice): Sing the Hours, then St. Helena, then Divine Office.
export const ST_HELENA = "St. Helena Ministries";
export const SOURCE_ORDER = ["singthehours", "sthelena", "divineoffice"];
// St. Helena's recording of day `day`'s Hour `id`, or null.
export const stHelenaRec = (day, id) => ((day || {}).sthelena || {})[id] || null;
// Whether St. Helena's goes before the row's own publisher (Divine Office's rows) or after.
export const stHelenaFirst = (slot) => SOURCE_ORDER.indexOf(slot.feed) > SOURCE_ORDER.indexOf("sthelena");
// Which of them the button at the top plays for `slot`: the first in that order that has a
// recording that day. "sthelena", or "own" (the row's own publisher, as before).
export const leadSource = (slot, day) =>
  stHelenaRec(day, slot.id) && (stHelenaFirst(slot) || !((day || {})[slot.id] || []).length) ? "sthelena" : "own";

// The line under the title: the source while a menu waits for a choice (the button, or the
// placeholder when there is no recording, names it otherwise), and the variant ("Vespers I")
// unless the menu already names it.
export const recordingMeta = (slot, recs, chosen) =>
  !recs.length ? [] : !chosen ? [slot.source] : recs.length > 1 ? [] : [chosen.variant];

// Night `cd`'s Compline recordings that play in the page. `barroux` is where Le Barroux
// stands for that night (barrouxState in state.js): its most recent night stands in only
// once `cd`'s is overdue.
export function complineTracksFor(cd, compline, barroux) {
  const { latin, latin_recent: recent, spoken, sthelena } = compline;
  const barrouxArtist = "Abbaye Sainte-Madeleine du Barroux";
  return {
    sthelena: sthelena && { src: sthelena.audio, title: `${ST_HELENA} · Night Prayer · ${shortDate(cd)}`,
      artist: ST_HELENA },
    latin: latin && { src: latin.audio, title: `Le Barroux · Compline in Latin · ${shortDate(cd)}`,
      artist: barrouxArtist },
    recent: !latin && recent && barroux === "missing" && { src: recent.audio,
      title: `Le Barroux · Compline in Latin · ${shortDate(recent.date)} recording`,
      artist: barrouxArtist, date: recent.date },
    spoken: spoken && { src: spoken.audio, title: `Divine Office · Night Prayer · ${shortDate(cd)}`,
      artist: "Divine Office" },
  };
}

// What the button at the top opens for Compline: the remembered Compline choice (`pref`) when tonight
// has it, else "sung" (Sing the Hours on YouTube). "latin" opens Le Barroux, or its stand-in ("recent") once overdue.
// "sung" and "spoken" (Divine Office) are names the page no longer shows, since recordings
// mix the two; the keys stay so choices already saved on the phone still match.
export function shortcutChoice(pref, tracks) {
  if (pref === "latin" && tracks.latin) return "latin";
  if (pref === "latin" && tracks.recent) return "recent";
  if (pref === "spoken" && tracks.spoken) return "spoken";
  if (pref === "sthelena" && tracks.sthelena) return "sthelena";
  return "sung";
}

// Small print under Compline about the Sing the Hours video and Divine Office.
export function complineNotes(compline) {
  const notes = [];
  if (!compline.season_known)
    notes.push("The season isn’t known right now, so this is Sing the Hours’ year-round Compline.");
  else if (compline.season === "Christmas")
    notes.push("Sing the Hours has no Christmas set of Compline videos, so this is the year-round one.");
  if (compline.matched_by === "weekday")
    notes.push("Sing the Hours video picked by weekday only. On a feast or solemnity, check that this is the right night.");
  if (!compline.spoken) notes.push("Divine Office has not posted Night Prayer for this date.");
  return notes;
}

// What to say about Le Barroux for night `cd` (none when its recording is there).
// `barroux` is barrouxState(cd); `recentDate` is the stand-in's date, if one is offered.
export function barrouxNotes(cd, compline, { sourceOk, barroux, today, recentDate }) {
  if (compline.latin) return [];
  if (!sourceOk) return ["Le Barroux’s Latin Compline is unavailable right now."];
  const usual = "Le Barroux’s Latin Compline usually posts around 1:40 p.m. Boston time.";
  if (barroux === "waiting") return [usual];
  if (barroux === "stale") return [usual + " This list updates every three hours."];
  const gone = cd === today ? "Tonight’s Le Barroux recording isn’t posted, and may not be; some nights are missed."
                            : "No Le Barroux recording was found for this night.";
  return [recentDate ? `${gone} The ${monthDay(recentDate)} recording is offered instead: monastic Compline is nearly the same every night.` : gone];
}

// The Marian antiphons after Compline, in order, as { key, heading }: heading is a quiet
// line above the antiphon's name, or null for the night's own (After Compline · season).
// The season's antiphon comes first. Dominicans sing the Salve every night, so it is always
// offered. Where the Salve is the season's, the older custom's antiphon (the Alma until
// February 2) may follow it.
export function antiphonBlocks(compline) {
  const seasonal = compline && compline.antiphon;
  if (ANTIPHONS[seasonal] && seasonal !== "salve") return [{ key: seasonal, heading: null },
    { key: "salve", heading: "Or, as Dominicans sing it every night" }];
  const blocks = [{ key: "salve", heading: null }];
  const older = compline && compline.antiphon_older;
  if (older)
    blocks.push({ key: older, heading: "Or, by older custom until February 2" });
  return blocks;
}

