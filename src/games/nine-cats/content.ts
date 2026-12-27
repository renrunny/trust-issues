/**
 * The subjects. Server only: rules.ts reads them and sends the one that is up.
 *
 * What gets in: a number about yourself that you know or can guess in ten
 * seconds, that somebody at the table will have too much of, and that makes a
 * story. It has to be fine with your boss at the table, and with somebody you
 * met last week: a question for the winner that can be dodged with a joke.
 * Nothing about exes, weight, money trouble, health, deaths, drinking, politics
 * or religion. No "this year" and no "this month": those are empty in January
 * and on the first.
 *
 * ask     what each person reads: "Cats you've had in your whole life"
 * have    the claim: "Between us [we've had] at least 9 ..."
 * unit    "... cat(s)". (s) and [one|many] are taken care of by unitOf() in told.ts
 * tell    what everybody asks the person with the most. They have at least one of it.
 * typ     what one person usually has, and
 * spread  how far people are apart (standard deviation). Both only pace the count, see ladder() in engine.ts,
 *         and say from where on a number takes some believing, see wildFrom()
 * most    there are only so many of them: "There are only 7."
 * big     three digits
 * look    you may go and check, and get longer for it
 * set     lookalikes: at most one of a set in a game
 */

export type Kind = "pop" | "life" | "now";

export interface Subject {
  id: string;
  kind: Kind;
  ask: string;
  have: string;
  unit: string;
  tell: string;
  typ: number;
  spread: number;
  most?: number;
  big?: true;
  look?: true;
  set?: string;
}

type More = Pick<Subject, "most" | "big" | "look" | "set">;
type Row = [id: string, ask: string, have: string, unit: string, tell: string, typ: number, spread: number, more?: More];
const of = (kind: Kind, rows: Row[], all: More = {}): Subject[] => rows.map(([id, ask, have, unit, tell, typ, spread, more]) => ({ id, kind, ask, have, unit, tell, typ, spread, ...all, ...more }));

/* ------------------------------------------------------------------ */
/* Movies, music, television                                            */
/* ------------------------------------------------------------------ */

const SERIES = of(
  "pop",
  [
    ["starwars", "Star Wars movies you've seen, start to finish", "we've seen", "Star Wars movie(s)", "Which one would you give back?", 5, 3.5],
    ["bond", "James Bond movies you've seen", "we've seen", "Bond movie(s)", "Who's the best Bond? Choose carefully.", 6, 6],
    ["fast", "Fast and Furious movies you've seen", "we've seen", "Fast and Furious movie(s)", "Tell us the plot of any one of them.", 3, 3],
    ["rocky", "Rocky and Creed movies you've seen", "we've seen", "Rocky and Creed movie(s)", "Did you ever run up any stairs because of it?", 3, 2.5],
    ["marvel", "Marvel movies you've seen", "we've seen", "Marvel movie(s)", "Explain the whole story in one breath.", 9, 9],
    ["potter", "Harry Potter movies you've seen", "we've seen", "Harry Potter movie(s)", "Which house are you in, and who says so?", 4, 3, { most: 8 }],
    ["potter-books", "Harry Potter books you've finished", "we've finished", "Harry Potter book(s)", "Did you ever stand in line for one at midnight?", 2.6, 3, { most: 7 }],
    ["cartoon-tears", "Animated movies that have made you cry", "we've cried over", "animated movie(s)", "Which scene? You know which scene.", 2.4, 2],
  ],
  { set: "series" },
);

const AGAIN = of(
  "pop",
  [
    ["titanic", "Times you've seen Titanic, all the way to the end", "we've watched Titanic", "time(s)", "Was there room on that door? Settle it.", 1.8, 1.6],
    ["home-alone", "Times you've seen Home Alone", "we've watched Home Alone", "time(s)", "Which of the traps would have gotten you?", 6, 6],
    ["wonderful-life", "Times you've seen It's a Wonderful Life", "we've watched It's a Wonderful Life", "time(s)", "Which scene gets you every single time?", 2.8, 4.5],
    ["die-hard", "Times you've seen Die Hard", "we've watched Die Hard", "time(s)", "Is it a Christmas movie? Final answer.", 2.6, 3],
    ["shrek", "Times you've seen the first Shrek", "we've watched Shrek", "time(s)", "Whose idea was it the last time?", 3.5, 4],
    ["princess-bride", "Times you've seen The Princess Bride", "we've watched The Princess Bride", "time(s)", "Give us one line. With the accent.", 2.5, 3.5],
    ["grease", "Times you've seen Grease", "we've watched Grease", "time(s)", "Which song is about to be in everybody's head?", 3, 3.5],
    ["jaws", "Times you've seen Jaws", "we've watched Jaws", "time(s)", "Did it change the way you swim?", 2, 2.2],
    ["lion-king", "Times you've seen The Lion King", "we've watched The Lion King", "time(s)", "Who gets held up like that in your house?", 4, 4.5],
    ["dirty-dancing", "Times you've seen Dirty Dancing", "we've watched Dirty Dancing", "time(s)", "Have you ever tried the lift?", 2.2, 3.2],
    ["elf", "Times you've seen Elf", "we've watched Elf", "time(s)", "What do you put on your spaghetti?", 3.5, 4],
    ["top-gun", "Times you've seen Top Gun, the old one", "we've watched the old Top Gun", "time(s)", "What would your call sign be?", 2.2, 2.6],
    ["jurassic", "Times you've seen the first Jurassic Park", "we've watched Jurassic Park", "time(s)", "Would you have gone on that tour?", 3, 2.6],
  ],
  { set: "again" },
);

const SCREEN = of("pop", [
  ["walked-out", "Movies you've walked out of, in a real theater", "we've walked out of", "movie(s)", "Which one, and how far did you get?", 0.9, 1.2],
  ["slept-through", "Movies you've slept through, in a real theater", "we've slept through", "movie(s) in a theater", "Did you snore? Ask whoever you were with.", 1.7, 2.2],
  ["fingers", "Scary movies you've watched through your fingers", "we've watched", "scary movie(s) through our fingers", "Which one still visits you at night?", 2.6, 3],
  ["discs", "Movies you own on a disc or a tape", "we own", "movie(s) on discs and tapes", "What do you play them on?", 25, 40, { big: true }],
  ["theater-year", "Movies you saw in a theater in the last year", "we saw", "movie(s) in a theater in the last year", "Which one was worth the popcorn?", 3, 3.5],
  ["quote", "Movies you could quote from start to finish", "we could quote", "whole movie(s)", "Prove it. Two lines, any scene.", 1, 1.3],
  ["binge", "Most episodes of one show you've watched in a day", "on our laziest days we watched", "episode(s)", "Which show, and did you get dressed?", 7, 3.5],
  ["friends", "Friends episodes you could retell right now", "we could retell", "Friends episode(s)", "Pick one. You have thirty seconds.", 4, 6, { set: "retell" }],
  ["seinfeld", "Seinfeld episodes you could retell right now", "we could retell", "Seinfeld episode(s)", "Go. Any episode but the soup one.", 3, 5, { set: "retell" }],
  ["office", "Times you've watched The Office all the way through", "we've watched all of The Office", "time(s)", "Which desk in that office is yours?", 1.2, 1.9],
  ["themes", "TV theme songs you can sing, with the words", "we can sing", "TV theme song(s)", "Start one. Everybody else joins in.", 4, 3],
  ["quit-show", "Shows you gave up on right before the end", "we've given up on", "show(s) right before the end", "What did they do to lose you?", 1.7, 1.7],
  ["pretended", "Movies you've pretended to have seen", "we've pretended to have seen", "movie(s)", "Who were you trying to impress?", 2.2, 2.4],
  ["show-now", "Shows you're in the middle of right now", "we're in the middle of", "show(s)", "Which one will you never finish?", 2.8, 2],
  ["logins", "Streaming services you could log into right now", "we can log into", "streaming service(s)", "How many of those do you pay for?", 4, 2],
  ["on-tv", "Times you've been on TV. The back of a crowd counts.", "we've been on TV", "time(s)", "What were you doing, and who noticed?", 0.9, 1.4],
  ["famous", "Famous people you've stood within ten feet of", "we've stood next to", "famous [person|people]", "Who was the biggest one, and what did you say?", 2.4, 2.5],
  ["autographs", "Autographs you've asked for", "we've asked for", "autograph(s)", "Whose, and where is it now?", 1.3, 1.8],
  ["dressed-as", "Movie and TV characters you've dressed up as", "we've dressed up as", "movie and TV character(s)", "Who was the best one? Did people get it?", 2.2, 2],
]);

/** The person with the most has to do it, out loud. Four people can name 26 of the seven dwarfs, but only with repeats. */
const NAMES = of(
  "pop",
  [
    ["simpsons", "Simpsons characters you could name right now", "we can name", "Simpsons character(s)", "Go. We're counting.", 9, 5],
    ["pokemon", "Pokemon you could name right now", "we can name", "Pokemon", "Go. Sound effects are welcome.", 8, 12],
    ["dwarfs", "Of the seven dwarfs, the ones you can name", "we can name", "of the seven dwarfs", "Go. Which one do you always forget?", 5, 1.6, { most: 7 }],
    ["reindeer", "Santa's reindeer you can name", "we can name", "reindeer", "Go. No singing.", 6, 2.5, { most: 9 }],
    ["spice", "Spice Girls you can name, by their spice", "we can name", "Spice Girl(s)", "Go. And which one are you?", 3, 1.8, { most: 5 }],
    ["princesses", "Disney princesses you can name", "we can name", "Disney [princess|princesses]", "Go. And who got the best song?", 6, 2.6],
    ["muppets", "Muppets you can name", "we can name", "Muppet(s)", "Go. And which one runs your family?", 5.5, 3],
    ["wrestlers", "Pro wrestlers you can name", "we can name", "pro wrestler(s)", "Go. And who had the best entrance?", 5, 6],
    ["batmen", "Actors you can name who have played Batman", "we can name", "Batman actor(s)", "Go. Best one last.", 3.4, 1.6],
    ["kardashians", "Kardashians and Jenners you can name", "we can name", "[Kardashian or Jenner|Kardashians and Jenners]", "How do you know all this?", 4.5, 2.6],
    ["smurfs", "Smurfs you can name", "we can name", "Smurf(s)", "Go. We'll know if you make one up.", 3.5, 2.5],
    ["backstreet", "Backstreet Boys you can name", "we can name", "Backstreet Boy(s)", "Go. First names are fine.", 1.7, 1.9, { most: 5 }],
    ["turtles", "Ninja Turtles you can name", "we can name", "Ninja Turtle(s)", "Go. And who's the best one?", 3.2, 1.2, { most: 4 }],
    ["avengers", "Avengers you can name", "we can name", "Avenger(s)", "Go. And which one would you call first?", 5, 3.2],
  ],
  { set: "names" },
).map((s) => ({ ...s, unit: `${s.unit}, repeats included` }));

const WORDS = of(
  "pop",
  [
    ["abba", "ABBA songs you could sing start to finish", "we can sing", "ABBA song(s) all the way through", "Which one gets you on the dance floor?", 1.8, 2.2],
    ["taylor", "Taylor Swift songs you know every word of", "we know every word of", "Taylor Swift song(s)", "Which era are you in?", 4.5, 9],
    ["beatles", "Beatles songs you know every word of", "we know every word of", "Beatles song(s)", "Which one do you always skip?", 4.5, 5.5],
    ["queen", "Queen songs you know every word of", "we know every word of", "Queen song(s)", "Who takes the high notes?", 2.4, 2],
    ["elvis", "Elvis songs you know every word of", "we know every word of", "Elvis song(s)", "Do you do it with the lip or without?", 1.7, 2],
    ["dolly", "Dolly Parton songs you know every word of", "we know every word of", "Dolly Parton song(s)", "What would Dolly say about your singing?", 1.5, 1.6],
    ["rap", "Rap songs you can do without missing a word", "we can do", "rap song(s) without missing a word", "One verse. We'll wait.", 1.5, 2.2],
    ["boy-bands", "Boy band songs you know by heart", "we know", "boy band song(s) by heart", "And do you still know the dance?", 3, 4],
    ["country", "Country songs you know by heart", "we know", "country song(s) by heart", "How many of them have a truck in them?", 4.5, 6.5],
    ["carols", "Christmas songs you know past the first verse", "we know", "Christmas song(s) past the first verse", "Second verse of any of them. Go.", 4.5, 4],
    ["eighties", "Eighties songs you know by heart", "we know", "eighties song(s) by heart", "Which one do you turn up in the car?", 7, 8],
  ],
  { set: "words" },
);

const FUN = of("pop", [
  ["concerts-year", "Concerts you went to in the last year", "we went to", "concert(s) in the last year", "Which one would you do again tomorrow?", 1.6, 2, { set: "concerts" }],
  ["concerts-life", "Concerts you've been to in your life", "we've been to", "concert(s)", "What was the worst seat you ever had?", 22, 25, { big: true, set: "concerts" }],
  ["seen-twice", "Bands or singers you've seen live more than once", "we've gone back to see", "[band or singer|bands and singers]", "Who keeps getting you back?", 1.8, 2.2, { set: "concerts" }],
  ["band-shirts", "Band T-shirts you own", "we own", "band T-shirt(s)", "Have you been to all of those shows?", 2.2, 3.2],
  ["instruments", "Instruments you've owned", "we've owned", "instrument(s)", "Which one did the neighbors hate most?", 1.8, 2],
  ["records", "CDs, tapes and records you still have", "we still have", "[CD, tape or record|CDs, tapes and records]", "What are you keeping them for?", 40, 60, { big: true }],
  ["karaoke", "Songs you've sung at karaoke", "we've sung", "karaoke song(s)", "What's your song? Everybody has a song.", 3, 5],
  ["lyrics", "Song lyrics you had wrong for years", "we've had", "song lyric(s) wrong for years", "What did you think it was?", 2.2, 2],
  ["monopoly", "Games of Monopoly you've played to the actual end", "we've finished", "game(s) of Monopoly", "Who flipped the board?", 2.6, 3],
  ["board-games", "Board games at your place", "we own", "board game(s)", "Which one is missing pieces?", 9, 9],
  ["consoles", "Game consoles you've owned", "we've owned", "game console(s)", "Which one would you fight to get back?", 3, 3],
  ["coasters", "Roller coasters you've been on", "we've been on", "roller coaster(s)", "On which one did you keep your eyes shut?", 9, 9],
  ["disney-days", "Days you've spent at a Disney park", "we've spent", "day(s) at Disney parks", "Which ride is always first?", 4, 7],
  ["podcasts", "Podcasts you've listened to in the last week", "we've listened to", "podcast(s) in the last week", "What did you learn? One thing.", 1.7, 2.2],
  ["claw", "Stuffed animals you've won at a fair or from a claw machine", "we've won", "stuffed animal(s)", "How many tries did the best one take?", 2, 2.5],
]);

/* ------------------------------------------------------------------ */
/* A life                                                              */
/* ------------------------------------------------------------------ */

const ANIMALS = of(
  "life",
  [
    ["cats", "Cats you've had in your whole life", "we've had", "cat(s)", "Names, please. All of them.", 1.9, 2.4],
    ["dogs", "Dogs you've had in your whole life", "we've had", "dog(s)", "Which one was secretly in charge?", 2.2, 2],
    ["other-pets", "Pets you've had that weren't a cat or a dog", "we've had", "[pet that wasn't a cat or a dog|pets that weren't cats or dogs]", "Which one got out?", 2.5, 3],
    ["food-pets", "Pets you've had that were named after food", "we've had", "pet(s) named after food", "Introduce them.", 0.7, 1.1],
    ["fed", "Kinds of animals you've fed by hand", "we've fed", "[kind of animal|kinds of animals] by hand", "Which one took more than the food?", 4.5, 3],
    ["bitten", "Kinds of animals that have bitten you", "we've been bitten by", "[kind of animal|kinds of animals]", "Which one had a point?", 2, 1.5],
    ["horse", "Times you've been on a horse", "we've been on a horse", "time(s)", "Did the horse agree to it?", 3, 6],
  ],
  { set: "animals" },
);

const WORK = of(
  "life",
  [
    ["short-jobs", "Jobs you've had for less than a month", "we've had", "job(s) that didn't last a month", "What was the shortest, and what happened?", 1.3, 1.5],
    ["jobs", "Jobs you've had, all of them", "we've had", "job(s)", "Which one would make the best movie?", 7.5, 4.5],
    ["hats", "Jobs where you had to wear a hat, an apron or a name tag", "we've had", "job(s) with a hat, an apron or a name tag", "Describe the whole outfit.", 2, 1.7],
    ["mascot", "Times you've worn a costume with a big head", "we've worn a big costume head", "time(s)", "What were you, and how hot was it in there?", 0.7, 1.1],
  ],
  { set: "work" },
);

const HOME = of("life", [
  ["addresses", "Addresses you've had", "we've had", "[address|addresses]", "Which one would you move back to?", 8, 5],
  ["roommates", "Roommates you've had. Family doesn't count.", "we've had", "roommate(s)", "Which one do you still tell stories about?", 5, 4.5],
  ["states-lived", "States you've lived in", "we've lived in", "state(s), repeats included", "Which one got the food right?", 2.3, 1.5, { most: 50 }],
  ["plants", "Houseplants that didn't survive you", "we've lost", "houseplant(s)", "What do you tell the new ones?", 6, 8],
  ["left-over", "Furniture you've put together with parts left over", "we've built", "thing(s) with parts left over", "Where are the parts now?", 2.2, 2.6],
  ["smoke-alarm", "Times your cooking has set off the smoke alarm", "our cooking has set off the alarm", "time(s)", "What was it supposed to be?", 4.5, 5],
  ["mystery-keys", "Keys you own that open nothing you know of", "we own", "key(s) to nothing at all", "What's your best theory?", 3, 3.5, { set: "keys" }],
  ["cables", "Cables in that one drawer at home", "we keep", "cable(s) in that one drawer", "What are you expecting to plug in?", 14, 10],
  ["mugs", "Coffee mugs in your kitchen", "we own", "coffee mug(s)", "Which one is nobody else allowed to use?", 14, 8],
  ["hotel-pens", "Pens at home with a hotel or a bank on them", "we own", "hotel and bank pen(s)", "Do you even remember the hotel?", 5, 6],
  ["hot-sauce", "Kinds of hot sauce in your kitchen", "we own", "kind(s) of hot sauce", "Which one do you regret?", 2.4, 2.4],
  ["bag-of-bags", "Bags you keep inside another bag", "we keep", "bag(s) inside other bags", "What is it all for, in the end?", 12, 12],
  ["remotes", "Remote controls in your living room", "we own", "remote control(s)", "What does the extra one do?", 3, 1.6],
  ["stuffed", "Stuffed animals you still have", "we still have", "stuffed animal(s)", "Give us a name. It has a name.", 2.5, 4],
  ["costumes", "Halloween costumes still in your closet", "we still own", "Halloween costume(s)", "Which one could you wear to work tomorrow?", 1.6, 2],
  ["coat", "Years you've had your winter coat", "our winter coats are", "year(s) old, all together", "What has that coat seen?", 6, 4.5, { set: "years" }],
  ["old-shirt", "Years you've had your oldest T-shirt", "our oldest T-shirts are", "year(s) old, all together", "What does it say on it?", 13, 8, { set: "years" }],
  ["freezer", "Years the oldest thing in your freezer has been there", "our freezers hold", "year(s) of history", "What is it, and who are you saving it for?", 1.6, 1.8, { set: "years" }],
  ["behind-fridge", "Years since you cleaned behind your fridge", "it's been", "year(s) since we cleaned behind the fridge", "What do you think is living there?", 2.6, 2.6, { set: "years" }],
]);

const OOPS = of("life", [
  ["locked-out", "Times you've locked yourself out", "we've locked ourselves out", "time(s)", "What were you wearing?", 3, 3],
  ["wrong-car", "Times you've tried to get into somebody else's car", "we've tried to get into the wrong car", "time(s)", "Was anybody in it?", 1.5, 1.5],
  ["waved", "Times you've waved back at somebody who wasn't waving at you", "we've waved back by mistake", "time(s)", "What did you do with the hand?", 3, 4],
  ["you-too", "Times you've said 'You too' to 'Enjoy your meal'", "we've told a waiter 'You too'", "time(s)", "Did you ever go back there?", 3.5, 3.5],
  ["glass-door", "Glass doors you've walked into", "we've walked into", "glass door(s)", "Who saw it?", 1.4, 1.2],
  ["called-mom", "Teachers you've called Mom", "we've called", "teacher(s) Mom", "How did the rest of the class take it?", 0.9, 0.9],
  ["phone-water", "Phones you've dropped in water", "we've dropped", "phone(s) in water", "What kind of water?", 1.1, 1.1],
  ["wrong-text", "Texts you've sent to exactly the wrong person", "we've sent", "text(s) to exactly the wrong person", "Who got it, and what did they write back?", 2, 2],
  ["get-down", "Times you've needed help getting down from something", "we've needed help getting down", "time(s)", "What was it, and who came?", 1.4, 1.3],
  ["elevator", "Times you've been stuck in an elevator", "we've been stuck in an elevator", "time(s)", "Who was in there with you?", 0.8, 0.9],
  ["parking-lot", "Times you've lost your car in a parking lot", "we've lost the car in a parking lot", "time(s)", "Where was it in the end?", 3.5, 4],
  ["missed", "Flights, trains and buses you've missed", "we've missed", "[flight, train or bus|flights, trains and buses]", "Whose fault was it? Really.", 2.2, 2.4],
  ["car-quit", "Times a car has quit on you in the middle of a drive", "cars have quit on us", "time(s)", "Where were you, and who did you call?", 1.6, 1.6],
  ["towed", "Times your car has been towed", "we've been towed", "time(s)", "What did the sign say?", 0.9, 1.2],
  ["umbrellas", "Umbrellas you've left somewhere", "we've left behind", "umbrella(s)", "Where do you think they all go?", 4, 4],
  ["borrowed", "Things you borrowed and never gave back", "we still have", "thing(s) we borrowed", "Whose? Are they here?", 2.6, 2.8],
  ["sunglasses", "Sunglasses you've sat on", "we've sat on", "pair(s) of sunglasses", "Did you keep wearing them?", 1.5, 1.6],
  ["laundry-loss", "Things you've ruined in the wash", "we've ruined", "thing(s) in the wash", "What was it, and whose was it?", 3, 2.6],
]);

const PEOPLE = of("life", [
  ["weddings", "Weddings you've been to", "we've been to", "wedding(s)", "Which one had the best food?", 14, 11, { set: "weddings" }],
  ["up-front", "Weddings you stood up in that weren't your own", "we've stood up in", "wedding(s) that weren't ours", "What did they make you wear?", 2, 2.2, { set: "weddings" }],
  ["strange-wedding", "Weddings you went to without knowing the couple", "we've been to", "wedding(s) of people we didn't know", "Who did you say you were?", 1, 1.4, { set: "weddings" }],
  ["speeches", "Toasts and speeches you've given", "we've given", "[speech|speeches]", "How long was the longest?", 2.3, 3.5],
  ["not-home", "Times you've pretended nobody was home", "we've pretended nobody was home", "time(s)", "Who was at the door?", 4.5, 6],
  ["fake-call", "Times you've faked a phone call to get away", "we've faked a phone call", "time(s)", "Show us. Do the voice.", 2, 3],
  ["snuck-out", "Parties you've left without saying goodbye", "we've snuck out of", "[party|parties]", "What was your way out?", 4, 5],
  ["regifts", "Presents you've passed on to somebody else", "we've passed on", "present(s)", "Did any of them ever come back?", 3, 3.5],
  ["lost-names", "People you met lately whose names are already gone", "we've lost", "name(s) lately", "What do you call them when you see them?", 2.6, 2.8],
  ["nicknames", "Nicknames you answer to", "we answer to", "nickname(s)", "Which one do you answer to fastest?", 2.4, 1.8],
  ["haircuts", "Haircuts you've given yourself", "we've given ourselves", "haircut(s)", "Which one needed a hat?", 2.5, 5],
  ["cousins", "Cousins you'd recognize on the street", "we'd recognize", "cousin(s) on the street", "Who would you cross the street for?", 6, 6],
]);

const DOING = of("life", [
  ["languages", "Languages you could order a coffee in", "we can order a coffee in", "language(s), repeats included", "Order one. In every language you've got.", 1.9, 1.1],
  ["countries", "Countries you've set foot in. Airports don't count.", "we've set foot in", "[country|countries], repeats included", "Which one fed you best?", 6, 7, { set: "map" }],
  ["states-driven", "States you've driven across", "we've driven across", "state(s), repeats included", "Which one went on forever?", 14, 10, { most: 50, set: "map" }],
  ["tent", "Nights you've slept in a tent", "we've slept in a tent", "night(s)", "What was outside the tent?", 15, 25, { big: true }],
  ["airport-nights", "Nights you've slept in an airport", "we've slept in airports", "night(s)", "What did you use for a pillow?", 0.9, 1.3],
  ["odd-naps", "Odd places you've fallen asleep in", "we've fallen asleep in", "odd place(s)", "Which one was the loudest?", 3, 3],
  ["cars", "Cars you've owned", "we've owned", "car(s)", "Did any of them have a name?", 5, 4],
  ["bikes", "Bikes you've owned", "we've owned", "bike(s)", "Which one was the fastest, in your mind?", 4, 2.5],
  ["teams", "Sports teams you've been on, any age", "we've played on", "team(s)", "What was the best team name?", 3.8, 3.5],
  ["trophies", "Trophies and medals you've won. Showing up counts.", "we've won", "[trophy or medal|trophies and medals]", "What's the strangest one for?", 4, 5],
  ["school-plays", "School plays you were in", "we were in", "school play(s)", "Were you a tree?", 1.8, 2],
  ["recipes", "Dishes you can cook without looking anything up", "we can cook", "[dish|dishes] from memory", "What are you making us?", 8, 7],
  ["samples", "Free samples you've taken in one trip. Your record.", "on our best days we took", "free sample(s)", "Did you go back in a different jacket?", 5, 3.5],
  ["magic", "Magic tricks you can do", "we can do", "magic trick(s)", "Well? Go on.", 0.9, 1.2],
  ["numbers-by-heart", "Phone numbers you know by heart", "we know", "phone number(s) by heart", "How many of those still work?", 3, 2.2],
]);

/* ------------------------------------------------------------------ */
/* Tonight, the week, the phone                                        */
/* ------------------------------------------------------------------ */

const ON_YOU = of(
  "now",
  [
    ["keys", "Keys on you right now", "we're carrying", "key(s)", "What does the smallest one open?", 3.5, 2.5],
    ["in-pockets", "Things in your pockets right now", "we have", "thing(s) in our pockets", "What has been in there the longest?", 3.4, 2.2],
    ["pockets", "Pockets on you right now. Count them.", "we're wearing", "pocket(s)", "What's in the last one?", 6, 3.5],
    ["wallet", "Cards in your wallet, every kind", "we're carrying", "card(s)", "Which one hasn't worked in years?", 8, 4.5],
    ["buttons", "Buttons on what you're wearing. Count them.", "we're wearing", "button(s)", "How many of them actually do anything?", 5, 4.5],
    ["jewelry", "Rings, watches and bracelets on you right now", "we're wearing", "[ring, watch or bracelet|rings, watches and bracelets]", "Which one has a story?", 2.2, 2],
    ["candy", "Mints, gum and candy on you right now, by the piece", "we're carrying", "piece(s) of candy and gum", "Well? Pass it down.", 2, 4],
    ["coins", "Coins on you right now", "we're carrying", "coin(s)", "Flip one. Settle something.", 2.5, 4],
    ["receipts", "Receipts on you right now", "we're carrying", "receipt(s)", "What's the oldest one for?", 1.8, 3],
    ["pens", "Things on you that can write", "we're carrying", "thing(s) to write with", "What are you planning to sign?", 0.9, 1.3],
  ],
  { look: true, set: "on-you" },
);

const PHONE = of("now", [
  ["battery", "Battery percent on your phone right now", "our phones have", "percent left", "You came prepared. Got a cable on you?", 55, 24, { big: true, look: true, most: 100 }],
  ["texts", "Unread texts on your phone right now", "we have", "unread text(s)", "Are any of them from us?", 10, 25, { big: true, look: true, set: "unread" }],
  ["emails", "Unread emails right now. We stop at 999.", "we have", "unread email(s)", "Is there a plan?", 380, 400, { big: true, look: true, set: "unread" }],
  ["tabs", "Browser tabs open on your phone", "we have", "open tab(s)", "What would happen if you closed them all?", 25, 45, { big: true, look: true }],
  ["alarms", "Alarms saved in your phone, on or off", "we have", "alarm(s)", "Read them out loud.", 5, 5, { look: true, set: "alarms" }],
  ["alarms-tomorrow", "Alarms set for tomorrow morning", "we've set", "alarm(s) for tomorrow", "Which one do you really get up for?", 1.6, 1.5, { look: true, set: "alarms" }],
  ["photos-week", "Photos you took in the last week", "we took", "photo(s) in the last week", "How many are of the same thing?", 18, 25, { big: true, look: true, set: "photos" }],
  ["animal-photos", "Photos on your phone of one single animal", "we have", "photo(s) of our favorite animals", "Hold up the best one.", 45, 90, { big: true, look: true, set: "photos" }],
  ["food-photos", "Photos of food on your phone", "we have", "photo(s) of food", "Show us one that was worth it.", 18, 30, { big: true, look: true, set: "photos" }],
  ["group-chats", "Group chats you're in", "we're in", "group chat(s)", "Which one is on mute?", 7, 5],
  ["notes", "Notes in your phone that make no sense anymore", "we have", "[note that makes|notes that make] no sense", "Read us one.", 3.5, 5, { look: true }],
  ["job-names", "People in your phone saved like Dave Plumber", "we have", "contact(s) like Dave Plumber", "Who's the one you can't delete?", 2.4, 2.8, { look: true }],
  ["voicemails", "Voicemails you haven't listened to", "we haven't listened to", "voicemail(s)", "What if one of them was good news?", 3.5, 7, { look: true, set: "unread" }],
  ["email-addresses", "Email addresses you have", "we have", "email [address|addresses]", "Say the oldest one out loud.", 3, 1.6],
  ["chargers", "Phone chargers you own", "we own", "phone charger(s)", "Where's the one everybody borrows?", 5, 3],
  ["phones-ever", "Cell phones you've had, all of them", "we've had", "cell phone(s)", "Which one do you still miss?", 8, 3.5, { set: "phones" }],
  ["phones-drawer", "Old phones in a drawer at home", "we keep", "old phone(s) in a drawer", "What are you saving them for?", 2.5, 2, { set: "phones" }],
  ["apps", "Apps on your phone that you've opened exactly once", "we have", "app(s) we opened once", "What was the plan there?", 9, 10],
  ["holding-it", "Times you've looked for your phone while holding it", "we've looked for the phone in our hand", "time(s)", "How long did it take you?", 2, 2.4],
  ["passwords", "Times you've clicked Forgot Password in the last month", "we've forgotten", "password(s) in the last month", "What was it in the end? No, don't.", 1.8, 1.9],
]);

const TODAY = of("now", [
  ["coffee", "Cups of coffee or tea you've had today", "we've had", "cup(s) of coffee and tea today", "How are your hands?", 2, 1.4],
  ["snooze", "Times you hit snooze this morning", "we hit snooze", "time(s) this morning", "What did it get you?", 1.4, 1.8],
  ["sorry", "Times you've said sorry today", "we've said sorry", "time(s) today", "How much of it was your fault?", 3.5, 3.8],
  ["small-lies", "Small lies you've told today", "we've told", "small lie(s) today", "Is that number one of them?", 1.8, 1.9],
  ["minutes-late", "Minutes you've been late today, for everything", "we've been", "minute(s) late today", "What did you blame it on?", 9, 12],
  ["miles", "Miles you came to be here tonight", "we came", "mile(s) to be here", "Was it worth it? Careful.", 14, 30, { big: true }],
  ["naps", "Naps you've had in the last week", "we've had", "nap(s) in the last week", "Where was the best one?", 1.4, 1.8],
  ["packages", "Packages on their way to you right now", "we're waiting for", "package(s)", "What's in them? If you remember.", 1.5, 1.7],
  ["carts", "Things waiting in your online carts right now", "we have", "thing(s) waiting in online carts", "What are you waiting for?", 5, 7],
  ["leftovers", "Boxes of leftovers in your fridge right now", "we have", "[box|boxes] of leftovers", "Which one should have gone out last week?", 2.8, 2.4],
  ["sauce", "Little sauce packets in your kitchen", "we're hoarding", "little sauce packet(s)", "From how many different places?", 12, 15],
  ["bulbs", "Light bulbs at your place that are out right now", "we have", "dead light bulb(s)", "How long has it been dark in there?", 1.4, 1.7],
  ["sink", "Dishes in your sink right now", "we left", "[dish|dishes] in the sink", "Who are you hoping will do them?", 4.5, 5],
  ["shoes", "Shoes by your front door right now", "we have", "shoe(s) by the front door", "How many feet live there?", 7, 6],
  ["pillows", "Pillows on your bed", "we sleep with", "pillow(s)", "What are the extra ones for?", 3.4, 1.7],
  ["fries", "Fries you've taken off other people's plates lately", "we've taken", "[fry|fries] off other people's plates", "Did you ask, or did you just reach?", 5, 7],
  ["looked-up", "Things you've looked up on your phone since we sat down", "we've looked up", "thing(s) since we sat down", "What was so important?", 1.4, 1.6],
  ["been-here", "Times you'd been to this place before tonight", "we'd been here", "time(s) before tonight", "Which one is the good seat?", 5, 10],
  ["in-front", "Things on the bar or the table in front of you", "we have", "thing(s) in front of us", "How much of that is yours?", 3.2, 1.8],
  ["laundry-days", "Days since you last did laundry", "it's been", "day(s) since we did laundry", "How are you doing for socks?", 5, 4.5],
  ["texts-owed", "Texts you still owe somebody", "we still owe people", "text(s)", "Send one now. We'll wait.", 3, 3.5],
  ["calls-owed", "Phone calls you've been putting off", "we're putting off", "phone call(s)", "How is that call going to start?", 2, 1.9],
  ["earworms", "Songs that got stuck in your head in the last week", "we've had", "song(s) stuck in our heads", "Hum the worst one.", 1.9, 1.6],
  ["talked-self", "Times you've talked to yourself today", "we've talked to ourselves", "time(s) today", "Who won?", 3, 4],
  ["canceled", "Plans you were glad to see canceled lately", "we've been glad to lose", "plan(s) lately", "What did you say when they canceled?", 1.7, 1.7],
]);

export const SUBJECTS: readonly Subject[] = [
  ...SERIES,
  ...AGAIN,
  ...SCREEN,
  ...NAMES,
  ...WORDS,
  ...FUN,
  ...ANIMALS,
  ...WORK,
  ...HOME,
  ...OOPS,
  ...PEOPLE,
  ...DOING,
  ...ON_YOU,
  ...PHONE,
  ...TODAY,
];

const BY_ID = new Map(SUBJECTS.map((s) => [s.id, s]));

/** Never fails, so that a game that was saved before a subject was thrown out still ends. */
export const subject = (id: string): Subject => BY_ID.get(id) ?? SUBJECTS[0];

/** The highest number a phone may send for it. */
export const mostOf = (s: Pick<Subject, "most" | "big">): number => s.most ?? (s.big ? 999 : 99);
