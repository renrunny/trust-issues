/**
 * Everything that can hang on the hook. Nothing in here is a secret, so the
 * screens may import it.
 *
 * Two things matter about a thing: what it weighs, which is also what it
 * scores, and how tall it stands, because the next tray rests on top of it. The
 * rest is for whoever draws it. All of them are heaviest in the middle, so none
 * may look as if it pulled to one side.
 */

export type Weight = 1 | 2 | 3 | 4;

export interface Thing {
  id: string;
  /** On a button: at most 15 characters, no article. */
  name: string;
  w: Weight;
  /** Height, where half a tray is 1. */
  tall: number;
  /** One line for whoever draws it: what makes it itself at 60 points wide. */
  look: string;
}

export const THINGS: readonly Thing[] = [
  // Weight 1: next to nothing. Funny under a piano.
  { id: "bubble", name: "Soap bubble", w: 1, tall: 0.55, look: "Perfectly round, one highlight. Holds up whatever lands on it and trembles." },
  { id: "feather", name: "Feather", w: 1, tall: 0.35, look: "One curl. Takes its time coming down." },
  { id: "marshmallow", name: "Marshmallow", w: 1, tall: 0.45, look: "Squashes flat when something heavy lands, and stays squashed." },
  { id: "cards", name: "House of cards", w: 1, tall: 0.65, look: "Three stories of playing cards. The only thing here that was built with care." },
  { id: "hat", name: "Party hat", w: 1, tall: 0.6, look: "A paper cone with a pompom. The next tray sits on the pompom." },
  { id: "fry", name: "French fry", w: 1, tall: 0.5, look: "A single fry, standing on its end." },
  { id: "flipflop", name: "Flip-flop", w: 1, tall: 0.35, look: "One, not two. Nobody ever finds out about the other." },
  { id: "chicken", name: "Rubber chicken", w: 1, tall: 0.4, look: "Lies on its back. Head over one edge, feet over the other, looking at you." },
  { id: "plane", name: "Paper airplane", w: 1, tall: 0.4, look: "Folded from a menu. It has plans." },

  // Weight 2: things you would carry with two hands.
  { id: "cake", name: "Birthday cake", w: 2, tall: 0.6, look: "Two layers and one lit candle, which goes out in the slide." },
  { id: "fishbowl", name: "Fishbowl", w: 2, tall: 0.6, look: "The water stays level when the tower doesn't. The goldfish has noticed." },
  { id: "gnome", name: "Garden gnome", w: 2, tall: 0.75, look: "Arms folded. Carries a tray on his hat and is not happy about it." },
  { id: "toaster", name: "Toaster", w: 2, tall: 0.5, look: "Chrome, two slots, a cord that dangles over the edge." },
  { id: "accordion", name: "Accordion", w: 2, tall: 0.6, look: "Squeezes together under weight." },
  { id: "goose", name: "Goose", w: 2, tall: 0.65, look: "Alive. Sits up straight in the middle and hisses at whoever is near." },
  { id: "flamingo", name: "Lawn flamingo", w: 2, tall: 0.75, look: "Plastic, on one wire leg. Unshakably cheerful." },
  { id: "can", name: "Watering can", w: 2, tall: 0.55, look: "Spout on one side, handle on the other. It drips." },

  // Weight 3: things you ask a friend for.
  { id: "armchair", name: "Armchair", w: 3, tall: 0.7, look: "Overstuffed. Somebody's cat hair on it, but no cat." },
  { id: "washer", name: "Washing machine", w: 3, tall: 0.75, look: "Round window, one red sock going round and round." },
  { id: "snowman", name: "Snowman", w: 3, tall: 0.85, look: "Indoors, and sweating." },
  { id: "barrel", name: "Pickle barrel", w: 3, tall: 0.65, look: "Wooden, with hoops. One pickle under the lid, looking out." },
  { id: "ladder", name: "Stepladder", w: 3, tall: 0.6, look: "Folded and lying down. Sticks out the same on both sides." },
  { id: "canoe", name: "Canoe", w: 3, tall: 0.45, look: "Much too long, on both sides. One paddle, still in it." },
  { id: "tuba", name: "Tuba", w: 3, tall: 0.75, look: "Stands on its bell. Every bump gets one low note out of it." },

  // Weight 4: things that should not be on a train.
  { id: "piano", name: "Grand piano", w: 4, tall: 0.75, look: "Black, lid up, three short legs. Plays one wrong chord when it lands." },
  { id: "hippo", name: "Hippo", w: 4, tall: 0.8, look: "Sits. Completely calm, also while falling." },
  { id: "fridge", name: "Refrigerator", w: 4, tall: 0.85, look: "Round corners. The door swings open when the tower leans." },
  { id: "safe", name: "Bank safe", w: 4, tall: 0.65, look: "Black iron and a big dial that turns by itself." },
  { id: "bathtub", name: "Bathtub", w: 4, tall: 0.6, look: "Claw feet, full of foam, and a rubber duck that stays on top of it." },
  { id: "moose", name: "Moose", w: 4, tall: 0.85, look: "Lying down, very dignified. Antlers wider than the tray." },
];

const BY_ID: Readonly<Record<string, Thing>> = Object.fromEntries(THINGS.map((t) => [t.id, t]));

/** Never fails, so that an old id can't take a screen down. */
export const thing = (id: string): Thing => BY_ID[id] ?? THINGS[0];

/** "the goose". */
export const theThing = (id: string): string => `the ${thing(id).name.toLowerCase()}`;
