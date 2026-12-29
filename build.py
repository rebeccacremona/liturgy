#!/usr/bin/env python3
"""Build the Today's Prayers site.

Reads the publishers' public podcast feeds, matches each recording to the
*prayer date* it is for (never the upload date), and writes site/data.json
next to a copy of web/ (the page, its scripts, fonts and icons). The page
picks today's date in the browser.

Standard library only. Run:  python3 build.py
"""
import datetime as dt
import json
import re
import shutil
import subprocess
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from zoneinfo import ZoneInfo

TZ = ZoneInfo("America/New_York")
ROOT = Path(__file__).resolve().parent
OUT = ROOT / "site"
# The last good copy of each feed. The workflow keeps it between builds (actions/cache).
CACHE = ROOT / "feed-cache"
CACHE_MAX_DAYS = 3   # older than this, a saved copy is too thin to publish from

# How many days around today to publish. USCCB posts ~6 weeks ahead,
# Divine Office ~10 days, Sing the Hours ~1 day.
DAYS_BACK, DAYS_AHEAD = 3, 21

ITUNES = "{http://www.itunes.com/dtds/podcast-1.0.dtd}"
MONTHS = {m: i for i, m in enumerate(
    ["january", "february", "march", "april", "may", "june", "july",
     "august", "september", "october", "november", "december"], 1)}

# Rosary Army, https://rosaryarmy.com/pray/ (verified 2026-12-19).
ROSARY_ARMY = "https://rosaryarmy.com/wp-content/uploads/2025/02/"
ROSARY = {
    "Joyful": (ROSARY_ARMY + "RosaryJoyful-1.mp3", ROSARY_ARMY + "ScripturalRosaryJoyful.mp3"),
    "Sorrowful": (ROSARY_ARMY + "RosarySorrowful.mp3", ROSARY_ARMY + "ScripturalRosarySorrowful.mp3"),
    "Glorious": (ROSARY_ARMY + "RosaryGlorious.mp3", ROSARY_ARMY + "ScripturalRosaryGlorious.mp3"),
    "Luminous": (ROSARY_ARMY + "RosaryLuminous.mp3", ROSARY_ARMY + "ScripturalRosaryLuminous.mp3"),
}
# Their lengths, (standard, scriptural): fixed files, measured 2026-12-29.
ROSARY_LENGTHS = {"Joyful": ("20:28", "28:46"), "Sorrowful": ("19:54", "27:33"),
                  "Glorious": ("20:05", "25:00"), "Luminous": ("21:04", "29:11")}
# Monday=0 ... Sunday=6
ROSARY_BY_WEEKDAY = ["Joyful", "Sorrowful", "Glorious", "Luminous",
                     "Sorrowful", "Joyful", "Glorious"]

# Sing the Hours Compline on the Chants & Rants YouTube channel, playlist
# PLTznj9fyCSlDnwpS21E4VqMGNOrRj5F5_ (verified 2026-12-19). "Saturday" is
# Night Prayer I of Sunday; "Sunday" is Night Prayer II.
COMPLINE_VIDEOS = {
    "sat": "U12i0hDdvTk", "sun": "L3QXb0zjy1I", "mon": "z6846LKFd8U",
    "tue": "DEDl8FPLYcQ", "wed": "vmoSnWgwo-E", "thu": "lmIKCDQgOjo",
    "fri": "G-HO5ebWR2s",
}
# Seasonal sets on the same channel, one video per night (verified 2026-12-19
# by title and description, e.g. "Compline ... for Mondays in Lent"). There
# is no Christmas set: Christmas uses the year-round videos.
COMPLINE_SEASONAL = {
    "Advent": {"sat": "6c4V-Yi3Ufs", "sun": "_0PdWXM5qCU", "mon": "N4d8xTnoTQs",
               "tue": "5RIwecw6og8", "wed": "6TatH_eUXcI", "thu": "3N-dpjkPreA",
               "fri": "Ot8dj8eNpn0"},
    "Lent": {"sat": "nFk_UndcZok", "sun": "Pca_HQIf0sM", "mon": "kzShL4IS24s",
             "tue": "_xUrT0nDbdk", "wed": "M4DbnKxUEnY", "thu": "Wpac_TJprE8",
             "fri": "pYun3plT6hQ"},
    "Easter": {"sat": "idI5h3nqp5A", "sun": "7T7OHgMvM8g", "mon": "dcViEusVXYM",
               "tue": "H0QZf_TvF9Y", "wed": "f0GwfI9Fp-g", "thu": "G8tLjGM2p5U",
               "fri": "kcGpYLfUVzI"},
}
COMPLINE_EASTER_OCTAVE = "IxWvd0M_CJI"   # "Compline for the Octave of Easter"
COMPLINE_PLAYLIST = "https://www.youtube.com/playlist?list=PLTznj9fyCSlDnwpS21E4VqMGNOrRj5F5_"
# Each video's length, by its id (read from YouTube 2026-12-29). The videos are a fixed
# set, so the build asks YouTube nothing; a video added above without a length here
# simply shows none.
COMPLINE_LENGTHS = {
    "U12i0hDdvTk": "12:01", "L3QXb0zjy1I": "11:35", "z6846LKFd8U": "10:58", "DEDl8FPLYcQ": "10:39",
    "vmoSnWgwo-E": "11:54", "lmIKCDQgOjo": "10:40", "G-HO5ebWR2s": "10:41",
    "6c4V-Yi3Ufs": "12:10", "_0PdWXM5qCU": "12:09", "N4d8xTnoTQs": "11:18", "5RIwecw6og8": "11:03",
    "6TatH_eUXcI": "11:31", "3N-dpjkPreA": "10:51", "Ot8dj8eNpn0": "10:45",
    "nFk_UndcZok": "10:54", "Pca_HQIf0sM": "11:19", "kzShL4IS24s": "10:15", "_xUrT0nDbdk": "10:11",
    "M4DbnKxUEnY": "11:17", "Wpac_TJprE8": "10:23", "pYun3plT6hQ": "10:25",
    "idI5h3nqp5A": "12:09", "7T7OHgMvM8g": "12:21", "dcViEusVXYM": "10:35", "H0QZf_TvF9Y": "10:38",
    "f0GwfI9Fp-g": "11:12", "G8tLjGM2p5U": "10:20", "kcGpYLfUVzI": "10:51",
    "IxWvd0M_CJI": "11:58",
}
DAY_NAMES = {"mon": "Monday", "tue": "Tuesday", "wed": "Wednesday", "thu": "Thursday",
             "fri": "Friday", "sat": "Saturday", "sun": "Sunday"}
WEEKDAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]


def items(xml_bytes):
    root = ET.fromstring(xml_bytes)
    for it in root.find("channel").findall("item"):
        enc = it.find("enclosure")
        yield {
            "title": " ".join((it.findtext("title") or "").split()),
            "audio": enc.get("url") if enc is not None else None,
            "link": (it.findtext("link") or "").strip() or None,
            "duration": (it.findtext(ITUNES + "duration") or "").strip() or None,
            "notes": it.findtext("description") or "",   # show notes, as HTML
        }


def norm_duration(d):
    """'3:51' / '00:19:00' -> '3:51' / '19:00'."""
    if not d or not re.fullmatch(r"[\d:]+", d):
        return None
    parts = [int(p) for p in d.split(":")]
    secs = 0
    for p in parts:
        secs = secs * 60 + p
    h, rem = divmod(secs, 3600)
    m, s = divmod(rem, 60)
    return f"{h}:{m:02d}:{s:02d}" if h else f"{m}:{s:02d}"


# ---------------------------------------------------------------- Divine Office
# Recordings used, by the id they are filed under for the day. Night Prayer is
# "nightprayer", not "compline": it is not a row of its own but one of Compline's
# recordings, beside Sing the Hours' videos. compline_for() files it under "spoken",
# a name the page no longer shows (Divine Office's Hours are sometimes sung).
DO_PRAYERS = {"Invitatory": "invitatory", "OfficeOfReadings": "readings",
              "MidmorningPrayer": "midmorning", "MiddayPrayer": "midday",
              "MidafternoonPrayer": "midafternoon", "NightPrayer": "nightprayer"}
DAYTIME = ["midmorning", "midday", "midafternoon"]
# Read-along text pages, by the row they serve. Sing the Hours sings the same
# US translation, so Lauds and Vespers link to Divine Office's text too.
DO_TEXT = {"Invitatory": "invitatory", "OfficeOfReadings": "readings",
           "MorningPrayer": "lauds", "MidmorningPrayer": "midmorning", "MiddayPrayer": "midday",
           "MidafternoonPrayer": "midafternoon", "EveningPrayer": "vespers",
           "NightPrayer": "compline"}


def do_prayer_date(url):
    q = urllib.parse.parse_qs(urllib.parse.urlsplit(url or "").query)
    prayer, date = q.get("prayer", [None])[0], q.get("date", [None])[0]
    if not date or not re.fullmatch(r"\d{8}", date):
        return prayer, None
    return prayer, f"{date[:4]}-{date[4:6]}-{date[6:]}"


def parse_divineoffice(xml_bytes):
    """Match on the prayer and date the publisher puts in the audio URL,
    e.g. ...psalm95.mp3?prayer=Invitatory&date=20261219."""
    out, text = {}, {}
    for it in items(xml_bytes):
        prayer, iso = do_prayer_date(it["link"])
        if prayer in DO_TEXT and iso:
            text.setdefault(iso, {}).setdefault(DO_TEXT[prayer], it["link"])
        if not it["audio"]:
            continue
        prayer, iso = do_prayer_date(it["audio"])
        if prayer not in DO_PRAYERS or not iso:
            continue
        entry = {"audio": it["audio"], "duration": norm_duration(it["duration"]),
                 "source_title": it["title"]}
        if prayer == "NightPrayer":
            entry["form"] = night_prayer_form(it["audio"])
        out.setdefault(iso, {}).setdefault(DO_PRAYERS[prayer], []).append(entry)
    for iso, links in text.items():
        out.setdefault(iso, {})["text"] = links
    return out


def night_prayer_form(url):
    """Which weekly Night Prayer Divine Office uses, from its file name:
    divine-ord-sun-np1.mp3 -> 'sat' (Night Prayer I, the Saturday form),
    divine-ord-sun-np2...  -> 'sun', divine-ord-fri-np...  -> 'fri'."""
    name = urllib.parse.urlsplit(url).path.rsplit("/", 1)[-1].lower()
    m = re.search(r"-(sun|mon|tue|wed|thu|fri|sat)-np(1|2)?", name)
    if not m:
        return None
    day, n = m.groups()
    if day == "sun":
        return "sat" if n == "1" else "sun"
    return day


# --------------------------------------------------------------- Sing the Hours
STH_RE = re.compile(
    r"(\d{1,2})\.(\d{1,2})\.(\d{2,4})\s*\|[^|]*\|\s*(Lauds|Vespers(?:\s+(I{1,2}))?)\s*$", re.I)
# The show notes list the parts of the Hour. Lauds usually opens with "Introductory Rite:
# O God, come to my assistance"; on some days (Christmas Eve and Christmas 2026) with
# "Invitatory: Psalm 95" instead. The colon matters: the copyright lines mention "Invitatories".
STH_INVITATORY_RE = re.compile(r"\bInvitatory\s*:")


def parse_singthehours(xml_bytes):
    """Titles look like 'Divine Office 12.19.26 | Saturday Morning Prayer | Lauds'."""
    out = {}
    for it in items(xml_bytes):
        m = STH_RE.search(it["title"])
        if not m or not it["audio"]:
            continue
        month, day, year, hour, vespers_number = m.groups()   # vespers_number: "I", "II" or None
        year = int(year) + (2000 if len(year) == 2 else 0)
        try:
            iso = dt.date(year, int(month), int(day)).isoformat()
        except ValueError:
            continue
        slot = "lauds" if hour.lower() == "lauds" else "vespers"
        rec = {"audio": it["audio"], "duration": norm_duration(it["duration"]),
               "source_title": it["title"],
               "variant": f"Vespers {vespers_number}" if vespers_number else None}
        if slot == "lauds" and STH_INVITATORY_RE.search(it["notes"]):
            rec["invitatory"] = True   # this Lauds opens with the Invitatory
        out.setdefault(iso, {}).setdefault(slot, []).append(rec)
    return out


# -------------------------------------------------------- St. Helena Ministries
# "Daily Prayer with the Divine Office": the Office of Readings, Lauds, Vespers and
# Compline each day, offered beside the other publishers' recordings of the same Hour.
STHELENA_RE = re.compile(
    r"[-–—]\s*(Office of Readings|Morning Prayer|Evening Prayer|Night Prayer)(?:\s+(I{1,2}))?\b[^|]*"
    r"\|\s*Divine Office\s*\(\s*([A-Za-z]+)\s+(\d{1,2})\s*,\s*(\d{4})\s*\)\s*$")
STHELENA_SLOTS = {"office of readings": "readings", "morning prayer": "lauds",
                  "evening prayer": "vespers", "night prayer": "compline"}


def parse_sthelena(xml_bytes):
    """Titles look like 'Feast of the Holy Innocents, Martyrs – Evening Prayer (Vespers) |
    Divine Office (December 28, 2026)'. The date is the liturgical day's, so Evening
    Prayer I (the evening before a Sunday or solemnity) is filed under the day before
    its date, where it takes the place of that day's own Vespers. One recording per
    Hour per day. Titles before December 2026 had another form ('11/30/2026: Feast of
    St. Andrew, Apostle, Lauds (Morning Prayer)') and are ignored."""
    out = {}
    for it in items(xml_bytes):
        m = STHELENA_RE.search(it["title"])
        if not m or not it["audio"]:
            continue
        hour, number, month, day, year = m.groups()   # number: "I", "II" or None
        if month.lower() not in MONTHS:
            continue
        try:
            date = dt.date(int(year), MONTHS[month.lower()], int(day))
        except ValueError:
            continue
        slot = STHELENA_SLOTS[hour.lower()]
        first_vespers = slot == "vespers" and number == "I"
        if first_vespers:
            date -= dt.timedelta(days=1)
        rec = {"audio": it["audio"], "duration": norm_duration(it["duration"]),
               "source_title": it["title"],
               "variant": f"Vespers {number}" if slot == "vespers" and number else None}
        hours = out.setdefault(date.isoformat(), {})
        if slot not in hours or first_vespers:
            hours[slot] = rec
    return out


# ------------------------------------------------------------------------ USCCB
USCCB_RE = re.compile(
    r"for\s+([A-Za-z]+)\s+(\d{1,2})\s*,\s*(\d{4})\s*(?:[-–—]\s*)?(.*)$")


def parse_usccb(xml_bytes):
    """Titles look like 'Daily Mass Reading Podcast for December 25, 2026 - Dawn'.
    Labels vary in case and spacing ('May 14 , 2026-ASCENSION', 'EXT VIGIL')."""
    out = {}
    for it in items(xml_bytes):
        m = USCCB_RE.search(it["title"])
        if not m or not it["audio"]:
            continue
        month, day, year, label = m.groups()
        if month.lower() not in MONTHS:
            continue
        try:
            date = dt.date(int(year), MONTHS[month.lower()], int(day))
        except ValueError:
            continue
        label = label.strip(" -–—") or None
        if label:
            label = label.title().replace("Ext ", "Extended ")
        out.setdefault(date.isoformat(), {}).setdefault("mass", []).append({
            "audio": it["audio"], "duration": norm_duration(it["duration"]),
            "source_title": it["title"], "variant": label})
    for iso, slots in out.items():
        note = mark_mass_default(dt.date.fromisoformat(iso), slots["mass"])
        if note:
            slots["mass_note"] = note
    return out


# Mass variants in the order the menu lists them; any other label comes after.
MASS_ORDER = ["Vigil", "Extended Vigil", "Night", "Dawn", "Morning", "Day"]


def mark_mass_default(date, recs):
    """Sort one day's Mass recordings and mark the default: "Day", else the only
    recording, else the only unlabeled one. Otherwise none, and the page asks the
    user to choose. May relabel the default: an unlabeled one becomes "Weekday",
    and on the Sunday after Boston's Thursday Ascension, "Seventh Sunday of Easter".
    Returns a note for the day, or None."""
    recs.sort(key=lambda r: MASS_ORDER.index(r["variant"]) if r["variant"] in MASS_ORDER
              else len(MASS_ORDER))
    default = next((r for r in recs if r["variant"] == "Day"), None)
    unlabeled = [r for r in recs if r["variant"] is None]
    if default is None and len(recs) == 1:
        default = recs[0]
    elif default is None and len(unlabeled) == 1:
        # e.g. Thanksgiving: the day's ordinary readings plus an optional
        # "Thanksgiving" Mass. Default to the ordinary readings, offer both.
        default = unlabeled[0]
        default["variant"] = "Weekday"
    note = None
    ascension = any((r["variant"] or "").startswith("Ascension") for r in recs)
    if (date.weekday() == 6 and ascension and default is not None
            and not default["variant"].startswith("Ascension")):
        # Boston kept the Ascension on Thursday (Thursday's "Ascension"
        # recording is the right one there). Today is the Seventh Sunday.
        default["variant"] = "Seventh Sunday of Easter"
        note = ("USCCB also lists the Ascension today, for dioceses that "
                "moved it to Sunday. Boston kept it on Thursday.")
    for r in recs:
        r["default"] = r is default
    return note


# ------------------------------------------------------------------- Le Barroux
BARROUX_RE = re.compile(r"^Compline for (\d{4}-\d{2}-\d{2})$")
# The feed gives no lengths. Each night's file is a fixed 38-minute capture of the
# livestream (the same to the second on 26, 27 and 28 December 2026).
BARROUX_LENGTH = "38:00"


def parse_barroux(xml_bytes):
    """Titles look like 'Compline for 2026-12-18'; other Hours are ignored."""
    out = {}
    for it in items(xml_bytes):
        m = BARROUX_RE.match(it["title"])
        if m and it["audio"]:
            out[m.group(1)] = {"audio": it["audio"], "source_title": it["title"],
                               "duration": norm_duration(it["duration"]) or BARROUX_LENGTH}
    return out


# ------------------------------------------------------- Daily Commuter Rosary
COMMUTER_RE = re.compile(r"^(\w+day)\s*-\s*([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})$")


def parse_commuter(xml_bytes):
    """Titles look like 'Friday - December 18, 2026'. Posted Monday-Friday.
    The weekday in the title must agree with the date, or the item is skipped."""
    out = {}
    for it in items(xml_bytes):
        m = COMMUTER_RE.match(it["title"])
        if not m or not it["audio"]:
            continue
        weekday, month, day, year = m.groups()
        if month.lower() not in MONTHS:
            continue
        try:
            date = dt.date(int(year), MONTHS[month.lower()], int(day))
        except ValueError:
            continue
        if date.strftime("%A").lower() != weekday.lower():
            continue
        out[date.isoformat()] = {"audio": it["audio"], "source_title": it["title"],
                                 "duration": norm_duration(it["duration"])}
    return out


# ---------------------------------------------------------- Liturgical calendar
SEASONS = {"ADVENT": "Advent", "CHRISTMAS": "Christmas", "LENT": "Lent",
           "EASTER_TRIDUUM": "Easter Triduum", "EASTER": "Easter",
           "ORDINARY_TIME": "Ordinary Time"}
# The API's lowest grades. Anything higher (memorial, feast, solemnity...) outranks them.
WEEKDAY, COMMEMORATION, OPTIONAL_MEMORIAL = 0, 1, 2


def litcal_years(start, end):
    """Liturgical years covering start..end. Advent begins Nov 27 at the
    earliest, so a date from then on may belong to the next year."""
    years = set()
    for d in (start, end):
        years.add(d.year)
        if (d.month, d.day) >= (11, 27):
            years.add(d.year + 1)
    return sorted(years)


def parse_litcal(json_bytes):
    """{iso: {name, color, season, also}} from one liturgical year.
    The day is the highest-ranked celebration (vigil Masses skipped). When
    nothing outranks an optional memorial, the weekday is the day and the
    optional memorials and commemorations are listed under "also"."""
    by_date = {}
    for position, event in enumerate(json.loads(json_bytes)["litcal"]):
        if event.get("is_vigil_mass"):
            continue
        by_date.setdefault(event["date"][:10], []).append((event["grade"], position, event))
    out = {}
    for iso, events in by_date.items():
        # The highest grade wins; on a tie, the later entry (Holy Thursday, not the Chrism Mass).
        grade, _, day = max(events, key=lambda ev: ev[:2])
        also = []
        if grade <= OPTIONAL_MEMORIAL:
            weekday = next((event for g, _, event in events if g == WEEKDAY), None)
            if weekday:
                day = weekday
                also = [clean_name(event["name"]) for g, _, event in events
                        if g in (COMMEMORATION, OPTIONAL_MEMORIAL)]
        out[iso] = {"name": clean_name(day["name"]), "color": (day.get("color") or [None])[0],
                    "season": SEASONS.get(day.get("liturgical_season")), "also": also}
    return boston_ascension(out)


def boston_ascension(days):
    """The US calendar keeps the Ascension on the Seventh Sunday of Easter, but
    the Boston province keeps it on Thursday. Move it, and give the Sunday back."""
    for iso, d in list(days.items()):
        date = dt.date.fromisoformat(iso)
        if d["name"] == "Ascension" and date.weekday() == 6:
            thu = (date - dt.timedelta(days=3)).isoformat()
            days[thu] = {**d, "also": [],
                         "note": "Boston keeps the Ascension today. Divine Office and Sing the "
                                 "Hours may follow the US date, Sunday: check their titles."}
            days[iso] = {"name": "Seventh Sunday of Easter", "color": "white", "season": "Easter",
                         "also": [], "note": "Much of the US keeps the Ascension today. "
                                             "Boston kept it on Thursday."}
    return days


def clean_name(name):
    return re.sub(r"^\[\s*USA?\s*\]\s*", "", name).strip()


# ---------------------------------------------------------------- assemble days
def easter(year):
    """Gregorian Easter Sunday (anonymous Gregorian algorithm)."""
    a, b, c = year % 19, year // 100, year % 100
    d, e = divmod(b, 4)
    g = (8 * b + 13) // 25
    h = (19 * a + b - d - g + 15) % 30
    i, k = divmod(c, 4)
    l = (32 + 2 * e + 2 * i - h - k) % 7
    m = (a + 11 * h + 22 * l) // 451
    month, day = divmod(h + l - 7 * m + 114, 31)
    return dt.date(year, month, day + 1)


def night_season(date, litcal, eve=False):
    """The season of Compline on the night of `date`. Saturday night is Night
    Prayer I of Sunday, so it takes Sunday's season; so does any night that
    Divine Office marks as Night Prayer I (`eve`, e.g. Christmas Eve).
    None if unknown."""
    lit = litcal.get(date.isoformat())
    nxt = litcal.get((date + dt.timedelta(days=1)).isoformat())
    if nxt and (date.weekday() == 5 or eve):
        lit = nxt
    return (lit or {}).get("season")


def compline_for(date, do_day, litcal=None):
    """Which Sing the Hours video: the night's form (from Divine Office's
    Night Prayer, else the weekday) in the set for the night's season."""
    night_prayers = (do_day or {}).get("nightprayer") or []
    form = night_prayers[0].get("form") if night_prayers else None
    confirmed = form is not None
    if not form:
        form = WEEKDAY_KEYS[date.weekday()]
    season = night_season(date, litcal or {}, eve=confirmed and form == "sat")
    e = easter(date.year)
    if season and e - dt.timedelta(days=1) <= date <= e + dt.timedelta(days=7):
        video, label, video_set = COMPLINE_EASTER_OCTAVE, "Easter Octave Compline", "Easter Octave"
    else:
        # The Triduum's Night Prayer is in the Lenten style (no alleluia).
        video_set = {"Easter Triduum": "Lent"}.get(season, season)
        if video_set in COMPLINE_SEASONAL:
            video = COMPLINE_SEASONAL[video_set][form]
            label = f"{DAY_NAMES[form]} Compline · {video_set} set"
        else:
            video, label, video_set = COMPLINE_VIDEOS[form], f"{DAY_NAMES[form]} Compline", None
    return {
        "video": video,
        "url": f"https://www.youtube.com/watch?v={video}",
        "duration": COMPLINE_LENGTHS.get(video),
        "form_label": label,
        "video_set": video_set,          # None: the year-round videos
        "season": season,
        "season_known": season is not None,
        "matched_by": "divineoffice" if confirmed else "weekday",
        "spoken": night_prayers[0] if night_prayers else None,
    }


ANTIPHON_BY_SEASON = {"Advent": "alma", "Christmas": "alma", "Lent": "ave",
                      "Easter Triduum": "ave", "Easter": "regina", "Ordinary Time": "salve"}


def antiphon_for(date, litcal):
    """The Marian antiphon after Compline on the night of `date`, by season
    (current Liturgy of the Hours). Saturday night is Night Prayer I of
    Sunday, so it takes Sunday's season: the eve of Advent gets the Alma,
    Holy Saturday night the Regina caeli. Returns (antiphon, older_custom):
    older_custom is "alma" in Ordinary Time up to Feb 2: by older custom, the
    Alma was kept until Candlemas. (None, None) if the season is unknown."""
    key = ANTIPHON_BY_SEASON.get(night_season(date, litcal))
    older = "alma" if key == "salve" and (date.month, date.day) <= (2, 2) else None
    return key, older


def latin_recent(iso, barroux, days=7):
    """The latest Le Barroux Compline before `iso`, within a week: a stand-in
    when that night's recording is missing. Monastic Compline is nearly the
    same every night (Psalms 4, 91 and 134 daily)."""
    earliest = (dt.date.fromisoformat(iso) - dt.timedelta(days=days)).isoformat()
    prior = [k for k in barroux if earliest <= k < iso]
    return {**barroux[max(prior)], "date": max(prior)} if prior else None


def assemble(today, divineoffice, singthehours, usccb, barroux=None, commuter=None, litcal=None,
             sthelena=None):
    barroux, commuter, litcal, sthelena = barroux or {}, commuter or {}, litcal or {}, sthelena or {}
    days = {}
    for offset in range(-DAYS_BACK, DAYS_AHEAD + 1):
        date = today + dt.timedelta(days=offset)
        iso = date.isoformat()
        do_day = divineoffice.get(iso, {})
        sth_day = singthehours.get(iso, {})
        usccb_day = usccb.get(iso, {})
        sh_day = sthelena.get(iso, {})
        mysteries = ROSARY_BY_WEEKDAY[date.weekday()]
        antiphon, antiphon_older = antiphon_for(date, litcal)
        days[iso] = {
            "liturgical": litcal.get(iso),
            "text": {**do_day.get("text", {}),
                     "mass": f"https://bible.usccb.org/bible/readings/{date:%m%d%y}.cfm"},
            "invitatory": do_day.get("invitatory", []),
            "lauds": sth_day.get("lauds", []),
            "readings": do_day.get("readings", []),
            "mass": usccb_day.get("mass", []),
            "mass_note": usccb_day.get("mass_note"),
            "rosary": {"mysteries": mysteries,
                       "standard": ROSARY[mysteries][0],
                       "scriptural": ROSARY[mysteries][1],
                       "durations": dict(zip(("standard", "scriptural"), ROSARY_LENGTHS[mysteries])),
                       "commuter": commuter.get(iso)},
            "daytime": {h: do_day.get(h, []) for h in DAYTIME},
            "vespers": sth_day.get("vespers", []),
            # St. Helena's recording of each of these Hours, where it has one (Compline's
            # is with Compline's other recordings, below).
            "sthelena": {h: sh_day[h] for h in ("readings", "lauds", "vespers") if h in sh_day},
            "compline": {**compline_for(date, do_day, litcal),
                         "sthelena": sh_day.get("compline"),
                         "latin": barroux.get(iso),
                         "latin_recent": None if iso in barroux else latin_recent(iso, barroux),
                         "antiphon": antiphon,
                         "antiphon_older": antiphon_older},
        }
    return days


# ------------------------------------------------------------------------ feeds
# Each feed's address and the parser for it.
FEEDS = {
    "divineoffice": ("https://divineoffice.org/feed/podcast/", parse_divineoffice),
    "singthehours": ("https://feeds.castos.com/x8g54", parse_singthehours),
    "usccb": ("https://feeds.soundcloud.com/users/soundcloud:users:838970026/sounds.rss",
              parse_usccb),
    # Unofficial: an independent project's recordings of the Abbaye
    # Sainte-Madeleine du Barroux's public livestream (https://barrouxchant.com/).
    "barroux": ("https://barrouxchant.com/podcast.rss", parse_barroux),
    "commuter": ("https://media.rss.com/dailycommuterrosary/feed.xml", parse_commuter),
    # St. Helena Ministries, https://sthelenaministries.com/. The feed holds every
    # episode since 2022 (about 13 MB in December 2026).
    "sthelena": ("https://anchor.fm/s/7545aa7c/podcast/rss", parse_sthelena),
}
# Optional sources: if one fails, only its buttons (or the day's celebration) are
# affected and the build still publishes. A failed core feed fails the build.
OPTIONAL_FEEDS = {"barroux", "commuter", "litcal", "sthelena"}
# The day's celebration and color, US calendar (Epiphany and Corpus Christi
# on Sunday). One file per *liturgical* year: 2027 runs from Advent 2026 to
# the Saturday before Advent 2027. The Boston province keeps the Ascension on
# Thursday; boston_ascension() moves it there.
LITCAL = "https://litcal.johnromanodorazio.com/api/dev/calendar/nation/US/{year}"


def fetch(url, timeout=30):
    req = urllib.request.Request(url, headers={"User-Agent": "todays-prayers-builder/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


# A feed sometimes returns a broken page (Divine Office, to GitHub's runners, several
# times on 2026-12-19). Try again after a pause before giving up.
RETRY_WAITS = (20, 60)   # seconds before the 2nd and 3rd tries


def with_retries(name, job, waits=RETRY_WAITS, sleep=time.sleep):
    for wait in (*waits, None):
        try:
            return job()
        except Exception as e:
            if wait is None:
                raise
            print(f"retrying {name} in {wait}s: {e}", file=sys.stderr)
            sleep(wait)


def get_feed(name, url, parse, timeout=30, cache=CACHE, fetch=fetch, sleep=time.sleep, now=time.time):
    """Fetch and parse a feed, with retries. Each good copy is saved; when the feed
    fails, the saved copy (up to CACHE_MAX_DAYS old) is used instead.
    Returns (parsed, saved_at): saved_at is None for a fresh copy, else when the copy was saved."""
    def job():
        raw = fetch(url, timeout=timeout)
        try:
            return raw, parse(raw)
        except Exception as e:   # say what was received, so the cause can be seen in the log
            raise ValueError(f"{e}; received {len(raw)} bytes starting {raw[:160]!r}") from e
    path = cache / name
    try:
        raw, result = with_retries(name, job, sleep=sleep)
    except Exception as e:
        if not path.exists() or now() - path.stat().st_mtime > CACHE_MAX_DAYS * 86400:
            raise
        saved_at = dt.datetime.fromtimestamp(path.stat().st_mtime, TZ).isoformat(timespec="minutes")
        print(f"warning: {name}: using the copy saved {saved_at}, after: {e}", file=sys.stderr)
        return parse(path.read_bytes()), saved_at
    cache.mkdir(exist_ok=True)
    path.write_bytes(raw)
    return result, None


def version(run=subprocess.run):
    """The page's version: the latest tag, plus commits since and the commit when past it
    ("v4", or "v4-1-gf9aff82"). None when git or the tags are missing, and the page then
    shows none. The workflow checks out the full history so the tags are there."""
    try:
        out = run(["git", "describe", "--tags"], cwd=ROOT, capture_output=True, text=True, timeout=10)
    except (OSError, subprocess.SubprocessError):
        return None
    if out.returncode != 0:
        return None
    return out.stdout.strip() or None


def main():
    now = dt.datetime.now(TZ)
    parsed, status, saved = {}, {}, {}
    for name, (url, parse) in FEEDS.items():
        try:
            parsed[name], saved[name] = get_feed(name, url, parse)
            status[name] = "ok"
        except Exception as e:  # one bad feed only affects its own rows
            print(f"warning: {name}: {e}", file=sys.stderr)
            parsed[name], status[name] = {}, f"error: {type(e).__name__}"
    parsed["litcal"], status["litcal"] = {}, "ok"
    try:
        for year in litcal_years(now.date() - dt.timedelta(days=DAYS_BACK),
                                 now.date() + dt.timedelta(days=DAYS_AHEAD)):
            result, saved[f"litcal-{year}"] = get_feed(f"litcal-{year}", LITCAL.format(year=year),
                                                       parse_litcal, timeout=60)
            parsed["litcal"].update(result)
    except Exception as e:
        print(f"warning: litcal: {e}", file=sys.stderr)
        status["litcal"] = f"error: {type(e).__name__}"
    data = {
        "built": now.isoformat(timespec="minutes"),
        "version": version(),
        "timezone": "America/New_York",
        "sources": status,
        # Feeds published from their last good copy this time, and when it was saved.
        "from_saved_copy": {k: v for k, v in saved.items() if v},
        "compline_playlist": COMPLINE_PLAYLIST,
        "days": assemble(now.date(), parsed["divineoffice"], parsed["singthehours"],
                         parsed["usccb"], parsed["barroux"], parsed["commuter"],
                         parsed["litcal"], parsed["sthelena"]),
    }
    OUT.mkdir(exist_ok=True)
    for f in (ROOT / "web").iterdir():
        shutil.copy(f, OUT / f.name)
    (OUT / "data.json").write_text(json.dumps(data, indent=1))
    print(f"wrote {OUT/'data.json'}: {len(data['days'])} days, sources {status}"
          + (f", from saved copies {data['from_saved_copy']}" if data["from_saved_copy"] else ""))
    # A failed core feed fails the build, so the last good site stays up.
    return 0 if all(v == "ok" for k, v in status.items() if k not in OPTIONAL_FEEDS) else 1


if __name__ == "__main__":
    sys.exit(main())
