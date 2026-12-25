/**
 * Before anybody gets up, the TV spells a word itself, so that everyone has
 * read one and lost an argument within the first half minute. Server only.
 *
 * Exactly one drawing in each is a trap: it has a second name that plenty of
 * American living rooms would say first, and that name's letter spells a real
 * word too. `line` settles the matter if anyone fell in.
 */

import type { ThingId } from "./things";

export interface Warmup {
  word: string;
  things: readonly ThingId[];
  /** Which letter the argument will be about. */
  trap: number;
  line: string;
}

const w = (word: string, things: ThingId[], trap: number, line: string): Warmup => ({ word, things, trap, line });

/** These split a room down the middle. Until all of them have been played, a game starts with one of them. */
export const SURE: readonly string[] = ["COLD", "SOLD", "GOT", "CAT", "PAIL", "OAT"];

export const WARMUPS: readonly Warmup[] = [
  w("COLD", ["couch", "onion", "lamp", "dog"], 0, "C is for couch, whatever it says on the box."),
  w("SOLD", ["couch", "owl", "leaf", "door"], 0, "S is for sofa. Couch people may sit on it anyway."),
  w("CAVE", ["couch", "apple", "vest", "egg"], 0, "C is for couch. Nobody was ever a sofa potato."),
  w("PAIL", ["pants", "apple", "igloo", "lamp"], 0, "P is for pants. Jeans landed you in JAIL."),
  w("PAW", ["pants", "apple", "window"], 0, "P is for pants. You may close your JAW again."),
  w("GOT", ["gift", "owl", "tie"], 0, "G is for gift. Everybody knows it's socks."),
  w("GET", ["gift", "egg", "tie"], 0, "G is for gift. A present would say from whom."),
  w("GAIN", ["gift", "apple", "iron", "nose"], 0, "G is for gift. No PAIN, no GAIN."),
  w("CAT", ["cap", "apple", "tie"], 0, "C is for cap. Yes, a cap is a hat. Sit down."),
  w("CORN", ["cap", "onion", "ring", "nose"], 0, "C is for cap. A hat would shade both ears."),
  w("OAT", ["oven", "anchor", "tie"], 0, "O is for oven. The stove is the part on top."),
  w("JAR", ["jacket", "anchor", "ring"], 0, "J is for jacket. A coat would cover the knees."),
  w("JAB", ["jacket", "apple", "bed"], 0, "J is for jacket. A coat would have brought a scarf."),
  w("WIRE", ["wheel", "iron", "ring", "egg"], 0, "W is for wheel. The TIRE is only the outside."),
  w("WIN", ["wheel", "igloo", "nose"], 0, "W is for wheel. A tire is just its shoe."),
  w("BIN", ["bag", "iron", "nose"], 0, "B is for bag. It never said it was a purse."),
  w("BIG", ["bag", "iron", "ghost"], 0, "B is for bag. A purse would have brought mints."),
  w("MOP", ["mug", "onion", "pencil"], 0, "M is for mug. A cup would come with a saucer."),
  w("MAP", ["mug", "apple", "pencil"], 0, "M is for mug. A cup can't hold that much Monday."),
  w("DOT", ["door", "onion", "trash"], 2, "T is for trash can. Whoever typed DOG takes it out."),
  w("TOLD", ["trash", "owl", "leaf", "door"], 0, "T is for trash can. Garbage is only the filling."),
  w("RED", ["rabbit", "egg", "door"], 0, "R is for rabbit. Bunny is only its stage name."),
  w("BAND", ["boat", "apple", "nose", "dog"], 0, "B is for boat. Saying sailboat is just showing off."),
  w("BAD", ["boat", "apple", "dog"], 0, "B is for boat. No need to be SAD about it."),
  w("FORK", ["flower", "owl", "ring", "kettle"], 3, "K is for kettle. The teapot comes later."),
  w("PARK", ["pencil", "apple", "ring", "kettle"], 3, "K is for kettle. A teapot stays away from the stove."),
  w("HOSE", ["house", "onion", "soda", "egg"], 2, "S is for soda. The Midwest is typing a P."),
  w("SINK", ["soda", "iron", "nose", "key"], 0, "S is for soda. Pop is what it says when you open it."),
  w("LID", ["lamp", "igloo", "desk"], 2, "D is for desk. It has a drawer. Case closed."),
  w("DOWN", ["desk", "onion", "window", "nose"], 0, "D is for desk. Tables don't give homework."),
  w("ROW", ["rug", "onion", "window"], 0, "R is for rug. A carpet goes all the way to the wall."),
  w("RAKE", ["rug", "apple", "key", "egg"], 0, "R is for rug. Nobody pulls a carpet out from under you."),
  w("HOLE", ["house", "owl", "lips", "ear"], 2, "L is for lips. The mouth is behind them."),
  w("VAN", ["van", "anchor", "nose"], 0, "V is for van. The word was even VAN."),
  w("RAT", ["rooster", "anchor", "tv"], 0, "R is for rooster. The chickens are still asleep."),
  w("PET", ["pan", "egg", "tv"], 0, "P is for pan. It's a skillet once somebody inherits it."),
];
