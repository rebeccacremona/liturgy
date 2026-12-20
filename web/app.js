// Today's Prayers: draws the page from data.json and plays one recording at a time.
// This file holds the page itself (header, rows, footer), moving between days, and
// start-up. The rest is in:
//   rows.js        builds each prayer's row
//   player.js      the player, and where you left off in each recording
//   prayers.js     the prayers in order, their Latin titles and the antiphons' recordings
//   seasons.js     each season's versicle and the liturgical colors
//   time.js        Boston time, the Compline night, the times of day (tested)
//   recordings.js  which recordings to offer, and what to say when one is missing (tested)
//   words.js       the date and durations in words (tested)
//   state.js       what the page is showing, shared with the row builders
//   storage.js     everything kept on the phone (see README, Privacy)
//   dom.js         small helpers for building the page's elements
import { $, el, vr, optLink } from "./dom.js";
import { SLOTS } from "./prayers.js";
import { SEASON_VERSE, OPENING_VERSICLE, LIT_COLORS } from "./seasons.js";
import { page, bostonNow, complineDate } from "./state.js";
import { playButton } from "./player.js";
import { renderRow, complineTracks } from "./rows.js";
import { preferred, forgetPrayedBefore } from "./storage.js";
import { shortcutChoice } from "./recordings.js";
import { TZ, BARROUX_POSTED_HOUR, addDays, isNight, isEvening, currentLittleHour, hourPassed } from "./time.js";
import { longDate, monthDay, spellOrdinals } from "./words.js";

// ---------- rendering ----------
function render() {
  const now = bostonNow();
  document.documentElement.classList.toggle("night",
    matchMedia("(prefers-color-scheme: dark)").matches || isNight(now.hour));
  // Safari's own bars take the page's paper (or night) color.
  $("themeColor").content = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
  const dateText = longDate(page.viewDate, now.iso);
  if ($("date").textContent !== dateText) $("date").textContent = dateText;
  const lit = (page.data.days[page.viewDate] || {}).liturgical, litEl = $("litday");
  const band = $("band"), bandHex = lit && (LIT_COLORS[lit.color] || [])[0];
  document.documentElement.style.setProperty("--season", bandHex || "transparent");
  band.classList.toggle("white", !!lit && lit.color === "white");
  litEl.replaceChildren();
  const [vLatin, rLatin, english, ref] = (lit && SEASON_VERSE[lit.season]) || OPENING_VERSICLE;
  $("verse").replaceChildren(el("span", { class: "vline" }, vr("V", "Versicle"), " ", vLatin),
                             el("span", { class: "vline" }, vr("R", "Response"), " ", rLatin));
  $("verseEn").replaceChildren(english + " ", el("span", { class: "ref" }, "· " + ref));
  if (lit) {
    const [hex, word] = LIT_COLORS[lit.color] || [null, null];
    litEl.append(el("p", { class: "name" },
        hex ? el("span", { class: "swatch", style: `background:${hex}`, "aria-hidden": "true" }) : null, spellOrdinals(lit.name)),
      el("p", { class: "sub" }, [lit.season, word].filter(Boolean).join(" · ")),
      ...(lit.also.length ? [el("p", { class: "sub" }, "Also: " + lit.also.join("; "))] : []),
      ...(lit.note ? [el("p", { class: "sub" }, lit.note)] : []));
  }
  $("today").hidden = page.viewDate === now.iso;
  const day = page.data.days[page.viewDate];
  const banner = $("banner"); banner.replaceChildren();
  const ageH = dataAgeHours();
  if (ageH > 12) banner.append(el("p", { class: "banner", role: "status" },
    `This list was last updated ${Math.round(ageH)} hours ago. Recent recordings may be missing.`));
  const rows = $("rows"), aboutOpen = !!rows.querySelector(".about[open]");
  rows.replaceChildren();
  if (!day) {
    rows.append(el("li", { class: "row" }, el("p", {},
      "This date is outside what the app has loaded. Use Today, or check the publishers directly.")));
  } else {
    for (const s of SLOTS) rows.append(renderRow(s, day, page.viewDate));
    if (aboutOpen) rows.querySelector(".about")?.setAttribute("open", "");
  }
  // Evening shortcut: one tap opens tonight's sung Compline. Hidden by day
  // and when browsing other dates.
  const cd = complineDate(), tonight = (page.data.days[cd] || {}).compline;
  // It follows the remembered Compline choice when tonight has that recording.
  const cta = $("complineCta");
  cta.hidden = !(isEvening(now.hour) && !page.explicitDate && tonight);
  cta.replaceChildren();
  if (tonight) {
    const t = complineTracks(cd, tonight);
    const pick = shortcutChoice(preferred("compline"), t);   // rule in recordings.js
    const node = pick === "latin"
        ? playButton(t.latin, null, { src: "Compline", what: "Le Barroux, Latin · plays here" })
      : pick === "recent"
        ? playButton(t.recent, null, { src: "Compline", what: `Le Barroux, ${monthDay(t.recent.date)} recording · plays here` })
      : pick === "spoken"
        ? playButton(t.spoken, null, { src: "Compline", what: "Divine Office, spoken · plays here" })
      : optLink(tonight.url, "Compline", "Sing the Hours · opens YouTube ↗",
          `Compline: Sing the Hours, sung ${tonight.form_label} on YouTube`, true);
    node.classList.add("compline-cta");
    cta.append(node);
  }
  $("prev").disabled = !page.data.days[addDays(page.viewDate, -1)];
  $("next").disabled = !page.data.days[addDays(page.viewDate, 1)];
  // The footer's credits are fixed, in index.html; only the update time changes.
  $("updated").textContent = `Updated ${new Date(page.data.built).toLocaleString("en-US",
      { timeZone: TZ, dateStyle: "long", timeStyle: "short" })
    .replace(/\s([AP])M\b/, (m, x) => `\u00a0${x.toLowerCase()}.m.`)} (Boston time).`;
  $("footer").hidden = false;
  lastKey = viewKey();   // drawn for this moment: the minute timer needn't draw it again
}
page.render = render;   // so a row's recording menu can redraw

// ---------- navigation and refresh ----------
function go(iso, explicit) {
  page.viewDate = iso; page.explicitDate = explicit;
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
let lastText = null, lastLoad = 0;
async function load(quiet) {
  lastLoad = Date.now();
  let fresh = false;
  try {
    const r = await fetch("data.json", { cache: "no-cache" });
    const text = await r.text();
    page.data = JSON.parse(text);
    fresh = text !== lastText; lastText = text;
  } catch (e) {
    if (!page.data) { $("rows").replaceChildren(el("li", { class: "row" }, "Couldn’t load the prayer list. Check your connection and reopen.")); return; }
  }
  if (!page.explicitDate) page.viewDate = bostonNow().iso;   // never keep showing yesterday
  forgetPrayed();
  if (!quiet || fresh || viewKey() !== lastKey) render();
}

// How old data.json is, in hours (the page warns past 12).
const dataAgeHours = () => (Date.now() - new Date(page.data.built).getTime()) / 36e5;

// Forget prayed marks for days the page no longer has (it keeps only a few days back).
function forgetPrayed() {
  const oldest = Object.keys(page.data.days).sort()[0];
  if (oldest) forgetPrayedBefore(oldest);
}

const q = new URLSearchParams(location.search).get("date");
if (q && /^\d{4}-\d{2}-\d{2}$/.test(q)) { page.viewDate = q; page.explicitDate = true; }
load();
document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });
// Rolls the view over at midnight (and the Compline cutoff, and night colors, and the
// "last updated" warning) without touching whatever is playing. Redraws only when
// something changed. A page left open also fetches data.json again every half hour
// while it's visible: the site is rebuilt every three hours, and a late recording
// (Le Barroux posts in the afternoon) shouldn't wait for the page to be reopened.
const REFETCH_MS = 30 * 60000;
const viewKey = () => { const n = bostonNow(), ageH = dataAgeHours();
  return [n.iso, complineDate(), isNight(n.hour),
  isEvening(n.hour), n.hour >= BARROUX_POSTED_HOUR, currentLittleHour(n.iso, n),
  SLOTS.filter(s => hourPassed(s.id, page.viewDate, n)).length,
  ageH > 12 ? Math.round(ageH) : 0].join("|"); };
let lastKey = null;
setInterval(() => {
  if (!page.data) return;
  if (!page.explicitDate && bostonNow().iso !== page.viewDate) { load(); return; }
  if (!document.hidden && Date.now() - lastLoad >= REFETCH_MS) { load(true); return; }
  if (viewKey() !== lastKey) render();
}, 60000);
