# Where the page’s texts and rules come from

The page shows liturgical texts and follows liturgical rules. This file says where each
one comes from and how sure we are, so it can be checked rather than trusted. Much of it
was supplied by Claude (the AI model that wrote most of this code) from its own knowledge,
and **none of it has yet been checked by a person who knows the liturgy.** When someone
has, fill in the last column with their name or initials and the date.

Key to the “Basis” column:

- **Document**: a named source that can be looked up.
- **Observed**: seen in the publishers’ feeds or pages, with the date.
- **Recalled**: Claude’s knowledge, not checked against a printed source.

## Texts shown on the page

| Text | Where on the page | Basis | Checked by |
|---|---|---|---|
| Hour titles in Latin: *Invitatorium*, *Ad Officium lectionis*, *Ad Laudes matutinas*, *Ad Horam mediam*, *Ad Vesperas*, *Ad Completorium* | Under each Hour’s name | Recalled: the headings of the *Liturgia Horarum* (editio typica altera, 1985) | not yet |
| *Lectiones Missae*, *Rosarium*, and “Matins” beside *Ad Officium lectionis* | Under Mass Readings, Rosary, Office of Readings | The page’s own labels, in the same style. Not liturgical headings. | not yet |
| Advent: *Rorate, caeli, desuper, et nubes pluant iustum.* ℟ *Aperiatur terra, et germinet Salvatorem.* | Under the day’s celebration | Isaiah 45:8 (Vulgate). Its use as Advent’s versicle: recalled. English adapted from the Douay-Rheims, not quoted exactly. | not yet |
| Christmas: *Verbum caro factum est, alleluia.* ℟ *Et habitavit in nobis, alleluia.* | Under the day’s celebration | John 1:14 (Vulgate). Its use as a Christmas versicle: recalled. English: Claude’s rendering. | not yet |
| Lent: *Ecce nunc tempus acceptabile.* ℟ *Ecce nunc dies salutis.* | Under the day’s celebration | 2 Corinthians 6:2 (Vulgate). Its use as a Lenten versicle: recalled. English: Douay-Rheims wording, recalled. | not yet |
| Triduum: *Christus factus est pro nobis oboediens usque ad mortem.* ℟ *Mortem autem crucis.* | Under the day’s celebration | Philippians 2:8 (Vulgate). Its use in the Triduum: recalled. English: Claude’s rendering. | not yet |
| Easter: *Surrexit Dominus vere, alleluia.* ℟ *Et apparuit Simoni, alleluia.* | Under the day’s celebration | Luke 24:34 (Vulgate). Its use as an Easter versicle: recalled. English: Douay-Rheims style, recalled. | not yet |
| Ordinary Time: *Deus, in adiutorium meum intende.* ℟ *Domine, ad adiuvandum me festina.* | Under the day’s celebration | Psalm 70:2 (69:2 in the Vulgate), the versicle that opens every Hour. English: believed to match the US *Liturgy of the Hours*; not checked. | not yet |
| *Benedicamus Domino.* ℟ *Deo gratias.* “Let us bless the Lord. Thanks be to God.” | Foot of the page | Recalled: the dismissal of the Hours. | not yet |
| Names of the Marian antiphons | After Compline | Standard titles. | not yet |

## Rules the page follows

| Rule | Basis | Checked by |
|---|---|---|
| Rosary mysteries by weekday: Joyful Monday and Saturday, Sorrowful Tuesday and Friday, Glorious Wednesday and Sunday, Luminous Thursday | Document: John Paul II, *Rosarium Virginis Mariae* (2002), §38 | not yet |
| The day’s celebration, rank and color | The Liturgical Calendar API’s US calendar (see README). Not checked by hand beyond December 2026. | not yet |
| Boston keeps the Ascension on Thursday, not the following Sunday | Recalled: the US bishops let each province choose; the Province of Boston is among those that kept Thursday. Check against the archdiocese’s or the USCCB’s calendar each year. | not yet |
| Epiphany and Corpus Christi on Sunday | The US calendar, as the Liturgical Calendar API gives it | not yet |
| Marian antiphon by season: *Alma Redemptoris Mater* in Advent and Christmas, *Ave Regina caelorum* in Lent, *Regina caeli* in Easter, *Salve Regina* in Ordinary Time; the *Alma* also until 2 February “by older custom” | Recalled: the seasonal custom, and the older calendar’s use of the *Alma* until the Presentation. The current *Liturgy of the Hours* allows other approved antiphons outside Easter. | not yet |
| Dominicans sing the *Salve Regina* after Compline every night | Recalled: the Dominican custom. | not yet |
| A Saturday night, or the eve of a solemnity, takes the next day’s season for Compline and its antiphon | Recalled: first Vespers and Night Prayer belong to the following day. | not yet |
| What the button at the top suggests: the Invitatory first; Lauds 3 a.m.–noon, then the Mass readings and the Rosary until noon, Vespers 5–9 p.m., Compline 7 p.m.–3 a.m. (after Vespers, or from 9 p.m.) | The page’s own choices, for convenience. The Invitatory opening the day’s first Hour is the general rule; the clock times are not. | — |
| When nothing is suggested, a menu: the Mass readings, the Rosary, the Little Hour for the time of day (Terce before noon, Sext until 3 p.m., then None) until 5 p.m., and last the Office of Readings; nothing once Compline is prayed | The page’s own choices. Terce, Sext and None follow the third, sixth and ninth hours loosely; the clock times are not a rule. | — |
| Several publishers’ recordings of one Hour are listed Sing the Hours, then St. Helena Ministries, then Divine Office | The page’s own choice. Not a liturgical rule. | — |
| Before 3 a.m., “Compline” means last night’s | The page’s own choice, for someone praying late. Not a liturgical rule. | — |
| Monastic Compline is nearly the same every night: Psalms 4, 91 and 134 | Document: *Rule of St Benedict*, chapter 18 (Psalms 4, 90 and 133 in the Vulgate’s numbering) | not yet |

## Observed in the feeds (December 2026)

These are facts about the publishers, not the liturgy. They may change, and the README’s
table records the dates they were seen.

- When each publisher posts, and how far ahead (README, “How each row is matched”).
- Le Barroux posts its Compline about 1:40 p.m. Boston time; some nights are missed. Observed 5–19 December 2026.
- St. Helena Ministries titles each episode with the liturgical day’s date, so its Evening Prayer I carries the next day’s date (the Holy Family’s, 27 December, was posted on Saturday the 26th in place of that day’s Vespers). Observed in its podcast feed, 29 December 2026.
- Sing the Hours’ Compline videos come in a year-round set and seasonal sets for Advent, Lent and Easter, with no Christmas set. Observed on its YouTube channel, December 2026.
- Sing the Hours’ Lauds usually opens with “O God, come to my assistance”, but on Christmas Eve and Christmas 2026 it opened with the Invitatory (Psalm 95), about 4 minutes longer. The show notes list `Invitatory:` on those days and `Introductory Rite:` otherwise. Observed in its podcast feed, 24 December 2026; earlier episodes had dropped out of the feed, so other feasts are unknown.
