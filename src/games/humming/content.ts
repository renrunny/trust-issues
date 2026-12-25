/**
 * The questions. Server only: rules.ts reads them, the screens never do.
 *
 * What gets in: one number, a whole one, that nobody can argue with and that
 * will be the same next Christmas. Imperial units. Nothing under 45: the
 * counter needs room to climb, somebody in the dark needs a number to go on,
 * and Forty Fingers, the other number game on the shelf, has the small ones.
 * No years: 1900 out of 1969 would score 9.
 *
 * level 1  most people at the table simply know it. It becomes a test of nerve,
 *          and it is the only kind for question 1 and with the counter dark.
 * level 2  a room can feel its way there, or work it out.
 * level 3  wild. Everybody is guessing.
 *
 * `sum` marks the ones you have to work out. A game has one at most, and never
 * where everybody is supposed to know the answer.
 * `set` keeps lookalikes apart: at most one of a set in a game.
 * `src` is for us: how the number is made up, or where to check it. Every
 * answer was read twice; the ones that say "checked December 2026" were also
 * looked up. Where sources disagreed on the answer, the question was dropped.
 * `note` is the dry line on the TV.
 */

export type Topic = "tv" | "film" | "music" | "games" | "home" | "count" | "sport" | "world" | "books";

export interface Question {
  id: string;
  q: string;
  a: number;
  /** Printed next to the counter. Empty when the number stands alone. */
  unit: string;
  level: 1 | 2 | 3;
  topic: Topic;
  /** It takes arithmetic or counting. */
  sum?: true;
  set?: string;
  src: string;
  note?: string;
}

type Row = Omit<Question, "topic">;
const of = (topic: Topic, rows: Row[]): Question[] => rows.map((r) => ({ ...r, topic }));

const TV = of("tv", [
  { id: "tv-friends", q: "How many episodes of Friends were made?", a: 236, unit: "episodes", level: 2, set: "episodes", src: "Wikipedia, 10 seasons 1994-2004", note: "Back to back, that is three and a half days on that couch." },
  { id: "tv-seinfeld", q: "How many episodes of Seinfeld were made?", a: 180, unit: "episodes", level: 2, set: "episodes", src: "Wikipedia, 9 seasons 1989-1998", note: "A lot of show about nothing." },
  { id: "tv-bigbang", q: "How many episodes of The Big Bang Theory were made?", a: 279, unit: "episodes", level: 2, set: "episodes", src: "Wikipedia, 12 seasons 2007-2019", note: "He knocked three times in a good many of them." },
  { id: "tv-himym", q: "How many episodes did it take to explain How I Met Your Mother?", a: 208, unit: "episodes", level: 2, set: "episodes", src: "Wikipedia, 9 seasons 2005-2014", note: "The kids sat on that couch for all of it." },
  { id: "tv-frasier", q: "How many episodes did the original Frasier run for?", a: 264, unit: "episodes", level: 2, set: "episodes", src: "Wikipedia, 11 seasons 1993-2004" },
  { id: "tv-golden", q: "How many episodes of The Golden Girls were made?", a: 180, unit: "episodes", level: 2, set: "episodes", src: "Wikipedia, 7 seasons 1985-1992; checked December 2026", note: "Exactly as many as Seinfeld. With more cheesecake." },
  { id: "tv-freshprince", q: "How many episodes of The Fresh Prince of Bel-Air were made?", a: 148, unit: "episodes", level: 2, set: "episodes", src: "Wikipedia, 6 seasons 1990-1996" },
  { id: "tv-fullhouse", q: "How many episodes of Full House were made?", a: 192, unit: "episodes", level: 2, set: "episodes", src: "Wikipedia, 8 seasons 1987-1995; checked December 2026", note: "By the end, nine people lived in that house." },
  { id: "tv-breakingbad", q: "How many episodes is Breaking Bad?", a: 62, unit: "episodes", level: 2, set: "episodes", src: "Wikipedia, 5 seasons 2008-2013", note: "Things went downhill fast." },
  { id: "tv-thrones", q: "How many episodes is Game of Thrones?", a: 73, unit: "episodes", level: 2, set: "episodes", src: "Wikipedia, 8 seasons 2011-2019", note: "Most people would like to talk about the last one." },
  { id: "tv-sopranos", q: "How many episodes is The Sopranos?", a: 86, unit: "episodes", level: 2, set: "episodes", src: "Wikipedia, 6 seasons 1999-2007", note: "The last one just stops. Like that." },
  { id: "tv-schitts", q: "How many episodes is Schitt's Creek?", a: 80, unit: "episodes", level: 2, set: "episodes", src: "Wikipedia, 6 seasons 2015-2020" },
  { id: "tv-modernfamily", q: "How many episodes of Modern Family were made?", a: 250, unit: "episodes", level: 2, set: "episodes", src: "Wikipedia, 11 seasons 2009-2020" },
  { id: "tv-raymond", q: "How many episodes of Everybody Loves Raymond were made?", a: 210, unit: "episodes", level: 2, set: "episodes", src: "Wikipedia, 9 seasons 1996-2005", note: "His mother let herself in for most of them." },
  { id: "tv-gilligan", q: "How many episodes did Gilligan spend stuck on that island?", a: 98, unit: "episodes", level: 2, set: "episodes", src: "Wikipedia, 36+32+30, 1964-1967", note: "The tour was supposed to take three hours." },
  { id: "tv-brady", q: "How many episodes of The Brady Bunch were made?", a: 117, unit: "episodes", level: 2, set: "episodes", src: "Wikipedia, 5 seasons 1969-1974", note: "That is 19 and a half per kid." },
  { id: "tv-happydays", q: "How many episodes of Happy Days were made?", a: 255, unit: "episodes", level: 2, set: "episodes", src: "Wikipedia, 11 seasons 1974-1984", note: "He jumped the shark in number 91. They made 164 more." },
  { id: "tv-startrek", q: "How many episodes of the original 1960s Star Trek went on the air?", a: 79, unit: "episodes", level: 2, set: "episodes", src: "Wikipedia, 3 seasons 1966-1969 (the first pilot aired in 1988)", note: "It was canceled for low ratings. That went well." },
  { id: "tv-crown", q: "How many episodes is The Crown?", a: 60, unit: "episodes", level: 2, set: "episodes", src: "6 seasons of 10, 2016-2023" },
  { id: "tv-columbo", q: "How many episodes of Columbo were made?", a: 69, unit: "episodes", level: 2, set: "episodes", src: "Wikipedia, two pilots included, 1968-2003; checked December 2026", note: "And just one more thing." },
  { id: "tv-buffy", q: "How many episodes is Buffy the Vampire Slayer?", a: 144, unit: "episodes", level: 2, set: "episodes", src: "Wikipedia, 7 seasons 1997-2003" },
  { id: "tv-bobross", q: "How many episodes of The Joy of Painting did Bob Ross make?", a: 403, unit: "episodes", level: 2, set: "episodes", src: "31 seasons of 13, 1983-1994", note: "No mistakes in any of them. Only happy accidents." },
  { id: "tv-oprah", q: "How many episodes of The Oprah Winfrey Show were there?", a: 4561, unit: "episodes", level: 3, set: "episodes", src: "Wikipedia, 25 seasons 1986-2011", note: "You get an episode. You get an episode." },
  { id: "tv-squidplayers", q: "How many players are in Squid Game when the first game begins?", a: 456, unit: "players", level: 2, src: "Season 1, Gi-hun wears 456", note: "The hero wears the last number." },
  { id: "tv-jeopardy", q: "How many clues does one game of Jeopardy have, the final one included?", a: 61, unit: "clues", level: 2, sum: true, set: "quizshow", src: "30 + 30 + 1", note: "Two boards of 30, and the one with the music." },
  { id: "tv-jennings", q: "How many games of Jeopardy in a row did Ken Jennings win?", a: 74, unit: "games", level: 2, set: "quizshow", src: "2004, still the record", note: "Years later they made him the host. It was safer." },
  { id: "tv-vowel", q: "What does it cost to buy a vowel on Wheel of Fortune?", a: 250, unit: "dollars", level: 1, set: "quizshow", src: "Flat price since the 1970s", note: "The one thing that never got more expensive." },
  { id: "tv-simpsons", q: "What is the Simpsons' house number on Evergreen Terrace?", a: 742, unit: "", level: 1, src: "742 Evergreen Terrace, Springfield" },
  { id: "tv-phineas", q: "How many days of summer vacation are in the Phineas and Ferb song?", a: 104, unit: "days", level: 2, src: "First line of the theme", note: "Then school comes along just to end it." },
  { id: "tv-lost", q: "On Lost, how many minutes do you get before the button needs pushing?", a: 108, unit: "minutes", level: 2, src: "4+8+15+16+23+42, season 2", note: "Add up the famous numbers and you get 108 too." },
  { id: "tv-bigbird", q: "How tall is Big Bird, in inches?", a: 98, unit: "inches", level: 2, src: "Sesame Workshop: 8 feet 2 inches", note: "Eight foot two. He turned six years old, and stayed six." },
  { id: "tv-90210", q: "Which zip code is in the title of the Beverly Hills TV show?", a: 90210, unit: "", level: 1, src: "Beverly Hills, 90210, 1990-2000; school at 2200 W. Carson St., Torrance; checked December 2026", note: "They filmed at a high school in Torrance. That is 90501." },
  { id: "tv-sesame", q: "Which house number does the brownstone on Sesame Street have?", a: 123, unit: "", level: 1, src: "123 Sesame Street, the brownstone; checked December 2026", note: "Bert and Ernie have the basement." },
  { id: "tv-munsters", q: "Which house number did the Munsters have on Mockingbird Lane?", a: 1313, unit: "", level: 2, src: "1313 Mockingbird Lane; checked December 2026", note: "The neighbors never lasted long." },
  { id: "tv-bionic", q: "How many dollars did it take to rebuild the Bionic Man on TV?", a: 6000000, unit: "dollars", level: 2, src: "The Six Million Dollar Man, 1973-1978", note: "They had the technology." },
]);

const FILM = of("film", [
  { id: "film-toystory", q: "How many minutes long is the first Toy Story?", a: 81, unit: "minutes", level: 2, set: "minutes", src: "Wikipedia, IMDb", note: "To infinity, in under an hour and a half." },
  { id: "film-endgame", q: "How many minutes long is Avengers: Endgame?", a: 181, unit: "minutes", level: 2, set: "minutes", src: "Wikipedia, IMDb", note: "Three hours and one minute. People planned their drinks." },
  { id: "film-godfather", q: "How many minutes long is The Godfather?", a: 175, unit: "minutes", level: 2, set: "minutes", src: "Wikipedia, IMDb", note: "The wedding alone is almost half an hour." },
  { id: "film-homealone", q: "How many minutes long is Home Alone?", a: 103, unit: "minutes", level: 2, set: "minutes", src: "Wikipedia, IMDb" },
  { id: "film-elf", q: "How many minutes long is Elf?", a: 97, unit: "minutes", level: 2, set: "minutes", src: "Wikipedia, IMDb" },
  { id: "film-jaws", q: "How many minutes long is Jaws?", a: 124, unit: "minutes", level: 2, set: "minutes", src: "Wikipedia, IMDb", note: "The shark is on screen for about four of them." },
  { id: "film-frozen", q: "How many minutes long is Frozen?", a: 102, unit: "minutes", level: 2, set: "minutes", src: "Wikipedia, IMDb", note: "It only feels longer the ninth time that week." },
  { id: "film-nemo", q: "How many minutes does it take to find Nemo?", a: 100, unit: "minutes", level: 2, set: "minutes", src: "Finding Nemo, Wikipedia, IMDb" },
  { id: "film-returnking", q: "How many minutes was The Return of the King in theaters?", a: 201, unit: "minutes", level: 2, set: "minutes", src: "Theatrical cut, Wikipedia, IMDb", note: "The last twenty are endings." },
  { id: "film-bttf", q: "How many minutes long is the first Back to the Future?", a: 116, unit: "minutes", level: 2, set: "minutes", src: "Wikipedia, IMDb" },
  { id: "film-gump", q: "How many minutes long is Forrest Gump?", a: 142, unit: "minutes", level: 2, set: "minutes", src: "Wikipedia, IMDb", note: "He tells most of it to strangers at a bus stop." },
  { id: "film-barbie", q: "How many minutes long is the Barbie movie from 2023?", a: 114, unit: "minutes", level: 2, set: "minutes", src: "Wikipedia, IMDb" },
  { id: "film-oppenheimer", q: "How many minutes long is Oppenheimer?", a: 180, unit: "minutes", level: 2, set: "minutes", src: "Wikipedia, IMDb", note: "Three hours exactly. One film print was 11 miles long." },
  { id: "film-dumbo", q: "How many minutes long is the original Dumbo?", a: 64, unit: "minutes", level: 2, set: "minutes", src: "1941, Wikipedia, IMDb", note: "Among the shortest Disney ever made. Still time to cry." },
  { id: "film-hogwarts", q: "How many staircases does Hogwarts have, according to the first book?", a: 142, unit: "staircases", level: 2, set: "potter", src: "Sorcerer's Stone, chapter 8", note: "Some of them lead somewhere different on a Friday." },
  { id: "film-snitch", q: "How many points is catching the Golden Snitch worth in Quidditch?", a: 150, unit: "points", level: 1, set: "potter", src: "Sorcerer's Stone, chapter 10", note: "A goal is worth ten. It is not a well-designed sport." },
  { id: "film-asteroid", q: "C-3PO gives the odds of surviving the asteroid field. How many to 1?", a: 3720, unit: "to 1", level: 3, set: "starwars", src: "The Empire Strikes Back: approximately 3,720 to 1", note: "Never tell him the odds." },
  { id: "film-yodaage", q: "How old does Yoda live to be, by his own count?", a: 900, unit: "years", level: 1, set: "starwars", src: "Return of the Jedi: when nine hundred years old you reach", note: "Look as good, you will not." },
  { id: "film-delorean", q: "How many miles an hour does the DeLorean need to go to travel in time?", a: 88, unit: "miles an hour", level: 1, src: "Back to the Future", note: "One for every piano key." },
  { id: "film-drevil", q: "How many dollars does Dr. Evil ask for first?", a: 1000000, unit: "dollars", level: 2, src: "Austin Powers, 1997", note: "He had been frozen since 1967. Nobody had told him." },
  { id: "film-shining", q: "Which room should you stay out of in the movie The Shining?", a: 237, unit: "", level: 2, src: "Kubrick's film; it is 217 in the book", note: "It is 217 in the book. The real hotel had one of those." },
  { id: "film-bluesbrothers", q: "How many miles is it to Chicago in The Blues Brothers?", a: 106, unit: "miles", level: 2, src: "It's 106 miles to Chicago, we got a full tank of gas", note: "Full tank of gas. It's dark. They're wearing sunglasses." },
  { id: "film-rainman", q: "How many toothpicks end up on the diner floor in Rain Man?", a: 246, unit: "toothpicks", level: 2, src: "Box of 250, four left in the box", note: "Four were still in the box." },
  { id: "film-coolhand", q: "How many hard-boiled eggs does Cool Hand Luke eat in an hour?", a: 50, unit: "eggs", level: 2, src: "1967", note: "Nobody can eat 50 eggs. That was the whole bet." },
  { id: "film-griswold", q: "How many twinkle lights does Clark put on the house in Christmas Vacation?", a: 25000, unit: "lights", level: 2, src: "250 strands, 100 bulbs per strand", note: "250 strings, 100 bulbs each, all imported from Italy." },
  { id: "film-grinch", q: "How many years has the Grinch put up with Christmas before he acts?", a: 53, unit: "years", level: 2, src: "Book and 1966 special: for fifty-three years I've put up with it now", note: "Fifty-three years of noise, noise, noise." },
  { id: "film-redryder", q: "In A Christmas Story, Ralphie wants an air rifle with how many shots?", a: 200, unit: "shots", level: 2, src: "Red Ryder carbine action 200-shot range model air rifle", note: "He nearly loses the eye with the first one." },
  { id: "film-puppies", q: "How many of the 101 Dalmatians are puppies?", a: 99, unit: "puppies", level: 1, src: "1961: 15 of their own + 84 others, plus Pongo and Perdita", note: "Fifteen of their own, 84 they just sort of took home." },
  { id: "film-haunts", q: "How many happy haunts live in Disney's Haunted Mansion?", a: 999, unit: "haunts", level: 2, src: "Ghost Host narration", note: "There's always room for one more." },
  { id: "film-speed", q: "In Speed, the bus can't go slower than how many miles an hour?", a: 50, unit: "miles an hour", level: 1, src: "1994", note: "In Los Angeles traffic. That was the scary part." },
  { id: "film-rockysteps", q: "How many steps does Rocky run up in Philadelphia?", a: 72, unit: "steps", level: 2, src: "Philadelphia Museum of Art, east entrance", note: "There is an art museum up there too. Few people get that far." },
  { id: "film-shawshank", q: "How many yards of pipe does Andy crawl through in Shawshank?", a: 500, unit: "yards", level: 2, src: "Five hundred yards... the length of five football fields", note: "Five football fields. Best not to ask of what." },
  { id: "film-order66", q: "Which Order does the Emperor give in Revenge of the Sith?", a: 66, unit: "", level: 2, set: "starwars", src: "Execute Order 66, 2005; checked December 2026", note: "The Jedi did not get a memo." },
  { id: "film-mcqueen", q: "Which number does Lightning McQueen race with?", a: 95, unit: "", level: 2, set: "racecar", src: "Cars, 2006; for 1995, the year of Toy Story; checked December 2026", note: "For 1995, the year Toy Story came out." },
  { id: "film-herbie", q: "Which number is painted on Herbie, the Love Bug?", a: 53, unit: "", level: 2, set: "racecar", src: "The Love Bug, 1968; checked December 2026", note: "Borrowed from a Dodgers pitcher, Don Drysdale." },
]);

const MUSIC = of("music", [
  { id: "music-pianokeys", q: "How many keys does a full-size piano have?", a: 88, unit: "keys", level: 1, set: "piano", src: "52 white + 36 black", note: "Chopsticks needs about eight of them." },
  { id: "music-twelvedays", q: "Add up all the gifts in The Twelve Days of Christmas, repeats too.", a: 364, unit: "gifts", level: 2, sum: true, src: "Sum of n(13-n) for n = 1..12", note: "184 of them are birds." },
  { id: "music-trombones", q: "How many trombones led the big parade in The Music Man?", a: 76, unit: "trombones", level: 2, src: "Seventy-Six Trombones", note: "With 110 cornets close at hand." },
  { id: "music-500miles", q: "How many miles do the Proclaimers promise to walk, all together?", a: 1000, unit: "miles", level: 1, src: "I would walk 500 miles, and I would walk 500 more", note: "Just to fall down at your door." },
  { id: "music-jenny", q: "What is Jenny's phone number in the song, read as one big number?", a: 8675309, unit: "", level: 1, src: "867-5309/Jenny, Tommy Tutone, 1981", note: "Please don't call it. People still do." },
  { id: "music-eras", q: "How many shows did Taylor Swift play on the Eras Tour?", a: 149, unit: "shows", level: 2, src: "March 2023 to December 2024", note: "More than three hours each, and in the rain if it rained." },
  { id: "music-hamilton", q: "How many tracks are on the Hamilton cast album?", a: 46, unit: "tracks", level: 2, src: "23 + 23, 2015", note: "He is not throwing away his shot, or any verse." },
  { id: "music-phantom", q: "How many times did The Phantom of the Opera play on Broadway?", a: 13981, unit: "shows", level: 3, set: "broadway", src: "January 26, 1988 to April 16, 2023", note: "The chandelier fell every time. On purpose." },
  { id: "music-cats", q: "How many times did Cats play on Broadway in its first run?", a: 7485, unit: "shows", level: 3, set: "broadway", src: "1982 to 2000", note: "Nobody has ever been able to explain the plot." },
  { id: "music-bottles", q: "How many bottles of beer are on the wall when the song begins?", a: 99, unit: "bottles", level: 1, src: "99 Bottles of Beer", note: "No bus has ever made it to zero." },
  { id: "music-route66", q: "On which route do you get your kicks?", a: 66, unit: "", level: 1, src: "Bobby Troup; first recorded by Nat King Cole, 1946; checked December 2026", note: "Nat King Cole sang it first, in 1946." },
  { id: "music-when64", q: "How old does Paul McCartney picture himself in the Beatles song?", a: 64, unit: "years", level: 1, src: "When I'm Sixty-Four, 1967; checked December 2026", note: "He came up with the tune as a teenager." },
  { id: "music-luftballons", q: "How many balloons float by in the song by Nena?", a: 99, unit: "balloons", level: 2, src: "99 Luftballons, 1983; checked December 2026", note: "In the German original they aren't even red." },
  { id: "music-lover", q: "How many ways to leave your lover does Paul Simon promise?", a: 50, unit: "ways", level: 2, src: "50 Ways to Leave Your Lover, 1975; Jack, Stan, Roy, Gus, Lee", note: "The chorus gets as far as five." },
  { id: "music-drive55", q: "Which speed can Sammy Hagar not drive?", a: 55, unit: "miles an hour", level: 2, src: "I Can't Drive 55, 1984; checked December 2026", note: "He wrote it after a ticket for doing 62." },
  { id: "music-million", q: "How many dollars do the Barenaked Ladies wish they had?", a: 1000000, unit: "dollars", level: 2, src: "If I Had $1000000", note: "The shopping list includes a llama or an emu." },
  { id: "music-blink", q: "Which number comes after Blink in the name of the band?", a: 182, unit: "", level: 2, src: "Blink-182", note: "They have explained it many times. Never the same way." },
  { id: "music-concerta", q: "The A that orchestras tune to: how many vibrations a second?", a: 440, unit: "a second", level: 3, src: "A440, ISO 16; checked December 2026", note: "One of you has probably hummed it tonight." },
]);

const GAMES = of("games", [
  { id: "game-cards", q: "How many cards are in a deck, without the jokers?", a: 52, unit: "cards", level: 1, set: "deck", src: "4 suits of 13" },
  { id: "game-scrabbletiles", q: "How many tiles are in a Scrabble bag?", a: 100, unit: "tiles", level: 1, set: "scrabble", src: "English set, 98 letters + 2 blanks", note: "Twelve of them are an E. You have none." },
  { id: "game-scrabblesquares", q: "How many squares are on a Scrabble board?", a: 225, unit: "squares", level: 2, sum: true, set: "scrabble", src: "15 x 15" },
  { id: "game-boardwalk", q: "What does Boardwalk cost in Monopoly?", a: 400, unit: "dollars", level: 1, set: "monopoly", src: "US set" },
  { id: "game-boardwalkhotel", q: "What do you owe when you land on Boardwalk with a hotel?", a: 2000, unit: "dollars", level: 2, set: "monopoly", src: "US title deed", note: "This is usually where the game ends and the talking stops." },
  { id: "game-monopolystart", q: "How many dollars does everybody start with in Monopoly?", a: 1500, unit: "dollars", level: 1, set: "monopoly", src: "US rules" },
  { id: "game-chesssquares", q: "How many squares are on a chessboard?", a: 64, unit: "squares", level: 1, set: "chess", src: "8 x 8" },
  { id: "game-chessall", q: "Count squares of every size on a chessboard, big ones too. How many?", a: 204, unit: "squares", level: 3, sum: true, set: "chess", src: "1+4+9+...+64", note: "One big one, four slightly smaller ones, and so on." },
  { id: "game-dominodots", q: "How many dots are on a whole set of dominoes?", a: 168, unit: "dots", level: 3, sum: true, set: "dominoes", src: "Double-six: each number 0-6 appears 8 times, 21 x 8" },
  { id: "game-rubik", q: "How many colored squares are on a Rubik's Cube?", a: 54, unit: "squares", level: 2, sum: true, src: "6 sides of 9", note: "Peeling them off to win does count as thinking." },
  { id: "game-jenga", q: "How many blocks are in a Jenga tower?", a: 54, unit: "blocks", level: 2, src: "18 layers of 3" },
  { id: "game-bingo", q: "How many balls are in an American bingo cage?", a: 75, unit: "balls", level: 2, src: "B1 to O75" },
  { id: "game-trivial", q: "How many questions came in the first Trivial Pursuit box?", a: 6000, unit: "questions", level: 2, src: "Genus edition: 1,000 cards of 6", note: "And one uncle who had read them all." },
  { id: "game-darts", q: "What is the best score you can get with three darts?", a: 180, unit: "points", level: 2, src: "Three triple twenties", note: "The bullseye is worth less than the triple 20. Nobody tells you." },
  { id: "game-clue", q: "How many different solutions can a classic game of Clue have?", a: 324, unit: "solutions", level: 3, sum: true, src: "6 suspects x 6 weapons x 9 rooms", note: "And you still think it's the one you said first." },
  { id: "game-pokemon", q: "How many Pokémon were in the very first games?", a: 151, unit: "Pokémon", level: 2, src: "Red and Blue, Mew included", note: "Mew was slipped in at the last minute, as a secret." },
  { id: "game-minecraft", q: "In Minecraft, how many blocks of dirt fit in one stack?", a: 64, unit: "blocks", level: 2, src: "Standard stack size" },
  { id: "game-crayola", q: "How many crayons are in the Crayola box with the sharpener in the back?", a: 64, unit: "crayons", level: 1, src: "Since 1958", note: "The sharpener was the whole point." },
  { id: "game-sudoku", q: "How many squares are in a sudoku?", a: 81, unit: "squares", level: 2, sum: true, src: "9 x 9" },
  { id: "game-mariocoins", q: "How many coins get Mario an extra life?", a: 100, unit: "coins", level: 1, set: "mario", src: "Super Mario Bros. and most sequels" },
  { id: "game-mariokart", q: "How many tracks does Mario Kart 8 Deluxe have with every add-on?", a: 96, unit: "tracks", level: 2, set: "mario", src: "48 + 48 Booster Course Pass, finished 2023" },
  { id: "game-pacdots", q: "How many small dots are in one Pac-Man maze?", a: 240, unit: "dots", level: 2, set: "pacman", src: "240 dots + 4 energizers, original arcade", note: "Four more are the big ones that scare the ghosts." },
  { id: "game-paclevel", q: "At which level does the original Pac-Man break and turn to garbage?", a: 256, unit: "", level: 2, set: "pacman", src: "Kill screen, 8-bit counter overflow", note: "Half the maze turns into nonsense. You can't finish it." },
  { id: "game-fortnite", q: "How many players jump off the bus in a full game of Fortnite?", a: 100, unit: "players", level: 2, src: "Battle Royale" },
  { id: "game-mahjong", q: "How many tiles are in a classic Chinese mahjong set, flowers included?", a: 144, unit: "tiles", level: 2, src: "136 + 8 flowers and seasons; American sets have 152 with jokers", note: "Somebody has to stack them all back into a wall." },
  { id: "game-yahtzee", q: "How many points is your first Yahtzee worth?", a: 50, unit: "points", level: 1, src: "Five of a kind" },
  { id: "game-legoeiffel", q: "How many pieces are in the big LEGO Eiffel Tower?", a: 10001, unit: "pieces", level: 3, set: "lego", src: "Set 10307, 2022", note: "Nearly five feet tall, and you will step on number 10,001." },
  { id: "game-legofalcon", q: "How many pieces are in the giant LEGO Millennium Falcon?", a: 7541, unit: "pieces", level: 3, set: "lego", src: "Set 75192, 2017", note: "It really does make the run in twelve weekends." },
  { id: "game-poolsum", q: "Add up the numbers on all the pool balls. What do you get?", a: 120, unit: "", level: 2, sum: true, src: "1+2+...+15" },
  { id: "game-cribbage", q: "How many points win a game of cribbage?", a: 121, unit: "points", level: 2, src: "Twice around the board, plus one", note: "Twice around the board, plus one for spite." },
  { id: "game-passgo", q: "How many dollars do you collect when you pass Go?", a: 200, unit: "dollars", level: 1, set: "monopoly", src: "US rules", note: "The only steady income in the whole game." },
]);

const HOME = of("home", [
  { id: "home-hoursweek", q: "How many hours are in a week?", a: 168, unit: "hours", level: 2, sum: true, set: "clock", src: "7 x 24", note: "You will spend about 56 of them asleep." },
  { id: "home-minutesday", q: "How many minutes are in a day?", a: 1440, unit: "minutes", level: 2, sum: true, set: "clock", src: "24 x 60" },
  { id: "home-secondsday", q: "How many seconds are in a day?", a: 86400, unit: "seconds", level: 2, sum: true, set: "clock", src: "24 x 3,600" },
  { id: "home-secondshour", q: "How many seconds are in an hour?", a: 3600, unit: "seconds", level: 2, sum: true, set: "clock", src: "60 x 60" },
  { id: "home-minutesyear", q: "How many minutes are in a normal year?", a: 525600, unit: "minutes", level: 2, sum: true, set: "clock", src: "365 x 1,440", note: "Fans of the musical Rent didn't have to think." },
  { id: "home-leapyear", q: "How many days are in a leap year?", a: 366, unit: "days", level: 1, set: "calendar", src: "365 + 1" },
  { id: "home-teaspoons", q: "How many teaspoons fit in a cup?", a: 48, unit: "teaspoons", level: 2, sum: true, set: "kitchen", src: "16 tablespoons x 3" },
  { id: "home-teaspoonsgallon", q: "How many teaspoons fit in a gallon?", a: 768, unit: "teaspoons", level: 3, sum: true, set: "kitchen", src: "16 cups x 48", note: "Use the cup. Everyone will thank you." },
  { id: "home-ozgallon", q: "How many fluid ounces are in a gallon?", a: 128, unit: "ounces", level: 2, sum: true, set: "kitchen", src: "4 quarts of 32" },
  { id: "home-feetmile", q: "How many feet are in a mile?", a: 5280, unit: "feet", level: 1, set: "mile", src: "Statute mile", note: "Blame the English, who made it fit their fields." },
  { id: "home-yardsmile", q: "How many yards are in a mile?", a: 1760, unit: "yards", level: 2, sum: true, set: "mile", src: "5,280 / 3" },
  { id: "home-inchesmile", q: "How many inches are in a mile?", a: 63360, unit: "inches", level: 3, sum: true, set: "mile", src: "5,280 x 12", note: "Give them an inch and they have 63,359 to go." },
  { id: "home-ton", q: "How many pounds are in an American ton?", a: 2000, unit: "pounds", level: 1, set: "ton", src: "Short ton" },
  { id: "home-tonounces", q: "How many ounces are in an American ton?", a: 32000, unit: "ounces", level: 2, sum: true, set: "ton", src: "2,000 x 16" },
  { id: "home-acre", q: "How many square feet are in an acre?", a: 43560, unit: "square feet", level: 3, src: "Definition", note: "A bit smaller than a football field, without the end zones." },
  { id: "home-ream", q: "How many sheets are in a pack of printer paper?", a: 500, unit: "sheets", level: 1, src: "One ream", note: "All of them jam." },
  { id: "home-bones", q: "How many bones does a grown-up have?", a: 206, unit: "bones", level: 1, set: "body", src: "Standard anatomy", note: "Babies have more. The rest grow together." },
  { id: "home-handsfeet", q: "How many of your bones are in your hands and feet?", a: 106, unit: "bones", level: 2, set: "body", src: "2 x 27 + 2 x 26", note: "More than half of all the bones you own." },
  { id: "home-chromosomes", q: "How many chromosomes are in a typical human cell?", a: 46, unit: "chromosomes", level: 2, set: "body", src: "23 pairs", note: "A potato has 48." },
  { id: "home-keyboard", q: "How many keys are on a standard full-size US computer keyboard?", a: 104, unit: "keys", level: 2, src: "Windows ANSI layout", note: "You use about 40. One of them is sticky." },
  { id: "home-tweet", q: "How many characters did the first tweets allow?", a: 140, unit: "characters", level: 2, set: "phone", src: "Twitter 2006-2017", note: "It turned out nobody needed more." },
  { id: "home-sms", q: "How many characters fit in one old-school text message?", a: 160, unit: "characters", level: 2, set: "phone", src: "SMS standard", note: "Set by a man at a typewriter, counting letters." },
  { id: "home-iphone", q: "What did the cheapest iPhone cost on day one in 2007, in dollars?", a: 499, unit: "dollars", level: 2, set: "phone", src: "4 GB model, June 29, 2007", note: "It couldn't copy and paste." },
  { id: "home-brickphone", q: "What did the first handheld cell phone cost in 1984, in dollars?", a: 3995, unit: "dollars", level: 3, set: "phone", src: "Motorola DynaTAC 8000X", note: "For half an hour of talking, then ten hours on the charger." },
  { id: "home-boiling", q: "At how many degrees Fahrenheit does water boil, at sea level?", a: 212, unit: "degrees", level: 1, src: "Definition" },
  { id: "home-heinz", q: "How many varieties does the Heinz ketchup bottle promise?", a: 57, unit: "varieties", level: 1, set: "brand", src: "H.J. Heinz, 1896", note: "He already sold more than 60. He just liked 57." },
  { id: "home-quarter", q: "How many little ridges are around the edge of a quarter?", a: 119, unit: "ridges", level: 3, src: "US Mint", note: "A dime has 118. Somebody at the Mint cares." },
  { id: "home-pennyroll", q: "How many pennies are in a roll?", a: 50, unit: "pennies", level: 1, src: "Standard bank roll" },
  { id: "home-daysyear", q: "How many days are in a normal year?", a: 365, unit: "days", level: 1, set: "calendar", src: "Calendar", note: "And about six hours. That is where leap years come from." },
  { id: "home-weeksyear", q: "How many weeks are in a year?", a: 52, unit: "weeks", level: 1, set: "calendar", src: "52 weeks and a day", note: "And one day left over. That is why birthdays move along." },
  { id: "home-minuteshour", q: "How many minutes are in an hour?", a: 60, unit: "minutes", level: 1, set: "clock", src: "Definition", note: "Fewer on a Sunday evening." },
  { id: "home-911", q: "Which number do you call in an emergency?", a: 911, unit: "", level: 1, src: "First call February 16, 1968, Haleyville, Alabama; checked December 2026", note: "The first call was made in 1968, in Haleyville, Alabama." },
  { id: "home-picture", q: "A picture is worth how many words?", a: 1000, unit: "words", level: 1, src: "The saying", note: "Nobody has ever checked the exchange rate." },
  { id: "home-steps", q: "How many steps a day is the famous goal?", a: 10000, unit: "steps", level: 1, src: "From the Japanese pedometer Manpo-kei, 1965; checked December 2026", note: "The number comes from a Japanese pedometer ad in 1965." },
  { id: "home-golden", q: "How many years married is a golden anniversary?", a: 50, unit: "years", level: 1, src: "Tradition; the first is paper", note: "The first one is paper. It gets better." },
  { id: "home-costco", q: "What does the hot dog deal at Costco cost, in cents?", a: 150, unit: "cents", level: 1, src: "$1.50 since the mid-1980s; checked December 2026", note: "The same as in the 1980s. Do not suggest changing it." },
  { id: "home-franklin", q: "How many dollars is the bill with Benjamin Franklin on it?", a: 100, unit: "dollars", level: 1, src: "US currency", note: "He was never president. He just got the big one." },
  { id: "home-501", q: "Which number do the original Levi's jeans have?", a: 501, unit: "", level: 2, set: "brand", src: "Levi Strauss & Co.: the records were lost in 1906; checked December 2026", note: "Nobody knows why. The records burned in 1906." },
  { id: "home-409", q: "Which number comes after Formula on the spray cleaner?", a: 409, unit: "", level: 2, set: "brand", src: "Company: the 409th try; the inventor's son: a birthday, April 9; checked December 2026", note: "The company says 409 tries. The inventor's son says a birthday." },
]);

const COUNT = of("count", [
  { id: "count-candles10", q: "One cake a year, from age 1 to 10. How many candles in all?", a: 55, unit: "candles", level: 2, sum: true, set: "candles", src: "1+2+...+10" },
  { id: "count-candles21", q: "One cake a year, from age 1 to 21. How many candles in all?", a: 231, unit: "candles", level: 2, sum: true, set: "candles", src: "1+2+...+21", note: "That is a lot of blowing on food." },
  { id: "count-handshakes10", q: "Ten people all shake hands with each other once. How many handshakes?", a: 45, unit: "handshakes", level: 2, sum: true, set: "handshakes", src: "10 x 9 / 2" },
  { id: "count-handshakes20", q: "Twenty people all shake hands with each other once. How many handshakes?", a: 190, unit: "handshakes", level: 2, sum: true, set: "handshakes", src: "20 x 19 / 2", note: "Twice the people, four times the hand sanitizer." },
  { id: "count-spiders", q: "Seven spiders are in the bathtub. How many legs?", a: 56, unit: "legs", level: 2, sum: true, set: "legs", src: "7 x 8", note: "Take a shower somewhere else." },
  { id: "count-stopsigns", q: "How many sides do a dozen stop signs have?", a: 96, unit: "sides", level: 2, sum: true, src: "12 x 8" },
  { id: "count-clockstrikes", q: "A clock strikes the hours, one to twelve. How many strikes in a day?", a: 156, unit: "strikes", level: 2, sum: true, set: "clock", src: "2 x (1+...+12)", note: "You hear all of them from the pull-out couch." },
  { id: "count-weeks", q: "How many full weeks are in two years?", a: 104, unit: "weeks", level: 2, sum: true, set: "calendar", src: "2 x 52 full weeks" },
  { id: "count-decade", q: "How many months are in ten years?", a: 120, unit: "months", level: 2, sum: true, set: "calendar", src: "10 x 12" },
  { id: "count-summer", q: "How many days do June, July and August have together?", a: 92, unit: "days", level: 2, sum: true, set: "calendar", src: "30 + 31 + 31" },
  { id: "count-halloween", q: "How many days is it from Halloween to Christmas Day?", a: 55, unit: "days", level: 2, sum: true, set: "calendar", src: "October 31 to December 25", note: "Stores believe it is none." },
  { id: "count-roman89", q: "Which number is LXXXIX?", a: 89, unit: "", level: 2, sum: true, set: "roman", src: "50+30+9" },
  { id: "count-roman444", q: "Which number is CDXLIV?", a: 444, unit: "", level: 2, sum: true, set: "roman", src: "400+40+4", note: "The Super Bowl will get there in the year 2410." },
  { id: "count-fourscore", q: "How many years are four score and seven?", a: 87, unit: "years", level: 2, sum: true, src: "4 x 20 + 7", note: "He could have said 87. We wouldn't remember it." },
  { id: "count-goalline", q: "How many inches is it from one goal line to the other in football?", a: 3600, unit: "inches", level: 2, sum: true, set: "football", src: "100 yards x 36", note: "A game of inches, say the coaches." },
  { id: "count-workweek", q: "How many minutes are in a 40-hour work week?", a: 2400, unit: "minutes", level: 2, sum: true, set: "clock", src: "40 x 60", note: "About half of them are meetings." },
  { id: "count-tentacles", q: "Six octopuses are playing cards. How many arms?", a: 48, unit: "arms", level: 2, sum: true, set: "legs", src: "6 x 8", note: "Nobody trusts anybody." },
  { id: "count-eggs", q: "You buy seven dozen eggs. How many eggs?", a: 84, unit: "eggs", level: 2, sum: true, src: "7 x 12", note: "We hope there's a plan." },
  { id: "count-circle", q: "How many degrees are in a full circle?", a: 360, unit: "degrees", level: 1, src: "Definition", note: "The Babylonians liked the number 60. We are stuck with it." },
]);

const SPORT = of("sport", [
  { id: "sport-bowling", q: "What is a perfect score in bowling?", a: 300, unit: "points", level: 1, set: "bowling", src: "12 strikes" },
  { id: "sport-bowlingpins", q: "In a perfect game of bowling, how many pins fall over?", a: 120, unit: "pins", level: 2, sum: true, set: "bowling", src: "12 strikes of 10", note: "Twelve strikes, because the last frame gives you two extra." },
  { id: "sport-bowlinglane", q: "How many feet is it from the foul line to the first bowling pin?", a: 60, unit: "feet", level: 2, set: "bowling", src: "USBC", note: "The gutter is just as long." },
  { id: "sport-marathon", q: "A marathon is 26 miles and how many extra yards?", a: 385, unit: "yards", level: 3, src: "26 miles 385 yards", note: "In 1908 they moved it to end in front of the royal box." },
  { id: "sport-mlb", q: "How many regular season games does a baseball team play?", a: 162, unit: "games", level: 1, set: "season", src: "MLB schedule" },
  { id: "sport-nba", q: "How many regular season games does an NBA team play?", a: 82, unit: "games", level: 1, set: "season", src: "NBA schedule" },
  { id: "sport-bases", q: "How many feet is it from home plate to first base?", a: 90, unit: "feet", level: 2, set: "baseball", src: "MLB rules" },
  { id: "sport-homerun", q: "How many feet does a batter run on a home run?", a: 360, unit: "feet", level: 2, sum: true, set: "baseball", src: "4 x 90", note: "Slowly, while looking at the pitcher." },
  { id: "sport-stitches", q: "How many double stitches hold a baseball together?", a: 108, unit: "stitches", level: 2, set: "baseball", src: "Rawlings, sewn by hand", note: "All sewn by hand, even now." },
  { id: "sport-hoop", q: "How high is a basketball hoop, in inches?", a: 120, unit: "inches", level: 2, sum: true, set: "basketball", src: "10 feet", note: "The first one was a peach basket. Someone had to fetch the ball." },
  { id: "sport-court", q: "How many feet long is an NBA court?", a: 94, unit: "feet", level: 2, set: "basketball", src: "NBA rules" },
  { id: "sport-nbaminutes", q: "How many minutes are on the clock in a whole NBA game?", a: 48, unit: "minutes", level: 2, set: "basketball", src: "4 x 12", note: "The last two take half an hour." },
  { id: "sport-tennis", q: "How many feet long is a tennis court?", a: 78, unit: "feet", level: 2, set: "tennis", src: "ITF rules" },
  { id: "sport-longmatch", q: "How many minutes did the longest tennis match ever take?", a: 665, unit: "minutes", level: 3, set: "tennis", src: "Isner v Mahut, Wimbledon 2010, 11 h 5 min", note: "It took three days. The scoreboard broke first." },
  { id: "sport-footballfield", q: "How many yards long is a football field, both end zones included?", a: 120, unit: "yards", level: 2, sum: true, set: "football", src: "100 + 10 + 10" },
  { id: "sport-indy", q: "How many laps do they drive in the Indy 500?", a: 200, unit: "laps", level: 2, src: "2.5-mile track", note: "Eight hundred left turns. Then a glass of milk." },
  { id: "sport-wilt", q: "How many points did Wilt Chamberlain score in his most famous game?", a: 100, unit: "points", level: 2, set: "basketball", src: "March 2, 1962", note: "There is no film of it. Just a photo of him holding a piece of paper." },
  { id: "sport-ripken", q: "How many games in a row did Cal Ripken Jr. play?", a: 2632, unit: "games", level: 3, set: "record", src: "1982-1998", note: "Sixteen years without calling in sick." },
  { id: "sport-dimaggio", q: "In how many games in a row did Joe DiMaggio get a hit in 1941?", a: 56, unit: "games", level: 2, set: "record", src: "Still the record" },
  { id: "sport-ruth", q: "How many home runs did Babe Ruth hit in his career?", a: 714, unit: "home runs", level: 2, set: "record", src: "Regular season" },
  { id: "sport-gretzky", q: "How many points did Wayne Gretzky score in the NHL, assists included?", a: 2857, unit: "points", level: 3, set: "record", src: "Regular season", note: "Take away all his goals and he is still first." },
  { id: "sport-marciano", q: "How many fights did Rocky Marciano win without ever losing one?", a: 49, unit: "fights", level: 2, src: "49-0, retired 1956" },
  { id: "sport-soccer", q: "How many minutes is a soccer game, before anything is added?", a: 90, unit: "minutes", level: 1, src: "2 x 45", note: "Goals are extra, and not guaranteed." },
  { id: "sport-hockey", q: "How many minutes is a hockey game, without overtime?", a: 60, unit: "minutes", level: 2, src: "3 x 20" },
  { id: "sport-gridiron", q: "How many yards is it from goal line to goal line in football?", a: 100, unit: "yards", level: 1, set: "football", src: "NFL rules", note: "Most of them are earned three at a time." },
  { id: "sport-nflminutes", q: "How many minutes are on the clock in an NFL game?", a: 60, unit: "minutes", level: 1, set: "football", src: "4 x 15; Wall Street Journal, 2010, on the ball in play; checked December 2026", note: "The ball is moving for about eleven of them." },
  { id: "sport-daytona", q: "How many miles do they drive in the big NASCAR race at Daytona?", a: 500, unit: "miles", level: 1, src: "Daytona 500, 200 laps of 2.5 miles", note: "Two hundred laps, and they end up where they started." },
  { id: "sport-gretzky99", q: "Which number did Wayne Gretzky wear?", a: 99, unit: "", level: 2, set: "record", src: "Retired by the whole NHL in 2000; checked December 2026", note: "No team in the league may use it anymore." },
]);

const WORLD = of("world", [
  { id: "world-elements", q: "How many elements are in the periodic table?", a: 118, unit: "elements", level: 2, src: "IUPAC, complete to 118 since 2016", note: "There is a very catchy song with only 102 of them." },
  { id: "world-un", q: "How many countries are members of the United Nations?", a: 193, unit: "countries", level: 2, set: "countries", src: "Since South Sudan in 2011" },
  { id: "world-africa", q: "How many countries in Africa are in the United Nations?", a: 54, unit: "countries", level: 2, set: "countries", src: "UN African Group" },
  { id: "world-empirefloors", q: "How many floors does the Empire State Building have?", a: 102, unit: "floors", level: 2, set: "tower", src: "esbnyc.com", note: "It went up in 410 days. Your kitchen took longer." },
  { id: "world-empiresteps", q: "How many steps is it to the 86th floor of the Empire State Building?", a: 1576, unit: "steps", level: 3, set: "tower", src: "Empire State Building Run-Up", note: "There is a race every year. The record is under ten minutes." },
  { id: "world-eiffel", q: "How many steps is it to the top of the Eiffel Tower?", a: 1665, unit: "steps", level: 3, set: "tower", src: "toureiffel.paris", note: "You're only allowed to walk the first 674. That's plenty." },
  { id: "world-burjfloors", q: "How many floors does the Burj Khalifa in Dubai have?", a: 163, unit: "floors", level: 2, set: "tower", src: "Burj Khalifa, floors above ground", note: "The windows take three months to wash. Then they start over." },
  { id: "world-burjfeet", q: "How many feet tall is the Burj Khalifa in Dubai?", a: 2717, unit: "feet", level: 3, set: "tower", src: "828 m", note: "More than half a mile. Straight up." },
  { id: "world-onewtc", q: "How many feet tall is One World Trade Center in New York?", a: 1776, unit: "feet", level: 2, set: "tower", src: "Including the spire", note: "Yes, on purpose." },
  { id: "world-liberty", q: "How many feet is it from the ground to the Statue of Liberty's torch?", a: 305, unit: "feet", level: 2, set: "monument", src: "National Park Service: 305 ft 1 in", note: "Half of that is the thing she stands on." },
  { id: "world-rushmore", q: "How many feet tall is each face on Mount Rushmore?", a: 60, unit: "feet", level: 2, set: "monument", src: "National Park Service", note: "They planned to carve them down to the waist." },
  { id: "world-arch", q: "How many feet tall is the Gateway Arch in St. Louis?", a: 630, unit: "feet", level: 3, set: "monument", src: "National Park Service", note: "It is exactly as wide as it is tall." },
  { id: "world-goldengate", q: "How many feet is it from tower to tower on the Golden Gate Bridge?", a: 4200, unit: "feet", level: 3, set: "monument", src: "Main span, goldengate.org" },
  { id: "world-hoover", q: "How many feet tall is Hoover Dam?", a: 726, unit: "feet", level: 3, set: "monument", src: "Bureau of Reclamation, 726.4 ft" },
  { id: "world-pyramid", q: "How many feet tall was the Great Pyramid when it was new?", a: 481, unit: "feet", level: 3, set: "monument", src: "146.6 m", note: "Nothing taller was built for almost 4,000 years." },
  { id: "world-route66", q: "How many miles long was Route 66 when it opened?", a: 2448, unit: "miles", level: 3, src: "1926, Chicago to Santa Monica" },
  { id: "world-canyon", q: "How many miles long is the Grand Canyon, along the river?", a: 277, unit: "miles", level: 3, src: "National Park Service" },
  { id: "world-badwater", q: "How many feet below sea level is the lowest spot in Death Valley?", a: 282, unit: "feet", level: 3, src: "Badwater Basin, USGS", note: "The highest mountain in the lower 48 is 85 miles away." },
  { id: "world-angelfalls", q: "How many feet does the world's tallest waterfall drop?", a: 3212, unit: "feet", level: 3, src: "Angel Falls, Venezuela, 979 m", note: "Most of the water turns to mist on the way down." },
  { id: "world-wright", q: "How many feet did the Wright brothers' first flight cover?", a: 120, unit: "feet", level: 2, src: "December 17, 1903, 12 seconds", note: "You could do it inside a jumbo jet." },
  { id: "world-hundredyears", q: "How many years did the Hundred Years' War last?", a: 116, unit: "years", level: 2, src: "1337-1453", note: "Nobody wanted to be the one to rename it." },
  { id: "world-queen", q: "For how many years was Elizabeth II queen?", a: 70, unit: "years", level: 1, src: "February 1952 to September 2022", note: "And all that time without a passport." },
  { id: "world-oldest", q: "How old did the oldest person ever get?", a: 122, unit: "years", level: 2, src: "Jeanne Calment, 1875-1997", note: "Jeanne Calment. She said she had met Vincent van Gogh." },
  { id: "world-hiccups", q: "How many years did the longest case of hiccups last?", a: 68, unit: "years", level: 2, src: "Charles Osborne, 1922-1990, Guinness", note: "From 1922 to 1990. Then they just stopped." },
  { id: "world-thousandislands", q: "How many islands are there really in the Thousand Islands?", a: 1864, unit: "islands", level: 3, set: "howmanyreally", src: "St. Lawrence River, official count", note: "Two thousand would have been closer. So would counting." },
  { id: "world-minnesota", q: "Minnesota says it has 10,000 lakes. How many does it have?", a: 11842, unit: "lakes", level: 2, set: "howmanyreally", src: "Lakes of 10 acres or more, Minnesota DNR", note: "The most Minnesotan thing possible is to round down." },
  { id: "world-whitehouserooms", q: "How many rooms are in the White House residence?", a: 132, unit: "rooms", level: 2, set: "palace", src: "whitehouse.gov", note: "Finding the light switch at night takes a full term." },
  { id: "world-buckingham", q: "How many rooms are in Buckingham Palace?", a: 775, unit: "rooms", level: 3, set: "palace", src: "royal.uk", note: "78 of them are bathrooms." },
  { id: "world-moonrocks", q: "How many pounds of moon rock did the astronauts bring home?", a: 842, unit: "pounds", level: 3, set: "space", src: "Six Apollo landings, NASA", note: "It is said to smell like spent gunpowder." },
  { id: "world-moondistance", q: "How many miles away is the moon, on average?", a: 238855, unit: "miles", level: 3, set: "space", src: "NASA", note: "Every other planet would fit in between, lined up." },
  { id: "world-earth", q: "How many miles is it around the Earth at the equator?", a: 24901, unit: "miles", level: 2, set: "space", src: "NASA", note: "Some old cars have done it ten times, mostly to soccer." },
  { id: "world-light", q: "How many miles does light travel in one second?", a: 186282, unit: "miles", level: 2, set: "space", src: "299,792 km", note: "Seven times around the Earth. Per second." },
  { id: "world-mars", q: "How many of our days does a year on Mars take?", a: 687, unit: "days", level: 2, set: "space", src: "NASA", note: "You would have had about half as many birthdays." },
  { id: "world-venus", q: "How many of our days does a year on Venus take?", a: 225, unit: "days", level: 2, set: "space", src: "NASA, 224.7", note: "It turns so slowly that one full spin takes even longer." },
  { id: "world-shuttle", q: "How many times did a space shuttle take off?", a: 135, unit: "missions", level: 3, set: "space", src: "1981-2011, NASA" },
  { id: "world-alaska", q: "How many dollars did the US pay Russia for all of Alaska?", a: 7200000, unit: "dollars", level: 3, set: "bargain", src: "1867", note: "About two cents an acre." },
  { id: "world-louisiana", q: "How many dollars did the US pay France for the Louisiana Purchase?", a: 15000000, unit: "dollars", level: 2, set: "bargain", src: "1803", note: "They went to buy one city and doubled the country." },
  { id: "world-flag1950", q: "How many stars were on the US flag in 1950?", a: 48, unit: "stars", level: 2, src: "1912-1959, before Alaska and Hawaii" },
  { id: "world-rhodeisland", q: "How many miles long is Rhode Island, top to bottom?", a: 48, unit: "miles", level: 2, src: "State of Rhode Island, 48 x 37", note: "You can cross it before the podcast ends." },
  { id: "world-centralpark", q: "How many acres is Central Park?", a: 843, unit: "acres", level: 3, src: "Central Park Conservancy", note: "Bigger than all of Monaco. With better pretzels." },
  { id: "world-states", q: "How many states are in the United States?", a: 50, unit: "states", level: 1, src: "Since Hawaii, August 21, 1959", note: "The flag caught up on the Fourth of July, 1960." },
  { id: "world-jumbo", q: "Which Boeing do people call the jumbo jet?", a: 747, unit: "", level: 1, src: "Boeing 747; checked December 2026", note: "It has the hump so that the nose could open for cargo." },
  { id: "world-area51", q: "Which Area in the Nevada desert is supposed to have the aliens?", a: 51, unit: "", level: 1, src: "CIA documents released in August 2013; checked December 2026", note: "The CIA only admitted in 2013 that the place exists." },
]);

const BOOKS = of("books", [
  { id: "book-cathat", q: "How many different words are in The Cat in the Hat?", a: 236, unit: "words", level: 2, set: "seuss", src: "Dr. Seuss, 1957" },
  { id: "book-greeneggs", q: "How many different words are in Green Eggs and Ham?", a: 50, unit: "words", level: 2, set: "seuss", src: "Dr. Seuss, 1960, written on a bet", note: "His publisher bet him he couldn't. He could, Sam-I-am." },
  { id: "book-sonnets", q: "How many sonnets did Shakespeare publish?", a: 154, unit: "sonnets", level: 2, src: "1609 edition" },
  { id: "book-christie", q: "How many detective novels did Agatha Christie write?", a: 66, unit: "novels", level: 2, src: "agathachristie.com", note: "You guessed the wrong person in all of them." },
  { id: "book-goosebumps", q: "How many books are in the original Goosebumps series?", a: 62, unit: "books", level: 2, set: "series", src: "1992-1997", note: "In five years. The man didn't sleep either." },
  { id: "book-babysitters", q: "How many books are in the main Baby-Sitters Club series?", a: 131, unit: "books", level: 3, set: "series", src: "1986-2000, specials not counted", note: "They stayed in eighth grade for most of them." },
  { id: "book-peanuts", q: "How many Peanuts strips did Charles Schulz draw?", a: 17897, unit: "strips", level: 3, set: "comics", src: "1950-2000, Schulz Museum", note: "He never let Charlie Brown kick the ball." },
  { id: "book-calvin", q: "How many Calvin and Hobbes strips were printed?", a: 3160, unit: "strips", level: 3, set: "comics", src: "1985-1995" },
  { id: "book-451", q: "At how many degrees does paper burn, according to Ray Bradbury?", a: 451, unit: "degrees", level: 2, src: "Fahrenheit 451", note: "It says so on the cover." },
  { id: "book-fogg", q: "How many days does Phileas Fogg get to go around the world?", a: 80, unit: "days", level: 2, src: "Jules Verne, 1872", note: "He thought he had missed it. He forgot the date line." },
  { id: "book-leagues", q: "How many leagues under the sea, in the Jules Verne title?", a: 20000, unit: "leagues", level: 1, src: "Twenty Thousand Leagues Under the Seas, 1870; checked December 2026", note: "That is how far they went, not how deep." },
  { id: "book-hundredacre", q: "How many acres is Winnie-the-Pooh's wood, going by its name?", a: 100, unit: "acres", level: 1, src: "Hundred Acre Wood; Five Hundred Acre Wood in Ashdown Forest; checked December 2026", note: "The real one in England is called Five Hundred Acre Wood." },
  { id: "book-sherlock", q: "Which house number does Sherlock Holmes have on Baker Street?", a: 221, unit: "", level: 1, src: "221B Baker Street", note: "The B is for his half. Mrs. Hudson had the rest." },
  { id: "book-nights", q: "How many Arabian Nights are there, the extra one included?", a: 1001, unit: "nights", level: 2, src: "One Thousand and One Nights; checked December 2026", note: "Aladdin was only added later, by a French translator." },
]);

export const ALL: readonly Question[] = [...TV, ...FILM, ...MUSIC, ...GAMES, ...HOME, ...COUNT, ...SPORT, ...WORLD, ...BOOKS];

const byId = new Map(ALL.map((q) => [q.id, q]));

export function question(id: string): Question {
  const q = byId.get(id);
  if (!q) throw new Error(`No question called ${id}`);
  return q;
}
