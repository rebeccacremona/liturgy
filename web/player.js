// The player: one track at a time, never auto-advances. The bar at the foot of the
// page, the Play buttons on the rows, and where you left off in each recording. When a
// recording plays to its end, the bar (and the lock screen) offers what the button at
// the top now suggests, loaded and paused: it starts only when Play is pressed.
import { $, el } from "./dom.js";
import { bostonNow, page } from "./state.js";
import { addDays } from "./time.js";
import { HOURS } from "./prayers.js";
import { savedPlace, savePlace, forgetPlace, forgetPlacesBefore, heard, markPrayed } from "./storage.js";

const audio = $("audio");
let current = null;
// Whether current's saved place has been put back (or it had none). Until then
// audio.currentTime is the 0 of a fresh load, and saving it would wipe that place.
let restored = false;
// Whether current is offered next (after a recording ended) and hasn't been played yet.
let offered = false;
// Each Play button's track, so the player can offer the button at the top as what comes next.
const tracks = new WeakMap();
export const trackOf = (button) => tracks.get(button);

// A two-line Play button: `opt.source` (who publishes or sings it, in small capitals) over `opt.what`
// (what it is and how long; "Play" when there is nothing to say), which reads "Pause" while this track plays.
// Outlined; the page fills the one that matches the button at the top. `track.prayed`, { date, id, part, also }: the row whose
// Prayed box it ticks when it plays to its end (`part`: which of Daytime Prayer's Hours;
// `also`: other rows it ticks too, as a Lauds that opens with the Invitatory).
export function playButton(track, opt) {
  const playing = current && current.src === track.src && !audio.paused;
  const what = opt.what || "Play";
  const button = el("button", {
    type: "button", class: "play opt",
    "data-src": track.src, "data-label": what, "data-title": track.title,
    "aria-label": `${playing ? "Pause" : "Play"}: ${track.title}`,
    onclick: () => playTrack(track),
  }, el("span", { class: "src" }, opt.source), el("span", { class: "what" }, playing ? "Pause" : what));
  tracks.set(button, track);
  return button;
}

// Where you left off in each recording (kept by storage.js).
function savePosition() {
  if (current && restored) savePlace(current.src, audio.currentTime, bostonNow().iso);
}
// Seconds as "4:05" or "1:02:05".
function fmt(seconds) {
  const t = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

function playTrack(track) {
  if (current && current.src === track.src) { toggle(); return; }
  loadTrack(track);
  audio.play().catch(err => showError(track, err));
}

// Put `track` in the player without playing it. `next`: it is offered next, which the bar
// and the lock screen say until it plays.
function loadTrack(track, next = false) {
  savePosition();                // the one being left: up to 5 s since the last save
  current = track; restored = false; offered = next;
  const saved = savedPlace(track.src);
  audio.src = track.src;
  // Only if this is still the chosen track: a quick second tap must not inherit this position.
  audio.addEventListener("loadedmetadata", () => {
    if (current !== track) return;
    if (saved > 5) audio.currentTime = saved;
    restored = true;
  }, { once: true });
  $("player").hidden = false;
  $("seek").max = 0; $("seek").value = 0; fillSeek();
  $("time").textContent = fmt(0);
  showTitle();
  if ("mediaSession" in navigator) {
    navigator.mediaSession.setActionHandler("play", lockScreenPlay);
    navigator.mediaSession.setActionHandler("pause", () => audio.pause());
    navigator.mediaSession.setActionHandler("seekbackward", () => skip(-15));
    navigator.mediaSession.setActionHandler("seekforward", () => skip(30));
    // No previous/next: choosing what plays next is always done by hand.
    try { navigator.mediaSession.setActionHandler("previoustrack", null);
          navigator.mediaSession.setActionHandler("nexttrack", null); } catch (e) {}
  }
}
// What is loaded (or offered next), in the bar and on the lock screen.
function showTitle() {
  const title = offered ? `Next: ${current.title}` : current.title;
  $("now").textContent = offered ? `${title}. Press Play to begin.` : title;
  if ("mediaSession" in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title, artist: current.artist, album: "Today’s Prayers",
      // The Chi-Rho on the lock screen and in Control Center.
      artwork: [{ src: new URL("artwork.png", location.href).href, sizes: "512x512", type: "image/png" },
                { src: new URL("icon.png", location.href).href, sizes: "180x180", type: "image/png" }] });
  }
}
// Play on the lock screen. A recording offered while the phone was locked has loaded nothing:
// the phone fetches no audio for a page in the background that isn't playing, and its own
// Play does nothing with an empty player. So start the load here, then play.
function lockScreenPlay() {
  if (!current) return;
  if (audio.readyState === 0) audio.load();
  audio.play().catch(err => current && showError(current, err));
}
function toggle() { audio.paused ? audio.play().catch(err => current && showError(current, err)) : audio.pause(); }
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
    b.querySelector(".what").textContent = on ? "Pause" : b.dataset.label;
    b.setAttribute("aria-label", `${on ? "Pause" : "Play"}: ${b.dataset.title}`);
  }
}

$("toggle").onclick = toggle;
$("back").onclick = () => skip(-15);
$("fwd").onclick = () => skip(30);
$("seek").oninput = (e) => { audio.currentTime = +e.target.value; fillSeek(); };
// The slider's track is filled up to the place: index.html draws it from --pct.
function fillSeek() {
  const s = $("seek");
  s.style.setProperty("--pct", (+s.max ? (100 * s.value / s.max) : 0) + "%");
}
// Close: stop, keep the place, hide the bar. Play on any row brings it back.
function closePlayer() {
  const was = current;
  savePosition();
  current = null; offered = false;   // before pausing, so the pause handler saves nothing more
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
// The bar's height, for the page's CSS (--player-h): room under the last Hour, and room the
// browser keeps clear when it scrolls a focused button into view, so the bar never covers it.
// A hidden bar measures 0. Zoomed in, or on a short screen, the bar is a large share of it.
new ResizeObserver(() => {
  document.documentElement.style.setProperty("--player-h", `${$("player").offsetHeight}px`);
}).observe($("player"));
// Escape closes it too, on a computer; a menu that is open takes the Escape first.
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !e.defaultPrevented && !$("player").hidden) closePlayer();
});
let lastSave = 0;
audio.addEventListener("timeupdate", () => {
  $("seek").max = Math.floor(audio.duration || 0); $("seek").value = Math.floor(audio.currentTime);
  fillSeek();
  $("time").textContent = `${fmt(audio.currentTime)} / ${fmt(audio.duration)}`;
  if (Date.now() - lastSave > 5000) { savePosition(); lastSave = Date.now(); }
});
audio.addEventListener("play", () => {
  if (offered) { offered = false; showTitle(); }   // the one offered next is now simply playing
  syncButtons();
});
audio.addEventListener("pause", () => { syncButtons(); savePosition(); });
// Played to its end: start it over next time, and tick its row's Prayed box (the antiphons have none).
audio.addEventListener("ended", () => {
  if (!current) return;
  forgetPlace(current.src);
  restored = false;          // so leaving it saves no place at its end
  syncButtons();
  const p = current.prayed;
  if (p) {
    heard(p.date, p.id, p.part, HOURS.map(([id]) => id));
    for (const id of p.also || []) markPrayed(p.date, id, true);
    page.render();
    offerNext();
  }
});
// After a prayer plays to its end: what the button at the top now suggests, if it plays here
// (not Sing the Hours’ Compline on YouTube). Not after the antiphons, which have no Prayed box, nor when
// browsing another date, when the button at the top is hidden.
function offerNext() {
  const next = page.nextTrack && page.nextTrack();
  if (next && next.src !== current.src) loadTrack(next, true);
}
audio.addEventListener("error", () => current && showError(current));

// Forget saved positions after 60 days (Rosary and antiphon recordings recur).
// Runs once, when the page first loads this module (before app.js loads data.json).
forgetPlacesBefore(addDays(bostonNow().iso, -60));
