// The prayers, as the rows show them: each one in breviary order with its source and
// Latin title, Daytime Prayer's three Hours, and the Marian antiphons after Compline
// with their recordings.

// Breviary order: the Invitatory opens the day's first Hour. textAt: the publisher
// of the read-along text (the recording's source may differ).
export const SLOTS = [
  { id: "invitatory", name: "Invitatory", source: "Divine Office", feed: "divineoffice", textAt: "Divine Office",
    page: "https://divineoffice.org/" },
  { id: "readings", name: "Office of Readings", source: "Divine Office", feed: "divineoffice", textAt: "Divine Office",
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
  { id: "compline", name: "Compline", source: "Sing the Hours", textAt: "Divine Office" },
];

// Latin titles, as in the Liturgia Horarum.
export const LATIN = { invitatory: "Invitatorium", lauds: "Ad Laudes matutinas", readings: "Ad Officium lectionis · Matins",
  mass: "Lectiones Missae", rosary: "Rosarium", daytime: "Ad Horam mediam", vespers: "Ad Vesperas",
  compline: "Ad Completorium" };

// How each source records its Hours.
export const KIND = { divineoffice: "Spoken", singthehours: "Sung", usccb: "Spoken" };

// Daytime Prayer's three Hours: [id, name, Latin name].
export const HOURS = [["midmorning", "Midmorning", "Terce"], ["midday", "Midday", "Sext"],
                      ["midafternoon", "Midafternoon", "None"]];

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
export const ANTIPHONS = {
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
