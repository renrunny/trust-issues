/**
 * Everything that can hang on the hook. Nothing in here is a secret, so the
 * screens may import it.
 *
 * Three things matter about a thing: what it weighs, which is also what it
 * scores; whether it has a heavy end; and how tall it stands, because the next
 * tray rests on top of it. The rest is for whoever draws it.
 */

export type Weight = 1 | 2 | 3 | 4;

export interface Thing {
  id: string;
  /** On a button: at most 15 characters, no article. */
  name: string;
  /** "a", "an" or "one". */
  a: string;
  w: Weight;
  /** It has a heavy end that sticks out to one side (see LOP in the engine). */
  lop?: true;
  /** Height, where half a tray is 1. */
  tall: number;
  /** One line for whoever draws it: what makes it itself at 60 points wide. */
  look: string;
}

export const THINGS: readonly Thing[] = [
  // Weight 1: next to nothing. Funny under a piano.
  { id: "bubble", name: "Soap bubble", a: "a", w: 1, tall: 0.55, look: "Perfectly round, one highlight. Holds up whatever lands on it and trembles." },
  { id: "feather", name: "Feather", a: "a", w: 1, tall: 0.35, look: "One curl. Takes its time coming down." },
  { id: "marshmallow", name: "Marshmallow", a: "a", w: 1, tall: 0.45, look: "Squashes flat when something heavy lands, and stays squashed." },
  { id: "cards", name: "House of cards", a: "a", w: 1, tall: 0.65, look: "Three stories of playing cards. The only thing here that was built with care." },
  { id: "hat", name: "Party hat", a: "a", w: 1, tall: 0.6, look: "A paper cone with a pompom. The next tray sits on the pompom." },
  { id: "fry", name: "French fry", a: "one", w: 1, tall: 0.5, look: "A single fry, standing on its end." },
  { id: "flipflop", name: "Flip-flop", a: "a", w: 1, lop: true, tall: 0.35, look: "One, not two. The heel hangs over." },
  { id: "chicken", name: "Rubber chicken", a: "a", w: 1, lop: true, tall: 0.4, look: "Lies on its back. The head hangs over the edge and looks at you." },
  { id: "plane", name: "Paper airplane", a: "a", w: 1, lop: true, tall: 0.4, look: "The nose points over the edge. It has plans." },

  // Weight 2: things you would carry with two hands.
  { id: "cake", name: "Birthday cake", a: "a", w: 2, tall: 0.6, look: "Two layers and one lit candle, which goes out in the slide." },
  { id: "fishbowl", name: "Fishbowl", a: "a", w: 2, tall: 0.6, look: "The water stays level when the tower doesn't. The goldfish has noticed." },
  { id: "gnome", name: "Garden gnome", a: "a", w: 2, tall: 0.75, look: "Arms folded. Carries a tray on his hat and is not happy about it." },
  { id: "toaster", name: "Toaster", a: "a", w: 2, tall: 0.5, look: "Chrome, two slots, a cord that dangles over the edge." },
  { id: "accordion", name: "Accordion", a: "an", w: 2, tall: 0.6, look: "Squeezes together under weight." },
  { id: "goose", name: "Goose", a: "a", w: 2, lop: true, tall: 0.65, look: "Alive. The neck sticks out to its heavy side and it hisses at whoever is near." },
  { id: "flamingo", name: "Lawn flamingo", a: "a", w: 2, lop: true, tall: 0.75, look: "Plastic, on one wire leg. The head hangs over." },
  { id: "can", name: "Watering can", a: "a", w: 2, lop: true, tall: 0.55, look: "The spout is the heavy end, and it drips." },

  // Weight 3: things you ask a friend for.
  { id: "armchair", name: "Armchair", a: "an", w: 3, tall: 0.7, look: "Overstuffed. Somebody's cat hair on it, but no cat." },
  { id: "washer", name: "Washing machine", a: "a", w: 3, tall: 0.75, look: "Round window, one red sock going round and round." },
  { id: "snowman", name: "Snowman", a: "a", w: 3, tall: 0.85, look: "Indoors, and sweating." },
  { id: "barrel", name: "Pickle barrel", a: "a", w: 3, tall: 0.65, look: "Wooden, with hoops. One pickle under the lid, looking out." },
  { id: "ladder", name: "Stepladder", a: "a", w: 3, lop: true, tall: 0.6, look: "Folded and lying down. One end sticks far out." },
  { id: "canoe", name: "Canoe", a: "a", w: 3, lop: true, tall: 0.45, look: "Much too long. The bow is the heavy end." },
  { id: "tuba", name: "Tuba", a: "a", w: 3, lop: true, tall: 0.75, look: "The bell is the heavy end." },

  // Weight 4: things that should not be on a train.
  { id: "piano", name: "Grand piano", a: "a", w: 4, tall: 0.75, look: "Black, lid up, three short legs. Plays one wrong chord when it lands." },
  { id: "hippo", name: "Hippo", a: "a", w: 4, tall: 0.8, look: "Sits. Completely calm, also while falling." },
  { id: "fridge", name: "Refrigerator", a: "a", w: 4, tall: 0.85, look: "Round corners. The door swings open when the tower leans." },
  { id: "safe", name: "Bank safe", a: "a", w: 4, tall: 0.65, look: "Black iron and a big dial that turns by itself." },
  { id: "bathtub", name: "Bathtub", a: "a", w: 4, lop: true, tall: 0.6, look: "Claw feet, full of foam. The faucet is the heavy end." },
  { id: "moose", name: "Moose", a: "a", w: 4, lop: true, tall: 0.85, look: "Lying down, very dignified. The antlers are the heavy end." },
];

const BY_ID: Readonly<Record<string, Thing>> = Object.fromEntries(THINGS.map((t) => [t.id, t]));

/** Never fails, so that an old id can't take a screen down. */
export const thing = (id: string): Thing => BY_ID[id] ?? THINGS[0];

const lower = (t: Thing) => t.name.toLowerCase();
/** "a goose", "one french fry". */
export const aThing = (id: string): string => `${thing(id).a} ${lower(thing(id))}`;
/** "the goose". */
export const theThing = (id: string): string => `the ${lower(thing(id))}`;
