/**
 * The drawings. They spell the warm-up, and they stand in for a camera when a
 * pair has none. The TV and the phones show the picture and never a name,
 * because what it is called is the whole question.
 *
 * `art` is the only thing about a drawing that ever leaves the server. It says
 * nothing: "couch" would be the first letter of the answer, for anybody who
 * looks at what a phone is sent. The names on the left are for writing warm-ups.
 *
 * `names` is what people in an American living room call it, the likeliest
 * first. Only the computer players use them. `look` is for whoever draws it:
 * simple shapes, one object, no letters, and just as easy to call by its second
 * name as by its first. A drawing with one name is a plain one: nobody argues
 * about a key.
 */

export interface Thing {
  art: string;
  names: readonly string[];
  look: string;
}

export const THINGS = {
  apple: { art: "d42", names: ["apple"], look: "a red apple with a leaf" },
  anchor: { art: "d48", names: ["anchor"], look: "a ship's anchor" },
  ax: { art: "d41", names: ["ax", "hatchet"], look: "a short ax with a wooden handle" },
  gator: { art: "d60", names: ["alligator", "crocodile", "gator"], look: "a flat green reptile, all teeth, friendly" },
  bucket: { art: "d20", names: ["bucket", "pail"], look: "a tin bucket with a handle" },
  rabbit: { art: "d25", names: ["rabbit", "bunny", "hare"], look: "a sitting rabbit from the side, big ears" },
  boat: { art: "d59", names: ["boat", "sailboat", "ship"], look: "a boat with one sail" },
  bed: { art: "d13", names: ["bed"], look: "a made bed with one pillow" },
  bag: { art: "d50", names: ["bag", "purse", "handbag"], look: "a bag with two handles" },
  couch: { art: "d14", names: ["couch", "sofa"], look: "a couch from the front, two cushions. The star of the show" },
  mug: { art: "d06", names: ["mug", "cup", "coffee"], look: "a thick mug, steam on top" },
  cat: { art: "d66", names: ["cat"], look: "a sitting cat that wants something" },
  cap: { art: "d21", names: ["cap", "hat"], look: "a baseball cap from the side" },
  jacket: { art: "d17", names: ["jacket", "coat"], look: "a short coat on a hanger" },
  cactus: { art: "d23", names: ["cactus", "plant"], look: "a cactus in a big pot" },
  dog: { art: "d22", names: ["dog"], look: "a dog with one ear up" },
  door: { art: "d56", names: ["door"], look: "a closed door with a knob" },
  donut: { art: "d62", names: ["donut", "bagel"], look: "a ring of dough without sprinkles" },
  desk: { art: "d34", names: ["desk", "table"], look: "a table with one drawer" },
  egg: { art: "d36", names: ["egg"], look: "one egg, standing" },
  envelope: { art: "d19", names: ["envelope", "letter", "mail"], look: "a closed envelope with a stamp" },
  ear: { art: "d57", names: ["ear"], look: "one ear" },
  frog: { art: "d29", names: ["frog", "toad"], look: "a frog from the front" },
  faucet: { art: "d61", names: ["faucet", "tap", "sink"], look: "a dripping faucet" },
  fridge: { art: "d26", names: ["fridge", "refrigerator"], look: "a tall fridge with two doors" },
  flower: { art: "d30", names: ["flower"], look: "one daisy with a stem" },
  ghost: { art: "d05", names: ["ghost"], look: "a bedsheet ghost" },
  gift: { art: "d67", names: ["gift", "present", "box"], look: "a wrapped box with a bow" },
  glove: { art: "d73", names: ["glove", "mitten", "hand"], look: "one knitted glove, fingers together" },
  house: { art: "d32", names: ["house", "home"], look: "a small house with a chimney" },
  igloo: { art: "d27", names: ["igloo"], look: "an igloo" },
  cone: { art: "d37", names: ["ice cream", "cone"], look: "one scoop in a cone" },
  iron: { art: "d72", names: ["iron"], look: "a clothes iron" },
  jar: { art: "d53", names: ["jar", "jam"], look: "a glass jar with a lid, something red in it" },
  pants: { art: "d38", names: ["pants", "jeans"], look: "a pair of blue pants" },
  key: { art: "d49", names: ["key"], look: "an old door key" },
  kettle: { art: "d52", names: ["kettle", "teapot"], look: "a round kettle with a spout" },
  kite: { art: "d31", names: ["kite"], look: "a kite with a tail" },
  lamp: { art: "d10", names: ["lamp", "light"], look: "a table lamp with a shade" },
  ladder: { art: "d08", names: ["ladder"], look: "a ladder leaning on nothing" },
  leaf: { art: "d16", names: ["leaf"], look: "one maple leaf" },
  lips: { art: "d74", names: ["lips", "mouth", "kiss"], look: "a pair of red lips" },
  mouse: { art: "d01", names: ["mouse", "rat"], look: "a mouse with a long tail" },
  mushroom: { art: "d65", names: ["mushroom"], look: "a red mushroom with dots" },
  moon: { art: "d51", names: ["moon", "banana"], look: "a thin yellow crescent" },
  nose: { art: "d47", names: ["nose"], look: "one nose from the side" },
  nest: { art: "d09", names: ["nest", "eggs"], look: "a nest with three eggs" },
  needle: { art: "d02", names: ["needle", "pin", "thread"], look: "a sewing needle with a bit of thread" },
  onion: { art: "d76", names: ["onion"], look: "a brown onion" },
  octopus: { art: "d15", names: ["octopus", "squid"], look: "an octopus, eight arms, one eyebrow" },
  owl: { art: "d70", names: ["owl"], look: "an owl on a branch" },
  oven: { art: "d64", names: ["oven", "stove"], look: "a kitchen range with four burners" },
  pencil: { art: "d28", names: ["pencil"], look: "a yellow pencil" },
  pig: { art: "d75", names: ["pig", "hog"], look: "a pig from the side" },
  pan: { art: "d24", names: ["pan", "skillet", "frying pan"], look: "a frying pan from above" },
  rug: { art: "d33", names: ["rug", "carpet", "mat"], look: "a small rug with fringes" },
  rooster: { art: "d54", names: ["rooster", "chicken"], look: "a rooster from the side" },
  rock: { art: "d58", names: ["rock", "stone"], look: "a gray rock. That's all" },
  ring: { art: "d35", names: ["ring"], look: "a plain gold ring, no stone" },
  sock: { art: "d68", names: ["sock"], look: "one striped sock" },
  soda: { art: "d11", names: ["soda", "pop", "can"], look: "a can with a straw" },
  trash: { art: "d45", names: ["trash can", "garbage", "bin"], look: "a metal can with a lid" },
  tv: { art: "d12", names: ["TV", "television"], look: "an old TV set with two antennas" },
  tie: { art: "d40", names: ["tie"], look: "a striped necktie" },
  umbrella: { art: "d43", names: ["umbrella"], look: "an open umbrella" },
  unicorn: { art: "d69", names: ["unicorn", "horse"], look: "a horse with a horn" },
  ukulele: { art: "d55", names: ["guitar", "ukulele"], look: "a very small guitar" },
  vase: { art: "d03", names: ["vase", "flowers"], look: "a vase with three flowers" },
  van: { art: "d39", names: ["van", "truck", "car"], look: "a delivery van from the side" },
  vest: { art: "d07", names: ["vest"], look: "a knitted vest, no sleeves" },
  worm: { art: "d44", names: ["worm", "snake"], look: "a pink worm with a smile" },
  wheel: { art: "d46", names: ["wheel", "tire"], look: "one car wheel" },
  window: { art: "d04", names: ["window"], look: "a window with four panes" },
  yarn: { art: "d71", names: ["yarn", "wool", "ball"], look: "a ball of yarn with a loose end" },
  yoyo: { art: "d63", names: ["yo-yo"], look: "a yo-yo on its string" },
  yolk: { art: "d18", names: ["egg", "yolk", "fried egg"], look: "a fried egg with a big yolk" },
} as const satisfies Record<string, Thing>;

export type ThingId = keyof typeof THINGS;
/** What the screens draw by: `Record<ArtId, ReactNode>`. */
export type ArtId = (typeof THINGS)[ThingId]["art"];

export const THING_IDS = Object.keys(THINGS) as ThingId[];

const BY_ART: Readonly<Record<string, Thing>> = Object.fromEntries(Object.values(THINGS).map((t) => [t.art, t]));

/** How likely each first letter of a drawing is: the first name counts most. */
export function initials(art: string): Record<string, number> {
  const out: Record<string, number> = {};
  (BY_ART[art]?.names ?? []).forEach((name, i) => {
    const letter = name[0].toUpperCase();
    out[letter] = (out[letter] ?? 0) + [6, 4, 1.5][i];
  });
  const sum = Object.values(out).reduce((a, b) => a + b, 0);
  for (const k of Object.keys(out)) out[k] /= sum || 1;
  return out;
}

/** Every drawing that somebody could call by a name with this letter. */
export const startingWith = (letter: string): ArtId[] => Object.values(THINGS).flatMap((t) => (initials(t.art)[letter] === undefined ? [] : [t.art]));
