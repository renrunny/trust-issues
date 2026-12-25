/**
 * The catch each pair gets with its word, so that nobody's lamp is an L
 * forever. The room sees it on the TV and next to the photos, and the room is
 * also the only referee. That works because every catch can be seen in the
 * photo: whoever ignored it is found out by the first person who looks.
 *
 * Round 1 mostly puts somebody in the picture: that gives whoever only points a
 * job, and the readers a second thing to get wrong. Round 2 does something to
 * the thing itself. Round 3 is the look on their faces. Every line works on its
 * own on the TV and on a phone, none needs a second sentence, and none leaves a
 * pair without anything to photograph for some letter: no colors, no noises.
 */

export interface Limit {
  id: string;
  text: string;
}

const limits = (kind: string, all: Record<string, string>): readonly Limit[] => Object.entries(all).map(([id, text]) => ({ id: `${kind}-${id}`, text }));

/** Round 1: somebody is in the picture, or everything comes from one place. */
export const WHO = limits("who", {
  accuse: "Somebody points at everything, accusing it",
  salute: "Somebody salutes everything",
  asleep: "Somebody is asleep next to everything",
  hide: "Somebody hides behind everything, badly",
  whisper: "Somebody whispers a secret to everything",
  pulse: "Somebody takes everything's pulse",
  bow: "Somebody bows to everything",
  sorry: "Somebody apologizes to everything, hand on heart",
  dance: "Somebody dances with everything",
  news: "Somebody breaks the news to everything, gently",
  face: "Half a face in every photo",
  foot: "Somebody's foot in every photo",
  selfie: "Somebody takes a selfie with everything",
  sniff: "Somebody sniffs everything, suspiciously",
  propose: "Somebody proposes marriage to everything",
  horror: "Somebody looks at everything in horror",
  hug: "Somebody hugs everything",
  prize: "Present everything like a prize on a game show",
  proud: "Somebody next to it, very proud of it",
  kitchen: "Only things from the kitchen",
  couch: "Only what you can reach from the couch",
  worn: "Only things people wear",
  meal: "Only things you eat, drink or cook with",
  small: "Only things that fit in your hand",
  big: "Only things bigger than your head",
  table: "Only things on a table or a counter",
});

/** Round 2: what to do with it. */
export const HOW = limits("how", {
  pillow: "Lay everything on a pillow, like a crown jewel",
  bed: "Tuck everything into bed first",
  chair: "Everything sits on a chair, like a guest",
  baby: "Hold everything like a newborn baby",
  phone: "Hold everything like a telephone",
  head: "Everything goes on somebody's head",
  wear: "Somebody wears it, whatever it is",
  spoon: "A spoon in every photo, for scale",
  sock: "A sock in every photo",
  shoe: "Everything stands on somebody's shoe",
  feet: "Somebody holds everything with their feet",
  hiding: "Everything peeks out from behind something",
  upside: "Everything upside down",
  close: "Every photo from as close as you can get",
  above: "Every photo from straight above",
  ground: "Every photo from the floor, looking up",
  chin: "Hold everything under a chin",
  bowl: "Serve everything in a bowl",
  waiter: "Carry everything on one hand, like a waiter",
  towel: "Everything just out of the shower, in a towel",
  hat: "Everything wears a hat",
  coffee: "Everything is having a cup of coffee",
  book: "Everything is busy reading a book",
  bars: "Everything is behind bars, made of fingers",
  thief: "Somebody is caught stealing everything",
  thumb: "A big thumb in every photo",
  glass: "Take every photo through a drinking glass",
  half: "Only half of everything in the picture",
  behind: "Show everything from behind",
});

/** Round 3: no things any more. They are the letters, and this is the look. */
export const LOOK = limits("look", {
  passport: "Look like a passport photo",
  furious: "Look furious about it",
  statue: "Look like a statue in a park",
  magazine: "Look like the cover of a magazine",
  freezing: "Look like it is freezing",
  asleep: "Look like you just woke up",
  bear: "Look like there is a bear behind the camera",
  winner: "Look like you just won something",
  salesman: "Look like you are selling a used car",
  wedding: "Look like a wedding photo",
  apology: "Look like somebody owes you an apology",
  yoga: "Look like you teach this",
  secret: "Look like you are hiding something",
  smell: "Look like you smell something",
  hero: "Look like a superhero",
  band: "Look like your first album cover",
  flight: "Look like you missed your flight",
  butler: "Look like a butler",
  weather: "Look like you are doing the weather report",
  opera: "Look like you are singing opera",
  innocent: "Look like you didn't do it",
  goalie: "Look like a goalkeeper",
});
