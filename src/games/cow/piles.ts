/**
 * What lies at the near end of the bridge: five things that make a real
 * choice together.
 *
 * SERVER ONLY, like things.ts: the order here is from lightest to heaviest.
 *
 * The piles were picked by hand and checked by simulation. What makes a pile
 * work is its shape. Measured against the heaviest of the five, the others
 * should be next to nothing, about a quarter, about half, and about three
 * quarters. If anything sits right at a fair share of the limit, everybody
 * takes it and nothing ever happens. No pile has five crates of one kind, and
 * tests/games/cow.test.ts checks the shape of every one.
 */

export interface Pile {
  id: string;
  /** Ids from things.ts, lightest first. The rules shuffle them. */
  things: readonly [string, string, string, string, string];
  /** Already on the bridge (an id from PASSENGERS). */
  passenger?: string;
}

const p = (id: string, things: Pile["things"], passenger?: string): Pile => ({ id, things, ...(passenger ? { passenger } : {}) });

/** Crossing 1, and crossing 4 when there is no luggage. The first one opens the very first game in every house. */
export const PLAIN: readonly Pile[] = [
  p("h1", ["goose", "bathtub", "soda-machine", "grand-piano", "cow"]),
  p("h2", ["cat", "pinball", "upright-piano", "harley", "horse"]),
  p("h3", ["turkey", "panda", "lion", "jet-ski", "polar-bear"]),
  p("h4", ["chihuahua", "pinball", "pony", "sea-lion", "grand-piano"]),
  p("h5", ["bowling-ball", "sofa-bed", "fridge", "upright-piano", "soda-machine"]),
  p("h6", ["beagle", "goat", "vespa", "llama", "upright-piano"]),
  p("h7", ["swan", "toilet", "washing-machine", "fridge", "lion"]),
  p("h8", ["tuba", "harp", "great-dane", "porta-potty", "fridge"]),
  p("h9", ["mixer", "recliner", "keg", "baby-elephant", "bathtub"]),
  p("h10", ["goose", "parmesan", "komodo", "bowling-balls", "pig"]),
  p("h11", ["stanley-cup", "tube-tv", "ostrich", "gorilla", "tuna"]),
  p("h12", ["koala", "sheep", "ostrich", "moon-buggy", "syrup-barrel"]),
  p("h13", ["microwave", "washing-machine", "pony", "v8", "harley"]),
  p("h14", ["accordion", "kangaroo", "pig", "upright-piano", "grizzly"]),
  p("h15", ["brick", "penguin", "goat", "kangaroo", "panda"]),
  p("h16", ["soda", "barbell", "cement", "great-dane", "swiss-cheese"]),
  p("h17", ["cat", "water-jug", "toilet", "dictionary", "moon-suit"]),
  p("h18", ["basketball", "flat-tv", "footballs", "keg", "baby-elephant"]),
  p("h19", ["segway", "fridge", "moon-buggy", "soup", "moose"]),
  p("h20", ["cinder-block", "railroad-tie", "pony", "jet-ski", "golf-cart"]),
  p("h21", ["accordion", "golf-balls", "sheep", "vespa", "gorilla"]),
  // More cows. Every game has one somewhere.
  p("h22", ["beagle", "llama", "harley", "horse", "cow"]),
  p("h23", ["toilet", "lion", "jet-ski", "polar-bear", "cow"]),
  p("h24", ["accordion", "upright-piano", "soup", "golf-cart", "cow"]),
  p("h25", ["turkey", "gorilla", "sea-lion", "manatee", "cow"]),
  p("h26", ["cat", "fridge", "syrup-barrel", "moose", "cow"]),
];

/** Crossing 2: the same bridge, but today it is mostly string. */
export const STRING: readonly Pile[] = [
  p("s1", ["hamster", "chihuahua", "skillet", "syrup", "turkey"]),
  p("s2", ["balloon-dog", "skillet", "goose", "double-bass", "cheeseburgers"]),
  p("s3", ["basketball", "cat", "turkey", "grill", "dog-food"]),
  p("s4", ["bread", "oscar", "koala", "gold-bar", "ten-speed"]),
  p("s5", ["brick", "soda", "mixer", "stanley-cup", "flat-tv"]),
  p("s6", ["hamster", "bowling-ball", "beagle", "propane", "armor"]),
  p("s7", ["eggs", "goose", "tire", "microwave", "paper"]),
  p("s8", ["chihuahua", "turkey", "accordion", "car-battery", "paint"]),
  p("s9", ["brick", "watermelon", "typewriter", "hay", "retriever"]),
  p("s10", ["bread", "tuba", "cinder-block", "paint", "harp"]),
  p("s11", ["balloon-dog", "swan", "grill", "flat-tv", "canoe"]),
  p("s12", ["eggs", "double-bass", "car-battery", "paint", "penguin"]),
  p("s13", ["milk", "water", "barbell", "retriever", "toilet"]),
  p("s14", ["oscar", "water", "pennies", "harp", "golf-balls"]),
];

/** Crossings 3 and 5: something is on the bridge already. */
export const OCCUPIED: readonly Pile[] = [
  p("g1", ["soda", "pig", "upright-piano", "jet-ski", "manatee"], "g-penguin"),
  p("g2", ["beagle", "llama", "sea-lion", "moose", "phone-booth"], "g-polar-bear"),
  p("g3", ["cinder-block", "tuna", "golf-cart", "cow", "bison"], "g-upright-piano"),
  p("g4", ["armor", "grizzly", "manatee", "waterbed", "clydesdale"], "g-panda"),
  p("g5", ["toilet", "v8", "horse", "f1", "million"], "g-cow"),
  p("g6", ["cat", "soup", "camel", "feathers", "giraffe"], "g-moose"),
  p("g7", ["paper", "sea-lion", "cow", "liberty-bell", "delorean"], "g-horse"),
  p("g8", ["retriever", "harley", "moose", "beetle", "mail-truck"], "g-reindeer"),
  p("g9", ["cheeseburgers", "syrup-barrel", "cow", "million", "civic"], "g-moose"),
  p("g10", ["watermelon", "grand-piano", "phone-booth", "jelly-beans", "hippo"], "g-reindeer"),
  p("g11", ["goat", "jet-ski", "polar-bear", "bison", "jelly-beans"], "g-horse"),
  p("g12", ["typewriter", "sheep", "gorilla", "tuna", "sea-lion"], "g-retriever"),
  p("g13", ["gold-bar", "capybara", "porta-potty", "llama", "moon-buggy"], "g-goose"),
  p("g14", ["skillet", "tube-tv", "vespa", "pony", "v8"], "g-turkey"),
  p("g15", ["goose", "recliner", "baby-elephant", "bathtub", "lion"], "g-sofa-bed"),
  p("g16", ["harp", "panda", "lion", "grizzly", "harley"], "g-bathtub"),
  p("g17", ["dog-food", "ostrich", "upright-piano", "soup", "camel"], "g-harley"),
  p("g18", ["wolf", "camel", "feathers", "hippo", "pickup"], "g-reindeer"),
  p("g19", ["tuba", "fridge", "moon-buggy", "soda-machine", "grand-piano"], "g-gorilla"),
  p("g20", ["great-dane", "camel", "clydesdale", "hot-tub", "rhino"], "g-hippo"),
  p("g21", ["swan", "pig", "v8", "jet-ski", "polar-bear"], "g-penguin"),
  p("g22", ["mixer", "goat", "ostrich", "lion", "v8"], "g-goose"),
  p("g23", ["footballs", "llama", "jet-ski", "horse", "waterbed"], "g-panda"),
  p("g24", ["barbell", "porta-potty", "pony", "tuna", "harley"], "g-retriever"),
  p("g25", ["penguin", "gorilla", "soda-machine", "golf-cart", "phone-booth"], "g-harley"),
  p("g26", ["washing-machine", "syrup-barrel", "phone-booth", "liberty-bell", "mail-truck"], "g-moose"),
  p("g27", ["turkey", "ostrich", "upright-piano", "sea-lion", "grand-piano"], "g-gorilla"),
];

/** Crossing 6: the big bridge. */
export const BIG: readonly Pile[] = [
  p("x1", ["goose", "hippo", "whale-tongue", "tiny-house", "elephant"]),
  p("x2", ["balloon-dog", "civic", "whale-tongue", "tiny-house", "wienermobile"]),
  p("x3", ["grand-piano", "pickup", "container", "david", "routemaster"]),
  p("x4", ["cow", "rhino", "forklift", "elephant", "t-rex"]),
  p("x5", ["toilet", "hot-tub", "tiny-house", "routemaster", "steamroller"]),
  p("x6", ["horse", "monster-truck", "t-rex", "big-ben", "fire-truck"]),
  p("x7", ["turkey", "elephant", "steamroller", "easter-head", "pool"]),
  p("x8", ["giraffe", "wienermobile", "steamroller", "fire-truck", "stonehenge"]),
  p("x9", ["mail-truck", "t-rex", "fire-truck", "stonehenge", "eighteen-wheeler"]),
  p("x10", ["hippo", "steamroller", "pool", "cement-truck", "subway-car"]),
  p("x11", ["bread", "easter-head", "fire-truck", "cement-truck", "jet"]),
  p("x12", ["liberty-bell", "forklift", "david", "steamroller", "big-ben"]),
  p("x13", ["baby-elephant", "pumpkin", "rhino", "forklift", "monster-truck"]),
];

export const PILES: readonly Pile[] = [...PLAIN, ...STRING, ...OCCUPIED, ...BIG];

const byId = new Map(PILES.map((x) => [x.id, x]));

export function pile(id: string): Pile {
  const x = byId.get(id);
  if (!x) throw new Error(`There is no pile called ${id}.`);
  return x;
}
