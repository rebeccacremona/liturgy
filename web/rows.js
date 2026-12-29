// The rows: one per prayer, each built from the same parts (see renderRow), with
// the choices you made last time listed first and the Prayed box that folds a row.
import { el, optLink, textButton, placeholder } from "./dom.js";
import { LATIN, HOURS, ANTIPHONS, SLOTS } from "./prayers.js";
import { page, bostonNow, complineDate, barrouxState } from "./state.js";
import { playButton } from "./player.js";
import { preferred, prefer, isPrayed, markPrayed, menuPick, pickFromMenu } from "./storage.js";
import { monthDay, shortDate, mins, dots } from "./words.js";
import { missingStatus, commuterNote, chooseRecording, recordingMeta, complineTracksFor,
  complineNotes, barrouxNotes, antiphonBlocks, prayedMark, laudsHasInvitatory, INVITATORY_IN_LAUDS,
  ST_HELENA, stHelenaRec, stHelenaFirst } from "./recordings.js";

// Prayed Hours opened again by hand, this visit only: "<date>:<prayer>".
const unfolded = new Set();

// A placeholder where a recording should be (the rule is missingStatus in recordings.js),
// with the text beside it, as a recording would have.
function noRecording(slot, iso, text) {
  return el("div", { class: "hour" },
    placeholder(slot, missingStatus(slot, iso, page.data.sources, bostonNow().iso)),
    text && textButton(text, slot.name, slot.textAt));
}

// Remembered choices: the option last used in a group is listed first next
// time. Saved on tap, applied at the next redraw, so nothing moves under a finger.
function remember(group, key, node) {
  node.dataset.pref = key;
  node.addEventListener("click", () => prefer(group, key));
  return node;
}
function preferredFirst(group, nodes) {
  const want = preferred(group);
  return [...nodes].sort((a, b) => (b.dataset.pref === want) - (a.dataset.pref === want));
}

// Night `cd`'s Compline recordings, as things stand now (Le Barroux's stand-in once overdue).
// Each ticks night `cd`'s Prayed box when it plays to its end.
export function complineTracks(cd, compline) {
  const tracks = complineTracksFor(cd, compline, barrouxState(cd));
  for (const k of Object.keys(tracks))
    if (tracks[k]) tracks[k] = { ...tracks[k], prayed: { date: cd, id: "compline" } };
  return tracks;
}

// An antiphon's heading: a line above, then its name in the serif. The line above is a small
// label (After Compline · season) for the night's own antiphon, or `heading` in quiet gray.
function antiphonHead(key, heading) {
  const a = ANTIPHONS[key];
  return el("div", { class: "antiphon-head" },
    heading ? el("p", { class: "note" }, heading)
      : el("p", { class: "kicker" }, "After Compline",
          a.when ? ["\u00a0· ", el("span", { class: "nowrap" }, a.when)] : null),
    el("p", { class: "aname", lang: "la" }, a.name));
}
// Its recordings, as a plain list: they come after Compline's own, so they are quieter than buttons.
// Each row: who sings it over the style and length, and the site it opens at the right.
function antiphonBlock(key, heading) {
  const a = ANTIPHONS[key];
  return [antiphonHead(key, heading),
    el("div", { class: "alist" }, preferredFirst("antiphon:" + key, a.options.map(({ source, style, at, url, duration }) =>
      remember("antiphon:" + key, url, el("a", { href: url, target: "_blank", rel: "noopener",
        "aria-label": `${source}: ${a.name}, ${dots(style, mins(duration))} · opens ${at} (leaves this app)` },
        el("span", { class: "src" }, source), el("span", { class: "what" }, dots(style, mins(duration))),
        el("span", { class: "at" }, at + " ↗"))))))];
}

// ---------- rows: each kind of prayer fills in the same parts ----------
// title (if not the slot's name); meta: the line under the title; actions: its buttons;
// notes: small print; after: anything further down (Compline's antiphons); text: read-along link.

// The day's Rosary recordings, your usual one first, as { key, track, opt } for playButton
// (the row, and the menu at the top when nothing is due, build their buttons from these).
export function rosaryChoices(day, iso) {
  const rosary = day.rosary;
  const mysteries = `${rosary.mysteries} Mysteries`;
  const prayed = { date: iso, id: "rosary" };
  const lengths = rosary.durations || {};
  const list = [
    { key: "standard", track: { src: rosary.standard, title: `Rosary Army · ${mysteries}`, artist: "Rosary Army", prayed },
      opt: { source: "Rosary Army", what: dots("Standard", mins(lengths.standard), "plays here") } },
    { key: "scriptural", track: { src: rosary.scriptural, title: `Rosary Army · Scriptural · ${mysteries}`, artist: "Rosary Army", prayed },
      opt: { source: "Rosary Army", what: dots("Scriptural", mins(lengths.scriptural), "plays here") } }];
  if (rosary.commuter) {
    const episode = iso === bostonNow().iso ? "Today’s episode" : "This day’s episode";
    list.push({ key: "commuter",
      track: { src: rosary.commuter.audio, title: `Daily Commuter Rosary · ${shortDate(iso)}`, artist: "Daily Commuter Rosary", prayed },
      opt: { source: "Daily Commuter Rosary", what: dots(episode, mins(rosary.commuter.duration), "plays here") } });
  }
  const want = preferred("rosary");
  return list.sort((a, b) => (b.key === want) - (a.key === want));
}

function rosaryParts(slot, day, iso) {
  const mysteries = `${day.rosary.mysteries} Mysteries`;
  const actions = rosaryChoices(day, iso).map(c => remember("rosary", c.key, playButton(c.track, c.opt)));
  const note = commuterNote(iso, !!day.rosary.commuter,
    { sourceOk: page.data.sources.commuter === "ok", today: bostonNow().iso });
  return { meta: [mysteries], actions, notes: note ? [note] : [] };
}

// One of Daytime Prayer's Hours (`id`: "midday"…), as { track, opt } for playButton, or null
// when it has no recording yet. Its row and the menu at the top build their buttons from it.
export function littleHourChoice(day, iso, id) {
  const rec = ((day.daytime || {})[id] || [])[0];
  if (!rec) return null;
  const [, name, latin] = HOURS.find(h => h[0] === id);
  const slot = SLOTS.find(s => s.id === "daytime");
  return { track: { src: rec.audio, title: `${name} Prayer · ${shortDate(iso)}`, artist: "Divine Office",
                    prayed: { date: iso, id: "daytime", part: id } },  // Prayed once all three are heard
           opt: { source: `${name} · ${latin}`, what: dots(slot.source, mins(rec.duration), "plays here") } };
}

// St. Helena's recording of the row's Hour (the Office of Readings, Lauds or Vespers), as
// { track, opt, rec } for playButton, or null when it has none that day. Its row and the
// buttons at the top build theirs from it.
export function stHelenaChoice(slot, day, iso) {
  const rec = stHelenaRec(day, slot.id);
  if (!rec) return null;
  return { rec, track: { src: rec.audio, title: dots(ST_HELENA, slot.name, rec.variant, shortDate(iso)), artist: ST_HELENA,
                         prayed: { date: iso, id: slot.id } },
           opt: { source: ST_HELENA, what: dots(rec.variant, mins(rec.duration), "plays here") } };
}

// Three Hours, each its own recording, with its text beside it.
function daytimeParts(slot, day, iso) {
  const texts = day.text || {};
  const actions = [], notes = [], missing = [];
  for (const [id, name, latin] of HOURS) {
    const choice = littleHourChoice(day, iso, id);
    const text = texts[id];
    const textBtn = text && textButton(text, `${name} Prayer`, slot.textAt);
    if (choice) actions.push(el("div", { class: "hour" }, playButton(choice.track, choice.opt), textBtn));
    else {
      missing.push(name);
      if (text) actions.push(el("div", { class: "hour" },
        optLink(text, `${name} · ${latin}`, `Text only · opens ${slot.textAt} ↗`, `Text of ${name} Prayer at ${slot.textAt}`)));
    }
  }
  if (!actions.length) actions.push(noRecording(slot, iso));
  else if (missing.length) notes.push(`Not in the feed yet: ${missing.join(", ")}.`);
  return { actions, notes };   // the publisher is named in each button, as in the other rows
}

// Tonight's Compline (last night's, before 3 a.m.), then the Marian antiphon.
function complineParts(slot) {
  const cd = complineDate();
  const night = page.data.days[cd] || {};   // the day whose evening this Compline closes
  const compline = night.compline;
  const notes = [], after = [];
  let meta = [slot.source], actions = [];
  if (!compline) {
    actions.push(el("span", { class: "status missing" }, "Not in this build"),
      optLink(page.data.compline_playlist, "Sing the Hours", "Choose a recording · opens YouTube ↗",
        "Choose Compline on Sing the Hours’ YouTube playlist"));
  } else {
    meta = [compline.form_label];
    const tracks = complineTracks(cd, compline);
    // Sing the Hours, St. Helena, Divine Office (SOURCE_ORDER in recordings.js), then Le Barroux's Latin.
    actions.push(remember("compline", "sung", optLink(compline.url, "Sing the Hours",
      dots("English", mins(compline.duration), "opens YouTube ↗"), `Sing the Hours: ${compline.form_label} on YouTube`)));
    if (tracks.sthelena) actions.push(remember("compline", "sthelena", playButton(tracks.sthelena,
      { source: ST_HELENA, what: dots("English", mins(compline.sthelena.duration), "plays here") })));
    if (tracks.spoken) actions.push(remember("compline", "spoken", playButton(tracks.spoken,
      { source: "Divine Office", what: dots("English", mins(compline.spoken.duration), "plays here") })));
    if (tracks.latin) actions.push(remember("compline", "latin", playButton(tracks.latin,
      { source: "Le Barroux", what: dots("Latin", mins(compline.latin.duration), "plays here") })));
    else if (tracks.recent) actions.push(remember("compline", "latin", playButton(tracks.recent,
      { source: "Le Barroux", what: dots("Latin", `${monthDay(tracks.recent.date)} recording`, mins(compline.latin_recent.duration), "plays here") })));
    actions = preferredFirst("compline", actions);
    notes.push(...complineNotes(compline), ...barrouxNotes(cd, compline, {
      sourceOk: page.data.sources.barroux === "ok", barroux: barrouxState(cd), today: bostonNow().iso,
      recentDate: tracks.recent && tracks.recent.date }));
  }
  // The Marian antiphons (which ones, and in what order: antiphonBlocks in recordings.js).
  const blocks = antiphonBlocks(compline);
  for (const b of blocks) after.push(...antiphonBlock(b.key, b.heading));
  return { title: cd === page.viewDate ? slot.name : `${slot.name} · ${shortDate(cd)} night`,
           meta, actions, notes, after, text: (night.text || {}).compline };
}

// One recording a day, with a menu when there are several (Mass: Vigil, Night, Dawn, Day…).
function simpleParts(slot, day, iso) {
  const recs = day[slot.id] || [];
  const text = (day.text || {})[slot.id];
  const actions = [], notes = [];
  const chosen = chooseRecording(recs, menuPick(iso, slot.id));   // the menu's pick, this visit only
  if (!recs.length) {
    actions.push(noRecording(slot, iso, text));
  } else {
    if (recs.length > 1) {
      actions.push(el("select", { "aria-label": `${slot.name} recording`,
        onchange: (e) => { pickFromMenu(iso, slot.id, e.target.value); page.render(); } },
        !chosen ? el("option", { value: "" }, "Choose a recording…") : null,
        recs.map((r, i) => el("option", { value: i, selected: r === chosen ? "" : null },
          dots(r.variant || "Main", mins(r.duration))))));
    }
    if (chosen)   // the recording, with its text beside it, as in Daytime Prayer
      actions.push(el("div", { class: "hour" },
        playButton({ src: chosen.audio, title: dots(slot.name, chosen.variant, shortDate(iso)), artist: slot.source,
                     prayed: prayedMark(iso, slot.id, chosen) },
          { source: slot.source, what: dots(mins(chosen.duration), "plays here") }),
        text && textButton(text, slot.name, slot.textAt)));
    else notes.push("Several recordings are listed for this date. Choose one.");
  }
  // St. Helena's recording of the same Hour, before Divine Office's or after Sing the Hours',
  // with the same text beside it: it reads from the same edition of the Liturgy of the Hours.
  const other = stHelenaChoice(slot, day, iso);
  if (other) actions[stHelenaFirst(slot) ? "unshift" : "push"](el("div", { class: "hour" },
    playButton(other.track, other.opt), text && textButton(text, slot.name, slot.textAt)));
  if (slot.id === "mass" && day.mass_note) notes.push(day.mass_note);
  if (slot.id === "lauds" && chosen && chosen.invitatory) notes.push(INVITATORY_IN_LAUDS.lauds);
  if (slot.id === "invitatory" && laudsHasInvitatory(day, menuPick(iso, "lauds")))
    notes.push(INVITATORY_IN_LAUDS.invitatory);
  // The text is the book beside the recording or its placeholder; while a menu waits, a link under the title.
  return { meta: recordingMeta(slot, recs, chosen), actions, notes, text: recs.length && !chosen ? text : null };
}

const PARTS = { rosary: rosaryParts, daytime: daytimeParts, compline: complineParts };
export function renderRow(slot, day, iso) {
  const parts = { title: slot.name, meta: [], actions: [], notes: [], after: [], text: (day.text || {})[slot.id],
                  ...(PARTS[slot.id] || simpleParts)(slot, day, iso) };
  // Read-along text, on the publisher's site.
  const textLink = parts.text && el("a", { href: parts.text, target: "_blank", rel: "noopener",
    "aria-label": `Text of ${slot.name} at ${slot.textAt} (leaves this app)` }, "Text ↗");
  const meta = dots(...parts.meta);
  const prayedOn = slot.id === "compline" ? complineDate() : iso;
  const foldKey = `${prayedOn}:${slot.id}`;   // its entry in `unfolded`
  const metaParts = [meta || null, textLink].filter(Boolean)
    .flatMap((x, i) => i ? [" · ", x] : [x]);
  const body = el("div", { class: "rowbody", id: `body-${slot.id}` },
    LATIN[slot.id] ? el("p", { class: "latin", lang: "la" }, LATIN[slot.id]) : null,
    metaParts.length ? el("p", { class: "meta" }, ...metaParts) : null,
    el("div", { class: "actions" }, parts.actions),
    parts.notes.map(n => el("p", { class: "note" }, n)), parts.after);
  const h2 = el("h2", {});
  const li = el("li", { class: "row " + slot.id, id: slot.id });
  // A prayed Hour folds to its title; the title opens it again, for the rest of this visit.
  const toggle = el("button", { type: "button", class: "fold", "aria-controls": body.id, onclick: () => {
    if (unfolded.has(foldKey)) unfolded.delete(foldKey);
    else unfolded.add(foldKey);
    fold(true);
  } }, parts.title);
  const fold = (prayed) => {
    const open = !prayed || unfolded.has(foldKey);
    li.classList.toggle("folded", !open);
    body.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    if (!h2.firstChild || prayed !== h2.contains(toggle)) h2.replaceChildren(prayed ? toggle : parts.title);
  };
  const box = el("input", { type: "checkbox", onchange: (e) => {
    markPrayed(prayedOn, slot.id, e.target.checked);
    unfolded.delete(foldKey);
    fold(e.target.checked);
    page.prayedChanged();   // the button at the top may now suggest the next prayer
  } });
  box.checked = isPrayed(prayedOn, slot.id);
  fold(box.checked);
  li.append(el("div", { class: "rowhead" }, h2,
      el("label", { class: "prayed", "aria-label": `Prayed: ${parts.title}` }, box, "Prayed")), body);
  return li;
}
