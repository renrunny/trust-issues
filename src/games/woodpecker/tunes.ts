/**
 * The songs. Every tune was published by 1928. Where the English words are
 * later than that, the line here is our own.
 *
 * Every tune is written in solfege because that is how a person can check it,
 * by singing: d r m f s l t, a comma for the octave below, an apostrophe for
 * the octave above, and di ri fi si li / te le se me ra for the notes in
 * between. `home` is where "do" sits (60 is middle C), and everything lands
 * between middle C and the E a tenth above it, where a phone's speaker is at
 * its best. Tunes in a minor key start from "la".
 *
 * One tap is one syllable, the way people sing it. A syllable that is sung on
 * two notes has both, tied with a tilde: "s~l s m" with "1.5~.5 1 3" is
 * "Si-lent night". The tap plays the first and the phone adds the second.
 *
 * SERVER ONLY. The screens must never import this file: it holds the answers.
 */

export interface Tune {
  id: string;
  /** As short as it can be and still be the name people call it. It has to fit on a phone's button. */
  title: string;
  /** For a tune that people know better than its name: what they would call it. Small, under the title. */
  aka?: string;
  /** When the tune or the words were first printed, as well as we know. For the rights, not for the screen. */
  year: number;
  /** 1: everybody in the room knows it. 2: nearly everybody. 3: only ever a wrong answer. */
  fame: 1 | 2 | 3;
  /** Sung in December. Can be switched off for the rest of the year. */
  carol?: true;
  /** Two songs with the same melody. They never stand on the same board, or in the same game. */
  sameTuneAs?: string;
  home: number;
  /** Seconds per beat at the speed people sing it. */
  beat: number;
  /** One syllable per tap. */
  words: string;
  /** The same line as people write it, where taking out the hyphens isn't enough. */
  line?: string;
  sol: string;
  beats: string;
}

export const TUNES: readonly Tune[] = [
  /* ---------------------------------------------------------------- */
  /* 7 taps                                                            */
  /* ---------------------------------------------------------------- */
  { id: "shave", title: "Shave and a Haircut", year: 1899, fame: 1, home: 72, beat: 0.34, words: "Shave and a hair-cut, two bits", sol: "d s, s, l, s, t, d", beats: "1 .5 .5 1 2 1 2" },
  { id: "angels", title: "Angels We Have Heard on High", year: 1862, fame: 2, carol: true, home: 65, beat: 0.46, words: "An-gels we have heard on high", sol: "m m m s s f m", beats: "1 1 1 1 1.5 .5 2" },
  { id: "ball-game", title: "Take Me Out to the Ball Game", year: 1908, fame: 1, home: 60, beat: 0.3, words: "Take me out to the ball game", sol: "d d' l s m s r", beats: "2 1 1 1 1 3 3" },
  { id: "mary", title: "Mary Had a Little Lamb", year: 1830, fame: 1, home: 64, beat: 0.42, words: "Ma-ry had a lit-tle lamb", sol: "m r d r m m m", beats: "1.5 .5 1 1 1 1 2" },
  { id: "london", title: "London Bridge Is Falling Down", year: 1879, fame: 1, home: 62, beat: 0.4, words: "Lon-don Bridge is fall-ing down", sol: "s l s f m f s", beats: "1.5 .5 1 1 1 1 2" },
  { id: "hickory", title: "Hickory Dickory Dock", year: 1870, fame: 2, home: 60, beat: 0.3, words: "Hick-o-ry dick-o-ry dock", sol: "m f s s l t d'", beats: "1 1 1 1 1 1 3" },
  { id: "wenceslas", title: "Good King Wenceslas", year: 1853, fame: 2, carol: true, home: 67, beat: 0.4, words: "Good King Wen-ces-las looked out", sol: "d d d r d d s,", beats: "1 1 1 1 1 1 2" },

  /* ---------------------------------------------------------------- */
  /* 8 taps                                                            */
  /* ---------------------------------------------------------------- */
  { id: "joy-world", title: "Joy to the World", year: 1839, fame: 1, carol: true, home: 60, beat: 0.58, words: "Joy to the world, the Lord is come", sol: "d' t l s f m r d", beats: "1 .75 .25 1.5 .5 1 1 2" },
  { id: "what-child", title: "What Child Is This?", year: 1871, fame: 2, carol: true, home: 67, beat: 0.34, words: "What child is this, who, laid to rest", sol: "l, d r m~f m r t, s,", beats: "1 2 1 1.5~.5 1 2 1 3" },
  { id: "housetop", title: "Up on the Housetop", year: 1864, fame: 2, carol: true, home: 62, beat: 0.42, words: "Up on the house-top rein-deer pause", sol: "s s l s m d m s", beats: "1 .5 .5 1 1 1 1 2" },
  { id: "fifth", title: "Beethoven's Fifth", year: 1808, fame: 1, home: 63, beat: 0.42, words: "Da da da dum, da da da dum", sol: "m m m d r r r t,", beats: ".5 .5 .5 3 .5 .5 .5 3" },
  { id: "bride", title: "Here Comes the Bride", year: 1850, fame: 1, home: 65, beat: 0.56, words: "Here comes the bride, all dressed in white", sol: "s, d d d s, r t, d", beats: "1 .75 .25 2 1 .75 .25 2" },
  { id: "entertainer", title: "The Entertainer", aka: "The ice cream truck", year: 1902, fame: 2, home: 60, beat: 0.5, words: "Da da da dum, da dum, da dum", sol: "r ri m d' m d' m d'", beats: ".5 .5 .5 1 .5 1 .5 2" },
  { id: "big-ben", title: "Big Ben's Chimes", aka: "Every grandfather clock", year: 1793, fame: 2, home: 67, beat: 0.44, words: "Ding dong ding dong, ding dong ding dong", sol: "m d r s, s, r m d", beats: "1 1 1 3 1 1 1 3" },
  { id: "hallelujah", title: "Hallelujah Chorus", year: 1741, fame: 2, home: 62, beat: 0.5, words: "Hal-le-lu-jah, hal-le-lu-jah", sol: "d' s l s d' s l s", beats: "1.5 .5 .5 1.5 1.5 .5 .5 2" },

  /* ---------------------------------------------------------------- */
  /* 10 taps                                                           */
  /* ---------------------------------------------------------------- */
  { id: "susanna", title: "Oh, Susanna", year: 1848, fame: 1, home: 62, beat: 0.28, words: "Oh, Su-san-na, oh don't you cry for me", sol: "f f l l l s s m d r", beats: "2 2 1 2 1 1 1 1 1 4" },
  { id: "row", title: "Row, Row, Row Your Boat", year: 1881, fame: 1, home: 64, beat: 0.2, words: "Row, row, row your boat, gent-ly down the stream", sol: "d d d r m m r m f s", beats: "3 3 2 1 3 2 1 2 1 5" },
  { id: "alouette", title: "Alouette", year: 1879, fame: 2, home: 65, beat: 0.48, words: "A-lou-et-te, gen-tille a-lou-et-te", sol: "d r m m r d r m d s,", beats: "1.5 .5 1 1 .5 .5 .5 .5 1 2" },
  { id: "cucaracha", title: "La Cucaracha", year: 1916, fame: 1, home: 65, beat: 0.42, words: "La cu-ca-ra-cha, la cu-ca-ra-cha", sol: "s, s, s, d m s, s, s, d m", beats: ".5 .5 .5 1.5 1 .5 .5 .5 1.5 2" },
  { id: "daisy", title: "Bicycle Built for Two", aka: "Daisy, Daisy", year: 1892, fame: 2, home: 65, beat: 0.23, words: "Dai-sy, Dai-sy, give me your an-swer, do", sol: "s m d s, l, t, d l, d s,", beats: "3 3 3 3 1 1 1 2 1 4" },
  { id: "sailor", title: "Drunken Sailor", year: 1839, fame: 2, home: 60, beat: 0.46, words: "What shall we do with a drunk-en sail-or", sol: "l l l l l l l r f l", beats: "1 .5 .5 1 .5 .5 1 1 1 2" },
  { id: "swan", title: "Swan Lake", year: 1876, fame: 3, home: 67, beat: 0.54, words: "Dum, da da da da dum, da dum, da dum", sol: "m l, t, d r m d m d m", beats: "2 .5 .5 .5 .5 1.5 .5 1.5 .5 2" },

  /* ---------------------------------------------------------------- */
  /* 11 taps                                                           */
  /* ---------------------------------------------------------------- */
  { id: "jingle", title: "Jingle Bells", year: 1857, fame: 1, carol: true, home: 62, beat: 0.32, words: "Jin-gle bells, jin-gle bells, jin-gle all the way", sol: "m m m m m m m s d r m", beats: "1 1 2 1 1 2 1 1 1.5 .5 4" },
  { id: "manger", title: "Away in a Manger", year: 1887, fame: 1, carol: true, home: 65, beat: 0.44, words: "A-way in a man-ger, no crib for a bed", sol: "s s f m m r d d t, l, s,", beats: "1 1.5 .5 1 1 1 1 1 1 1 2" },
  { id: "camptown", title: "Camptown Races", year: 1850, fame: 2, home: 62, beat: 0.27, words: "Camp-town la-dies sing this song, doo-dah, doo-dah", line: "Camptown ladies sing this song, doo-dah, doo-dah", sol: "s s m s l s m m r m r", beats: "1 1 1 1 1 1 2 1 3 1 3" },
  { id: "range", title: "Home on the Range", year: 1910, fame: 1, home: 65, beat: 0.42, words: "Oh, give me a home where the buf-fa-lo roam", sol: "s, s, d r m d t, l, f f f", beats: "1 1 1 1 2 .5 .5 1 1 1 3" },
  { id: "mountain", title: "She'll Be Coming 'Round the Mountain", year: 1927, fame: 1, home: 69, beat: 0.32, words: "She'll be com-ing 'round the moun-tain when she comes", sol: "s, l, d d d d l, s, m, s, d", beats: "1 1 1 1 1 1 1 1 1 1 4" },
  { id: "michael", title: "Michael, Row the Boat Ashore", year: 1867, fame: 2, home: 62, beat: 0.38, words: "Mi-chael, row the boat a-shore, hal-le-lu-jah", sol: "d m s m s l s m s l s", beats: "1 1 1.5 .5 1 1 2 1 1 2 3" },
  { id: "tell", title: "William Tell Overture", aka: "The galloping one", year: 1829, fame: 1, home: 67, beat: 0.4, words: "Da da dum, da da dum, da da dum dum dum", sol: "s, s, s, s, s, s, s, s, d r m", beats: ".5 .5 1 .5 .5 1 .5 .5 1 1 2" },
  { id: "pomp", title: "Pomp and Circumstance", aka: "The graduation march", year: 1901, fame: 1, home: 72, beat: 0.42, words: "Dum, da da dum, dum, dum, dum, da da dum, dum", sol: "d t, d r l, s, f, m, f, s, r,", beats: "2 .5 .5 1 2 2 2 .5 .5 1 3" },
  { id: "danny", title: "Danny Boy", year: 1913, fame: 2, home: 65, beat: 0.7, words: "Oh, Dan-ny boy, the pipes, the pipes are call-ing", sol: "t, d r m r m l s m r~d l,", beats: ".5 .5 .5 1.5 .5 .5 .5 .5 .5 .5~.5 2" },

  /* ---------------------------------------------------------------- */
  /* 12 taps                                                           */
  /* ---------------------------------------------------------------- */
  { id: "faithful", title: "O Come, All Ye Faithful", year: 1841, fame: 1, carol: true, home: 67, beat: 0.36, words: "O come, all ye faith-ful, joy-ful and tri-um-phant", sol: "d d s, d r s, m r m f m r", beats: "1 2 1 1 2 2 1 1 1 1 2 2" },
  { id: "nicholas", title: "Jolly Old Saint Nicholas", year: 1874, fame: 1, carol: true, home: 65, beat: 0.35, words: "Jol-ly old Saint Nich-o-las, lean your ear this way", sol: "m m m m r r r d d d d m", beats: "1 1 1 1 1 1 2 1 1 1 1 3" },
  // Melody 1916. The well-known English words are from 1936: never quote them.
  { id: "bells", title: "Carol of the Bells", year: 1916, fame: 1, carol: true, home: 70, beat: 0.44, words: "Ding dong ding dong, ding dong ding dong, ding dong ding dong", sol: "d t, d l, d t, d l, d t, d l,", beats: "1 .5 .5 1 1 .5 .5 1 1 .5 .5 2" },
  { id: "birthday", title: "Happy Birthday to You", year: 1893, fame: 1, home: 65, beat: 0.45, words: "Hap-py birth-day to you, hap-py birth-day to you", sol: "s, s, l, s, d t, s, s, l, s, r d", beats: ".75 .25 1 1 1 2 .75 .25 1 1 1 2" },
  { id: "macdonald", title: "Old MacDonald Had a Farm", year: 1917, fame: 1, home: 67, beat: 0.34, words: "Old Mac-Don-ald had a farm, E, I, E, I, O", sol: "d d d s, l, l, s, m m r r d", beats: "1 1 1 1 1 1 2 1 1 1 1 3" },
  { id: "farmer", title: "The Farmer in the Dell", year: 1883, fame: 1, home: 65, beat: 0.21, words: "The farm-er in the dell, the farm-er in the dell", sol: "s, d d d d d r m m m m m", beats: "1 2 1 2 1 5 1 2 1 2 1 4" },
  { id: "skip", title: "Skip to My Lou", year: 1844, fame: 2, home: 65, beat: 0.34, words: "Lou, Lou, skip to my Lou, Lou, Lou, skip to my Lou", sol: "m d m m m s r t, r r r f", beats: "2 2 1 .5 .5 2 2 2 1 .5 .5 2" },
  { id: "banner", title: "The Star-Spangled Banner", year: 1814, fame: 1, home: 60, beat: 0.48, words: "O-oh, say can you see, by the dawn's ear-ly light", line: "O say, can you see, by the dawn's early light", sol: "s m d m s d' m' r' d' m fi s", beats: ".75 .25 1 1 1 2 .75 .25 1 1 1 2" },
  { id: "country", title: "My Country, 'Tis of Thee", year: 1831, fame: 1, home: 65, beat: 0.46, words: "My coun-try, 'tis of thee, sweet land of lib-er-ty", sol: "d d r t, d r m m f m r d", beats: "1 1 1 1.5 .5 1 1 1 1 1.5 .5 2" },
  { id: "rosie", title: "Ring Around the Rosie", year: 1881, fame: 1, home: 64, beat: 0.2, words: "Ring a-round the ros-ie, pock-et full of pos-ies", sol: "s s m l s m s s m l s m", beats: "2 1 2 1 3 3 2 1 2 1 3 3" },
  { id: "silent", title: "Silent Night", year: 1818, fame: 1, carol: true, home: 62, beat: 0.26, words: "Si-lent night, ho-ly night, all is calm, all is bright", sol: "s~l s m s~l s m r' r' t d' d' s", beats: "1.5~.5 1 3 1.5~.5 1 3 2 1 3 2 1 3" },
  { id: "brahms", title: "Brahms's Lullaby", aka: "Lullaby, and Good Night", year: 1868, fame: 1, home: 62, beat: 0.48, words: "Lul-la-by, and good night, go to sleep now, sleep tight", sol: "m m s m m s m s d' t l l~s", beats: ".5 .5 1.5 .5 1 2 .5 .5 1 1.5 .5 1~2" },

  /* ---------------------------------------------------------------- */
  /* 13 taps                                                           */
  /* ---------------------------------------------------------------- */
  { id: "halls", title: "Deck the Halls", year: 1862, fame: 1, carol: true, home: 65, beat: 0.42, words: "Deck the halls with boughs of hol-ly, fa la la la la", sol: "s f m r d r m d r m f r m", beats: "1.5 .5 1 1 1 1 1 1 .5 .5 .5 .5 2" },
  { id: "twelve-days", title: "The Twelve Days of Christmas", year: 1909, fame: 1, carol: true, home: 65, beat: 0.54, words: "On the first day of Christ-mas my true love gave to me", sol: "s, s, d d d d t, d r m f r m", beats: ".5 .5 1 .5 .5 1 .5 .5 .5 .5 .5 .5 2" },
  { id: "old-man", title: "This Old Man", year: 1906, fame: 1, home: 62, beat: 0.33, words: "This old man, he played one, he played knick-knack on my thumb", line: "This old man, he played one, he played knick-knack on my thumb", sol: "s m s s m s l s f m r m f", beats: "1 1 2 1 1 2 1 1 1 1 1 1 2" },
  { id: "can-can", title: "The Can-Can", year: 1858, fame: 1, home: 65, beat: 0.46, words: "Dum, da da da da dum dum, da da da da dum dum", sol: "d r f m r s s s l m f r r", beats: "2 .5 .5 .5 .5 1 1 .5 .5 .5 .5 1 2" },
  { id: "king", title: "In the Hall of the Mountain King", year: 1875, fame: 3, home: 67, beat: 0.56, words: "Da da da da da da dum, da da dum, da da dum", sol: "l, t, d r m d m ri t, ri r te, r", beats: ".5 .5 .5 .5 .5 .5 1 .5 .5 1 .5 .5 2" },
  { id: "together", title: "The More We Get Together", year: 1926, fame: 2, home: 65, beat: 0.36, words: "The more we get to-geth-er, to-geth-er, to-geth-er", sol: "s s l s f m d d r s, s, m d", beats: "1 1.5 .5 .5 .5 1 1 1 1 1 1 1 2" },
  { id: "elise", title: "Für Elise", aka: "Every piano lesson", year: 1810, fame: 2, home: 72, beat: 0.5, words: "Da da da da da da da da dum, da da da dum", sol: "m ri m ri m t, r d l, d, m, l, t,", beats: ".5 .5 .5 .5 .5 .5 .5 .5 1.5 .5 .5 .5 2" },

  /* ---------------------------------------------------------------- */
  /* 14 taps                                                           */
  /* ---------------------------------------------------------------- */
  { id: "god-rest", title: "God Rest Ye Merry, Gentlemen", year: 1833, fame: 2, carol: true, home: 67, beat: 0.36, words: "God rest ye mer-ry, gen-tle-men, let noth-ing you dis-may", sol: "l, l, m m r d t, l, s, l, t, d r m", beats: "1 1 1 1 1 1 1 1 1 1 1 1 1 3" },
  { id: "auld", title: "Auld Lang Syne", year: 1788, fame: 1, home: 65, beat: 0.42, words: "Should auld ac-quain-tance be for-got, and nev-er brought to mind", sol: "s, d d d m r d r m d d m s l", beats: "1 1.5 .5 1 1 1.5 .5 1 1 1.5 .5 1 1 2" },
  { id: "yankee", title: "Yankee Doodle", year: 1775, fame: 1, home: 67, beat: 0.33, words: "Yan-kee Doo-dle went to town, a-rid-ing on a po-ny", line: "Yankee Doodle went to town, a-riding on a pony", sol: "d d r m d m r s, d d r m d t,", beats: "1 1 1 1 1 1 1 1 1 1 1 1 2 2" },
  { id: "twinkle", title: "Twinkle, Twinkle, Little Star", year: 1806, fame: 1, sameTuneAs: "twinkle", home: 62, beat: 0.36, words: "Twin-kle, twin-kle, lit-tle star, how I won-der what you are", sol: "d d s s l l s f f m m r r d", beats: "1 1 1 1 1 1 2 1 1 1 1 1 1 2" },
  { id: "frere", title: "Frère Jacques", aka: "Are You Sleeping", year: 1811, fame: 1, home: 64, beat: 0.35, words: "Are you sleep-ing, are you sleep-ing, Broth-er John, Broth-er John", sol: "d r m d d r m d m f s m f s", beats: "1 1 1 1 1 1 1 1 1 1 2 1 1 2" },
  { id: "mice", title: "Three Blind Mice", year: 1609, fame: 1, home: 65, beat: 0.135, words: "Three blind mice, three blind mice, see how they run, see how they run", sol: "m r d m r d s f f m s f f m", beats: "3 3 6 3 3 6 3 2 1 6 3 2 1 5" },
  { id: "beautiful", title: "America the Beautiful", year: 1910, fame: 1, home: 62, beat: 0.39, words: "O beau-ti-ful for spa-cious skies, for am-ber waves of grain", sol: "s s m m s s r r m f s l t s", beats: "1 1.5 .5 1 1 1.5 .5 1 1 1 1 1 1 3" },
  { id: "battle", title: "Battle Hymn of the Republic", year: 1862, fame: 2, home: 60, beat: 0.68, words: "Mine eyes have seen the glo-ry of the com-ing of the Lord", sol: "s s s s f m s d' r' m' m' m' r' d'", beats: ".25 .75 .25 .75 .25 .75 .25 .75 .25 .75 .25 .75 .25 1.5" },
  { id: "hark", title: "Hark! The Herald Angels Sing", year: 1856, fame: 1, carol: true, home: 65, beat: 0.37, words: "Hark, the her-ald an-gels sing, glo-ry to the new-born King", sol: "s, d d t, d m m~r s s s f m r m", beats: "1 1 1.5 .5 1 1 1~1 1 1 1.5 .5 1 1 2" },
  { id: "grace", title: "Amazing Grace", year: 1835, fame: 1, home: 65, beat: 0.27, words: "A-ma-zing grace, how sweet the sound, that saved a wretch like me", sol: "s, d m~d m r d l, s, s, d m~d m r s", beats: "1 2 .5~.5 2 1 2 1 2 1 2 .5~.5 2 1 4" },

  /* ---------------------------------------------------------------- */
  /* 15 taps                                                           */
  /* ---------------------------------------------------------------- */
  { id: "tree", title: "O Christmas Tree", year: 1824, fame: 1, carol: true, home: 65, beat: 0.44, words: "O Christ-mas tree, O Christ-mas tree, how love-ly are thy branch-es", sol: "s, d d d r m m m m r m f t, r d", beats: "1 .75 .25 1 1 .75 .25 1.5 .5 .5 .5 1 1 1 2" },
  { id: "bingo", title: "B-I-N-G-O", year: 1858, fame: 1, home: 67, beat: 0.33, words: "There was a farm-er had a dog, and Bin-go was his name-o", line: "There was a farmer had a dog, and Bingo was his name-o", sol: "s, d d s, s, l, l, s, s, d d r r m d", beats: "1 1 1 1 1 1 1 1 1 1 1 1 1 2 2" },
  { id: "weasel", title: "Pop Goes the Weasel", year: 1853, fame: 1, home: 65, beat: 0.21, words: "All a-round the mul-ber-ry bush, the mon-key chased the wea-sel", sol: "d d r r m s m d s, d d r r m d", beats: "2 1 2 1 1 1 1 2 1 2 1 2 1 3 3" },
  { id: "clementine", title: "Oh My Darling, Clementine", year: 1884, fame: 1, home: 65, beat: 0.42, words: "Oh my dar-ling, oh my dar-ling, oh my dar-ling Clem-en-tine", sol: "d d d s, m m m d d m s s f m r", beats: ".75 .25 1 1 .75 .25 1 1 .75 .25 1.5 .5 .5 .5 2" },
  { id: "ode", title: "Ode to Joy", year: 1824, fame: 1, home: 65, beat: 0.35, words: "Joy-ful, joy-ful, we a-dore thee, God of glo-ry, Lord of love", sol: "m m f s s f m r d d r m m r r", beats: "1 1 1 1 1 1 1 1 1 1 1 1 1.5 .5 2" },
  { id: "spring", title: "Spring (Vivaldi)", year: 1725, fame: 3, home: 64, beat: 0.62, words: "Da dum dum dum da da dum, da da dum dum dum da da dum", sol: "d m m m r d s s f m m m r d s", beats: ".5 .5 .5 .5 .25 .25 1.5 .25 .25 .5 .5 .5 .25 .25 1.5" },

  /* ---------------------------------------------------------------- */
  /* 16 taps                                                           */
  /* ---------------------------------------------------------------- */
  { id: "abc", title: "The Alphabet Song", year: 1835, fame: 1, sameTuneAs: "twinkle", home: 62, beat: 0.38, words: "A B C D E F G, H I J K L M N O P", sol: "d d s s l l s f f m m r r r r d", beats: "1 1 1 1 1 1 2 1 1 1 1 .5 .5 .5 .5 2" },
  { id: "black-sheep", title: "Baa, Baa, Black Sheep", year: 1879, fame: 1, sameTuneAs: "twinkle", home: 62, beat: 0.38, words: "Baa, baa, black sheep, have you an-y wool? Yes, sir, yes, sir, three bags full", sol: "d d s s l l l l s f f m m r r d", beats: "1 1 1 1 .5 .5 .5 .5 2 1 1 1 1 1 1 2" },
  { id: "fellow", title: "For He's a Jolly Good Fellow", year: 1870, fame: 1, home: 65, beat: 0.21, words: "For he's a jol-ly good fel-low, for he's a jol-ly good fel-low", sol: "d m m m r m f m m r r r d r m d", beats: "1 2 1 1 1 1 3 2 1 2 1 1 1 1 3 3" },
  { id: "saints", title: "When the Saints Go Marching In", year: 1927, fame: 1, home: 62, beat: 0.21, words: "Oh, when the saints go march-ing in, oh, when the saints go march-ing in", sol: "d m f s d m f s d m f s m d m r", beats: "1 1 1 5 1 1 1 5 1 1 1 2 2 2 2 4" },
  { id: "minuet", title: "Minuet in G", year: 1725, fame: 3, home: 62, beat: 0.46, words: "Dum da da da da dum dum dum, dum da da da da dum dum dum", sol: "s d r m f s d d l f s l t d' d d", beats: "1 .5 .5 .5 .5 1 1 1 1 .5 .5 .5 .5 1 1 2" },
];

export const TUNE: Readonly<Record<string, Tune>> = Object.fromEntries(TUNES.map((t) => [t.id, t]));
