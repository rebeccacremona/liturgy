# Today’s Prayers

A one-page site with the day’s prayer recordings in the order of the day: Invitatory, Lauds, Mass Readings, Daytime Prayer, Rosary, Vespers, Office of Readings, Compline. (The Office of Readings may be prayed at any hour; here it comes late, right before Compline.) Each row has its own Play button. Nothing plays until you tap it, and nothing plays next on its own: when a recording ends, the player offers what to pray next, waiting for Play.

How it works: `build.py` reads the publishers’ public podcast feeds every few hours, matches each recording to the **prayer date** (never the upload date), and writes `site/data.json`. The page works out today in Boston time when you open it. It is a static site with no server, no accounts and no audio copies; every Play button streams from the publisher.

Under the date, the page shows the day’s celebration, then its season and liturgical color (for example *Saturday of the Third Week of Advent*, then *Advent · Violet*), with any optional memorials listed beneath.

## How this was built

Rebecca Lynn Cremona directed this project. Most of the code and text were written by Claude (Anthropic’s AI model, Claude Opus 5.5), working with her in Claude Code in December 2026. She saw a draft of every change before it was committed, and every commit names Claude as co-author.

What has been checked, and how:

- **The build** (`build.py`): Python tests built from real feed captures of 19 December 2026 (`tests/test_build.py`).
- **The page’s rules**, tested with Node’s built-in runner (`tests/test-*.mjs`): Boston time across daylight saving, the 3 a.m. Compline cutoff, the times of day and what the button at the top suggests, and Le Barroux’s timing (`web/time.js`); the date in words (`web/words.js`); which recordings each prayer offers and what the page says when one is missing or late (`web/recordings.js`); and that the night colors set before the first paint (`web/night.js`) keep to the same hours.
- Both test suites run on GitHub before every publish; if either fails, nothing is published.
- **The layout**: checked by Claude in a desktop browser at iPhone widths (320–430 px) and at tablet and desktop widths, by day and by night, with screenshots shown to Rebecca. Not yet on a real iPhone or in Safari: see *Still to test on the iPhone*.
- **The liturgical texts and customs**: see [SOURCES.md](SOURCES.md). Much of it comes from Claude’s knowledge and has **not yet been checked by a person who knows the liturgy**.

## Setup (about 10 minutes)

1. Create a new **public** repository on your personal GitHub account, e.g. `liturgy`. (Free GitHub Pages needs a public repo. It contains only code and links to public recordings.)
2. Push these files to its `main` branch.
3. In the repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. **Actions** tab → “Build and publish” → **Run workflow**. After about a minute your page is at `https://<your-username>.github.io/liturgy/` (this one: `https://rebeccacremona.github.io/liturgy/`).
5. On the iPhone, open that address in **Safari** → Share → **Add to Home Screen**.

After that it rebuilds itself every 3 hours. If a feed returns an error, the build tries it twice more (after 20 seconds, then a minute). If it is still down, the build uses that feed’s last good copy, saved by an earlier build (up to 3 days old), and the log says so. With no usable copy, that build fails and the last good page stays up. A page left open checks for a new list every half hour. The page warns you when its list is more than 12 hours old.

## Upkeep

**Emails when a build fails.** Turn them on once: GitHub → your picture → **Settings → Notifications**, under **System → Actions**, choose **Email**, then **Only notify for failed workflows**, and **Save**. Emails about the scheduled builds go to whoever created the workflow, or later to whoever last changed its `cron` line or re-enabled it.

What a failure email means: one of the core feeds (Divine Office, Sing the Hours, USCCB) could not be read. The page keeps showing the last good list. While that feed stays down, every 3-hourly build fails, so you may get several emails until it recovers. The optional sources (Le Barroux, Daily Commuter Rosary, St. Helena Ministries, the liturgical calendar) never fail the build; St. Helena’s buttons are simply left out, and the others’ buttons just say they are unavailable.

**60-day pause.** GitHub pauses scheduled workflows in a public repository with no activity for 60 days. To prevent that, the workflow’s `keepalive` job adds an empty commit, “Keep scheduled builds running”, whenever the last commit is more than 45 days old. (Pull before you next push.) If it is paused anyway, GitHub emails you first; re-enable it from the Actions tab.

Run locally:

```bash
python3 -m unittest discover tests
```

```bash
node --test tests/test-*.mjs
```

```bash
python3 build.py && python3 -m http.server 8765 --bind 127.0.0.1 --directory site
```

## How each row is matched (verified 2026-12-19)

| Row | Feed | Match rule | Notes |
|---|---|---|---|
| Invitatory, Office of Readings | `divineoffice.org/feed/podcast/` | The audio URL carries `prayer=Invitatory` / `prayer=OfficeOfReadings` and `date=YYYYMMDD`. | Posted ~10 days ahead. The feed holds all Hours for each date; its Morning and Evening Prayer audio are not used (Sing the Hours covers those). |
| Daytime Prayer | Divine Office, same feed | `prayer=MidmorningPrayer` / `MiddayPrayer` / `MidafternoonPrayer` and the date. | One row per Hour (Terce, Sext, None), each with its text. |
| Lauds, Vespers | Sing the Hours, `feeds.castos.com/x8g54` | The title reads `Divine Office 12.19.26 \| Saturday Morning Prayer \| Lauds`; Vespers may be `Vespers I` / `Vespers II`. | Posted only about a day ahead; the feed keeps about 12 days. No Compline in this feed. A Lauds whose show notes list `Invitatory:` (instead of `Introductory Rite:`) opens with the Invitatory; see *Prayed*. |
| Mass Readings | USCCB on SoundCloud | The title reads `…for December 19, 2026`, optionally `- Day`, `- Vigil`, `- Night`, `- Dawn`, etc. | Posted ~6 weeks ahead. Several recordings on a date → a menu. Default is **Day**; on days like Thanksgiving, the ordinary **Weekday** readings. Boston keeps the Ascension on Thursday, so Thursday’s “Ascension” recording is the day’s. On the following Sunday the ordinary recording is the default, labeled *Seventh Sunday of Easter*, and the Ascension is offered too. |
| Rosary | Rosary Army, fixed files from `rosaryarmy.com/pray/` | By weekday: Joyful Mon/Sat, Sorrowful Tue/Fri, Glorious Wed/Sun, Luminous Thu. | Standard and Scriptural buttons. Their lengths are written into `build.py`, as are those of the Compline videos; the antiphons’ are in `web/prayers.js`. |
| Office of Readings, Lauds, Vespers, Compline (St. Helena) | St. Helena Ministries, *Daily Prayer with the Divine Office*, `anchor.fm/s/7545aa7c/podcast/rss` | The title reads `Feast of the Holy Innocents, Martyrs – Evening Prayer (Vespers) \| Divine Office (December 28, 2026)`. `Evening Prayer I` carries the next day’s date and is filed under the evening before. | A second recording in each of those rows, when there is one; no Invitatory or Daytime Prayer. Posted hours ahead: the Office of Readings and Lauds the evening before, Vespers about 1 p.m. and Compline about 4 p.m. Boston time (seen 26–29 December 2026). The feed holds every episode since 2022, about 13 MB; titles before December 2026 had another form and are ignored. |
| Rosary (commute) | Daily Commuter Rosary, `media.rss.com/dailycommuterrosary/feed.xml` | The title reads `Friday - December 18, 2026`; the weekday must agree with the date. | Weekdays only, ~18 min, posted about midnight. Optional feed. |
| Compline (Sing the Hours) | Sing the Hours on the Chants & Rants YouTube channel | A year-round set of seven videos (Saturday–Friday), and seasonal sets for Advent, Lent (also used in the Triduum) and Easter, plus one for the Easter Octave (Holy Saturday night through the Second Sunday of Easter). No Christmas set, so Christmas uses the year-round videos. The set follows the night’s season: Saturday night and other first Night Prayers take the next day’s season. Which night in the set is taken from Divine Office’s Night Prayer for that date: `sun-np1` = Saturday form (also eves of solemnities), `sun-np2` = Sunday form (also solemnities), otherwise the named weekday. | Opens YouTube (leaves the app). If Divine Office posts nothing, it falls back to the weekday and says so. |
| Compline (Divine Office) | Divine Office Night Prayer | Same feed and date rule as the Invitatory. | Plays in the page. |
| Compline (Le Barroux, Latin) | Le Barroux, `barrouxchant.com/podcast.rss` | The title reads `Compline for 2026-12-18`. | Traditional monastic Compline of the Abbaye Sainte-Madeleine du Barroux, recorded automatically from the abbey’s livestream by an independent project (not the abbey). Plays in the page. Optional feed. Posted about 1:40 p.m. Boston time, right after the monks sing it; some nights are missed (e.g. 2026-12-08). Until 2 p.m. the page says when to expect it. Once it is overdue, the page says it may not come and offers the most recent recording from the past week, since monastic Compline is nearly the same every night (Psalms 4, 91 and 134); the evening button does the same if Le Barroux is your Compline choice. |
| Day and color | Liturgical Calendar API, `litcal.johnromanodorazio.com`, US calendar | One file per *liturgical* year (2027 runs from Advent 2026). The day is the highest-ranked celebration, skipping vigil Masses. If nothing outranks an optional memorial, the weekday is shown and the memorials are listed. | Optional source. Epiphany and Corpus Christi on Sunday, as in all the US. The build moves the Ascension to Thursday, as the Boston province keeps it, and shows a note that day and that Sunday. The API’s own “Archdiocese of Boston” calendar is not used: it puts Epiphany and Corpus Christi on weekdays and adds no local days. No published Boston proper calendar was found. |
| Marian antiphon | Fixed links, chosen by the season of that night’s Compline | Alma Redemptoris Mater in Advent and Christmas, Ave Regina caelorum in Lent, Regina caeli in Easter, Salve Regina in Ordinary Time. Saturday night takes Sunday’s season (the eve of Advent gets the Alma). Until February 2 the Alma is also offered, by older custom. | The Salve Regina is offered every night, as Dominicans sing it: Nashville Dominican Sisters (2016 album track on SoundCloud, 2013 video on Vimeo) and the Dominican House of Studies friars (YouTube). Seasonal recordings, each labeled by style (Dominican chant, chant, or harmony), all on YouTube: OPChant, Dominican friars singing chant of the Dominican tradition; Sing the Hours (Alma); the Institute of Christ the King (simple tone); and the Benedictines of Mary, Queen of Apostles (chant, and settings by Aichinger and Mother Cecilia). Each opens outside the app. |

**Text links:** the small book beside each recording, or beside its placeholder when there is none, opens the words to pray along with. The Hours link to divineoffice.org, using the page link in the same feed item (Lauds and Vespers too: Sing the Hours sings the same US translation). Mass links to `bible.usccb.org/bible/readings/MMDDYY.cfm`. Compline, and a row waiting for a choice from its menu, has *Text ↗* under its title instead.

Compline before 3 a.m. means last night’s Compline.

**What to pray next:** a large button at the top plays the next prayer in one tap, guessed from the time of day and your *Prayed* marks. The Invitatory comes first each day until it is marked prayed (it opens the day’s first Hour, so never Compline). Then whatever is due and not yet prayed, in this order: Lauds from 3 a.m. until noon; once Lauds is prayed, the Mass readings and then the Rosary (always the standard recording), until noon; Vespers from 5 p.m. until 9 p.m.; Compline from 7 p.m., once Vespers is prayed or after 9 p.m., until 3 a.m. Compline opens your usual Compline recording (see *Remembered choices*); Mass, on days with several, the day’s main one or the one you picked from its menu. Daytime Prayer and the Office of Readings are never suggested. When browsing other dates, the button is hidden. Ticking *Prayed* changes the button at once if it stays on screen; if it would appear or disappear, that waits for the page’s next redraw (within a minute), so nothing moves under your finger. The times are `SUGGEST_HOURS` in `web/time.js`.

**When nothing is due:** in the button’s place, *Nothing due now. Or pray:* and up to four outlined buttons, two to a line: the Mass readings, the Rosary (your usual recording), the Little Hour for the time of day (Terce before noon, Sext until 3 p.m., then None; not from 5 p.m., when Vespers begins) and last the Office of Readings. Each leaves once it is marked prayed, the Little Hour also once it has played to its end or Daytime Prayer is marked; with all of them prayed, the space is empty. None are red, since none is the one thing to pray next. Nothing is offered from 7 p.m. once Compline is prayed: the day is over. The rule is `choices` in `web/time.js`.

**Next, when a recording ends:** once a prayer plays here to its end (and so is marked prayed), the player offers what the button at the top now suggests, for example *Next: Mass Readings · Thursday, Dec 24. Press Play to begin.* It is loaded but paused, and the lock screen shows the same title, so Play there, on headphones or in the car starts it without unlocking. Nothing is offered after the antiphons, when browsing another date, when the top shows the menu above or nothing, or when its suggestion opens elsewhere (sung Compline on YouTube). Closing the player drops the offer.

**Several publishers:** where a row has more than one publisher’s recording of the same Hour, they are listed Sing the Hours, then St. Helena Ministries, then Divine Office: so St. Helena’s comes after Sing the Hours’ in Lauds and Vespers, and before Divine Office’s in the Office of Readings. Compline lists those three and then Le Barroux’s Latin. The buttons at the top play the first of them that has a recording that day. The order is `SOURCE_ORDER` in `web/recordings.js`.

**Remembered choices:** where a row has several recordings to choose among (Rosary, Compline, each Marian antiphon), the one you used last is listed first next time. The button at the top follows your Compline choice when that recording exists for tonight. Stored only on the phone (see *Privacy*).

**Prayed:** each row has a quiet *Prayed* box. A prayed Hour folds to its title; tapping the title opens it again. A recording that plays here to its end ticks the box itself; Daytime Prayer waits until all three Hours have played to their end, and unticking it starts it over. On days when Sing the Hours’ Lauds opens with the Invitatory (Christmas Eve and Christmas in 2026), both rows say so, that Lauds ticks the Invitatory’s box too, and the button at the top goes straight to Lauds. Recordings that open elsewhere (sung Compline on YouTube, the antiphons) can’t be followed, so those stay by hand. Stored only on the phone (see *Privacy*), with no counts or streaks. A mark is forgotten once its day drops off the page, 3 days back.

**One red button:** the buttons in the rows are outlined, apart from the one that plays what the button at the top suggests, which is filled in red like it (gold outlines by night). So red always means “pray this next”, and when there is no button at the top (nothing due, so the menu below shows instead, or browsing another date) nothing is red. Every button still plays.

## Known gaps

- **Sing the Hours’ Compline with the screen locked**: YouTube stops in the background unless you have YouTube Premium. The Le Barroux, St. Helena and Divine Office recordings play in the page. The Sing the Hours members area (Podia) was not checked.
- **Marian antiphon in the videos**: the year-round Sing the Hours Compline videos (used in Ordinary Time and Christmas) were recorded in October 2023, so their closing antiphon probably fits Ordinary Time. The seasonal videos’ antiphons were not checked. The page offers the season’s antiphon separately, under Compline.
- **Hours on Ascension Thursday**: not yet checked whether Divine Office and Sing the Hours post the Ascension Hours on Thursday (as Boston keeps it) or on Sunday (the US date). The page says so that day. Check in May.
- **Lauds and Vespers ahead**: Sing the Hours posts about a day ahead, so on days after tomorrow those rows say *Not posted yet*.
- **Rare Mass dates** (e.g. Easter Vigil, Pentecost’s extended vigil) show a menu with no default if the labels don’t make the main Mass clear.

## Still to test on the iPhone

- [ ] Add to Home Screen; the icon opens the page full-screen.
- [ ] Play the Invitatory, lock the screen: does it keep playing to the end?
- [ ] Lock-screen and headphone controls: play/pause, ±15/30 s skip, the correct title, and the Chi-Rho artwork.
- [ ] At the end of a recording, nothing else starts.
- [ ] At the end of Lauds (screen locked), the lock screen shows *Next: Mass Readings…*, and Play there (and on headphones) starts it.
- [ ] Pause, switch apps, come back: does it resume where you left off?
- [ ] Airplane mode for a few seconds mid-recording: does pressing Play again recover?
- [ ] Sing the Hours’ Compline opens the YouTube app (or Safari) at the right video; what happens when you lock the screen.
- [ ] Divine Office Compline keeps playing with the screen locked.
- [ ] Open the app after midnight: Compline shows last night’s; the rest shows the new day.
- [ ] Larger Text (Settings → Accessibility → Display & Text Size) and VoiceOver: buttons stay readable and labeled.
- [ ] VoiceOver skips the ornaments (❧ between Hours, ✠ above the versicle). Expected, not yet heard.
- [ ] VoiceOver reads a prayed Hour’s title as a button, “collapsed” or “expanded”.

## Fonts

Text is set in **Iowan Old Style**, the book serif built into every iPhone and Mac, so it needs no download. Elsewhere the page falls back to Palatino or Georgia.

**Cinzel** (the heading, buttons and small capitals) is served from this site, so the page never contacts a font service. SIL Open Font License, from Google Fonts; the license travels with the font as `web/cinzel-OFL.txt`.

## Privacy

The page has no accounts, analytics or cookies. What it remembers is kept in the browser’s **local storage** (`localStorage`) for this site’s address, on that device only. Unlike a cookie, local storage is never sent with a request, and there is no server to send it to. All the code that reads or writes it is in `web/storage.js`, and `tests/test-storage.mjs` checks that nothing else is kept. It holds:

- `pref:<group>`: your remembered choice for each group of recordings (Rosary, Compline, each Marian antiphon). Kept until replaced.
- `prayed:<date>:<prayer>`: a *Prayed* mark (and `prayed:<date>:daytime/<hour>`: one of Daytime Prayer’s Hours played to its end). Forgotten once its date drops off the page, which keeps only 3 days back (`DAYS_BACK` in `build.py`).
- `pos:<recording URL>`: where you left off in a recording, and the date. Forgotten after 60 days, since the Rosary and antiphon recordings recur.
- `theme`: *Day* or *Night*, if you chose one in the footer. Choosing *Auto* removes it.

One more thing is kept for the current visit only, in the browser’s **session storage**, which is cleared when the tab or app closes: `variant:<prayer>:<date>`, the recording you picked from a menu where a day has several (Mass: Vigil, Night, Dawn, Day…).

On the iPhone, the Home Screen app has its own storage, separate from the same address opened in a Safari tab. Opened in a tab, Safari may clear the site’s storage after 7 days without a visit; the Home Screen app is exempt. Clearing Safari’s website data, or removing the app, erases it all. A content security policy in `web/index.html` makes the browser refuse anything but the page’s own files and the publishers’ audio, so nothing can be sent elsewhere.

## License

The code is under the MIT License (see `LICENSE`). The recordings, texts and videos it links to belong to their publishers; the site only links to them and copies none.
