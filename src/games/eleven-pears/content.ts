/**
 * The menu: every dish, which ones sound alike, and the numbers. No answers in
 * here, only possibilities, so the screens may import it for their pictures.
 *
 * The comment behind a dish says how to draw it: one flat picture, thick
 * outline, two or three colors, readable from four meters. Animals and people
 * sit on the plate alive and mildly offended. Nothing is ever cooked that has
 * a face.
 */

/** A dish, always in the plural, and what the kitchen says when it turns up uninvited. */
export interface Dish {
  word: string;
  note: string;
}

const dish = (word: string, note: string): Dish => ({ word, note });

export const DISHES = {
  bears: dish("bears", "The bears heard that nobody asked for them."), // brown, round ears, arms crossed
  pears: dish("pears", "Perfectly ripe for the next ten minutes."), // green, one leaf, a slight lean
  chairs: dish("chairs", "At least everybody can sit now."), // plain wooden kitchen chair
  bees: dish("bees", "Served loose. Please don't wave your arms."), // fat, two stripes, tiny wings
  peas: dish("peas", "Somebody counted them. Twice."), // three peas in an open pod
  knees: dish("knees", "Nobody in the kitchen wants to talk about it."), // a bent leg, shorts above, a band-aid on the knee
  keys: dish("keys", "One of them is for your car."), // big old brass key
  goats: dish("goats", "They have already eaten the napkins."), // white, beard, chewing a corner of cloth
  coats: dish("coats", "Lightly seared. The buttons are crunchy."), // yellow raincoat on a hanger
  ghosts: dish("ghosts", "The plate only looks empty."), // white sheet, two holes, wavy hem
  boats: dish("boats", "Finally, something for the gravy."), // small sailboat, red hull
  bats: dish("bats", "They asked if we could dim the lights."), // purple, hanging upside down from the rim
  mats: dish("mats", "They all say WELCOME. It's a bit late for that."), // doormat with WELCOME on it
  cats: dish("cats", "They are not leaving that plate."), // gray, loaf position, eyes half shut
  hats: dish("hats", "One size fits most of the table."), // black top hat, red band
  darts: dish("darts", "Please don't play with your food."), // one dart, red flight, stuck in the plate
  tarts: dish("tarts", "Not what you ordered. You'll finish them anyway."), // small round tart, red jam, crimped edge
  flies: dish("flies", "Your soup sent them back."), // big eyes, two wings, rubbing its hands
  fries: dish("fries", "Nobody has ever sent these back."), // red paper carton, seven fries
  pies: dish("pies", "Somebody already tried the middle one."), // lattice top, steam, one slice out
  spies: dish("spies", "You didn't see them."), // trench coat, hat, newspaper with two eye holes
  snakes: dish("snakes", "Those aren't noodles."), // green, coiled, tongue out
  steaks: dish("steaks", "The chef calls this medium. Nobody else does."), // T-bone shape, grill marks
  lambs: dish("lambs", "They follow the waiter everywhere."), // small white cloud on four black legs
  lamps: dish("lamps", "A light meal."), // table lamp, shade askew, switched on
  muffins: dish("muffins", "From this morning. Don't ask which morning."), // blueberry muffin, paper cup
  puffins: dish("puffins", "They would like to see the fish menu."), // black and white, orange striped beak
  parrots: dish("parrots", "They can repeat an order. We should hire them."), // red and blue, beak open
  pirates: dish("pirates", "They are eating with your spoons."), // eye patch, bandana, spoon for a hook
  carrots: dish("carrots", "Good for the eyes. It was the ears we needed."), // orange, green top
  burgers: dish("burgers", "They looked taller on the menu."), // bun, lettuce, patty, sesame
  burglars: dish("burglars", "Please count the forks."), // black mask, striped shirt, sack
  robots: dish("robots", "They say your order was correct."), // square head, antenna, one red light
  rowboats: dish("rowboats", "Oars are extra."), // brown rowboat, two oars
  bagels: dish("bagels", "The holes are included."), // round, hole, poppy seeds
  beagles: dish("beagles", "They sat. They stayed. Nobody asked."), // brown and white dog, long ears
  owls: dish("owls", "Who ordered these? They keep asking."), // brown, enormous round eyes
  towels: dish("towels", "Warm, fluffy and a little dry."), // rolled hotel towels, stacked
  eggs: dish("eggs", "Please hold the plate level."), // fried egg, sunny side up
  legs: dish("legs", "They walked out of the kitchen by themselves."), // a pair of cartoon legs in sneakers, crossed
  sausages: dish("sausages", "All one piece. Start at either end."), // a string of three
  ostriches: dish("ostriches", "They saw you looking and hid in the napkin."), // round black body, long neck, head under a napkin
  meatballs: dish("meatballs", "One of them rolled under the couch."), // three brown balls, red sauce
  beachballs: dish("beach balls", "Mostly air. Very filling."), // striped ball, red, white, yellow
  pigs: dish("pigs", "They have better table manners than some."), // pink, napkin round its neck
  wigs: dish("wigs", "There is hair in your food. That is the food."), // tall powdered white curls on a stand
  figs: dish("figs", "The chef is proud of these. Say something nice."), // purple, one cut open
  plums: dish("plums", "The chef was saving those for breakfast."), // two dark purple plums, a stem
  drums: dish("drums", "The next table has already complained."), // snare drum, two sticks
  thumbs: dish("thumbs", "Two thumbs up. The rest are sideways."), // one big cartoon thumb, up
  tunas: dish("tunas", "They did not fit in the can."), // big silver blue fish, tail over the rim
  tubas: dish("tubas", "Very hot. Blow on them first."), // brass tuba, bell up
  balloons: dish("balloons", "Somebody hold the plate down."), // three on strings, tied to the plate
  baboons: dish("baboons", "They are going through your coat."), // brown, long blue nose, arms folded
  raccoons: dish("raccoons", "They washed the dishes. Theirs, not yours."), // gray, black mask, striped tail
  macaroons: dish("macaroons", "One each. Somebody will cheat."), // three shaggy coconut mounds, toasted tips, not the French sandwich kind
  mittens: dish("mittens", "One of them is already missing."), // a red pair on a string
  kittens: dish("kittens", "The kitchen refuses to take them back."), // orange, tiny, looking up
  lobsters: dish("lobsters", "Nobody move. One of them has the salt."), // red, both claws up
  mobsters: dish("mobsters", "They suggest that you enjoy it."), // pinstripe suit, fedora, toothpick
  pickles: dish("pickles", "The sandwich never made it."), // green, bumpy, on a tiny fork
  nickels: dish("nickels", "Keep the change."), // silver coin with a 5
  noodles: dish("noodles", "Technically, this is one noodle."), // a heap with one end hanging off
  poodles: dish("poodles", "They had their hair done for this."), // white, pom-poms, nose in the air
  forks: dish("forks", "Served with a spoon."), // one large fork, lying down
  storks: dish("storks", "They are delivering something. Not dinner."), // white, long red beak, on one leg
  beans: dish("beans", "The can opener did its best."), // open can, orange beans
  jeans: dish("jeans", "A little tough. Washed twice."), // folded blue jeans, orange stitching
  vampires: dish("vampires", "No garlic. They insisted."), // cape, widow's peak, polite smile
  campfires: dish("campfires", "The chef calls this well done."), // three logs, flames, a marshmallow on a stick
  soups: dish("soups", "No flies in any of them. We checked."), // steaming red bowl
  suits: dish("suits", "Comes with a tie. Don't eat the tie."), // navy jacket, white shirt, red tie
  tomatoes: dish("tomatoes", "For throwing. The waiter is over there."), // round, red, green star on top
  tornadoes: dish("tornadoes", "The plate was over there a second ago."), // gray swirl with a tiny cow in it
  cards: dish("cards", "The chef folds."), // one playing card, the queen of hearts, looking bored
  guards: dish("guards", "They won't laugh. Go ahead, try."), // red coat, tall black fur hat down over the eyes
  cups: dish("cups", "The soup was supposed to be in them."), // one teacup, blue rim, upside down
  cubs: dish("cubs", "Their mother is on her way over."), // lion cub, yellow, tail with a tuft, one paw on the rim
  mummies: dish("mummies", "Please don't pull the loose end."), // wrapped in white strips, one eye showing, one strip trailing off the plate
  puppies: dish("puppies", "They licked the plate clean. Yours, too."), // brown and white, floppy ears, tongue out
} satisfies Record<string, Dish>;

export type DishId = keyof typeof DISHES;

/**
 * same: both words look alike on the lips, whatever you do. Without a voice
 *   they are a coin toss, and whispering takes most of the difference away too.
 * tell: somebody who watches the mouth can see which one it was.
 */
export type Lips = "same" | "tell";

export interface Twins {
  /** Stable for ever: this is what the hub remembers. */
  id: string;
  pair: readonly [DishId, DishId];
  lips: Lips;
}

const twins = (lips: Lips, pairs: readonly (readonly [DishId, DishId])[]): Twins[] => pairs.map((pair) => ({ id: pair.join("-"), pair, lips }));

export const TWINS: readonly Twins[] = [
  ...twins("same", [
    ["bears", "pears"],
    ["bees", "peas"],
    ["goats", "coats"],
    ["goats", "ghosts"],
    ["bats", "mats"],
    ["cats", "hats"],
    ["darts", "tarts"],
    ["pies", "spies"],
    ["snakes", "steaks"],
    ["lambs", "lamps"],
    ["muffins", "puffins"],
    ["burgers", "burglars"],
    ["bagels", "beagles"],
    ["owls", "towels"],
    ["eggs", "legs"],
    ["sausages", "ostriches"],
    ["cards", "guards"],
    ["cups", "cubs"],
    ["mummies", "puppies"],
  ]),
  ...twins("tell", [
    ["goats", "boats"],
    ["bears", "chairs"],
    ["bees", "knees"],
    ["peas", "keys"],
    ["pies", "flies"],
    ["pigs", "wigs"],
    ["pigs", "figs"],
    ["plums", "drums"],
    ["plums", "thumbs"],
    ["tunas", "tubas"],
    ["balloons", "baboons"],
    ["raccoons", "macaroons"],
    ["carrots", "parrots"],
    ["mittens", "kittens"],
    ["lobsters", "mobsters"],
    ["pickles", "nickels"],
    ["noodles", "poodles"],
    ["forks", "storks"],
    ["beans", "jeans"],
    ["vampires", "campfires"],
    ["soups", "suits"],
    ["tomatoes", "tornadoes"],
    // An R or a "ch" rounds the lips, and a wide open mouth is not a round one.
    ["flies", "fries"],
    ["parrots", "pirates"],
    ["robots", "rowboats"],
    ["meatballs", "beachballs"],
  ]),
];

/** The dish that gave the place its name. */
export const SIGNATURE = "bears-pears";

export interface Amount {
  word: string;
  /** For the little flag on the plate. */
  sign: string;
  /** How many copies of the dish peek out from behind the large one in the picture. More is a heap. */
  pile: number;
}

const amount = (word: string, sign: string, pile: number): Amount => ({ word, sign, pile });

export const AMOUNTS = {
  "4": amount("four", "4", 0),
  "5": amount("five", "5", 1),
  "6": amount("six", "6", 1),
  "7": amount("seven", "7", 1),
  "8": amount("eight", "8", 1),
  "9": amount("nine", "9", 2),
  "11": amount("eleven", "11", 2),
  "12": amount("twelve", "12", 2),
  dozen: amount("a dozen", "12", 2),
  "13": amount("thirteen", "13", 3),
  "14": amount("fourteen", "14", 3),
  "15": amount("fifteen", "15", 3),
  "16": amount("sixteen", "16", 3),
  "17": amount("seventeen", "17", 3),
  "18": amount("eighteen", "18", 3),
  "19": amount("nineteen", "19", 3),
  "20": amount("twenty", "20", 3),
  "30": amount("thirty", "30", 5),
  "40": amount("forty", "40", 5),
  "50": amount("fifty", "50", 5),
  "60": amount("sixty", "60", 5),
  "70": amount("seventy", "70", 5),
  "80": amount("eighty", "80", 5),
  "90": amount("ninety", "90", 5),
  "100": amount("one hundred", "100", 9),
  "900": amount("nine hundred", "900", 14),
  thousand: amount("a thousand", "1000", 14),
} satisfies Record<string, Amount>;

export type AmountId = keyof typeof AMOUNTS;

export interface NumberTwins {
  id: string;
  pair: readonly [AmountId, AmountId];
  lips: Lips;
}

const numbers = (lips: Lips, pairs: readonly (readonly [AmountId, AmountId])[]): NumberTwins[] => pairs.map((pair) => ({ id: pair.join("-"), pair, lips }));

export const NUMBERS: readonly NumberTwins[] = [
  ...numbers("tell", [
    ["7", "11"],
    ["5", "9"],
    ["4", "5"],
    ["12", "20"],
    ["dozen", "thousand"],
    ["100", "900"],
    ["6", "60"],
    ["8", "80"],
  ]),
  ...numbers("same", [
    ["13", "30"],
    ["14", "40"],
    ["15", "50"],
    ["16", "60"],
    ["17", "70"],
    ["18", "80"],
    ["19", "90"],
  ]),
];

/** What the kitchen says when the dish is right but there is too much of it, or not enough. */
export const TOO_MANY: readonly string[] = [
  "The chef doesn't do small portions.",
  "We stopped counting at some point.",
  "Somebody left the kitchen door open.",
  "They were hard to stop.",
  "The next table gets none.",
  "Enough for breakfast, too.",
  "The plate is holding. For now.",
  "Take a few home with you, please.",
];
export const TOO_FEW: readonly string[] = [
  "The waiter had a few on the way.",
  "The rest got away.",
  "The kitchen calls this a tasting menu.",
  "The rest is on its way. Probably.",
  "That was all there was in the drawer.",
  "Share nicely.",
  "One more would have been showing off.",
  "The other ones are for the staff.",
];

/** The number that goes with the signature dish. */
export const SIGNATURE_NUMBER = "7-11";
