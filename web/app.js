// Today's Prayers: draws the page from data.json and plays one recording at a time.
// The rules it follows (Boston time, the Compline night, times of day) are in logic.js.
import { TZ, BARROUX_POSTED_HOUR, bostonAt, addDays, longDate, monthDay, shortDate, isWeekend,
  spellOrdinals, mins, dots, complineDate as complineNight, isNight, isEvening, currentLittleHour, hourPassed,
  barrouxState as barrouxStateAt } from "./logic.js";

const $ = (id) => document.getElementById(id);
const audio = $("audio");
let data = null, viewDate = null, explicitDate = false, current = null;

// ---------- dates (always Boston time; the rules are in logic.js) ----------
const bostonNow = () => bostonAt(new Date());
const complineDate = () => complineNight(bostonNow(), viewDate, explicitDate);
const barrouxState = (cd) => barrouxStateAt(cd, bostonNow(), bostonAt(new Date(data.built)));

// ---------- rendering ----------
// Under the date, each season's versicle and response: [Latin ℣, Latin ℟, English, reference].
// Ordinary Time (and an unknown season) takes the versicle that opens every Hour.
const SEASON_VERSE = {
  "Advent": ["Rorate, caeli, desuper, et nubes pluant iustum.", "Aperiatur terra, et germinet Salvatorem.",
    "Drop down dew, ye heavens, from above, and let the clouds rain the Just One. Let the earth be opened, and bud forth a Saviour.", "Isaiah 45:8"],
  "Christmas": ["Verbum caro factum est, alleluia.", "Et habitavit in nobis, alleluia.",
    "The Word was made flesh, alleluia. And dwelt among us, alleluia.", "John 1:14"],
  "Lent": ["Ecce nunc tempus acceptabile.", "Ecce nunc dies salutis.",
    "Behold, now is the acceptable time. Behold, now is the day of salvation.", "2 Corinthians 6:2"],
  "Easter Triduum": ["Christus factus est pro nobis oboediens usque ad mortem.", "Mortem autem crucis.",
    "Christ became obedient for us unto death, even the death of the cross.", "Philippians 2:8"],
  "Easter": ["Surrexit Dominus vere, alleluia.", "Et apparuit Simoni, alleluia.",
    "The Lord is risen indeed, alleluia. And hath appeared to Simon, alleluia.", "Luke 24:34"],
};
// The Office's opening versicle, for Ordinary Time.
const OPENING_VERSICLE = ["Deus, in adiutorium meum intende.", "Domine, ad adiuvandum me festina.",
  "O God, come to my assistance. O Lord, make haste to help me.", "Psalm 70:2"];
// ℣ and ℟, drawn (a letter with a stroke) so they look the same on every phone.
const vr = (letter, name) => el("span", { class: "vr " + letter.toLowerCase(), role: "img", "aria-label": name }, letter);

// Latin titles, as in the Liturgia Horarum.
const LATIN = { invitatory: "Invitatorium", lauds: "Ad Laudes matutinas", readings: "Ad Officium lectionis · Matins",
  mass: "Lectiones Missae", rosary: "Rosarium", daytime: "Ad Horam mediam", vespers: "Ad Vesperas",
  compline: "Ad Completorium" };
// Breviary order: the Invitatory opens the day's first Hour.
const SLOTS = [
  { id: "invitatory", name: "Invitatory", source: "Divine Office", feed: "divineoffice",
    page: "https://divineoffice.org/" },
  { id: "readings", name: "Office of Readings", source: "Divine Office", feed: "divineoffice",
    page: "https://divineoffice.org/" },
  { id: "lauds", name: "Lauds", source: "Sing the Hours", feed: "singthehours",
    page: "https://www.singthehours.org/listen" },
  { id: "mass", name: "Mass Readings", source: "USCCB", feed: "usccb",
    page: "https://bible.usccb.org/podcasts/audio" },
  { id: "daytime", name: "Daytime Prayer", source: "Divine Office", feed: "divineoffice",
    page: "https://divineoffice.org/" },
  { id: "rosary", name: "Rosary", source: "Rosary Army" },
  { id: "vespers", name: "Vespers", source: "Sing the Hours", feed: "singthehours",
    page: "https://www.singthehours.org/listen" },
  { id: "compline", name: "Compline", source: "Sing the Hours" },
];

// Marian antiphons after Compline. Each option is [source, what, url].
// "Dominican chant" and "Chant": plain chant. "Chant, arranged": the album
// credits an arranger for the traditional melody. "Harmony": a composed setting.
// Sources (checked 2026-12-19):
// - Nashville Dominicans (Dominican Sisters of St. Cecilia), on their own accounts:
//   audio from their 2016 album (SoundCloud) and a 2013 video (Vimeo).
// - Dominican House of Studies, Washington: chant album "Ave Maria" (2014),
//   Apple Music only; Salve Regina on DominicanaVideo (YouTube).
// - OPChant: Dominican friars singing chant of the Dominican tradition (YouTube).
// - Sing the Hours (Chants & Rants), Alma in the simple tone (YouTube).
// - Institute of Christ the King, album "Gaudeamus Omnes" (2018), simple tone (YouTube).
// - Benedictines of Mary, Queen of Apostles: albums "Advent/Lent/Easter at
//   Ephesus" (2023): traditional chant (the Alma credits Mother Cecilia as arranger), and
//   settings by Aichinger (c. 1600) and Mother Cecilia (YouTube).
const FRIARS = "Dominican friars, Washington", OPCHANT = "OPChant, Dominican friars",
  BENEDICTINES = "Benedictines of Mary", ICK = "Institute of Christ the King";
const AM = "https://music.apple.com/us/album/940836485?i=", YT = "https://www.youtube.com/watch?v=";
const ANTIPHONS = {
  salve: { name: "Salve Regina", options: [
    ["Nashville Dominicans", "Audio · opens SoundCloud ↗", "https://soundcloud.com/nashville-dominicans/5-salve-regina"],
    ["Nashville Dominicans", "Video · opens Vimeo ↗", "https://vimeo.com/78790623"],
    [FRIARS, "Dominican chant · opens YouTube ↗", YT + "PwM3C0_WpTw"]] },
  alma: { name: "Alma Redemptoris Mater", when: "Advent and Christmas", options: [
    [OPCHANT, "Dominican chant · opens YouTube ↗", YT + "0B6JbrKJeLw"],
    ["Sing the Hours", "Chant, simple tone · opens YouTube ↗", YT + "77gGArY13WU"],
    [FRIARS, "Chant · opens Apple Music ↗", AM + "940836529"],
    [BENEDICTINES, "Chant, arranged · opens YouTube ↗", YT + "O2f_TGTDfAg"]] },
  ave: { name: "Ave Regina caelorum", when: "Lent", options: [
    [OPCHANT, "Dominican chant · opens YouTube ↗", YT + "DO4eMvt9CkE"],
    [ICK, "Chant, simple tone · opens YouTube ↗", YT + "-vu3IN1nf_o"],
    [FRIARS, "Chant · opens Apple Music ↗", AM + "940836530"],
    [BENEDICTINES, "Chant · opens YouTube ↗", YT + "5dzGVtG-h0A"],
    [BENEDICTINES, "Harmony, Aichinger · opens YouTube ↗", YT + "x6nl6_f7tFg"]] },
  regina: { name: "Regina caeli", when: "Easter", options: [
    [OPCHANT, "Dominican chant · opens YouTube ↗", YT + "ifXI026h50Q"],
    [ICK, "Chant, simple tone · opens YouTube ↗", YT + "2QJPT2kp4PM"],
    [FRIARS, "Chant · opens Apple Music ↗", AM + "940836531"],
    [BENEDICTINES, "Harmony, Aichinger · opens YouTube ↗", YT + "ccoQ2266Ayk"],
    [BENEDICTINES, "Harmony, Mother Cecilia · opens YouTube ↗", YT + "8ZK_qAA5VQc"]] },
};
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

// Liturgical colors, readable as dots on both backgrounds.
const LIT_COLORS = { purple: ["#5b3a8c", "Violet"], rose: ["#d48aa0", "Rose"], white: ["#fbfaf5", "White"],
  red: ["#b3202e", "Red"], green: ["#2e6b3a", "Green"], black: ["#000", "Black"], gold: ["#ae812b", "Gold"] };

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v; else if (k.startsWith("on")) e[k] = v; else e.setAttribute(k, v);
  }
  for (const k of kids.flat()) {
    if (k == null) continue;
    // A trailing " ↗" (opens elsewhere) becomes a drawn arrow, kept on the line with the last word.
    if (typeof k === "string" && k.endsWith(" ↗")) {
      const t = k.slice(0, -2), i = t.lastIndexOf(" ") + 1;
      e.append(t.slice(0, i), el("span", { class: "nowrap" }, t.slice(i), extArrow()));
    }
    else e.append(k);
  }
  return e;
}
function extArrow() {
  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), path = document.createElementNS(NS, "path");
  for (const [k, v] of Object.entries({ class: "ext", viewBox: "0 0 10 10", "aria-hidden": "true", fill: "none",
      stroke: "currentColor", "stroke-width": "1.15", "stroke-linecap": "round", "stroke-linejoin": "round" })) svg.setAttribute(k, v);
  path.setAttribute("d", "M2 8 8 2M3.6 2H8v4.4");
  svg.append(path);
  return svg;
}

function missingStatus(slot, iso) {
  if (slot.feed && data.sources[slot.feed] !== "ok")
    return el("span", { class: "status error" }, "Source unavailable right now");
  const today = bostonNow().iso;
  if (iso >= today) return el("span", { class: "status pending" }, "Not posted yet");
  return el("span", { class: "status missing" }, "Not found in the feed");
}

// A Play button. With `opt` ({src, what}) it is a two-line option button.
function playButton(track, label = "Play", opt = null) {
  const playing = current && current.src === track.src && !audio.paused;
  const idle = opt ? opt.what : label;
  const kids = opt ? [el("span", { class: "src" }, opt.src),
                      el("span", { class: "what" }, playing ? "Pause" : idle)]
                   : [playing ? "Pause" : label];
  return el("button", {
    type: "button", class: (opt && opt.quiet ? "" : "primary ") + "play" + (opt ? " opt" : ""), "data-src": track.src,
    "data-label": idle, "data-title": track.title,
    "aria-label": `${playing ? "Pause" : "Play"}: ${track.title}`,
    onclick: () => playTrack(track),
  }, kids);
}

// A two-line link that leaves the app.
function optLink(href, src, what, aria, primary = false) {
  return el("a", { class: "btn opt" + (primary ? " primary" : ""), href, target: "_blank",
    rel: "noopener", "aria-label": aria + " (leaves this app)" },
    el("span", { class: "src" }, src), el("span", { class: "what" }, what));
}

// Remembered choices: the option last used in a group is listed first next
// time. Saved on tap, applied at the next redraw, so nothing moves under a finger.
const PREF = "pref:";
function remember(group, key, node) {
  node.dataset.pref = key;
  node.addEventListener("click", () => localStorage.setItem(PREF + group, key));
  return node;
}
function preferredFirst(group, nodes) {
  const want = localStorage.getItem(PREF + group);
  return [...nodes].sort((a, b) => (b.dataset.pref === want) - (a.dataset.pref === want));
}
// One red button per prayer: the first choice (your usual one) is filled, the rest outlined.
const fillFirst = (nodes) => nodes.map((n, i) => (n.classList.toggle("primary", i === 0), n));

function providerLink(slot, text = "Open publisher page") {
  return el("a", { class: "btn", href: slot.page, target: "_blank", rel: "noopener" }, text + " ↗");
}

function complineTracks(cd, c) {
  return {
    latin: c.latin && { src: c.latin.audio, title: `Le Barroux · Compline in Latin · ${shortDate(cd)}`,
      artist: "Abbaye Sainte-Madeleine du Barroux" },
    // A stand-in, only once that night's recording is overdue.
    recent: !c.latin && c.latin_recent && barrouxState(cd) === "missing" && { src: c.latin_recent.audio,
      title: `Le Barroux · Compline in Latin · ${shortDate(c.latin_recent.date)} recording`,
      artist: "Abbaye Sainte-Madeleine du Barroux", date: c.latin_recent.date },
    spoken: c.spoken && { src: c.spoken.audio, title: `Divine Office · Night Prayer · ${shortDate(cd)}`,
      artist: "Divine Office" },
  };
}

// What to say about Le Barroux for the night `cd`.
function barrouxNotes(cd, c, t) {
  if (c.latin) return [];
  if (data.sources.barroux !== "ok") return ["Le Barroux’s Latin Compline is unavailable right now."];
  const state = barrouxState(cd), now = bostonNow();
  const usual = "Le Barroux’s Latin Compline usually posts around 1:45 p.m. Boston time.";
  if (state === "waiting") return [usual];
  if (state === "stale") return [usual + " This list updates every three hours."];
  const gone = cd === now.iso ? "Tonight’s Le Barroux recording isn’t posted, and may not be; some nights are missed."
                              : "No Le Barroux recording was found for this night.";
  return [t.recent ? `${gone} The ${monthDay(t.recent.date)} recording is offered instead: monastic Compline is nearly the same every night.` : gone];
}

// Facts that hold every night, kept out of the way until wanted.
function aboutCompline(apple) {
  return el("details", { class: "about" }, el("summary", {}, "About these recordings"),
    el("p", {}, "Le Barroux: the monks’ traditional Compline in Latin (Psalms 4, 91 and 134 nearly every night), recorded from the abbey’s livestream by an independent project, not by the abbey."),
    el("p", {}, "“Plays here” keeps going when the screen locks. YouTube stops unless you have YouTube Premium."),
    apple ? el("p", {}, "Apple Music plays the whole track only with a subscription.") : null);
}

// ---------- rows: each kind of prayer fills in the same parts ----------
// title (if not the slot's name); meta: the line under the title; actions: its buttons;
// notes: small print; after: anything further down (Compline's antiphons); text: read-along link.
// How each source records its Hours.
const KIND = { divineoffice: "Spoken", singthehours: "Sung", usccb: "Spoken" };
// The outlined "Text ↗" beside a recording: its words, on the publisher's site.
const textButton = (href, what, where) => el("a", { class: "btn textbtn", href, target: "_blank", rel: "noopener",
  "aria-label": `Text of ${what} at ${where} (leaves this app)` }, "Text ↗");

function rosaryParts(slot, day, iso) {
  const r = day.rosary, m = `${r.mysteries} Mysteries`, notes = [];
  const actions = [
    remember("rosary", "standard", playButton({ src: r.standard, title: `Rosary Army · ${m}`, artist: "Rosary Army" },
      null, { src: "Rosary Army", what: "Standard · plays here" })),
    remember("rosary", "scriptural", playButton({ src: r.scriptural, title: `Rosary Army · Scriptural · ${m}`, artist: "Rosary Army" },
      null, { src: "Rosary Army", what: "Scriptural · plays here" }))];
  if (r.commuter)
    actions.push(remember("rosary", "commuter", playButton({ src: r.commuter.audio, title: `Daily Commuter Rosary · ${shortDate(iso)}`,
      artist: "Daily Commuter Rosary" }, null, { src: "Daily Commuter Rosary",
      what: dots("Today’s episode", mins(r.commuter.duration), "plays here") })));
  else if (isWeekend(iso)) notes.push("Daily Commuter Rosary posts on weekdays only.");
  else if (data.sources.commuter !== "ok") notes.push("Daily Commuter Rosary is unavailable right now.");
  else notes.push(iso >= bostonNow().iso ? "Today’s Daily Commuter Rosary is not posted yet."
                                         : "No Daily Commuter Rosary was found for this date.");
  return { meta: [m], actions: fillFirst(preferredFirst("rosary", actions)), notes };
}

// Three Hours, each its own recording, with its text beside it.
// Today, the Hour for the time of day is filled in; the others are outlined. All of them play.
const HOURS = [["midmorning", "Midmorning", "Terce"], ["midday", "Midday", "Sext"],
               ["midafternoon", "Midafternoon", "None"]];
function daytimeParts(slot, day, iso) {
  const nowHour = currentLittleHour(iso, bostonNow());
  const recs = day.daytime || {}, texts = day.text || {}, actions = [], notes = [], missing = [];
  for (const [id, name, latin] of HOURS) {
    const rec = (recs[id] || [])[0], t = texts[id];
    const textBtn = t && textButton(t, `${name} Prayer`, "Divine Office");
    if (rec) actions.push(el("div", { class: "hour" },
      playButton({ src: rec.audio, title: `${name} Prayer · ${shortDate(iso)}`, artist: "Divine Office" }, null,
        { src: `${name} · ${latin}`, quiet: id !== nowHour, what: dots("Spoken", mins(rec.duration), "plays here") }),
      textBtn));
    else {
      missing.push(name);
      if (t) actions.push(el("div", { class: "hour" },
        optLink(t, `${name} · ${latin}`, "Text only · opens Divine Office ↗", `Text of ${name} Prayer at Divine Office`)));
    }
  }
  if (!actions.length) actions.push(missingStatus(slot, iso), providerLink(slot));
  else if (missing.length) notes.push(`Not in the feed yet: ${missing.join(", ")}.`);
  return { meta: [slot.source], actions, notes };
}

// Tonight's Compline (last night's, before 3 a.m.), then the Marian antiphon.
function complineParts(slot) {
  const cd = complineDate(), cday = data.days[cd] || {}, c = cday.compline, notes = [], after = [];
  let meta = [slot.source], actions = [];
  if (!c) {
    actions.push(el("span", { class: "status missing" }, "Not in this build"),
      optLink(data.compline_playlist, "Sing the Hours", "Choose a recording · opens YouTube ↗",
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
    if (!c.season_known)
      notes.push("The season isn’t known right now, so this is Sing the Hours’ year-round Compline.");
    else if (c.season === "Christmas")
      notes.push("Sing the Hours has no Christmas set of Compline videos, so this is the year-round one.");
    if (c.matched_by === "weekday")
      notes.push("Sing the Hours video picked by weekday only. On a feast or solemnity, check that this is the right night.");
    if (!c.spoken) notes.push("Divine Office has not posted spoken Night Prayer for this date.");
    notes.push(...barrouxNotes(cd, c, t));
  }
  // The season's antiphon first; Dominicans sing the Salve every night, so it is always offered.
  const ant = c && ANTIPHONS[c.antiphon] && c.antiphon !== "salve" ? c.antiphon : null;
  if (ant) {
    after.push(...antiphonBlock(ant, antiphonHead(ant)),
      ...antiphonBlock("salve", "Or the Salve Regina, as Dominicans sing it every night"));
  } else {
    after.push(...antiphonBlock("salve", antiphonHead("salve")));
    if (c && c.antiphon_older)
      after.push(...antiphonBlock(c.antiphon_older,
        `Or, by older custom until February 2: ${ANTIPHONS[c.antiphon_older].name}`));
  }
  after.push(aboutCompline(after.some(n => n.textContent && n.textContent.includes("Apple Music"))));
  return { title: cd === viewDate ? slot.name : `${slot.name} · ${shortDate(cd)} night`,
           meta, actions, notes, after, text: (cday.text || {}).compline };
}

// One recording a day, with a menu when there are several (Mass: Vigil, Night, Dawn, Day…).
function simpleParts(slot, day, iso) {
  const recs = day[slot.id] || [], actions = [], notes = [];
  let chosen = null;
  if (!recs.length) {
    actions.push(missingStatus(slot, iso), providerLink(slot));
  } else {
    chosen = recs.find(r => r.default) || (recs.length === 1 ? recs[0] : null);
    if (recs.length > 1) {
      const key = `variant:${slot.id}:${iso}`, saved = sessionStorage.getItem(key);
      if (saved != null && recs[+saved]) chosen = recs[+saved];
      actions.push(el("select", { "aria-label": `${slot.name} recording`,
        onchange: (e) => { sessionStorage.setItem(key, e.target.value); render(); } },
        !chosen ? el("option", { value: "" }, "Choose a recording…") : null,
        recs.map((r, i) => el("option", { value: i, selected: r === chosen ? "" : null },
          dots(r.variant || "Main", mins(r.duration))))));
    }
    const text = (day.text || {})[slot.id];
    if (chosen)   // the recording, with its text beside it, as in Daytime Prayer
      actions.push(el("div", { class: "hour" },
        playButton({ src: chosen.audio, title: dots(slot.name, chosen.variant, shortDate(iso)), artist: slot.source },
          null, { src: slot.source, what: dots(KIND[slot.feed], mins(chosen.duration), "plays here") }),
        text && textButton(text, slot.name, slot.id === "mass" ? "USCCB" : "Divine Office")));
    else notes.push("Several recordings are listed for this date. Choose one.");
  }
  if (slot.id === "mass" && day.mass_note) notes.push(day.mass_note);
  // The source is named on the button; with no recording, it is named here.
  // With a recording, its text is the button beside it; without, the usual link under the title.
  // The variant ("Vespers I") is named here, unless the menu already names it.
  return { meta: !chosen ? [slot.source] : recs.length > 1 ? [] : [chosen.variant], actions, notes,
           ...(chosen && { text: null }) };
}

const PARTS = { rosary: rosaryParts, daytime: daytimeParts, compline: complineParts };
function renderRow(slot, day, iso) {
  const p = { title: slot.name, meta: [], actions: [], notes: [], after: [], text: (day.text || {})[slot.id],
              ...(PARTS[slot.id] || simpleParts)(slot, day, iso) };
  // Read-along text, on the publisher's site.
  const textLink = p.text && el("a", { href: p.text, target: "_blank", rel: "noopener",
    "aria-label": `Text of ${slot.name} at ${slot.id === "mass" ? "USCCB" : "Divine Office"} (leaves this app)` }, "Text ↗");
  const meta = dots(...p.meta);
  const pkey = `prayed:${slot.id === "compline" ? complineDate() : iso}:${slot.id}`;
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
    unfolded.has(pkey) ? unfolded.delete(pkey) : unfolded.add(pkey); fold(true); } }, p.title);
  const fold = (prayed) => {
    const open = !prayed || unfolded.has(pkey);
    li.classList.toggle("folded", !open);
    body.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    if (!h2.firstChild || prayed !== h2.contains(toggle)) h2.replaceChildren(prayed ? toggle : p.title);
  };
  const box = el("input", { type: "checkbox", onchange: (e) => {
    if (e.target.checked) localStorage.setItem(pkey, "1"); else localStorage.removeItem(pkey);
    unfolded.delete(pkey); fold(e.target.checked);
  } });
  box.checked = localStorage.getItem(pkey) === "1";
  fold(box.checked);
  li.append(el("div", { class: "rowhead" }, h2,
      el("label", { class: "prayed", "aria-label": `Prayed: ${p.title}` }, box, "Prayed")), body);
  return li;
}
const unfolded = new Set();   // prayed Hours opened again by hand, this visit only

function render() {
  const now = bostonNow();
  document.documentElement.classList.toggle("night",
    matchMedia("(prefers-color-scheme: dark)").matches || isNight(now.hour));
  // Safari's own bars take the page's paper (or night) color.
  $("themeColor").content = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
  const dateText = longDate(viewDate, now.iso);
  if ($("date").textContent !== dateText) $("date").textContent = dateText;
  const lit = (data.days[viewDate] || {}).liturgical, litEl = $("litday");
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
  $("today").hidden = viewDate === now.iso;
  const day = data.days[viewDate];
  const banner = $("banner"); banner.replaceChildren();
  const ageH = (Date.now() - new Date(data.built).getTime()) / 36e5;
  if (ageH > 12) banner.append(el("p", { class: "banner", role: "status" },
    `This list was last updated ${Math.round(ageH)} hours ago. Recent recordings may be missing.`));
  const rows = $("rows"), aboutOpen = !!rows.querySelector(".about[open]");
  rows.replaceChildren();
  if (!day) {
    rows.append(el("li", { class: "row" }, el("p", {},
      "This date is outside what the app has loaded. Use Today, or check the publishers directly.")));
  } else {
    for (const s of SLOTS) rows.append(renderRow(s, day, viewDate));
    if (aboutOpen) rows.querySelector(".about")?.setAttribute("open", "");
  }
  // Evening shortcut: one tap opens tonight's sung Compline. Hidden by day
  // and when browsing other dates.
  const cd = complineDate(), tonight = (data.days[cd] || {}).compline;
  // It follows the remembered Compline choice when tonight has that recording.
  const cta = $("complineCta");
  cta.hidden = !(isEvening(now.hour) && !explicitDate && tonight);
  cta.replaceChildren();
  if (tonight) {
    const t = complineTracks(cd, tonight), pref = localStorage.getItem(PREF + "compline");
    const node = pref === "latin" && t.latin
        ? playButton(t.latin, null, { src: "Compline", what: "Le Barroux, Latin · plays here" })
      : pref === "latin" && t.recent
        ? playButton(t.recent, null, { src: "Compline", what: `Le Barroux, ${monthDay(t.recent.date)} recording · plays here` })
      : pref === "spoken" && t.spoken
        ? playButton(t.spoken, null, { src: "Compline", what: "Divine Office, spoken · plays here" })
      : optLink(tonight.url, "Compline", "Sing the Hours · opens YouTube ↗",
          `Compline: Sing the Hours, sung ${tonight.form_label} on YouTube`, true);
    node.classList.add("compline-cta");
    cta.append(node);
  }
  $("prev").disabled = !data.days[addDays(viewDate, -1)];
  $("next").disabled = !data.days[addDays(viewDate, 1)];
  $("footer").replaceChildren(
    `Updated ${new Date(data.built).toLocaleString("en-US", { timeZone: TZ, dateStyle: "long", timeStyle: "short" })
      .replace(/\s([AP])M\b/, (m, x) => `\u00a0${x.toLowerCase()}.m.`)} (Boston time). `,
    "Recordings © their publishers: ",
    el("a", { href: "https://divineoffice.org/" }, "Divine Office"), ", ",
    el("a", { href: "https://www.singthehours.org/" }, "Sing the Hours"), ", ",
    el("a", { href: "https://bible.usccb.org/podcasts/audio" }, "USCCB"), ", ",
    el("a", { href: "https://rosaryarmy.com/pray/" }, "Rosary Army"), ", ",
    el("a", { href: "https://media.rss.com/dailycommuterrosary/" }, "Daily Commuter Rosary"), ", ",
    el("a", { href: "https://www.barroux.org/" }, "Abbaye Sainte-Madeleine du Barroux"),
    " (via ", el("a", { href: "https://barrouxchant.com/" }, "barrouxchant.com"), "), ",
    el("a", { href: "https://nashvilledominican.org/" }, "Nashville Dominicans"), ", ",
    el("a", { href: "https://www.dominicanajournal.org/" }, "Dominican friars"), ", ",
    el("a", { href: "https://www.youtube.com/@OPChant" }, "OPChant"), ", ",
    el("a", { href: "https://benedictinesofmary.org/" }, "Benedictines of Mary"), ", ",
    el("a", { href: "https://institute-christ-king.org/" }, "Institute of Christ the King"), ". ",
    "Calendar: ", el("a", { href: "https://litcal.johnromanodorazio.com/" }, "Liturgical Calendar API"), " (USA).");
}

// ---------- player: one track at a time, never auto-advances ----------
// Where you left off in each recording: "pos:<url>" -> [seconds, date saved].
const posKey = (src) => "pos:" + src;
function savedPos(src) {
  try { const v = JSON.parse(localStorage.getItem(posKey(src))); return Array.isArray(v) ? v[0] : 0; }
  catch { return 0; }
}
const savePos = (src, t) => localStorage.setItem(posKey(src), JSON.stringify([Math.floor(t), bostonNow().iso]));
function fmt(t) { t = Math.max(0, Math.floor(t || 0)); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60;
  return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s).padStart(2, "0"); }

function playTrack(track) {
  if (current && current.src === track.src) { audio.paused ? audio.play() : audio.pause(); return; }
  current = track;
  audio.src = track.src;
  const saved = savedPos(track.src);
  // Only if this is still the chosen track: a quick second tap must not inherit this position.
  audio.addEventListener("loadedmetadata", () => { if (current === track && saved > 5) audio.currentTime = saved; }, { once: true });
  audio.play().catch(err => showError(track, err));
  $("player").hidden = false;
  $("now").textContent = track.title;
  if ("mediaSession" in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: track.title, artist: track.artist, album: "Today’s Prayers",
      // The Chi-Rho on the lock screen and in Control Center.
      artwork: [{ src: new URL("artwork.png", location.href).href, sizes: "512x512", type: "image/png" },
                { src: new URL("icon.png", location.href).href, sizes: "180x180", type: "image/png" }] });
    navigator.mediaSession.setActionHandler("seekbackward", () => skip(-15));
    navigator.mediaSession.setActionHandler("seekforward", () => skip(30));
    // No previous/next: choosing what plays next is always done by hand.
    try { navigator.mediaSession.setActionHandler("previoustrack", null);
          navigator.mediaSession.setActionHandler("nexttrack", null); } catch (e) {}
  }
}
function showError(track, err) {
  // Not failures: the phone wants a tap first, or another choice replaced this one.
  if (err && (err.name === "NotAllowedError" || err.name === "AbortError")) return;
  $("now").textContent = `Couldn’t play “${track.title}”. Check your connection, then press Play again.`;
}
function skip(s) { audio.currentTime = Math.max(0, Math.min((audio.duration || 0), audio.currentTime + s)); }
function syncButtons() {
  $("toggle").textContent = audio.paused ? "Play" : "Pause";
  $("toggle").setAttribute("aria-label", audio.paused ? "Play" : "Pause");
  for (const b of document.querySelectorAll("button.play")) {
    const on = current && b.dataset.src === current.src && !audio.paused;
    const what = b.querySelector(".what");
    (what || b).textContent = on ? "Pause" : b.dataset.label;
    b.setAttribute("aria-label", `${on ? "Pause" : "Play"}: ${b.dataset.title}`);
  }
}

$("toggle").onclick = () => audio.paused ? audio.play() : audio.pause();
$("back").onclick = () => skip(-15);
$("fwd").onclick = () => skip(30);
$("seek").oninput = (e) => { audio.currentTime = +e.target.value; };
// Close: stop, keep the place, hide the bar. Play on any row brings it back.
function closePlayer() {
  const was = current;
  if (was) savePos(was.src, audio.currentTime);
  current = null;            // before pausing, so the pause handler saves nothing more
  audio.pause();
  audio.removeAttribute("src"); audio.load();   // let go of the stream
  $("player").hidden = true;
  if ("mediaSession" in navigator) navigator.mediaSession.metadata = null;
  syncButtons();
  // Keep keyboard focus on the page: back to that recording's Play button, if it is showing.
  const b = was && [...document.querySelectorAll("button.play")].find(b => b.dataset.src === was.src);
  if (b) b.focus();
}
$("close").onclick = closePlayer;
// Escape closes it too, on a computer; a menu that is open takes the Escape first.
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !e.defaultPrevented && !$("player").hidden) closePlayer();
});
let lastSave = 0;
audio.addEventListener("timeupdate", () => {
  $("seek").max = Math.floor(audio.duration || 0); $("seek").value = Math.floor(audio.currentTime);
  $("time").textContent = `${fmt(audio.currentTime)} / ${fmt(audio.duration)}`;
  if (current && Date.now() - lastSave > 5000) { savePos(current.src, audio.currentTime); lastSave = Date.now(); }
});
audio.addEventListener("play", syncButtons);
audio.addEventListener("pause", () => { syncButtons(); if (current) savePos(current.src, audio.currentTime); });
audio.addEventListener("ended", () => { if (current) localStorage.removeItem(posKey(current.src)); syncButtons(); });
audio.addEventListener("error", () => current && showError(current));

// ---------- navigation and refresh ----------
function go(iso, explicit) {
  viewDate = iso; explicitDate = explicit;
  const url = new URL(location.href);
  if (explicit) url.searchParams.set("date", iso); else url.searchParams.delete("date");
  history.replaceState(null, "", url);
  render();
}
$("prev").onclick = () => go(addDays(viewDate, -1), true);
$("next").onclick = () => go(addDays(viewDate, 1), true);
$("today").onclick = () => go(bostonNow().iso, false);

async function load() {
  try {
    const r = await fetch("data.json", { cache: "no-cache" });
    data = await r.json();
  } catch (e) {
    if (!data) { $("rows").replaceChildren(el("li", { class: "row" }, "Couldn’t load the prayer list. Check your connection and reopen.")); return; }
  }
  if (!explicitDate) viewDate = bostonNow().iso;   // never keep showing yesterday
  forgetPrayed();
  render();
}

// Forget prayed marks for days the page no longer has (it keeps only a few days back).
function forgetPrayed() {
  const oldest = Object.keys(data.days).sort()[0];
  if (!oldest) return;
  for (const k of Object.keys(localStorage)) {
    const date = (/^prayed:(\d{4}-\d{2}-\d{2}):/.exec(k) || [])[1];
    if (date && date < oldest) localStorage.removeItem(k);
  }
}

// Forget saved positions after 60 days (Rosary and antiphon recordings recur).
const forgetBefore = addDays(bostonNow().iso, -60);
for (const k of Object.keys(localStorage)) {
  if (!k.startsWith("pos:")) continue;
  let date; try { date = JSON.parse(localStorage.getItem(k))[1] || ""; } catch { date = ""; }
  if (date < forgetBefore) localStorage.removeItem(k);
}
const q = new URLSearchParams(location.search).get("date");
if (q && /^\d{4}-\d{2}-\d{2}$/.test(q)) { viewDate = q; explicitDate = true; }
load();
document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });
// Rolls the view over at midnight (and the Compline cutoff, and night colors)
// without touching whatever is playing. Redraws only when something changed.
const viewKey = () => { const n = bostonNow(); return [n.iso, complineDate(), isNight(n.hour),
  isEvening(n.hour), n.hour >= BARROUX_POSTED_HOUR, currentLittleHour(n.iso, n),
  SLOTS.filter(s => hourPassed(s.id, viewDate, n)).length].join("|"); };
let lastKey = null;
setInterval(() => {
  if (!data) return;
  if (!explicitDate && bostonNow().iso !== viewDate) { load(); return; }
  const k = viewKey(); if (k !== lastKey) { lastKey = k; render(); }
}, 60000);
