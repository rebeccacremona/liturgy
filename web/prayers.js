// The prayers, as the rows show them: each one in the order of the day with its source and
// Latin title, Daytime Prayer's three Hours, and the Marian antiphons after Compline
// with their recordings.

// The order of the day: the Invitatory opens the day's first Hour, Lauds. The Office of
// Readings may be prayed at any time of day; the page lists it late, right before Compline.
// textAt: the publisher of the read-along text (the recording's source may differ).
export const SLOTS = [
  { id: "invitatory", name: "Invitatory", source: "Divine Office", feed: "divineoffice", textAt: "Divine Office",
    page: "https://divineoffice.org/" },
  { id: "lauds", name: "Lauds", source: "Sing the Hours", feed: "singthehours", textAt: "Divine Office",
    page: "https://www.singthehours.org/listen" },
  { id: "mass", name: "Mass Readings", source: "USCCB", feed: "usccb", textAt: "USCCB",
    page: "https://bible.usccb.org/podcasts/audio" },
  { id: "daytime", name: "Daytime Prayer", source: "Divine Office", feed: "divineoffice", textAt: "Divine Office",
    page: "https://divineoffice.org/" },
  { id: "rosary", name: "Rosary", source: "Rosary Army" },
  { id: "vespers", name: "Vespers", source: "Sing the Hours", feed: "singthehours", textAt: "Divine Office",
    page: "https://www.singthehours.org/listen" },
  { id: "readings", name: "Office of Readings", source: "Divine Office", feed: "divineoffice", textAt: "Divine Office",
    page: "https://divineoffice.org/" },
  { id: "compline", name: "Compline", source: "Sing the Hours", textAt: "Divine Office" },
];

// Latin titles: the Hours' as in the Liturgia Horarum. Mass, the Rosary and "Matins" are the
// page's own labels, in the same style (see SOURCES.md).
export const LATIN = { invitatory: "Invitatorium", lauds: "Ad Laudes matutinas", readings: "Ad Officium lectionis · Matins",
  mass: "Lectiones Missae", rosary: "Rosarium", daytime: "Ad Horam mediam", vespers: "Ad Vesperas",
  compline: "Ad Completorium" };

// Daytime Prayer's three Hours: [id, name, Latin name].
export const HOURS = [["midmorning", "Midmorning", "Terce"], ["midday", "Midday", "Sext"],
                      ["midafternoon", "Midafternoon", "None"]];

// Marian antiphons after Compline. Each option: source (who sings it), style, at (the site
// it opens), url and duration (its length there, read 2026-12-29).
// "Dominican chant" and "Chant": plain chant. "Chant, arranged": the album
// credits an arranger for the traditional melody. "Harmony": a composed setting.
// Sources (checked 2026-12-19):
// - Nashville Dominicans (Dominican Sisters of St. Cecilia), on their own accounts:
//   audio from their 2016 album (SoundCloud) and a 2013 video (Vimeo).
// - Dominican House of Studies, Washington: Salve Regina on DominicanaVideo (YouTube).
// - OPChant: Dominican friars singing chant of the Dominican tradition (YouTube).
// - Sing the Hours (Chants & Rants), Alma in the simple tone (YouTube).
// - Institute of Christ the King, album "Gaudeamus Omnes" (2018), simple tone (YouTube).
// - Benedictines of Mary, Queen of Apostles: albums "Advent/Lent/Easter at
//   Ephesus" (2023): traditional chant (the Alma credits Mother Cecilia as arranger), and
//   settings by Aichinger (c. 1600) and Mother Cecilia (YouTube).
const FRIARS = "Dominican friars, Washington", OPCHANT = "OPChant, Dominican friars",
  BENEDICTINES = "Benedictines of Mary", ICK = "Institute of Christ the King";
const YT = "https://www.youtube.com/watch?v=";
export const ANTIPHONS = {
  salve: { name: "Salve Regina", options: [
    { source: "Nashville Dominicans", style: "Audio", at: "SoundCloud", url: "https://soundcloud.com/nashville-dominicans/5-salve-regina", duration: "2:59" },
    { source: "Nashville Dominicans", style: "Video", at: "Vimeo", url: "https://vimeo.com/78790623", duration: "3:51" },
    { source: FRIARS, style: "Dominican chant", at: "YouTube", url: YT + "PwM3C0_WpTw", duration: "3:14" }] },
  alma: { name: "Alma Redemptoris Mater", when: "Advent and Christmas", options: [
    { source: OPCHANT, style: "Dominican chant", at: "YouTube", url: YT + "0B6JbrKJeLw", duration: "1:38" },
    { source: "Sing the Hours", style: "Chant, simple tone", at: "YouTube", url: YT + "77gGArY13WU", duration: "1:00" },
    { source: BENEDICTINES, style: "Chant, arranged", at: "YouTube", url: YT + "O2f_TGTDfAg", duration: "1:55" }] },
  ave: { name: "Ave Regina caelorum", when: "Lent", options: [
    { source: OPCHANT, style: "Dominican chant", at: "YouTube", url: YT + "DO4eMvt9CkE", duration: "1:20" },
    { source: ICK, style: "Chant, simple tone", at: "YouTube", url: YT + "-vu3IN1nf_o", duration: "0:56" },
    { source: BENEDICTINES, style: "Chant", at: "YouTube", url: YT + "5dzGVtG-h0A", duration: "0:55" },
    { source: BENEDICTINES, style: "Harmony, Aichinger", at: "YouTube", url: YT + "x6nl6_f7tFg", duration: "2:25" }] },
  regina: { name: "Regina caeli", when: "Easter", options: [
    { source: OPCHANT, style: "Dominican chant", at: "YouTube", url: YT + "ifXI026h50Q", duration: "1:28" },
    { source: ICK, style: "Chant, simple tone", at: "YouTube", url: YT + "2QJPT2kp4PM", duration: "0:52" },
    { source: BENEDICTINES, style: "Harmony, Aichinger", at: "YouTube", url: YT + "ccoQ2266Ayk", duration: "2:17" },
    { source: BENEDICTINES, style: "Harmony, Mother Cecilia", at: "YouTube", url: YT + "8ZK_qAA5VQc", duration: "1:42" }] },
};
