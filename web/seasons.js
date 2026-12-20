// The season, as the heading under the date shows it: each season's versicle and
// response, the Office's opening versicle for Ordinary Time, and the liturgical colors.

// Under the date, each season's versicle and response:
// [Latin ℣, Latin ℟, English ℣, English ℟, reference].
// Ordinary Time (and an unknown season) takes the versicle that opens every Hour.
export const SEASON_VERSE = {
  "Advent": ["Rorate, caeli, desuper, et nubes pluant iustum.", "Aperiatur terra, et germinet Salvatorem.",
    "Drop down dew, ye heavens, from above, and let the clouds rain the Just One.",
    "Let the earth be opened, and bud forth a Saviour.", "Isaiah 45:8"],
  "Christmas": ["Verbum caro factum est, alleluia.", "Et habitavit in nobis, alleluia.",
    "The Word was made flesh, alleluia.", "And dwelt among us, alleluia.", "John 1:14"],
  "Lent": ["Ecce nunc tempus acceptabile.", "Ecce nunc dies salutis.",
    "Behold, now is the acceptable time.", "Behold, now is the day of salvation.", "2 Corinthians 6:2"],
  "Easter Triduum": ["Christus factus est pro nobis oboediens usque ad mortem.", "Mortem autem crucis.",
    "Christ became obedient for us unto death,", "even the death of the cross.", "Philippians 2:8"],
  "Easter": ["Surrexit Dominus vere, alleluia.", "Et apparuit Simoni, alleluia.",
    "The Lord is risen indeed, alleluia.", "And hath appeared to Simon, alleluia.", "Luke 24:34"],
};
// The Office's opening versicle, for Ordinary Time.
export const OPENING_VERSICLE = ["Deus, in adiutorium meum intende.", "Domine, ad adiuvandum me festina.",
  "O God, come to my assistance.", "O Lord, make haste to help me.", "Psalm 70:2"];

// Liturgical colors, as the calendar names them, and the word the page shows. The shades
// themselves are in index.html (--lit-*), one set by day and one by night.
export const LIT_COLORS = { purple: "Violet", rose: "Rose", white: "White",
  red: "Red", green: "Green", black: "Black", gold: "Gold" };
