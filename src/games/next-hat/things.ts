/**
 * Everything that can stand on the board. One line each, checked one by one:
 *
 * - The whole row can see or hear it, and could argue about it.
 * - Safe, PG-13, nobody at another table is judged, filmed or bothered.
 * - Nobody can simply do it for points: nothing counts when the person on it
 *   does it, so things about "us" have to be coaxed out of somebody else. What
 *   the room does is worded so that none of us can be meant ("a chair that
 *   isn't ours"), and nothing on the list is settled by one text to a friend.
 * - On a normal evening it happens about once in `wait` minutes. That number
 *   sets the starting price and is never shown.
 */

export interface Thing {
  id: string;
  /** "us": somebody at this table does it, so it can't be done by whoever is on it. "room": it just happens. */
  kind: "us" | "room";
  /** On the board. At most 48 characters: two lines on a small phone. */
  text: string;
  /** For sentences and for the tab. It goes with "the" and "is": "The hat is at 14." */
  tag: string;
  /**
   * Minutes until it happens, roughly, on a normal evening. For "us": at a table
   * of four with one person trying to coax it out of the others.
   */
  wait: number;
  /** Where it can happen: b(ar), r(estaurant), h(ome). */
  where: string;
  /** It depends on how many people are around: rarer in a quiet place, more often in a packed one. */
  crowd?: true;
  /** Two things of the same sort are never on the board together. */
  like?: string;
  /** It takes two of us, or all of us, so whoever is on it may well be part of it. Then it just can't be staged. */
  joint?: true;
  /** It takes every one of us, so the more we are, the longer it takes. */
  all?: true;
}

const us = (id: string, text: string, tag: string, wait: number, where = "brh", like?: string): Thing => ({ id, kind: "us", text, tag, wait, where, ...(like ? { like } : {}) });
const joint = (thing: Thing): Thing => ({ ...thing, joint: true });
const all = (thing: Thing): Thing => ({ ...thing, joint: true, all: true });
/** Something about the place that doesn't care how many people are in it. */
const place = (id: string, text: string, tag: string, wait: number, where = "br", like?: string): Thing => ({ id, kind: "room", text, tag, wait, where, ...(like ? { like } : {}) });
/** Something that other people have to walk in for. */
const crowd = (id: string, text: string, tag: string, wait: number, where = "br", like?: string): Thing => ({ ...place(id, text, tag, wait, where, like), crowd: true });

export const THINGS: readonly Thing[] = [
  /* ---------------- things we say, and can be talked into ---------------- */
  us("more-often", "One of us says “we should do this more often”", "“more often”", 8, "brh", "say"),
  us("no-offense", "One of us says “no offense”", "“no offense”", 7, "brh", "say"),
  us("literally", "One of us says “literally”", "“literally”", 4, "brh", "say"),
  us("honestly", "One of us says “honestly”", "“honestly”", 4, "brh", "say"),
  us("dont-know", "One of us says “I don’t know”", "“I don’t know”", 3, "brh", "say"),
  us("wait-what", "One of us says “wait, what?”", "“wait, what?”", 4, "brh", "say"),
  us("remember-when", "One of us says “remember when”", "“remember when”", 4, "brh", "say"),
  us("the-word-hat", "One of us says the word “hat”", "word “hat”", 3, "brh", "say"),
  us("nope", "One of us says “nope” out loud", "spoken “nope”", 3, "brh", "say"),
  us("sorry", "One of us says sorry", "“sorry”", 4, "brh", "say"),
  us("unfair", "One of us calls something unfair", "“unfair”", 5, "brh", "say"),
  us("i-told-you", "One of us says “I told you”", "“I told you”", 7, "brh", "say"),
  us("swearing", "One of us swears", "swear word", 4, "brh", "say"),
  us("old-year", "One of us names a year before 2000", "old year", 5, "brh", "say"),

  /* ---------------- things we bring up ---------------- */
  us("work", "One of us brings up work or school", "work talk", 3, "brh", "topic"),
  us("weather", "One of us mentions the weather", "weather", 4, "brh", "topic"),
  us("pet-talk", "One of us talks about a pet", "pet talk", 4, "brh", "topic"),
  us("vacation", "One of us talks about a vacation", "vacation", 5, "brh", "topic"),
  us("what-to-watch", "One of us recommends a show or a movie", "recommendation", 4, "brh", "topic"),
  us("parking", "One of us complains about traffic or parking", "traffic complaint", 7, "brh", "topic"),
  us("battery", "One of us complains about their battery", "low battery", 7, "brh", "topic"),
  us("too-hot", "One of us says it’s hot or cold in here", "temperature report", 6, "brh", "topic"),
  us("other-place", "One of us compares this place to another one", "other place", 5, "br", "topic"),
  us("smells-good", "One of us says that something smells good", "good smell", 7, "rh", "topic"),
  us("rules", "One of us explains the rules of this game", "rules talk", 5, "brh", "topic"),
  us("who-is-winning", "One of us says out loud who is winning", "score talk", 4, "brh", "topic"),

  /* ---------------- things that come up when we talk ---------------- */
  us("what-time", "One of us asks what time it is", "“what time is it?”", 8),
  us("old-story", "One of us tells a story we’ve heard before", "old story", 7),
  us("question-back", "One of us answers a question with a question", "dodged question", 4),
  us("third-try", "One of us has to say something three times", "third try", 6, "br"),
  us("lost-thread", "One of us asks “what were we talking about?”", "lost thread", 8),
  us("finished-sentence", "One of us finishes somebody else’s sentence", "finished sentence", 5),
  joint(us("same-word", "Two of us say the same word at the same time", "same word", 6)),
  us("pun", "One of us makes a pun", "pun", 5),
  us("movie-quote", "One of us quotes a movie", "movie quote", 7),
  us("funny-voice", "One of us does a voice", "funny voice", 5),
  us("math", "One of us does math out loud", "math", 6),
  us("looked-up", "One of us looks something up to settle it", "looked-up fact", 6),
  us("read-aloud", "One of us reads a message out loud", "message read aloud", 9),

  /* ---------------- things our hands and faces do ---------------- */
  us("yawn", "One of us yawns", "yawn", 6),
  us("sneeze", "One of us sneezes", "sneeze", 18),
  us("humming", "One of us hums without noticing", "humming", 9, "rh", "tune"),
  us("sing-along", "One of us sings along", "singing along", 6, "brh", "tune"),
  us("whistle", "One of us whistles", "whistle", 13, "brh", "tune"),
  us("seat-dance", "One of us dances sitting down", "seat dance", 8, "brh", "tune"),
  us("air-guitar", "One of us plays air guitar or air drums", "air guitar", 12, "brh", "tune"),
  us("clap", "One of us claps", "clap", 8),
  us("snort", "One of us laughs until they snort", "snort", 15, "brh", "laugh"),
  us("loud-laugh", "One of us laughs so loud that heads turn", "loud laugh", 7, "br", "laugh"),
  all(us("all-laugh", "All of us laugh at the same time", "shared laugh", 4, "brh", "laugh")),
  all(us("silence", "None of us says a word for ten seconds", "silence", 8)),
  us("knock-on-wood", "One of us knocks on wood", "knock on wood", 10),
  us("high-five", "One of us accepts a high five", "high five", 6, "brh", "hands"),
  us("handshake", "One of us shakes a hand that was held out", "handshake", 9, "brh", "hands"),
  us("clink", "One of us clinks a glass that was held out", "clink", 6, "brh", "hands"),
  us("photo", "One of us shows the others a photo", "photo", 4, "brh", "picture"),
  us("takes-picture", "One of us takes a picture", "new picture", 6, "brh", "picture"),

  /* ---------------- things that happen to us ---------------- */
  us("drop", "One of us drops something", "dropped thing", 8, "brh", "oops"),
  us("spill", "One of us spills something", "spill", 12, "brh", "oops"),
  joint(us("same-reach", "Two of us reach for the same thing", "same reach", 9)),
  us("family-call", "One of us gets a call from family", "family call", 20, "brh", "phone"),
  us("message-smile", "One of us smiles at a message", "smile at a phone", 4, "brh", "phone"),
  us("jacket", "One of us puts a jacket back on", "jacket", 12, "br"),
  us("borrow", "One of us borrows something", "borrowed thing", 10),
  us("stolen-bite", "One of us eats off somebody else’s plate", "stolen bite", 7, "rh", "bite"),
  us("last-piece", "One of us takes the last piece of something", "last piece", 8, "brh", "bite"),
  us("taste", "One of us lets somebody try theirs", "taste", 7, "brh", "bite"),
  us("wifi", "One of us asks for the Wi-Fi password", "Wi-Fi password", 15),
  us("order-food", "One of us orders something to eat", "food order", 7, "b", "order"),
  us("changed-order", "One of us changes their order", "changed order", 13, "r", "order"),
  us("more-water", "One of us asks for more water or bread", "refill", 7, "r", "order"),
  us("the-check", "One of us asks for the check", "check", 14, "br", "order"),
  us("torn-napkin", "One of us tears up a napkin or a coaster", "torn napkin", 6, "br"),
  us("fridge", "One of us opens the fridge just to look", "fridge visit", 6, "h", "order"),
  us("use-a-coaster", "One of us gets told to use a coaster", "coaster lecture", 8, "h"),
  us("where-is", "One of us asks where something is", "“where is it?”", 4, "h"),
  us("pillow", "One of us moves a pillow or a blanket", "pillow", 5, "h"),
  us("light-switch", "One of us turns a light on or off", "light switch", 8, "h"),
  us("snack-run", "One of us gets up and brings back snacks", "snack run", 7, "h", "bite"),
  us("nap", "One of us closes their eyes for ten seconds", "nap", 14, "h"),

  /* ---------------- the door ---------------- */
  crowd("hat", "Somebody walks in wearing a hat", "hat", 8, "br", "door"),
  crowd("umbrella", "Somebody walks in with an umbrella", "umbrella", 22, "br", "door"),
  crowd("group-of-three", "Three or more people walk in together", "group of three", 9, "br", "door"),
  crowd("quick-visit", "Somebody walks in, looks around and leaves", "quick visit", 15, "br", "door"),
  crowd("wrong-door", "Somebody pushes the door when it says pull", "wrong push", 16, "br", "door"),
  crowd("empty-door", "The door opens and nobody comes in", "empty doorway", 15, "br", "door"),
  crowd("held-door", "One stranger holds the door for another", "held door", 8, "br", "door"),
  crowd("flowers", "Somebody walks in with flowers", "bouquet", 32, "br", "door"),
  crowd("suitcase", "Somebody walks in with a suitcase", "suitcase", 30, "br", "door"),
  crowd("shopping-bag", "Somebody walks in with a shopping bag", "shopping bag", 12, "br", "door"),
  crowd("dog", "Somebody walks in with a dog", "dog", 32, "br", "door"),
  crowd("delivery", "A delivery driver walks in", "delivery", 14, "br", "door"),
  crowd("somebody-we-know", "Somebody we know walks in by pure chance", "familiar face", 30, "br", "door"),

  /* ---------------- the room ---------------- */
  crowd("broken-glass", "A glass breaks, and it isn’t ours", "broken glass", 25, "br", "crash"),
  crowd("fallen-stool", "A stool falls over, and it isn’t ours", "fallen stool", 28, "br", "crash"),
  crowd("dropped-fork", "Somebody at another table drops a fork", "dropped fork", 10, "r", "crash"),
  crowd("chair-screech", "A chair screeches, and it isn’t ours", "chair screech", 8, "br", "crash"),
  crowd("hug", "Two people we don’t know hug", "hug", 9),
  crowd("slow-goodbye", "A stranger puts on a coat and doesn’t leave", "slow goodbye", 12),
  crowd("their-laugh", "A laugh from another table makes us look", "laugh over there", 8, "br", "noise"),
  crowd("cheer", "Another table claps or cheers", "cheer", 14, "br", "noise"),
  crowd("birthday", "Somebody gets “Happy Birthday” sung to them", "birthday song", 32, "br", "noise"),
  crowd("their-phone", "A phone rings out loud, and it isn’t ours", "ringing phone", 13, "br", "noise"),
  crowd("group-photo", "Another table takes a group photo", "group photo", 14),
  crowd("is-this-taken", "Somebody asks us if a seat is free", "“is this taken?”", 18, "br", "meet"),
  crowd("new-friend", "Somebody we don’t know starts talking to us", "new friend", 17, "br", "meet"),
  crowd("new-neighbor", "Somebody sits down right next to us", "new neighbor", 14, "br", "meet"),
  crowd("running-kid", "A kid runs past us", "running kid", 11, "r"),
  crowd("dancing", "Somebody who isn’t with us dances", "dancing", 18, "b"),

  /* ---------------- behind the bar and out of the kitchen ---------------- */
  crowd("shaker", "The bartender shakes a drink", "shaker", 8, "b", "bar"),
  crowd("lemon", "The bartender cuts a lemon or a lime", "lemon", 12, "b", "bar"),
  crowd("ice", "Ice hits the floor behind the bar", "ice", 13, "b", "crash"),
  crowd("four-glasses", "Somebody behind the bar carries four glasses", "armful of glasses", 9, "b", "bar"),
  place("bartender-laugh", "The bartender laughs out loud", "bartender’s laugh", 9, "b", "bar"),
  place("all-set", "The bartender asks if we’re all set", "“all set?”", 8, "b", "bar"),
  place("bottle-spin", "The bartender spins or tosses something", "bottle spin", 22, "b", "bar"),
  place("everything-okay", "The server asks if everything is okay", "“everything okay?”", 9, "r", "bar"),
  crowd("wrong-table", "Food goes to the wrong table first", "wrong table", 22, "r", "food"),
  crowd("sizzle", "A plate goes by that is still sizzling", "sizzling plate", 12, "r", "food"),
  crowd("candle", "Something goes by with a candle in it", "candle", 24, "r", "food"),
  crowd("three-plates", "A server carries three plates at once", "armful of plates", 8, "r", "food"),
  crowd("kitchen-bell", "A bell rings in the kitchen", "kitchen bell", 10, "r", "food"),
  place("pop", "A bottle opens with a pop", "pop", 12, "br"),
  place("song-we-know", "A song comes on that we all know", "song we all know", 9, "br", "music"),
  place("music-change", "The music stops or gets louder", "music change", 14, "br", "music"),
  place("lights", "The lights get darker or brighter", "light change", 24, "br", "power"),
  place("loud-machine", "A machine drowns out what we’re saying", "loud machine", 9, "br"),
  crowd("what-are-you-doing", "Somebody asks what we’re doing on our phones", "curious question", 12, "brh"),
  place("siren", "A siren goes by outside", "siren", 18, "brh", "street"),

  /* ---------------- at home ---------------- */
  place("doorbell", "The doorbell rings", "doorbell", 24, "h"),
  place("kitchen-beep", "Something in the kitchen beeps", "kitchen beep", 10, "h", "appliance"),
  place("strange-noise", "The house makes a noise nobody can explain", "strange noise", 13, "h", "appliance"),
  place("crash", "Something falls over in another room", "distant crash", 22, "h", "appliance"),
  place("pet-visit", "A pet comes to see what we’re doing", "pet visit", 9, "h", "guest"),
  crowd("passing-through", "Somebody who isn’t playing walks through", "walk-through", 9, "h", "guest"),
  crowd("shout", "Somebody shouts from another room", "distant shout", 12, "h", "guest"),
  place("ice-maker", "The ice maker drops its ice", "ice maker", 15, "h", "appliance"),
  place("honk", "A car honks outside", "honk", 13, "h", "street"),
  place("bark", "A dog barks somewhere outside", "bark", 12, "h", "street"),
  place("plane", "A plane or a helicopter flies over", "plane", 15, "h", "street"),
  place("headlights", "Headlights sweep across the window", "headlight", 14, "h", "street"),
  place("ad", "An ad interrupts whatever is playing", "ad", 11, "h", "music"),
  place("flicker", "The lights flicker", "flicker", 30, "h", "power"),
  place("heating", "The heat or the air conditioning kicks in", "heat", 11, "h", "appliance"),
];
