// Everything the page keeps on the phone, in one place, so the README's Privacy section
// can be checked against it. The browser's local storage for this site holds only:
//   pref:<group>          the recording last used in a group (Rosary, Compline, each antiphon)
//   prayed:<date>:<prayer>  a Prayed mark, forgotten once its date drops off the page
//                         (and prayed:<date>:daytime/<hour>, one of Daytime Prayer's Hours heard)
//   pos:<recording URL>   where you left off, and the date, forgotten after 60 days
//   theme                 "day" or "night", chosen in the footer; absent means automatic
// and, for this visit only (session storage), variant:<prayer>:<date>, the recording
// picked from a menu (Mass: Vigil, Night, Dawn, Day…). Nothing here is ever sent anywhere.
// Nothing here reads the page or the clock, so tests/test-storage.mjs can check it in Node.

// ---------- remembered choices ----------
export const preferred = (group) => localStorage.getItem("pref:" + group);
export const prefer = (group, key) => localStorage.setItem("pref:" + group, key);

// ---------- Prayed marks ----------
// `prayer` is a row's id ("lauds", "mass", "rosary"…), here and below.
const prayedKey = (date, prayer) => `prayed:${date}:${prayer}`;
export const isPrayed = (date, prayer) => localStorage.getItem(prayedKey(date, prayer)) === "1";
export function markPrayed(date, prayer, prayed) {
  if (prayed) localStorage.setItem(prayedKey(date, prayer), "1");
  else {
    localStorage.removeItem(prayedKey(date, prayer));
    // Unticked by hand: forget its parts heard too (below), so it starts over.
    for (const k of Object.keys(localStorage))
      if (k.startsWith(prayedKey(date, prayer) + "/")) localStorage.removeItem(k);
  }
}
// A recording played to its end marks its row Prayed. A row of several recordings
// (Daytime Prayer: `part` is one of `parts`) keeps each one heard as prayed:<date>:<prayer>/<part>,
// and is marked only once all of them have been heard.
export function heard(date, prayer, part, parts) {
  if (!part) { markPrayed(date, prayer, true); return; }
  localStorage.setItem(prayedKey(date, `${prayer}/${part}`), "1");
  if (parts.every(p => isPrayed(date, `${prayer}/${p}`))) markPrayed(date, prayer, true);
}
// Forget marks for days before `oldest`, the first day the page still has.
export function forgetPrayedBefore(oldest) {
  for (const k of Object.keys(localStorage)) {
    const date = (/^prayed:(\d{4}-\d{2}-\d{2}):/.exec(k) || [])[1];
    if (date && date < oldest) localStorage.removeItem(k);
  }
}

// ---------- where you left off: "pos:<url>" -> [seconds, date saved] ----------
const posKey = (src) => "pos:" + src;
export function savedPlace(src) {
  try { const v = JSON.parse(localStorage.getItem(posKey(src))); return Array.isArray(v) ? v[0] : 0; }
  catch { return 0; }
}
export const savePlace = (src, seconds, today) =>
  localStorage.setItem(posKey(src), JSON.stringify([Math.floor(seconds), today]));
export const forgetPlace = (src) => localStorage.removeItem(posKey(src));
// Forget places saved before `date` (the Rosary and antiphon recordings recur).
export function forgetPlacesBefore(date) {
  for (const k of Object.keys(localStorage)) {
    if (!k.startsWith("pos:")) continue;
    let saved; try { saved = JSON.parse(localStorage.getItem(k))[1] || ""; } catch { saved = ""; }
    if (saved < date) localStorage.removeItem(k);
  }
}

// ---------- Day or Night, chosen in the footer (night.js reads it too) ----------
// null means automatic: night colors in dark mode or the night hours.
export const themeChoice = () => {
  const t = localStorage.getItem("theme");
  return t === "day" || t === "night" ? t : null;
};
export function chooseTheme(t) {
  if (t === "day" || t === "night") localStorage.setItem("theme", t);
  else localStorage.removeItem("theme");
}

// ---------- a menu's pick, this visit only ----------
const variantKey = (date, prayer) => `variant:${prayer}:${date}`;
export const menuPick = (date, prayer) => sessionStorage.getItem(variantKey(date, prayer));
export const pickFromMenu = (date, prayer, value) => sessionStorage.setItem(variantKey(date, prayer), value);
