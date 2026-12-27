/**
 * The habits. Server only: a phone gets the words of its own habit, and of
 * those that have come out.
 *
 * What a habit must be: something everybody does without thinking, that the
 * person on the next stool can see or hear, done by ONE person at a moment you
 * can put a thumb on. Loud and dim is the rule, so nothing that lives in half a
 * face or in a word of one breath. Never about strangers or staff. It works if
 * the phones are lying on the bar (so nothing about looking at one's own phone:
 * everybody does that all the time in this game).
 *
 * At the end the whole bar reads "Mike did it 14 times". So never a tic, a
 * body, a way of speaking, health or money, and no count of what somebody
 * drinks or eats, or how often they get up. The owner also wants it to happen:
 * a habit that pays for sips would push people to drink.
 *
 * How often, for one person in a lively talk:
 *   often      about once a minute or more      pays 1
 *   sometimes  about once in two or three       pays 2
 *   seldom     about once in four to six        pays 3
 *
 * `text` is also the headline when it comes out (with the owner's name instead
 * of "you", see OUT), so it stands on its own.
 * `note` says what counts, so that nobody has to argue about it.
 */

export type Often = "often" | "sometimes" | "seldom";

/**
 * say: a word. talk: what the conversation does. body: hands, head, elbows.
 * bar: glasses, stools, things that lie about. you: done to or because of the
 * owner, who can help it along. game: this game makes people do it.
 */
export type Kind = "say" | "talk" | "body" | "bar" | "you" | "game";

export interface Habit {
  id: string;
  text: string;
  note?: string;
  kind: Kind;
  often: Often;
  /** Only makes sense with at least this many people. */
  from?: 3;
}

type Row = [id: string, kind: Kind, text: string, note?: string, from?: 3];

const OFTEN: Row[] = [
  ["face", "body", "Somebody touches their own face", "Nose, chin, forehead. Anything on the front."],
  ["nod", "body", "Somebody nods", "Big or small."],
  ["shake-head", "body", "Somebody shakes their head"],
  ["points", "body", "Somebody points", "At anything, with anything."],
  ["both-hands", "body", "Somebody talks with both hands", "In the air, like a conductor."],
  ["lean-in", "body", "Somebody leans in to hear better"],
  ["elbow", "body", "Somebody puts an elbow on the bar", "Or on the table."],
  ["quiet-smile", "body", "Somebody smiles and says nothing"],
  ["look-round", "body", "Somebody looks around the room"],
  ["laugh", "talk", "Somebody laughs out loud", "Smiling is free. You have to hear it."],
  ["question", "talk", "Somebody asks a question", "Any question at all."],
  ["one-word", "talk", "Somebody answers with one word", "Fine. Tuesday. Nope."],
  ["number", "talk", "Somebody says a number", "Two, forty, a million. One doesn't count."],
  ["touch-glass", "bar", "Somebody touches their glass", "Full or empty. Holding on to it counts once."],
  ["flat-hand", "bar", "Somebody puts a hand flat on the bar", "Or on the table."],
  ["put-down", "bar", "Somebody puts something down on the bar", "A glass, a phone, a fork."],
  ["pick-up", "bar", "Somebody picks something up off the bar", "A glass, a phone, a fry."],
  ["turn-stool", "bar", "Somebody turns on their stool", "Or in their chair."],
  ["yes", "say", 'Somebody says "yes"', "Yeah, yep and uh-huh count."],
  ["no", "say", 'Somebody says "no"', "Nope and nah count."],
  ["okay", "say", 'Somebody says "okay"'],
  ["what", "say", 'Somebody says "what"', "Asked, shouted or in the middle of a sentence."],
  ["really", "say", 'Somebody says "really"'],
  ["i-think", "say", 'Somebody says "I think"'],
  ["i-know", "say", 'Somebody says "I know"', "I know, right. I know a guy."],
  ["good", "say", 'Somebody says "good"', "Good, so good, good question."],
  ["dont-know", "say", 'Somebody says "I don\'t know"', "Dunno counts. So does no idea."],
  ["agrees", "you", "Somebody agrees with you", "A nod will do. Say something nobody can argue with."],
  ["asks-you", "you", "Somebody asks you something", '"What did I do" counts.', 3],
  ["your-phone", "you", "Somebody looks at your phone", "Not theirs. Yours."],
  ["stares", "you", "Somebody stares at you", "Longer than a normal look."],
];

const SOMETIMES: Row[] = [
  ["arms", "body", "Somebody folds their arms"],
  ["chin", "body", "Somebody rests their chin on a hand", "A fist is a hand."],
  ["shrug", "body", "Somebody shrugs"],
  ["heart", "body", "Somebody puts a hand on their heart", "As in: who, me?"],
  ["lean-back", "body", "Somebody leans back"],
  ["waves", "body", "Somebody waves a hand", "At a person, a fly, an idea."],
  ["sit-up", "body", "Somebody sits up straight", "As if a teacher had walked in."],
  ["nudge", "body", "Somebody nudges somebody", "An elbow, a shoulder, a pat on the arm."],
  ["door", "bar", "Somebody looks toward the door"],
  ["turns-glass", "bar", "Somebody turns their glass around", "On the spot, for no reason."],
  ["straw", "bar", "Somebody plays with a straw, a coaster or a napkin"],
  ["not-theirs", "bar", "Somebody touches something that isn't theirs", "A fry, a phone, your arm."],
  ["wipes", "bar", "Somebody wipes something", "Hands, mouth, the bar, a phone."],
  ["screen", "bar", "Somebody looks up at a screen on the wall", "The game, the news, the fireplace."],
  ["about-drink", "bar", "Somebody says something about their drink", "Too cold, too small, too green."],
  ["actually", "say", 'Somebody says "actually"'],
  ["never", "say", 'Somebody says "never"'],
  ["always", "say", 'Somebody says "always"'],
  ["maybe", "say", 'Somebody says "maybe"'],
  ["sorry", "say", 'Somebody says "sorry"'],
  ["remember", "say", 'Somebody says "remember"', "Do you remember, I can't remember, remember when."],
  ["wait", "say", 'Somebody says "wait"'],
  ["why", "say", 'Somebody says "why"'],
  ["exactly", "say", 'Somebody says "exactly"'],
  ["everybody", "say", 'Somebody says "everybody" or "nobody"', "Everyone and no one, too."],
  ["today", "say", 'Somebody says "today" or "tonight"'],
  ["loves", "talk", "Somebody says they love something", "Nachos count."],
  ["exaggerates", "talk", "Somebody exaggerates", "Starving. Forever. A thousand times."],
  ["laughs-first", "talk", "Somebody laughs before everybody else", undefined, 3],
  ["absent", "talk", "Somebody talks about a person who isn't here", "A friend, a boss, Dolly Parton."],
  ["food", "talk", "Somebody talks about food"],
  ["work", "talk", "Somebody talks about work"],
  ["movie", "talk", "Somebody brings up a movie or a show"],
  ["place", "talk", "Somebody says the name of a place", "A city, a street, another bar."],
  ["name-here", "talk", "Somebody says the name of somebody here", undefined, 3],
  ["own-joke", "talk", "Somebody laughs at their own joke"],
  ["back-at-you", "talk", "Somebody answers a question with a question", "Why do you ask?"],
  ["copies", "you", "Somebody does what you just did", "You lean, they lean. Try a sigh."],
  ["follows", "you", "Somebody looks where you're looking", "Look at something boring. Wait."],
  ["your-joke", "you", "Somebody laughs at something you said"],
  ["disagrees", "you", "Somebody disagrees with you", "Say that soup is a drink."],
  ["about-you", "you", "Somebody says something about you", "Good or bad. You take both."],
  ["your-word", "you", "Somebody repeats a word you just said"],
  ["asks-what", "game", "Somebody asks what they did", "In any words, in any tone."],
  ["not-me", "game", "Somebody says they didn't do anything"],
  ["hands-up", "game", "Somebody holds up both hands", "As in: I'm not doing anything."],
  ["own-hands", "game", "Somebody looks at their own hands", "As if the hands had done it."],
  ["accuses", "game", "Somebody accuses somebody", "Of anything."],
  ["tests", "game", "Somebody does something just to test it", "You'll know the look."],
  ["freezes", "game", "Somebody freezes", "In the middle of a sip is best."],
  ["score", "game", "Somebody talks about the score", "Peanuts, piles, who is winning."],
  ["points-phone", "game", "Somebody points at a phone"],
];

const SELDOM: Row[] = [
  ["honestly", "say", 'Somebody says "honestly"', "To be honest counts."],
  ["seriously", "say", 'Somebody says "seriously"'],
  ["anyway", "say", 'Somebody says "anyway"'],
  ["weird", "say", 'Somebody says "weird"'],
  ["no-way", "say", 'Somebody says "no way"'],
  ["perfect", "say", 'Somebody says "perfect"'],
  ["fine", "say", 'Somebody says "it\'s fine"', "I'm fine and that's fine, too."],
  ["we-should", "say", 'Somebody says "we should"'],
  ["thanks", "say", 'Somebody says "thank you"', "Thanks counts."],
  ["tomorrow", "say", 'Somebody says "tomorrow"'],
  ["never-mind", "say", 'Somebody says "never mind"', 'Usually after the third "what".'],
  ["fair", "say", 'Somebody says "fair"', "Fair enough is the usual one."],
  ["weekday", "say", "Somebody says a day of the week"],
  ["story", "talk", "Somebody starts a story", '"So this one time" is a good sign.'],
  ["cant-stand", "talk", "Somebody says they can't stand something"],
  ["weather", "talk", "Somebody talks about the weather", '"Cold in here" is weather.'],
  ["animal", "talk", "Somebody mentions an animal", "Dogs count. Dogs always count."],
  ["music", "talk", "Somebody says something about the music", '"Too loud" is something.'],
  ["this-place", "talk", "Somebody says something about this place", "The stools, the lights, the wallpaper."],
  ["holiday", "talk", "Somebody brings up a holiday", "Any of them, at any time of year."],
  ["admits", "talk", "Somebody admits something", "Small things count. So do big ones."],
  ["advice", "talk", "Somebody gives advice", '"You should" is how it starts.'],
  ["subject", "talk", "Somebody changes the subject"],
  ["finishes", "talk", "Somebody finishes somebody else's sentence"],
  ["ceiling", "body", "Somebody looks up at the ceiling"],
  ["behind", "body", "Somebody turns around to look behind them"],
  ["one-finger", "body", "Somebody holds up one finger", "As in: hang on."],
  ["counts", "body", "Somebody counts on their fingers"],
  ["how-big", "body", "Somebody shows how big something was", "With their hands. It was probably smaller."],
  ["thumbs-up", "body", "Somebody gives a thumbs up", "One is plenty."],
  ["claps", "body", "Somebody claps", "Once is enough."],
  ["to-music", "body", "Somebody moves to the music", "A shoulder, a head, or all of it."],
  ["slaps", "bar", "Somebody slaps the bar", "Or a knee. Something flat."],
  ["glass-waits", "bar", "Somebody lifts a glass, then talks instead", "The glass can wait."],
  ["pocket", "bar", "Somebody reaches into a pocket or a bag"],
  ["folds", "bar", "Somebody folds or tears something", "A napkin, a receipt, a coaster."],
  ["out-of-way", "bar", "Somebody moves something out of the way"],
  ["shows-phone", "bar", "Somebody shows somebody something on a phone"],
  ["offers", "you", "Somebody offers you something", "A fry, a stool, a ride home."],
  ["your-name", "you", "Somebody says your name"],
  ["stop-it", "you", "Somebody tells you to stop", "Stop smiling. Stop looking. Stop it."],
  ["you-right", "you", "Somebody says you're right", "Enjoy it."],
  ["says-nice", "you", "Somebody says something nice to you", "Fish for it. Nobody is stopping you."],
  ["hint", "game", "Somebody asks for a hint", "Good luck to them."],
  ["figured", "game", "Somebody says they've figured it out", "They might even be right."],
  ["hides-hands", "game", "Somebody hides their hands", "Under the bar, in a pocket, behind a back."],
];

/**
 * The same habits as everybody else reads them once they are out: "you" was
 * the owner, and is a name now. "@" stands for it.
 */
const OUT: Readonly<Record<string, string>> = {
  agrees: "Somebody agrees with @",
  "asks-you": "Somebody asks @ something",
  "your-phone": "Somebody looks at @'s phone",
  stares: "Somebody stares at @",
  copies: "Somebody does what @ just did",
  follows: "Somebody looks where @ is looking",
  "your-joke": "Somebody laughs at something @ said",
  disagrees: "Somebody disagrees with @",
  "about-you": "Somebody says something about @",
  "your-word": "Somebody repeats a word @ just said",
  offers: "Somebody offers @ something",
  "your-name": "Somebody says @'s name",
  "stop-it": "Somebody tells @ to stop",
  "you-right": "Somebody says @ is right",
  "says-nice": "Somebody says something nice to @",
};

/** What stands in the newspaper about somebody's habit, for everybody but the owner. */
export const outText = (h: Habit, owner: string): string => OUT[h.id]?.replace("@", owner) ?? h.text;

const shelf = (often: Often, rows: Row[]): Habit[] => rows.map(([id, kind, text, note, from]) => ({ id, text, kind, often, ...(note ? { note } : {}), ...(from ? { from } : {}) }));

export const HABITS: readonly Habit[] = [...shelf("often", OFTEN), ...shelf("sometimes", SOMETIMES), ...shelf("seldom", SELDOM)];

const BY_ID: ReadonlyMap<string, Habit> = new Map(HABITS.map((h) => [h.id, h]));

export function habitOf(id: string): Habit {
  const h = BY_ID.get(id);
  if (!h) throw new Error(`no habit called ${id}`);
  return h;
}
