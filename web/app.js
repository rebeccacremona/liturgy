// Today's Prayers: draws the page from data.json and plays one recording at a time.
// This file holds the page itself (header, rows, footer), moving between days, and
// start-up. The rest is in:
//   rows.js        builds each prayer's row
//   player.js      the player, and where you left off in each recording
//   prayers.js     the prayers in order, their Latin titles and the antiphons' recordings
//   seasons.js     each season's versicle and the liturgical colors
//   time.js        Boston time, the Compline night, the times of day, what to pray next (tested)
//   recordings.js  which recordings to offer, and what to say when one is missing (tested)
//   words.js       the date and durations in words (tested)
//   state.js       what the page is showing, shared with the row builders
//   storage.js     everything kept on the phone (see README, Privacy)
//   dom.js         small helpers for building the page's elements
//   night.js       night colors before the first paint (a plain script, run from <head>)
import { $, el, vr, optLink } from "./dom.js";
import { SLOTS } from "./prayers.js";
import { SEASON_VERSE, OPENING_VERSICLE, LIT_COLORS } from "./seasons.js";
import { page, bostonNow, complineDate } from "./state.js";
import { playButton, trackOf } from "./player.js";
import { renderRow, complineTracks, rosaryChoices, littleHourChoice, stHelenaChoice } from "./rows.js";
import { preferred, isPrayed, menuPick, forgetPrayedBefore, themeChoice, chooseTheme } from "./storage.js";
import { shortcutChoice, chooseRecording, prayedMark, laudsHasInvitatory, leadSource, ST_HELENA } from "./recordings.js";
import { TZ, BARROUX_POSTED_HOUR, addDays, isNight, suggestions, choices } from "./time.js";
import { longDate, monthDay, shortDate, spellOrdinals, mins, dots } from "./words.js";

// Past this age, in hours, the page warns that recent recordings may be missing.
const STALE_HOURS = 12;
// A page left open fetches data.json again this often while it's visible.
const REFETCH_MS = 30 * 60000;
// The source, linked from the footer's version (and, in index.html, its credits).
const REPO = "https://github.com/rebeccacremona/liturgy";

let lastText = null;   // data.json as last fetched, to tell whether a refetch changed it
let lastLoad = 0;      // when data.json was last fetched
let lastKey = null;    // viewKey() when the page was last drawn

// How old data.json is, in hours.
const dataAgeHours = () => (Date.now() - new Date(page.data.built).getTime()) / 36e5;

// Everything time-dependent the page shows, as one string: when it changes, the page
// needs drawing again. The minute timer compares it with lastKey.
function viewKey() {
  const n = bostonNow(), ageH = dataAgeHours();
  return [
    n.iso,
    complineDate(),
    isNight(n.hour),
    suggestedId(n),
    n.hour >= BARROUX_POSTED_HOUR,
    ageH > STALE_HOURS ? Math.round(ageH) : 0,
  ].join("|");
}

// ---------- rendering ----------
function render() {
  const now = bostonNow();
  const day = page.data.days[page.viewDate];
  renderTheme(now);
  renderHeader(now, day && day.liturgical);
  renderNav(now);
  renderBanner();
  renderSuggestion(now);
  renderRows(day);
  fillSuggested();
  renderFooter();
  lastKey = viewKey();   // drawn for this moment: the minute timer needn't draw it again
}
page.render = render;   // so a row's recording menu can redraw

// Night colors (Night chosen in the footer, or on Auto: dark mode or the night hours), and
// Safari's own bars in the page's paper (or night) color.
function renderTheme(now) {
  const root = document.documentElement, choice = themeChoice();
  const night = choice ? choice === "night"
    : matchMedia("(prefers-color-scheme: dark)").matches || isNight(now.hour);
  root.classList.toggle("night", night);
  $("themeColor").content = getComputedStyle(root).getPropertyValue("--bg").trim();
  for (const r of document.getElementsByName("theme")) r.checked = r.value === (choice || "auto");
}
// The footer's Auto / Day / Night: takes effect at once, and is remembered (storage.js).
$("theme").onchange = (e) => { chooseTheme(e.target.value); renderTheme(bostonNow()); };

// The date, the versicle, and the day's celebration.
// `lit` is the day's liturgical entry, if the calendar had one.
function renderHeader(now, lit) {
  // The date as one run of text that may wrap only before "of" on a small phone ("Friday, the
  // twenty-fifth / of December"): no-break spaces elsewhere, and a word joiner after each hyphen,
  // so never inside "twenty-fifth". One text node, so a screen reader reads it as one phrase.
  const dateText = longDate(page.viewDate, now.iso);
  const i = dateText.indexOf(" of ");
  const unbroken = (s) => s.replaceAll(" ", "\u00a0").replaceAll("-", "-\u2060");
  const shown = unbroken(dateText.slice(0, i)) + " " + unbroken(dateText.slice(i + 1));
  if ($("date").textContent !== shown) $("date").textContent = shown;

  // The color as data-lit on <html>: the stylesheet gives the ribbon and the dot their shade.
  const colorWord = (lit && LIT_COLORS[lit.color]) || null;
  if (colorWord) document.documentElement.dataset.lit = lit.color;
  else delete document.documentElement.dataset.lit;

  // Each Latin line, then its English under it, as in a bilingual missal; the reference below.
  const [vLatin, rLatin, vEnglish, rEnglish, ref] = (lit && SEASON_VERSE[lit.season]) || OPENING_VERSICLE;
  $("verse").replaceChildren(
    el("span", { class: "vline" }, vr("V", "Versicle"), " ", vLatin), el("span", { class: "gloss", lang: "en" }, vEnglish),
    el("span", { class: "vline" }, vr("R", "Response"), " ", rLatin), el("span", { class: "gloss", lang: "en" }, rEnglish));
  $("verseRef").textContent = ref;

  $("litday").replaceChildren(...(lit ? litDayLines(lit, colorWord) : []));
}

// The celebration; then the season and its color, with a dot of the color before its name;
// then any optional memorials and the day's note. The season is left out when it is the day's
// own name (Christmas), so the line doesn't say it twice.
function litDayLines(lit, colorWord) {
  const season = lit.season === lit.name ? null : lit.season;
  const color = colorWord && [el("span", { class: "swatch", "aria-hidden": "true" }), colorWord];
  const lines = [
    el("p", { class: "name" }, spellOrdinals(lit.name)),
    el("p", { class: "sub" }, season, season && color ? " · " : null, color),
  ];
  if (lit.also.length) lines.push(el("p", { class: "sub" }, "Also: " + lit.also.join("; ")));
  if (lit.note) lines.push(el("p", { class: "sub" }, lit.note));
  return lines;
}

function renderNav(now) {
  $("today").hidden = page.viewDate === now.iso;
  $("prev").disabled = !page.data.days[addDays(page.viewDate, -1)];
  $("next").disabled = !page.data.days[addDays(page.viewDate, 1)];
}

function renderBanner() {
  const banner = $("banner"), ageH = dataAgeHours();
  banner.replaceChildren();
  if (ageH > STALE_HOURS) banner.append(el("p", { class: "banner", role: "status" },
    `This list was last updated ${Math.round(ageH)} hours ago. Recent recordings may be missing.`));
}

// The button at the top: one tap plays what to pray next, by the time of day and the Prayed
// marks (the rule is suggestions in time.js). When nothing is due, a short menu to pick from
// in its place, all outlined (the rule is choices in time.js). Both hidden when browsing
// other dates. `steady`: a Prayed box was just ticked, so it changes only if it stays shown
// or hidden; nothing moves under the finger, and the minute timer catches the rest.
function renderSuggestion(now, steady) {
  const box = $("suggestion"), node = suggestedButton(now);
  const menu = node ? [] : choiceButtons(now);
  if (steady && !(node || menu.length) !== box.hidden) return;
  box.hidden = !(node || menu.length);
  box.replaceChildren(...(node ? [node] : menu.length ? [el("div", { class: "choices" },
    el("p", { class: "choices-head" }, "Nothing due now. Or pray:"),
    el("div", { class: "choice-list" }, menu))] : []));
}
page.prayedChanged = () => { renderSuggestion(bostonNow(), true); fillSuggested(); };

// The one red button below: the row's button for what the top button suggests (the same
// recording, or the same YouTube link). Every other button is outlined, so red always means
// "pray this next". With the top button hidden, nothing below is red.
function fillSuggested() {
  const box = $("suggestion"), top = !box.hidden && box.querySelector(".next-cta");
  const key = (n) => n.dataset.src || n.getAttribute("href");
  for (const n of $("rows").querySelectorAll(".opt"))
    n.classList.toggle("primary", !!top && key(n) === key(top));
}
// What the top shows, for viewKey: the suggestion's id, or the menu's.
const suggestedId = (now) => {
  const n = suggestedButton(now);
  return n ? n.dataset.next : page.explicitDate ? "" : choices(now, ...dueState(now)).join(",");
};
// The same suggestion for the player to offer once a recording ends: its track, or null when there is none or it opens elsewhere (Sing the Hours’ Compline on YouTube).
page.nextTrack = () => { const n = suggestedButton(bostonNow()); return (n && trackOf(n)) || null; };

// The arguments suggestions and choices (time.js) take after `now`: the Prayed marks, and
// whether today's Lauds opens with the Invitatory.
function dueState(now) {
  const prayed = (id) => isPrayed(id === "compline" ? complineDate() : now.iso, id);
  return [prayed, laudsHasInvitatory(page.data.days[now.iso], menuPick(now.iso, "lauds"))];
}

// The first suggestion that has a recording, as a button, or null.
function suggestedButton(now) {
  if (page.explicitDate) return null;
  for (const id of suggestions(now, ...dueState(now))) {
    const node = id === "compline" ? complineButton() : id === "rosary" ? rosaryButton(now.iso) : dayButton(id, now.iso);
    if (node) {
      node.classList.add("next-cta", "primary");
      node.dataset.next = id;
      return node;
    }
  }
  return null;
}

// The menu when nothing is due: a button for each choice that has a recording today. The
// Rosary is your usual recording; a Little Hour ("daytime/midday") plays as in its row.
// All of them play here, so the second line leaves out "plays here", to fit two to a line.
const brief = (what) => what.replace(/ · plays here$/, "");
function choiceButtons(now) {
  if (page.explicitDate) return [];
  const day = page.data.days[now.iso] || {};
  return choices(now, ...dueState(now)).map(id => {
    if (id === "rosary") {
      const c = day.rosary && rosaryChoices(day, now.iso)[0];
      return c && playButton(c.track, { source: "Rosary", what: brief(`${c.opt.source} · ${c.opt.what}`) });
    }
    if (id.startsWith("daytime/")) {
      const c = littleHourChoice(day, now.iso, id.slice(8));
      return c && playButton(c.track, { ...c.opt, what: brief(c.opt.what) });
    }
    return dayButton(id, now.iso, true);
  }).filter(Boolean);
}

// The Invitatory, Lauds, the Office of Readings, Mass readings or Vespers: the day's recording,
// the one its row plays (the same title, so either button shows Pause while it plays). The
// variant (Vespers I, or Christmas's Day Mass) and the length go on the second line. `inMenu`: without "plays here".
// Where St. Helena's recording comes first that day (leadSource in recordings.js), it is that one.
function dayButton(id, iso, inMenu = false) {
  const slot = SLOTS.find(s => s.id === id), day = page.data.days[iso] || {};
  if (leadSource(slot, day) === "sthelena") {
    const c = stHelenaChoice(slot, day, iso);
    return playButton(c.track, { source: slot.name, what: dots(ST_HELENA, c.rec.variant, mins(c.rec.duration), !inMenu && "plays here") });
  }
  const rec = chooseRecording(day[id] || [], menuPick(iso, id));
  return rec && playButton({ src: rec.audio, title: dots(slot.name, rec.variant, shortDate(iso)), artist: slot.source,
                             prayed: prayedMark(iso, id, rec) },
    { source: slot.name, what: dots(slot.source, rec.variant, mins(rec.duration), !inMenu && "plays here") });
}
// The Rosary the top button suggests after the Mass readings: always the standard recording,
// whichever one is your usual (the menu when nothing is due offers that one).
function rosaryButton(iso) {
  const day = page.data.days[iso] || {};
  const c = day.rosary && rosaryChoices(day, iso).find(c => c.key === "standard");
  return c && playButton(c.track, { source: "Rosary", what: `${c.opt.source} · ${c.opt.what}` });
}
// Tonight's Compline (last night's, before 3 a.m.).
function complineButton() {
  const cd = complineDate(), tonight = (page.data.days[cd] || {}).compline;
  return tonight ? shortcutButton(cd, tonight) : null;
}

// The remembered Compline choice when tonight has that recording, else Sing the Hours’ Compline
// (the rule is shortcutChoice in recordings.js).
function shortcutButton(cd, tonight) {
  const tracks = complineTracks(cd, tonight);
  switch (shortcutChoice(preferred("compline"), tracks)) {
    case "latin":
      return playButton(tracks.latin, { source: "Compline", what: dots("Le Barroux, Latin", mins(tonight.latin.duration), "plays here") });
    case "recent":
      return playButton(tracks.recent,
        { source: "Compline", what: dots(`Le Barroux, ${monthDay(tracks.recent.date)} recording`, mins(tonight.latin_recent.duration), "plays here") });
    case "spoken":
      return playButton(tracks.spoken, { source: "Compline", what: dots("Divine Office, English", mins(tonight.spoken.duration), "plays here") });
    case "sthelena":
      return playButton(tracks.sthelena, { source: "Compline", what: dots(`${ST_HELENA}, English`, mins(tonight.sthelena.duration), "plays here") });
    default:
      return optLink(tonight.url, "Compline", dots("Sing the Hours", mins(tonight.duration), "opens YouTube ↗"),
        `Compline: Sing the Hours, ${tonight.form_label} on YouTube`);
  }
}

function renderRows(day) {
  const rows = $("rows");
  rows.replaceChildren();
  if (!day) {
    rows.append(el("li", { class: "row" }, el("p", {},
      "This date is outside what the app has loaded. Use Today, or check the publishers directly.")));
    return;
  }
  for (const s of SLOTS) rows.append(renderRow(s, day, page.viewDate));
}

// The footer's credits are fixed, in index.html; only the update time and version change.
function renderFooter() {
  const built = new Date(page.data.built).toLocaleString("en-US",
    { timeZone: TZ, dateStyle: "long", timeStyle: "short" });
  // "9:00 PM" -> "9:00 p.m.", with the time kept on one line.
  const time = built.replace(/\s([AP])M\b/, (m, x) => `\u00a0${x.toLowerCase()}.m.`);
  $("updated").textContent = `Updated ${time} (Boston time).`;
  // The version on its own line above the update time: the latest tag, e.g. "v4", or
  // "v4-1-gf9aff82" past it. None when the build had no tags. It links to the code as of
  // that version: the tag, or past it the commit (the hash after "-g").
  const v = page.data.version || "";
  const ref = v.match(/-g([0-9a-f]+)$/)?.[1] || v;
  const link = document.createElement("a");
  link.href = `${REPO}/tree/${encodeURIComponent(ref)}`;
  link.textContent = v;
  $("version").replaceChildren(...(v ? [link] : []));
  $("version").hidden = !v;
  $("footer").hidden = false;
}

// ---------- navigation and refresh ----------
// `explicit`: a date picked with the arrows, kept in the address (?date=). Arriving
// back on today by the arrows returns to the usual view, which follows the clock.
function go(iso, explicit) {
  explicit = explicit && iso !== bostonNow().iso;
  page.viewDate = iso;
  page.explicitDate = explicit;
  const url = new URL(location.href);
  if (explicit) url.searchParams.set("date", iso); else url.searchParams.delete("date");
  history.replaceState(null, "", url);
  render();
}
$("prev").onclick = () => go(addDays(page.viewDate, -1), true);
$("next").onclick = () => go(addDays(page.viewDate, 1), true);
$("today").onclick = () => go(bostonNow().iso, false);

// quiet: a routine refetch (the page left open), which redraws only if data.json or
// the view changed. Otherwise (opening the page, coming back to it) it always redraws.
async function load(quiet) {
  lastLoad = Date.now();
  let fresh = false;
  try {
    const r = await fetch("data.json", { cache: "no-cache" });
    const text = await r.text();
    page.data = JSON.parse(text);
    fresh = text !== lastText;
    lastText = text;
  } catch (e) {
    // Keep showing what was loaded before; with nothing loaded yet, say so.
    if (!page.data) {
      $("rows").replaceChildren(el("li", { class: "row" },
        "Couldn’t load the prayer list. Check your connection and reopen."));
      return;
    }
  }
  if (!page.explicitDate) page.viewDate = bostonNow().iso;   // never keep showing yesterday
  forgetPrayed();
  if (!quiet || fresh || viewKey() !== lastKey) render();
}

// Forget prayed marks for days the page no longer has (it keeps only a few days back).
function forgetPrayed() {
  const oldest = Object.keys(page.data.days).sort()[0];
  if (oldest) forgetPrayedBefore(oldest);
}

// ---------- start-up ----------
const q = new URLSearchParams(location.search).get("date");
if (q && /^\d{4}-\d{2}-\d{2}$/.test(q)) { page.viewDate = q; page.explicitDate = true; }
load();
document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });
// Rolls the view over at midnight (and the Compline cutoff, and night colors, and the
// "last updated" warning) without touching whatever is playing. Redraws only when
// something changed. A page left open also fetches data.json again every half hour
// while it's visible: the site is rebuilt every three hours, and a late recording
// (Le Barroux posts in the afternoon) shouldn't wait for the page to be reopened.
setInterval(() => {
  if (!page.data) return;
  if (!page.explicitDate && bostonNow().iso !== page.viewDate) { load(); return; }
  if (!document.hidden && Date.now() - lastLoad >= REFETCH_MS) { load(true); return; }
  if (viewKey() !== lastKey) render();
}, 60000);
