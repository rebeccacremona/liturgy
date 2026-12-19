"""Regression tests built from real publisher feeds captured 2026-12-19.

Run:  python3 -m unittest discover tests
"""
import datetime as dt
import sys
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
        for slot in self.d["2026-12-18"].values():
            for r in slot:
                self.assertNotIn("MorningPrayer", r["audio"])

    def test_night_prayer_forms(self):
        self.assertEqual(self.d["2026-12-18"]["nightprayer"][0]["form"], "fri")
        self.assertEqual(self.d["2026-12-19"]["nightprayer"][0]["form"], "sat")  # Night Prayer I of Sunday
        self.assertEqual(self.d["2026-12-24"]["nightprayer"][0]["form"], "sat")  # eve of Christmas

    def test_night_prayer_without_audio_is_missing_not_guessed(self):
        self.assertNotIn("nightprayer", self.d.get("2026-12-27", {}))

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
        thu = self.d["2026-05-14"]
        self.assertEqual(thu["mass"][0]["variant"], "Ascension")
        self.assertIn("Sunday", thu["mass_note"])
        self.assertNotIn("mass_note", self.d["2026-05-17"])

    def test_thanksgiving_offers_both_and_defaults_to_weekday(self):
        recs = self.d["2026-11-26"]["mass"]
        self.assertEqual(sorted(r["variant"] for r in recs), ["Thanksgiving", "Weekday"])
        self.assertEqual([r["variant"] for r in recs if r["default"]], ["Weekday"])


class LeBarroux(unittest.TestCase):
    def test_only_compline_by_title_date(self):
        d = build.parse_barroux(load("barroux.xml"))
        self.assertEqual(sorted(d), ["2026-12-17", "2026-12-18"])
        self.assertTrue(d["2026-12-18"]["audio"].endswith("2026-12-18-compline.mp3"))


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

    def test_rosary_weekdays(self):
        want = {0: "Joyful", 1: "Sorrowful", 2: "Glorious", 3: "Luminous",
                4: "Sorrowful", 5: "Joyful", 6: "Glorious"}
        self.assertEqual(dict(enumerate(build.ROSARY_BY_WEEKDAY)), want)


if __name__ == "__main__":
    unittest.main()
