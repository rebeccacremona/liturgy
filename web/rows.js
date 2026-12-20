// The rows: one per prayer, each built from the same parts (see renderRow), with
// the choices you made last time listed first and the Prayed box that folds a row.
import { el, optLink, textButton, providerLink } from "./dom.js";
import { LATIN, KIND, HOURS, ANTIPHONS } from "./prayers.js";
import { page, bostonNow, complineDate, barrouxState } from "./state.js";
import { playButton } from "./player.js";
import { preferred, prefer, isPrayed, markPrayed, menuPick, pickFromMenu } from "./storage.js";
import { currentLittleHour, hourPassed } from "./time.js";
import { monthDay, shortDate, mins, dots } from "./words.js";
import { missingStatus, commuterNote, chooseRecording, recordingMeta, complineTracksFor,
  complineNotes, barrouxNotes, antiphonBlocks, offersAppleMusic } from "./recordings.js";

// Prayed Hours opened again by hand, this visit only: "<date>:<hour>".
const unfolded = new Set();

// The status where a recording should be (the rule is missingStatus in recordings.js).
function noRecording(slot, iso) {
  const s = missingStatus(slot, iso, page.data.sources, bostonNow().iso);
  return el("span", { class: "status " + s.kind }, s.text);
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
// One red button per prayer: the first choice (your usual one) is filled, the rest outlined.
const fillFirst = (nodes) => nodes.map((n, i) => (n.classList.toggle("primary", i === 0), n));

// Night `cd`'s Compline recordings, as things stand now (Le Barroux's stand-in once overdue).
export const complineTracks = (cd, c) => complineTracksFor(cd, c, barrouxState(cd));

// Facts that hold every night, kept out of the way until wanted.
function aboutCompline(apple) {
  return el("details", { class: "about" }, el("summary", {}, "About these recordings"),
    el("p", {}, "Le Barroux: the monks’ traditional Compline in Latin (Psalms 4, 91 and 134 nearly every night), recorded from the abbey’s livestream by an independent project, not by the abbey."),
    el("p", {}, "“Plays here” keeps going when the screen locks. YouTube stops unless you have YouTube Premium."),
    apple ? el("p", {}, "Apple Music plays the whole track only with a subscription.") : null);
}

// The antiphon's own heading: a small label, then its name (and season) in the serif.
function antiphonHead(key) {
  const a = ANTIPHONS[key];
  return el("div", { class: "antiphon-head" },
    el("p", { class: "kicker" }, "After Compline",
      a.when ? ["\u00a0· ", el("span", { class: "nowrap" }, a.when)] : null),
    el("p", { class: "aname", lang: "la" }, a.name));
}
function antiphonBlock(key, heading) {
  const a = ANTIPHONS[key];
  return [typeof heading === "string" ? el("p", { class: "subhead" }, heading) : heading,
    el("div", { class: "actions" }, preferredFirst("antiphon:" + key, a.options.map(([src, what, url]) =>
      remember("antiphon:" + key, url, optLink(url, src, what, `${src}: ${a.name}, ${what.replace(/ ↗$/, "")}`)))))];
}

// ---------- rows: each kind of prayer fills in the same parts ----------
// title (if not the slot's name); meta: the line under the title; actions: its buttons;
// notes: small print; after: anything further down (Compline's antiphons); text: read-along link.

function rosaryParts(slot, day, iso) {
  const r = day.rosary, m = `${r.mysteries} Mysteries`;
  const actions = [
    remember("rosary", "standard", playButton({ src: r.standard, title: `Rosary Army · ${m}`, artist: "Rosary Army" },
      null, { src: "Rosary Army", what: "Standard · plays here" })),
    remember("rosary", "scriptural", playButton({ src: r.scriptural, title: `Rosary Army · Scriptural · ${m}`, artist: "Rosary Army" },
      null, { src: "Rosary Army", what: "Scriptural · plays here" }))];
  if (r.commuter)
    actions.push(remember("rosary", "commuter", playButton({ src: r.commuter.audio, title: `Daily Commuter Rosary · ${shortDate(iso)}`,
      artist: "Daily Commuter Rosary" }, null, { src: "Daily Commuter Rosary",
      what: dots("Today’s episode", mins(r.commuter.duration), "plays here") })));
  const note = commuterNote(iso, !!r.commuter, { sourceOk: page.data.sources.commuter === "ok", today: bostonNow().iso });
  return { meta: [m], actions: fillFirst(preferredFirst("rosary", actions)), notes: note ? [note] : [] };
}

// Three Hours, each its own recording, with its text beside it.
// Today, the Hour for the time of day is filled in; the others are outlined. All of them play.
function daytimeParts(slot, day, iso) {
  const nowHour = currentLittleHour(iso, bostonNow());
  const recs = day.daytime || {}, texts = day.text || {}, actions = [], notes = [], missing = [];
  for (const [id, name, latin] of HOURS) {
    const rec = (recs[id] || [])[0], t = texts[id];
    const textBtn = t && textButton(t, `${name} Prayer`, slot.textAt);
    if (rec) actions.push(el("div", { class: "hour" },
      playButton({ src: rec.audio, title: `${name} Prayer · ${shortDate(iso)}`, artist: "Divine Office" }, null,
        { src: `${name} · ${latin}`, quiet: id !== nowHour, what: dots("Spoken", mins(rec.duration), "plays here") }),
      textBtn));
    else {
      missing.push(name);
      if (t) actions.push(el("div", { class: "hour" },
        optLink(t, `${name} · ${latin}`, `Text only · opens ${slot.textAt} ↗`, `Text of ${name} Prayer at ${slot.textAt}`)));
    }
  }
  if (!actions.length) actions.push(noRecording(slot, iso), providerLink(slot));
  else if (missing.length) notes.push(`Not in the feed yet: ${missing.join(", ")}.`);
  return { meta: [slot.source], actions, notes };
}

// Tonight's Compline (last night's, before 3 a.m.), then the Marian antiphon.
function complineParts(slot) {
  const cd = complineDate(), cday = page.data.days[cd] || {}, c = cday.compline, notes = [], after = [];
  let meta = [slot.source], actions = [];
  if (!c) {
    actions.push(el("span", { class: "status missing" }, "Not in this build"),
      optLink(page.data.compline_playlist, "Sing the Hours", "Choose a recording · opens YouTube ↗",
        "Choose Compline on Sing the Hours’ YouTube playlist"));
  } else {
    meta = [c.form_label];
    const t = complineTracks(cd, c);
    actions.push(remember("compline", "sung", optLink(c.url, "Sing the Hours", "Sung, English · opens YouTube ↗",
      `Sing the Hours: sung ${c.form_label} on YouTube`)));
    if (t.latin) actions.push(remember("compline", "latin", playButton(t.latin, null,
      { src: "Le Barroux", what: "Chanted, Latin · plays here" })));
    else if (t.recent) actions.push(remember("compline", "latin", playButton(t.recent, null,
      { src: "Le Barroux", what: `Latin · ${monthDay(t.recent.date)} recording · plays here` })));
    if (t.spoken) actions.push(remember("compline", "spoken", playButton(t.spoken, null,
      { src: "Divine Office", what: dots("Spoken, English", mins(c.spoken.duration), "plays here") })));
    actions = fillFirst(preferredFirst("compline", actions));
    notes.push(...complineNotes(c), ...barrouxNotes(cd, c, { sourceOk: page.data.sources.barroux === "ok",
      barroux: barrouxState(cd), today: bostonNow().iso, recentDate: t.recent && t.recent.date }));
  }
  // The Marian antiphons (which ones, and in what order: antiphonBlocks in recordings.js).
  const blocks = antiphonBlocks(c);
  for (const b of blocks) after.push(...antiphonBlock(b.key, b.heading ?? antiphonHead(b.key)));
  after.push(aboutCompline(offersAppleMusic(blocks)));
  return { title: cd === page.viewDate ? slot.name : `${slot.name} · ${shortDate(cd)} night`,
           meta, actions, notes, after, text: (cday.text || {}).compline };
}

// One recording a day, with a menu when there are several (Mass: Vigil, Night, Dawn, Day…).
function simpleParts(slot, day, iso) {
  const recs = day[slot.id] || [], actions = [], notes = [];
  const chosen = chooseRecording(recs, menuPick(slot.id, iso));   // the menu's pick, this visit only
  if (!recs.length) {
    actions.push(noRecording(slot, iso), providerLink(slot));
  } else {
    if (recs.length > 1) {
      actions.push(el("select", { "aria-label": `${slot.name} recording`,
        onchange: (e) => { pickFromMenu(slot.id, iso, e.target.value); page.render(); } },
        !chosen ? el("option", { value: "" }, "Choose a recording…") : null,
        recs.map((r, i) => el("option", { value: i, selected: r === chosen ? "" : null },
          dots(r.variant || "Main", mins(r.duration))))));
    }
    const text = (day.text || {})[slot.id];
    if (chosen)   // the recording, with its text beside it, as in Daytime Prayer
      actions.push(el("div", { class: "hour" },
        playButton({ src: chosen.audio, title: dots(slot.name, chosen.variant, shortDate(iso)), artist: slot.source },
          null, { src: slot.source, what: dots(KIND[slot.feed], mins(chosen.duration), "plays here") }),
        text && textButton(text, slot.name, slot.textAt)));
    else notes.push("Several recordings are listed for this date. Choose one.");
  }
  if (slot.id === "mass" && day.mass_note) notes.push(day.mass_note);
  // With a recording, its text is the button beside it; without, the usual link under the title.
  return { meta: recordingMeta(slot, recs, chosen), actions, notes,
           ...(chosen && { text: null }) };
}

const PARTS = { rosary: rosaryParts, daytime: daytimeParts, compline: complineParts };
export function renderRow(slot, day, iso) {
  const p = { title: slot.name, meta: [], actions: [], notes: [], after: [], text: (day.text || {})[slot.id],
              ...(PARTS[slot.id] || simpleParts)(slot, day, iso) };
  // Read-along text, on the publisher's site.
  const textLink = p.text && el("a", { href: p.text, target: "_blank", rel: "noopener",
    "aria-label": `Text of ${slot.name} at ${slot.textAt} (leaves this app)` }, "Text ↗");
  const meta = dots(...p.meta);
  const prayedOn = slot.id === "compline" ? complineDate() : iso, pkey = `${prayedOn}:${slot.id}`;
  // Today, an Hour whose time has gone by stays playable but steps back.
  const passed = hourPassed(slot.id, iso, bostonNow());
  const earlier = passed ? el("em", {}, "Earlier today") : null;
  const metaParts = [earlier, meta || null, textLink].filter(Boolean)
    .flatMap((x, i) => i ? [" · ", x] : [x]);
  const body = el("div", { class: "rowbody", id: `body-${slot.id}` },
    LATIN[slot.id] ? el("p", { class: "latin", lang: "la" }, LATIN[slot.id]) : null,
    metaParts.length ? el("p", { class: "meta" }, ...metaParts) : null,
    el("div", { class: "actions" }, p.actions),
    p.notes.map(n => el("p", { class: "note" }, n)), p.after);
  const h2 = el("h2", {});
  const li = el("li", { class: "row " + slot.id + (passed ? " passed" : ""), id: slot.id });
  // A prayed Hour folds to its title; the title opens it again (until the next redraw of the day).
  const toggle = el("button", { type: "button", class: "fold", "aria-controls": body.id, onclick: () => {
    if (unfolded.has(pkey)) unfolded.delete(pkey);
    else unfolded.add(pkey);
    fold(true);
  } }, p.title);
  const fold = (prayed) => {
    const open = !prayed || unfolded.has(pkey);
    li.classList.toggle("folded", !open);
    body.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    if (!h2.firstChild || prayed !== h2.contains(toggle)) h2.replaceChildren(prayed ? toggle : p.title);
  };
  const box = el("input", { type: "checkbox", onchange: (e) => {
    markPrayed(prayedOn, slot.id, e.target.checked);
    unfolded.delete(pkey); fold(e.target.checked);
  } });
  box.checked = isPrayed(prayedOn, slot.id);
  fold(box.checked);
  li.append(el("div", { class: "rowhead" }, h2,
      el("label", { class: "prayed", "aria-label": `Prayed: ${p.title}` }, box, "Prayed")), body);
  return li;
}
