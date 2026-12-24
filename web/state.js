// What the page is showing, shared by app.js (which changes it) and the row builders
// (which read it), plus the time rules from time.js applied to it.
import { bostonAt, complineDateAt, barrouxStateAt } from "./time.js";

// data: the loaded data.json. viewDate: the day shown. explicitDate: a date was chosen
// (?date=, or the arrows). render: app.js sets it, so a row's menu can redraw the page.
// prayedChanged: app.js sets it too, so a Prayed box can update the button at the top.
// nextTrack: and this, so the player can offer the button at the top once a recording ends.
export const page = { data: null, viewDate: null, explicitDate: false, render: null, prayedChanged: null, nextTrack: null };

// ---------- dates (always Boston time; the rules are in time.js) ----------
export const bostonNow = () => bostonAt(new Date());
export const complineDate = () => complineDateAt(bostonNow(), page.viewDate, page.explicitDate);
export const barrouxState = (cd) => barrouxStateAt(cd, bostonNow(), bostonAt(new Date(page.data.built)));
