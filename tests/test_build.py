"""Regression tests built from real publisher feeds captured 2026-12-19.

Run:  python3 -m unittest discover tests
"""
import datetime as dt
import sys
import tempfile
import time
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import build  # noqa: E402

FX = HERE / "fixtures"


def load(name):
    return (FX / name).read_bytes()


class DivineOffice(unittest.TestCase):
    def setUp(self):
        self.d = build.parse_divineoffice(load("divineoffice.xml"))

    def test_two_hours_same_date_are_kept_apart(self):
        day = self.d["2026-12-18"]
        self.assertEqual(len(day["invitatory"]), 1)
        self.assertEqual(len(day["readings"]), 1)
        self.assertIn("prayer=Invitatory", day["invitatory"][0]["audio"])
        self.assertIn("prayer=OfficeOfReadings", day["readings"][0]["audio"])
        self.assertEqual(day["invitatory"][0]["duration"], "3:51")

    def test_morning_prayer_is_not_mistaken_for_another_hour(self):
        for name, slot in self.d["2026-12-18"].items():
            if name == "text":
                continue
            for r in slot:
                self.assertNotIn("MorningPrayer", r["audio"])

    def test_night_prayer_forms(self):
        self.assertEqual(self.d["2026-12-18"]["nightprayer"][0]["form"], "fri")
        self.assertEqual(self.d["2026-12-19"]["nightprayer"][0]["form"], "sat")  # Night Prayer I of Sunday
        self.assertEqual(self.d["2026-12-24"]["nightprayer"][0]["form"], "sat")  # eve of Christmas

    def test_night_prayer_without_audio_is_missing_not_guessed(self):
        self.assertNotIn("nightprayer", self.d.get("2026-12-27", {}))

    def test_text_links_per_hour(self):
        t = self.d["2026-12-18"]["text"]
        self.assertEqual(sorted(t), ["compline", "invitatory", "lauds", "midafternoon", "midday",
                                     "midmorning", "readings", "vespers"])
        self.assertIn("prayer=MorningPrayer", t["lauds"])
        self.assertIn("prayer=EveningPrayer", t["vespers"])
        # Text is offered even when the recording is missing.
        self.assertIn("octave-sun-np2", self.d["2026-12-27"]["text"]["compline"])

    def test_daytime_hours(self):
        day = self.d["2026-12-18"]
        self.assertIn("prayer=MidmorningPrayer", day["midmorning"][0]["audio"])
        self.assertIn("prayer=MiddayPrayer", day["midday"][0]["audio"])
        self.assertEqual(day["midafternoon"][0]["duration"], "8:16")
        days = build.assemble(dt.date(2026, 12, 18), self.d, {}, {})
        self.assertEqual(len(days["2026-12-18"]["daytime"]["midday"]), 1)
        self.assertEqual(days["2026-12-19"]["daytime"]["midday"], [])

    def test_compline_fallback_is_marked(self):
        c = build.compline_for(dt.date(2026, 12, 27), self.d.get("2026-12-27"))
        self.assertEqual(c["matched_by"], "weekday")
        self.assertIsNone(c["spoken"])
        c = build.compline_for(dt.date(2026, 12, 24), self.d["2026-12-24"])
        self.assertEqual((c["matched_by"], c["form_label"]), ("divineoffice", "Saturday Compline"))


class SingTheHours(unittest.TestCase):
    def setUp(self):
        self.d = build.parse_singthehours(load("singthehours.xml"))

    def test_lauds_and_vespers_same_date(self):
        day = self.d["2026-12-19"]
        self.assertEqual(len(day["lauds"]), 1)
        self.assertEqual(len(day["vespers"]), 1)
        self.assertEqual(day["vespers"][0]["variant"], "Vespers I")
        self.assertNotEqual(day["lauds"][0]["audio"], day["vespers"][0]["audio"])

    def test_date_comes_from_title_not_upload(self):
        # Sunday 12/20 Lauds was uploaded on Saturday 12/19.
        self.assertIn("lauds", self.d["2026-12-20"])
        self.assertNotIn("vespers", self.d["2026-12-20"])
        self.assertEqual(self.d["2026-12-13"]["vespers"][0]["variant"], "Vespers II")

    def test_lauds_that_opens_with_the_invitatory(self):
        # Captured 2026-12-24: that day's Lauds opens with the Invitatory (its show notes
        # say "Invitatory: Psalm 95"); the day before's opens with "Introductory Rite".
        # Both mention "Invitatories" in their copyright lines.
        d = build.parse_singthehours(load("singthehours-invitatory.xml"))
        self.assertTrue(d["2026-12-24"]["lauds"][0].get("invitatory"))
        self.assertNotIn("invitatory", d["2026-12-23"]["lauds"][0])
        self.assertNotIn("invitatory", d["2026-12-24"]["vespers"][0])
        self.assertNotIn("invitatory", self.d["2026-12-19"]["lauds"][0])


class USCCB(unittest.TestCase):
    def setUp(self):
        self.d = build.parse_usccb(load("usccb.xml"))

    def test_future_dates_at_top_dont_matter(self):
        self.assertEqual(len(self.d["2026-12-19"]["mass"]), 1)
        self.assertTrue(self.d["2026-12-19"]["mass"][0]["default"])
        self.assertIn("2027-01-31", self.d)

    def test_christmas_variants(self):
        recs = self.d["2026-12-25"]["mass"]
        self.assertEqual([r["variant"] for r in recs], ["Vigil", "Night", "Dawn", "Day"])
        self.assertEqual([r["variant"] for r in recs if r["default"]], ["Day"])

    def test_messy_label_and_boston_ascension(self):
        # Boston keeps the Ascension on Thursday: its recording is the day's.
        thu = self.d["2026-05-14"]
        self.assertEqual(thu["mass"][0]["variant"], "Ascension")
        self.assertTrue(thu["mass"][0]["default"])
        self.assertNotIn("mass_note", thu)
        # On Sunday the Seventh Sunday of Easter is the default; the Ascension is offered.
        sun = self.d["2026-05-17"]
        self.assertEqual([r["variant"] for r in sun["mass"] if r["default"]], ["Seventh Sunday of Easter"])
        self.assertIn("Ascension", [r["variant"] for r in sun["mass"]])
        self.assertIn("Thursday", sun["mass_note"])

    def test_thanksgiving_offers_both_and_defaults_to_weekday(self):
        recs = self.d["2026-11-26"]["mass"]
        self.assertEqual(sorted(r["variant"] for r in recs), ["Thanksgiving", "Weekday"])
        self.assertEqual([r["variant"] for r in recs if r["default"]], ["Weekday"])


class StHelena(unittest.TestCase):
    """From the feed as captured 2026-12-29."""
    def setUp(self):
        self.d = build.parse_sthelena(load("sthelena.xml"))

    def test_each_hour_is_filed_under_the_date_in_its_title(self):
        day = self.d["2026-12-28"]
        self.assertEqual(sorted(day), ["compline", "lauds", "readings", "vespers"])
        self.assertIn("Office of Readings", day["readings"]["source_title"])
        self.assertIn("Morning Prayer", day["lauds"]["source_title"])
        self.assertEqual(day["readings"]["duration"], "10:58")
        self.assertIsNone(day["vespers"]["variant"])
        # Only what was posted by the capture: the 29th's Vespers and Compline came later.
        self.assertEqual(sorted(self.d["2026-12-29"]), ["lauds", "readings"])

    def test_evening_prayer_one_belongs_to_the_evening_before(self):
        sat = self.d["2026-12-26"]["vespers"]   # titled for the Holy Family, December 27
        self.assertIn("Evening Prayer I", sat["source_title"])
        self.assertEqual(sat["variant"], "Vespers I")
        self.assertNotIn("Evening Prayer I", self.d["2026-12-27"]["vespers"]["source_title"])
        # A title with no space before its dash.
        self.assertEqual(self.d["2026-12-07"]["vespers"]["variant"], "Vespers I")

    def test_older_titles_are_ignored(self):
        self.assertNotIn("2026-11-30", self.d)

    def test_assembled_beside_the_other_publishers(self):
        days = build.assemble(dt.date(2026, 12, 28), {}, {}, {}, sthelena=self.d)
        day = days["2026-12-28"]
        self.assertEqual(sorted(day["sthelena"]), ["lauds", "readings", "vespers"])
        self.assertIn("Night Prayer", day["compline"]["sthelena"]["source_title"])
        self.assertEqual(days["2026-12-30"]["sthelena"], {})
        self.assertIsNone(days["2026-12-30"]["compline"]["sthelena"])


class LeBarroux(unittest.TestCase):
    def test_only_compline_by_title_date(self):
        d = build.parse_barroux(load("barroux.xml"))
        self.assertEqual(sorted(d), ["2026-12-17", "2026-12-18"])
        self.assertTrue(d["2026-12-18"]["audio"].endswith("2026-12-18-compline.mp3"))
        self.assertEqual(d["2026-12-18"]["duration"], build.BARROUX_LENGTH)   # the feed gives none

    def test_recent_recording_stands_in_for_a_missing_night(self):
        d = build.parse_barroux(load("barroux.xml"))
        self.assertEqual(build.latin_recent("2026-12-19", d)["date"], "2026-12-18")
        self.assertIsNone(build.latin_recent("2027-01-05", d))   # more than a week old
        days = build.assemble(dt.date(2026, 12, 18), {}, {}, {}, d)
        self.assertIsNone(days["2026-12-18"]["compline"]["latin_recent"])  # has its own
        self.assertEqual(days["2026-12-19"]["compline"]["latin_recent"]["date"], "2026-12-18")


class CommuterRosary(unittest.TestCase):
    def test_weekdays_by_title_date(self):
        d = build.parse_commuter(load("commuter.xml"))
        self.assertIn("2026-12-18", d)
        self.assertIn("2026-12-14", d)
        self.assertNotIn("2026-12-12", d)  # Saturday: not published

    def test_weekday_that_contradicts_date_is_skipped(self):
        xml = b"""<rss><channel><title>t</title>
          <item><title>Monday - December 18, 2026</title><enclosure url="https://x/a.mp3"/></item>
          <item><title>Friday - December 18, 2026</title><enclosure url="https://x/b.mp3"/></item>
        </channel></rss>"""
        d = build.parse_commuter(xml)
        self.assertEqual(d["2026-12-18"]["audio"], "https://x/b.mp3")

    def test_assembled_into_rows(self):
        days = build.assemble(dt.date(2026, 12, 18), {}, {}, {},
                              build.parse_barroux(load("barroux.xml")),
                              build.parse_commuter(load("commuter.xml")))
        self.assertIsNotNone(days["2026-12-18"]["rosary"]["commuter"])
        self.assertIsNone(days["2026-12-19"]["rosary"]["commuter"])
        self.assertIsNotNone(days["2026-12-18"]["compline"]["latin"])
        self.assertIsNone(days["2026-12-19"]["compline"]["latin"])


class LiturgicalCalendar(unittest.TestCase):
    def setUp(self):
        self.d = {**build.parse_litcal(load("litcal-2026.json")),
                  **build.parse_litcal(load("litcal-2027.json"))}

    def test_years_needed_cross_advent(self):
        self.assertEqual(build.litcal_years(dt.date(2026, 12, 16), dt.date(2027, 1, 9)), [2026, 2027])
        self.assertEqual(build.litcal_years(dt.date(2026, 6, 1), dt.date(2026, 6, 25)), [2026])

    def test_vigil_mass_does_not_replace_the_day(self):
        self.assertEqual(self.d["2026-12-19"]["name"], "Saturday of the 3rd Week of Advent")
        self.assertEqual(self.d["2026-12-24"]["season"], "Advent")

    def test_rose_and_solemnity(self):
        self.assertEqual(self.d["2026-12-13"]["color"], "rose")
        self.assertEqual((self.d["2026-12-25"]["name"], self.d["2026-12-25"]["color"]), ("Christmas", "white"))
        self.assertEqual(self.d["2026-12-26"]["color"], "red")  # St Stephen outranks Holy Family's vigil

    def test_weekday_with_optional_memorials(self):
        d = self.d["2026-12-29"]
        self.assertEqual(d["name"], "5th Day of the Octave of Christmas")
        self.assertEqual(d["also"], ["Saint Thomas Becket, Bishop and Martyr"])
        tg = self.d["2026-11-26"]
        self.assertEqual((tg["color"], tg["also"]), ("green", ["Thanksgiving"]))  # "[ USA ]" removed

    def test_memorial_and_feast_win(self):
        self.assertEqual(self.d["2026-12-14"]["name"], "Saint John of the Cross, Priest and Doctor of the Church")
        self.assertEqual(self.d["2026-12-14"]["also"], [])
        self.assertEqual(self.d["2026-12-26"]["name"], "Saint Stephen, The First Martyr")

    def test_boston_keeps_ascension_on_thursday(self):
        thu, sun = self.d["2026-05-14"], self.d["2026-05-17"]
        self.assertEqual((thu["name"], thu["color"]), ("Ascension", "white"))  # not St Matthias
        self.assertIn("Boston", thu["note"])
        self.assertEqual(sun["name"], "Seventh Sunday of Easter")

    def test_triduum(self):
        self.assertEqual(self.d["2027-03-25"]["name"], "Holy Thursday")
        self.assertEqual(self.d["2027-03-25"]["season"], "Easter Triduum")
        self.assertEqual(self.d["2027-03-28"]["season"], "Easter")


class SeasonalCompline(unittest.TestCase):
    def setUp(self):
        self.lit = {**build.parse_litcal(load("litcal-2026.json")),
                    **build.parse_litcal(load("litcal-2027.json"))}
        self.do = build.parse_divineoffice(load("divineoffice.xml"))

    def c(self, y, m, d):
        date = dt.date(y, m, d)
        return build.compline_for(date, self.do.get(date.isoformat()), self.lit)

    def test_easter_dates(self):
        self.assertEqual(build.easter(2026), dt.date(2026, 4, 5))
        self.assertEqual(build.easter(2027), dt.date(2027, 3, 28))

    def test_advent_set_uses_divine_office_form(self):
        c = self.c(2026, 12, 18)   # Friday in Advent
        self.assertEqual((c["video"], c["video_set"]), (build.COMPLINE_SEASONAL["Advent"]["fri"], "Advent"))
        c = self.c(2026, 12, 19)   # Saturday: Night Prayer I of the 4th Sunday of Advent
        self.assertEqual(c["video"], build.COMPLINE_SEASONAL["Advent"]["sat"])
        self.assertEqual(c["form_label"], "Saturday Compline · Advent set")

    def test_eve_of_advent_and_christmas(self):
        self.assertEqual(self.c(2026, 11, 28)["video_set"], "Advent")
        c = self.c(2026, 12, 24)   # Christmas Eve: no Christmas set, year-round Saturday form
        self.assertEqual((c["video"], c["video_set"]), (build.COMPLINE_VIDEOS["sat"], None))
        self.assertTrue(c["season_known"])

    def test_lent_triduum_and_easter_octave(self):
        self.assertEqual(self.c(2027, 3, 7)["video_set"], "Lent")
        self.assertEqual(self.c(2027, 3, 25)["video_set"], "Lent")            # Holy Thursday
        self.assertEqual(self.c(2027, 3, 27)["video"], build.COMPLINE_EASTER_OCTAVE)  # Holy Saturday night
        self.assertEqual(self.c(2027, 3, 28)["video_set"], "Easter Octave")
        self.assertEqual(self.c(2026, 5, 14)["video_set"], "Easter")

    def test_unknown_season_uses_year_round(self):
        c = build.compline_for(dt.date(2026, 12, 18), self.do["2026-12-18"])
        self.assertEqual((c["video"], c["season_known"]), (build.COMPLINE_VIDEOS["fri"], False))


class MarianAntiphon(unittest.TestCase):
    def setUp(self):
        self.d = {**build.parse_litcal(load("litcal-2026.json")),
                  **build.parse_litcal(load("litcal-2027.json"))}

    def ant(self, y, m, d):
        return build.antiphon_for(dt.date(y, m, d), self.d)

    def test_by_season(self):
        self.assertEqual(self.ant(2026, 12, 19), ("alma", None))      # Advent
        self.assertEqual(self.ant(2027, 1, 5), ("alma", None))        # Christmas
        self.assertEqual(self.ant(2027, 1, 11), ("salve", "alma"))    # Ordinary Time, before Feb 2
        self.assertEqual(self.ant(2026, 11, 26), ("salve", None))
        self.assertEqual(self.ant(2027, 3, 25), ("ave", None))        # Holy Thursday
        self.assertEqual(self.ant(2026, 5, 14), ("regina", None))

    def test_saturday_night_belongs_to_sunday(self):
        self.assertEqual(self.ant(2026, 11, 28), ("alma", None))      # eve of Advent
        self.assertEqual(self.ant(2027, 3, 27), ("regina", None))     # Holy Saturday night

    def test_unknown_without_calendar(self):
        self.assertEqual(build.antiphon_for(dt.date(2026, 12, 19), {}), (None, None))


class Assemble(unittest.TestCase):
    def test_missing_rows_stay_in_place_and_never_borrow_another_day(self):
        do = build.parse_divineoffice(load("divineoffice.xml"))
        sth = build.parse_singthehours(load("singthehours.xml"))
        us = build.parse_usccb(load("usccb.xml"))
        days = build.assemble(dt.date(2026, 12, 21), do, sth, us)
        day = days["2026-12-21"]
        self.assertEqual(day["lauds"], [])       # not in fixture: shown as missing
        self.assertEqual(day["invitatory"], [])
        self.assertEqual(day["rosary"]["mysteries"], "Joyful")  # Monday
        self.assertEqual(days["2026-12-24"]["rosary"]["mysteries"], "Luminous")  # Thursday
        self.assertEqual(days["2026-12-21"]["text"]["mass"],
                         "https://bible.usccb.org/bible/readings/122126.cfm")

    def test_fixed_recordings_have_lengths(self):
        videos = [*build.COMPLINE_VIDEOS.values(), build.COMPLINE_EASTER_OCTAVE,
                  *(v for s in build.COMPLINE_SEASONAL.values() for v in s.values())]
        self.assertEqual(sorted(videos), sorted(build.COMPLINE_LENGTHS))
        self.assertEqual(sorted(build.ROSARY), sorted(build.ROSARY_LENGTHS))
        days = build.assemble(dt.date(2026, 12, 21), {}, {}, {})
        self.assertEqual(days["2026-12-21"]["rosary"]["durations"], {"standard": "20:28", "scriptural": "28:46"})
        self.assertEqual(days["2026-12-21"]["compline"]["duration"], "10:58")   # Monday, year-round

    def test_rosary_weekdays(self):
        want = {0: "Joyful", 1: "Sorrowful", 2: "Glorious", 3: "Luminous",
                4: "Sorrowful", 5: "Joyful", 6: "Glorious"}
        self.assertEqual(dict(enumerate(build.ROSARY_BY_WEEKDAY)), want)


class Retries(unittest.TestCase):
    def test_a_passing_second_try_is_used(self):
        tries, waits = [], []
        def job():
            tries.append(1)
            if len(tries) == 1:
                raise ValueError("broken page")
            return "ok"
        self.assertEqual(build.with_retries("feed", job, waits=(20, 60), sleep=waits.append), "ok")
        self.assertEqual(waits, [20])

    def test_gives_up_after_the_last_try(self):
        waits = []
        def job():
            raise ValueError("still broken")
        with self.assertRaises(ValueError):
            build.with_retries("feed", job, waits=(20, 60), sleep=waits.append)
        self.assertEqual(waits, [20, 60])


class SavedCopies(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.cache = Path(self.tmp.name)
        self.parse = lambda raw: raw.decode().upper()

    def tearDown(self):
        self.tmp.cleanup()

    def get(self, fetch, now=None):
        return build.get_feed("feed", "https://example.invalid/", self.parse, cache=self.cache,
                              fetch=fetch, sleep=lambda s: None, now=now or time.time)

    def test_a_good_feed_is_used_and_saved(self):
        self.assertEqual(self.get(lambda url, timeout: b"fresh"), ("FRESH", None))
        self.assertEqual((self.cache / "feed").read_bytes(), b"fresh")

    def test_a_broken_feed_falls_back_to_the_saved_copy(self):
        self.get(lambda url, timeout: b"good")
        def broken(url, timeout):
            raise ValueError("mismatched tag")
        result, saved_at = self.get(broken)
        self.assertEqual(result, "GOOD")
        self.assertIsNotNone(saved_at)

    def test_no_saved_copy_means_the_feed_fails(self):
        def broken(url, timeout):
            raise ValueError("mismatched tag")
        with self.assertRaises(ValueError):
            self.get(broken)

    def test_a_copy_older_than_the_limit_is_not_used(self):
        self.get(lambda url, timeout: b"old")
        def broken(url, timeout):
            raise ValueError("mismatched tag")
        later = lambda: time.time() + (build.CACHE_MAX_DAYS + 1) * 86400
        with self.assertRaises(ValueError):
            self.get(broken, now=later)

    def test_an_unparseable_page_is_described_in_the_error(self):
        def parse(raw):
            raise ValueError("mismatched tag")
        with self.assertRaises(ValueError) as cm:
            build.get_feed("feed", "https://example.invalid/", parse, cache=self.cache,
                           fetch=lambda url, timeout: b"<html>Just a moment...</html>", sleep=lambda s: None)
        self.assertIn("Just a moment", str(cm.exception))


class Version(unittest.TestCase):
    def run_git(self, returncode=0, stdout="", error=None):
        def run(*args, **kwargs):
            if error:
                raise error
            return build.subprocess.CompletedProcess(args, returncode, stdout, "")
        return run

    def test_the_tag_or_tag_and_commit(self):
        self.assertEqual(build.version(self.run_git(stdout="v4\n")), "v4")
        self.assertEqual(build.version(self.run_git(stdout="v4-1-gf9aff82\n")), "v4-1-gf9aff82")

    def test_none_without_tags_or_git(self):
        self.assertIsNone(build.version(self.run_git(returncode=128)))
        self.assertIsNone(build.version(self.run_git(error=FileNotFoundError())))


if __name__ == "__main__":
    unittest.main()
