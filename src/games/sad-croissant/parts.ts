/**
 * The drawing kit for the blobs: bodies and the things that can stick out of
 * them. Every shape is a short list of points, placed by hand, that is drawn
 * as one soft closed curve (or as a fat rounded line), so a shape can be
 * adjusted by moving a point.
 *
 * Bodies live in a box from about -40 to 40, feet at the bottom, looking left.
 * Parts are drawn pointing up from (0, 0), which is where they join the body.
 * For anything at the front or the back, -x is towards the floor.
 *
 * Every blob is the same colour on purpose. If they weren't, people would say
 * "the green one" and there would be no game.
 */

/** A third number marks a sharp corner. */
export type Pt = readonly [number, number] | readonly [number, number, 1];

export type Piece =
  /** A soft closed shape. `over` gives it its own outline on top of the body, e.g. a wing. */
  | { fill: readonly Pt[]; over?: true }
  /** A fat rounded line, e.g. a leg. `loop` joins its ends, e.g. a handle. */
  | { line: readonly Pt[]; w: number; loop?: true; over?: true }
  /** A thin dark line drawn on top, e.g. a crease. */
  | { ink: readonly Pt[]; w?: number }
  /** A dark shape: a hole, a nostril, a hat. */
  | { dark: readonly Pt[] };

/** Where something joins the body, and which way it points: 0 is up, -90 is to the front, 90 is to the back. */
export type Spot = readonly [x: number, y: number, turn: number];

export interface Body {
  id: string;
  pieces: readonly Piece[];
  eye: readonly [number, number];
  top: Spot;
  front: Spot;
  back: Spot;
  /** Where the front leg and the back leg join. */
  feet: readonly [readonly [number, number], readonly [number, number]];
  /** The middle of the empty part of the body: arms, holes and spots go here. */
  belly: readonly [number, number];
  /** Creases that suit this body. */
  creases: readonly (readonly Pt[])[];
}

/** A circle, or an egg if the second radius differs. */
export function round(x: number, y: number, rx: number, ry = rx): Pt[] {
  return Array.from({ length: 8 }, (_, i): Pt => {
    const a = (i * Math.PI) / 4;
    return [x + rx * Math.cos(a), y + ry * Math.sin(a)];
  });
}

/* ------------------------------------------------------------------ */
/* Bodies                                                              */
/* ------------------------------------------------------------------ */

export const BODIES: readonly Body[] = [
  {
    // Croissant, bridge, eyebrow.
    id: "arch",
    pieces: [{ fill: [[-39, 24], [-41, 10], [-32, -12], [-15, -26], [4, -29], [22, -23], [36, -7], [41, 12], [38, 24], [30, 17], [18, 4], [2, -1], [-14, 4], [-28, 18]] }],
    eye: [-19, -11],
    top: [0, -28, 0],
    front: [-37, 4, -70],
    back: [38, 6, 75],
    feet: [[-36, 20], [36, 20]],
    belly: [6, -14],
    creases: [[[-7, -27], [-4, -14], [-7, 1]], [[9, -28], [13, -15], [10, 1]], [[25, -20], [27, -8], [22, 6]]],
  },
  {
    // Banana, boat, grin.
    id: "smile",
    pieces: [{ fill: [[-40, -22], [-34, -26], [-28, -16], [-15, -3], [2, 1], [18, -4], [30, -18], [36, -27], [42, -22], [39, 0], [25, 20], [4, 28], [-18, 23], [-35, 6]] }],
    eye: [-26, 1],
    top: [2, 1, 0],
    front: [-37, -8, -80],
    back: [39, -8, 75],
    feet: [[-12, 25], [16, 25]],
    belly: [4, 14],
    creases: [[[-9, 1], [-11, 12], [-9, 25]], [[9, 1], [12, 13], [10, 26]]],
  },
  {
    // Moon, shrimp, a bad back.
    id: "moon",
    pieces: [{ fill: [[-20, -37], [-2, -40], [18, -32], [32, -10], [30, 14], [14, 33], [-8, 40], [-22, 35], [-8, 27], [4, 12], [6, -6], [-2, -20], [-18, -28]] }],
    eye: [1, -30],
    top: [6, -39, 10],
    front: [-18, -33, -85],
    back: [32, 6, 90],
    feet: [[-8, 38], [10, 34]],
    belly: [18, 2],
    creases: [[[31, -9], [20, -9], [8, -5]], [[31, 9], [19, 8], [5, 9]], [[20, 28], [12, 21], [2, 17]]],
  },
  {
    // Boot, seal, Italy.
    id: "boot",
    pieces: [{ fill: [[-40, 27], [-39, 14], [-22, 7], [-8, 1], [-5, -14], [-8, -32], [4, -39], [20, -37], [27, -24], [26, 0], [30, 24], [24, 33], [-32, 34]] }],
    eye: [6, -24],
    top: [8, -39, 0],
    front: [-7, -22, -90],
    back: [28, 14, 80],
    feet: [[-24, 32], [16, 32]],
    belly: [8, 12],
    creases: [[[-8, -10], [2, -7], [11, -9]], [[-6, 1], [4, 5], [14, 3]]],
  },
  {
    // Pear, penguin, bowling pin.
    id: "pear",
    pieces: [{ fill: [[0, -40], [13, -34], [17, -20], [19, -6], [29, 10], [29, 27], [16, 38], [-14, 38], [-29, 28], [-29, 10], [-19, -6], [-17, -20], [-13, -34]] }],
    eye: [-6, -23],
    top: [0, -39, 0],
    front: [-16, -20, -90],
    back: [28, 20, 85],
    feet: [[-12, 36], [12, 36]],
    belly: [3, 15],
    creases: [[[-18, -6], [0, -1], [18, -6]]],
  },
  {
    // Any bird, a whale, a water drop on its side.
    id: "drop",
    pieces: [{ fill: [[-36, 2], [-31, -16], [-14, -25], [6, -20], [24, -18], [43, -32, 1], [41, -6], [28, 15], [6, 27], [-18, 26], [-33, 17]] }],
    eye: [-20, -8],
    top: [-13, -24, -6],
    front: [-34, 2, -90],
    back: [41, -26, 50],
    feet: [[-10, 25], [9, 24]],
    belly: [6, 4],
    creases: [[[-6, 12], [8, 16], [22, 6]]],
  },
  {
    // Bread, hippo, sofa cushion.
    id: "loaf",
    pieces: [{ fill: [[-39, 18], [-40, -2], [-32, -20], [-12, -26], [14, -26], [33, -19], [40, -2], [39, 18], [30, 26], [-30, 26]] }],
    eye: [-25, -5],
    top: [-10, -25, 0],
    front: [-39, 4, -90],
    back: [39, 0, 80],
    feet: [[-24, 24], [24, 24]],
    belly: [8, 4],
    creases: [[[-10, -26], [-6, -18], [-10, -11]], [[7, -26], [11, -18], [7, -11]], [[23, -24], [27, -16], [23, -9]]],
  },
  {
    // Mushroom, jellyfish, bad haircut.
    id: "dome",
    pieces: [{ fill: [[-39, 13], [-36, -8], [-20, -28], [0, -34], [20, -28], [36, -8], [39, 13], [30, 18], [0, 14], [-30, 18]] }],
    eye: [-17, -3],
    top: [0, -33, 0],
    front: [-37, 0, -80],
    back: [37, 0, 80],
    feet: [[-14, 14], [14, 14]],
    belly: [12, -6],
    creases: [[[-24, 16], [-10, 6], [6, 5], [24, 15]]],
  },
  {
    // Bean, ear, somebody bowing.
    id: "bean",
    pieces: [{ fill: [[-18, -33], [0, -39], [20, -32], [32, -12], [31, 12], [18, 32], [-2, 38], [-18, 30], [-17, 15], [-6, 4], [-8, -6], [-22, -16]] }],
    eye: [-7, -24],
    top: [3, -38, 5],
    front: [-22, -24, -90],
    back: [32, 8, 90],
    feet: [[-6, 36], [12, 34]],
    belly: [12, 6],
    creases: [[[30, -10], [20, -6], [10, -8]], [[30, 10], [19, 12], [8, 9]]],
  },
  {
    // Goose, vase, desk lamp.
    id: "goose",
    pieces: [{ fill: [[-22, 10], [-4, 2], [18, 2], [37, -6, 1], [35, 18], [20, 33], [-6, 35], [-24, 26]] }, { line: [[-12, 18], [-20, 0], [-17, -20], [-20, -32]], w: 14 }],
    eye: [-19, -32],
    top: [-19, -38, 0],
    front: [-25, -32, -90],
    back: [35, 2, 70],
    feet: [[-6, 34], [12, 33]],
    belly: [8, 17],
    creases: [[[-2, 18], [10, 24], [22, 14]]],
  },
  {
    // Cane, flamingo, faucet.
    id: "hook",
    pieces: [{ line: [[20, 36], [21, 6], [17, -20], [0, -32], [-17, -22], [-20, -4]], w: 17 }],
    eye: [0, -30],
    top: [4, -39, 8],
    front: [-20, -4, 180],
    back: [28, 4, 90],
    feet: [[17, 38], [23, 38]],
    belly: [20, 10],
    creases: [[[12, 4], [20, 7], [29, 4]], [[12, 20], [20, 23], [29, 20]]],
  },
  {
    // Cheese, tent, nun.
    id: "wedge",
    pieces: [{ fill: [[-2, -40], [8, -34], [24, -4], [38, 26], [30, 34], [0, 35], [-32, 34], [-38, 25], [-24, -4], [-10, -34]] }],
    eye: [-7, -10],
    top: [-1, -39, 0],
    front: [-22, -6, -80],
    back: [32, 14, 75],
    feet: [[-18, 33], [18, 33]],
    belly: [4, 14],
    creases: [[[-31, 16], [-10, 20], [12, 15], [33, 18]]],
  },
  {
    // Molar, trousers, elephant from behind.
    id: "tooth",
    pieces: [{ fill: [[-28, -28], [-12, -30], [0, -25], [13, -30], [29, -27], [34, -8], [26, 12], [23, 34], [13, 38], [6, 24], [0, 11], [-7, 24], [-14, 38], [-23, 34], [-26, 12], [-34, -8]] }],
    eye: [-15, -10],
    top: [0, -26, 0],
    front: [-33, -8, -90],
    back: [32, -6, 85],
    feet: [[-18, 36], [18, 36]],
    belly: [10, -6],
    creases: [[[-10, -28], [-8, -20], [-12, -14]], [[12, -28], [10, -19], [14, -13]]],
  },
  {
    // Cloud, sheep, cauliflower.
    id: "cloud",
    pieces: [{ fill: round(-22, 2, 18) }, { fill: round(-4, -14, 21) }, { fill: round(20, -4, 19) }, { fill: round(-4, 13, 18) }, { fill: round(18, 14, 15) }],
    eye: [-22, -2],
    top: [-4, -34, 0],
    front: [-39, 4, -90],
    back: [38, 0, 85],
    feet: [[-10, 29], [16, 28]],
    belly: [6, 2],
    creases: [[[-8, -2], [-1, 5], [8, 1]], [[10, 12], [17, 16], [24, 10]]],
  },
  {
    // Donut, tire, something with a hole in it.
    id: "ring",
    pieces: [{ line: round(0, 0, 24, 23), w: 23, loop: true }],
    eye: [-22, -12],
    top: [0, -34, 0],
    front: [-34, 2, -90],
    back: [34, 2, 85],
    feet: [[-12, 32], [12, 32]],
    belly: [23, 6],
    creases: [[[14, -30], [13, -23], [8, -14]], [[33, -9], [24, -6], [15, -4]], [[31, 14], [23, 11], [14, 8]]],
  },
  {
    // Mitten, rabbit, cactus.
    id: "mitten",
    pieces: [{ fill: [[-12, 37], [-17, 20], [-30, 15], [-39, 2], [-35, -11], [-24, -9], [-17, 0], [-14, -14], [-10, -32], [4, -40], [19, -34], [25, -14], [25, 14], [21, 36], [4, 39]] }],
    eye: [0, -20],
    top: [6, -40, 5],
    front: [-12, -22, -88],
    back: [25, 12, 88],
    feet: [[-4, 37], [14, 37]],
    belly: [6, 12],
    creases: [[[-14, 24], [4, 28], [23, 23]]],
  },
  {
    // Slug, clothes iron, slipper.
    id: "slug",
    pieces: [{ fill: [[-39, -14], [-32, -27], [-18, -27], [-11, -12], [2, -1], [24, 6], [42, 18], [40, 28], [20, 32], [-20, 32], [-34, 26], [-37, 6]] }],
    eye: [-26, -14],
    top: [-25, -28, -4],
    front: [-38, -10, -90],
    back: [41, 20, 70],
    feet: [[-22, 31], [16, 31]],
    belly: [-2, 14],
    creases: [[[-12, 4], [-7, 15], [-10, 28]], [[6, 6], [11, 17], [8, 29]], [[22, 9], [26, 19], [23, 29]]],
  },
  {
    // Peanut, bone, sofa seen from above.
    id: "peanut",
    pieces: [{ fill: [[-40, 0], [-35, -17], [-20, -21], [-6, -12], [8, -11], [22, -19], [37, -14], [41, 2], [35, 17], [21, 21], [7, 12], [-6, 13], [-21, 21], [-36, 16]] }],
    eye: [-25, -5],
    top: [-20, -20, -5],
    front: [-39, 0, -90],
    back: [40, 0, 88],
    feet: [[-20, 19], [21, 19]],
    belly: [21, 0],
    creases: [[[-3, -11], [1, 0], [-3, 12]]],
  },
  {
    // Starfish, cartwheel, splat.
    id: "star",
    pieces: [{ fill: [[0, -40], [8, -34], [11, -15], [32, -17], [39, -8], [34, 0], [18, 8], [25, 28], [18, 36], [9, 32], [0, 20], [-10, 32], [-19, 36], [-25, 28], [-18, 8], [-34, 0], [-39, -9], [-32, -17], [-11, -15], [-8, -34]] }],
    eye: [-4, -10],
    top: [0, -39, 0],
    front: [-14, 0, -90],
    back: [37, -8, 85],
    feet: [[-18, 33], [18, 33]],
    belly: [3, 6],
    creases: [],
  },
  {
    // Onion, flame, meringue.
    id: "onion",
    pieces: [{ fill: [[4, -43, 1], [6, -26], [18, -13], [33, 4], [31, 25], [14, 37], [-12, 37], [-31, 25], [-33, 4], [-18, -12], [-6, -24]] }],
    eye: [-12, 3],
    top: [3, -40, 8],
    front: [-33, 8, -90],
    back: [32, 12, 85],
    feet: [[-12, 36], [12, 36]],
    belly: [10, 12],
    creases: [[[1, -24], [-6, -8], [-22, 4]], [[4, -22], [12, -6], [14, 14]]],
  },
  {
    // Armchair, high heel, cash register.
    id: "chair",
    pieces: [{ fill: [[-39, 6], [-28, -1], [-8, 1], [4, -4], [9, -28], [20, -38], [33, -32], [37, -10], [36, 22], [28, 31], [-28, 31], [-39, 22]] }],
    eye: [21, -22],
    top: [21, -38, 5],
    front: [10, -24, -85],
    back: [37, 4, 88],
    feet: [[-28, 30], [27, 30]],
    belly: [4, 14],
    creases: [[[-36, 14], [-14, 11], [10, 13]]],
  },
  {
    // Fish, wrapped candy, necktie.
    id: "fish",
    pieces: [{ fill: [[-40, 0], [-26, -16], [-6, -20], [12, -9], [36, -24, 1], [30, 0], [36, 24, 1], [12, 9], [-6, 20], [-26, 16]] }],
    eye: [-24, -3],
    top: [-8, -19, 5],
    front: [-39, 0, -90],
    back: [31, 0, 90],
    feet: [[-14, 18], [4, 14]],
    belly: [-2, 1],
    creases: [[[-14, -14], [-10, 0], [-14, 14]]],
  },
  {
    // Swan, seahorse, question mark.
    id: "ess",
    pieces: [{ line: [[-22, -22], [-10, -33], [6, -28], [8, -12], [-4, 0], [-9, 16], [2, 29], [20, 28], [28, 16]], w: 17 }],
    eye: [-13, -29],
    top: [-4, -40, 0],
    front: [-24, -20, -110],
    back: [30, 12, 30],
    feet: [[-2, 36], [14, 36]],
    belly: [-6, 8],
    creases: [[[15, -15], [8, -11], [1, -9]], [[2, 6], [-6, 6], [-15, 5]], [[4, 20], [-3, 23], [-9, 29]]],
  },
  {
    // Snail, cinnamon roll, headphones.
    id: "swirl",
    pieces: [{ fill: round(8, -4, 28, 27) }, { fill: [[-39, 14], [-30, 6], [-14, 12], [10, 16], [36, 19], [43, 28], [30, 33], [-24, 33], [-37, 27]] }],
    eye: [-29, 17],
    top: [-31, 8, -12],
    front: [-38, 20, -90],
    back: [41, 26, 85],
    feet: [[-20, 32], [22, 32]],
    belly: [8, -4],
    creases: [[[-16, 6], [-13, -14], [4, -23], [23, -14], [24, 3], [10, 11], [-3, 3], [2, -8], [11, -5]]],
  },
  {
    // Bucket, marshmallow, thimble.
    id: "bucket",
    pieces: [{ fill: [[-31, -31, 1], [31, -31, 1], [27, 6], [21, 29], [10, 34], [-10, 34], [-21, 29], [-27, 6]] }],
    eye: [-13, -12],
    top: [0, -31, 0],
    front: [-28, -4, -92],
    back: [28, -2, 88],
    feet: [[-12, 33], [12, 33]],
    belly: [6, 10],
    creases: [[[-29, -18], [0, -13], [29, -18]]],
  },
  {
    // Bell, dress, ghost.
    id: "bell",
    pieces: [{ fill: [[0, -39], [14, -34], [21, -12], [25, 10], [39, 24], [32, 32], [0, 30], [-32, 32], [-39, 24], [-25, 10], [-21, -12], [-14, -34]] }],
    eye: [-8, -18],
    top: [0, -38, 0],
    front: [-21, -10, -90],
    back: [24, 4, 80],
    feet: [[-13, 30], [13, 30]],
    belly: [4, 10],
    creases: [[[-24, 12], [0, 17], [25, 12]]],
  },
  {
    // Light bulb, tree, somebody with a thick neck.
    id: "bulb",
    pieces: [{ fill: [[-33, -12], [-22, -33], [0, -40], [22, -33], [33, -12], [25, 7], [12, 17], [11, 35], [-11, 35], [-12, 17], [-25, 7]] }],
    eye: [-14, -14],
    top: [0, -39, 0],
    front: [-32, -10, -90],
    back: [32, -8, 85],
    feet: [[-7, 34], [7, 34]],
    belly: [9, -10],
    creases: [[[-12, 19], [0, 22], [12, 19]], [[-11, 27], [0, 30], [11, 27]]],
  },
  {
    // Crown, tulip, cat.
    id: "crown",
    pieces: [{ fill: [[-33, 26], [-38, -12], [-31, -29], [-21, -16], [-12, -4], [-6, -20], [0, -34], [6, -20], [12, -4], [21, -16], [31, -29], [38, -12], [33, 26], [0, 31]] }],
    eye: [-15, 8],
    top: [0, -32, 0],
    front: [-35, 6, -90],
    back: [35, 6, 88],
    feet: [[-18, 28], [18, 28]],
    belly: [10, 10],
    creases: [[[-33, 19], [0, 24], [33, 19]]],
  },
  {
    // Comma, tadpole, half a heart.
    id: "comma",
    pieces: [{ fill: [[-31, -14], [-20, -34], [2, -38], [22, -26], [28, -2], [18, 22], [-2, 38], [-16, 38], [-6, 24], [-2, 10], [-18, 8]] }],
    eye: [-12, -17],
    top: [0, -37, 0],
    front: [-29, -8, -95],
    back: [28, 0, 92],
    feet: [[-8, 37], [8, 32]],
    belly: [10, -4],
    creases: [[[27, 0], [15, 2], [4, -3]], [[19, 20], [10, 16], [0, 14]]],
  },
  {
    // Kite, guitar pick, long face.
    id: "kite",
    pieces: [{ fill: [[0, -39], [10, -34], [27, -14], [31, -4], [22, 12], [6, 36], [0, 40], [-6, 36], [-22, 12], [-31, -4], [-27, -14], [-10, -34]] }],
    eye: [-11, -10],
    top: [0, -38, 0],
    front: [-29, -5, -90],
    back: [29, -5, 88],
    feet: [[-7, 33], [7, 33]],
    belly: [6, 8],
    creases: [[[0, -36], [-2, -4], [0, 36]], [[-29, -4], [0, -8], [29, -4]]],
  },
  {
    // Magnet, trousers doing a headstand, castle.
    id: "magnet",
    pieces: [{ fill: [[-36, -31], [-25, -35], [-14, -31], [-13, -8], [0, 5], [13, -8], [14, -31], [25, -35], [36, -31], [36, 2], [22, 27], [0, 33], [-22, 27], [-36, 2]] }],
    eye: [-24, -9],
    top: [-25, -33, -4],
    front: [-35, -10, -90],
    back: [35, -10, 88],
    feet: [[-12, 31], [12, 31]],
    belly: [3, 17],
    creases: [[[-35, -19], [-25, -16], [-14, -19]], [[14, -19], [25, -16], [35, -19]]],
  },
  {
    // Camel, letter M, two people under one blanket.
    id: "humps",
    pieces: [{ fill: [[-38, 27], [-40, 6], [-32, -16], [-18, -26], [-6, -14], [1, -4], [8, -12], [20, -24], [33, -14], [40, 8], [38, 27], [0, 29]] }],
    eye: [-25, -4],
    top: [-18, -25, -3],
    front: [-39, 6, -90],
    back: [39, 8, 85],
    feet: [[-23, 27], [23, 27]],
    belly: [8, 12],
    creases: [[[1, -4], [2, 6], [0, 15]]],
  },
  {
    // House, envelope, birdhouse.
    id: "house",
    pieces: [{ fill: [[0, -38, 1], [33, -8, 1], [28, 6], [27, 31], [0, 33], [-27, 31], [-28, 6], [-33, -8, 1]] }],
    eye: [-9, -10],
    top: [0, -36, 0],
    front: [-28, 6, -90],
    back: [28, 6, 88],
    feet: [[-14, 32], [14, 32]],
    belly: [6, 11],
    creases: [[[-27, -5], [0, -1], [27, -5]]],
  },
];

/* ------------------------------------------------------------------ */
/* Things that stick out                                               */
/* ------------------------------------------------------------------ */

type Parts = Readonly<Record<string, readonly Piece[]>>;

export const TOPS: Parts = {
  horns: [{ fill: [[-3, 5], [-12, 1], [-20, -10], [-18, -24, 1], [-11, -12], [-3, -4]] }, { fill: [[3, 5], [12, 1], [20, -10], [18, -24, 1], [11, -12], [3, -4]] }],
  cone: [{ fill: [[-8, 6], [-4, -10], [2, -28, 1], [6, -8], [9, 6]] }],
  bunny: [{ line: [[-5, 5], [-9, -14], [-15, -28]], w: 10 }, { line: [[6, 5], [7, -15], [5, -31]], w: 10 }],
  floppy: [{ line: [[-5, 4], [-15, -6], [-25, 1], [-27, 15]], w: 10 }, { line: [[5, 4], [15, -6], [25, 1], [27, 15]], w: 10 }],
  comb: [{ fill: round(-11, -3, 8) }, { fill: round(1, -8, 9) }, { fill: round(13, -3, 8) }],
  sprout: [{ line: [[0, 5], [-1, -8], [2, -17]], w: 5 }, { fill: [[0, -14], [6, -27], [24, -29, 1], [17, -15], [6, -11]] }],
  stalks: [{ line: [[-5, 5], [-7, -10], [-12, -21]], w: 5 }, { fill: round(-13, -24, 7) }, { line: [[5, 5], [7, -9], [12, -18]], w: 5 }, { fill: round(13, -21, 7) }],
  fin: [{ fill: [[-13, 6], [-4, -12], [13, -25, 1], [10, -8], [15, 6]] }],
  quiff: [{ line: [[2, 5], [5, -10], [-2, -21], [-13, -18], [-13, -8], [-6, -8]], w: 5.5 }],
  knob: [{ line: [[0, 6], [0, -4]], w: 8 }, { fill: round(0, -11, 10) }],
  /** Kettle, handbag, bucket. */
  strap: [{ line: [[-17, 6], [-15, -13], [0, -21], [15, -13], [17, 6]], w: 6.5 }],
};

export const FRONTS: Parts = {
  beak: [{ fill: [[-8, 5], [-6, -8], [-5, -20, 1], [4, -8], [9, 5]] }],
  spout: [{ line: [[-4, 7], [-6, -6], [0, -16], [9, -21]], w: 11 }, { line: [[2, -26], [14, -18]], w: 6 }],
  trunk: [{ line: [[2, 5], [2, -10], [-6, -21], [-18, -21], [-25, -13]], w: 9.5 }],
  snout: [{ line: [[0, 5], [0, -9]], w: 19 }, { dark: round(3, -15, 2.4, 1.8) }, { dark: round(-4, -15, 2.4, 1.8) }],
  bill: [{ fill: [[-8, 5], [-9, -8], [-15, -21], [-8, -27], [1, -22], [4, -9], [8, 5]] }],
  needle: [{ line: [[0, 5], [-2, -12], [-7, -33]], w: 5 }],
  ball: [{ fill: round(0, -7, 11) }],
  /** Waving at somebody. */
  arm: [{ line: [[-4, 6], [-7, -8], [2, -20], [16, -24]], w: 7 }, { fill: round(19, -25, 7) }],
};

export const BACKS: Parts = {
  pig: [{ line: [[0, 4], [2, -7], [11, -11], [13, -2], [5, 0], [5, -12], [13, -21]], w: 5.5 }],
  fluke: [{ fill: [[-6, 5], [-5, -8], [-18, -16], [-20, -30, 1], [0, -22], [20, -30, 1], [18, -16], [5, -8], [6, 5]] }],
  spike: [{ fill: [[-9, 6], [-3, -14], [10, -36, 1], [7, -10], [9, 6]] }],
  puff: [{ fill: round(1, -8, 11) }],
  handle: [{ line: [[15, 5], [16, -12], [2, -20], [-12, -14], [-13, 5]], w: 7.5 }],
  wave: [{ line: [[0, 5], [6, -7], [-3, -17], [4, -30]], w: 8 }],
  fan: [{ line: [[2, 4], [-14, -17]], w: 11 }, { line: [[2, 4], [1, -24]], w: 11 }, { line: [[2, 4], [17, -16]], w: 11 }],
  paddle: [{ line: [[0, 5], [0, -10]], w: 8 }, { fill: round(0, -21, 11, 14) }],
  arm: FRONTS.arm,
  /** A cord with a plug on it. */
  plug: [{ line: [[0, 5], [-6, -6], [-14, -11], [-12, -20], [0, -22]], w: 5 }, { fill: [[-2, -29], [8, -29], [9, -15], [-2, -15]] }, { line: [[8, -26], [16, -26]], w: 3 }, { line: [[8, -18], [16, -18]], w: 3 }],
  /** For winding it up. */
  key: [{ line: [[0, 5], [0, -12]], w: 6 }, { fill: round(-9, -18, 9, 8) }, { fill: round(9, -18, 9, 8) }, { dark: round(-9, -18, 2.6) }, { dark: round(9, -18, 2.6) }],
};

type Join = readonly [number, number];
const each = (leg: readonly Piece[]) => (f: Join, b: Join) => [f, b].flatMap(([x, y]) => leg.map((p) => shifted(p, x, y)));

function shifted(p: Piece, dx: number, dy: number): Piece {
  const move = (pts: readonly Pt[]) => pts.map((q): Pt => (q[2] ? [q[0] + dx, q[1] + dy, 1] : [q[0] + dx, q[1] + dy]));
  if ("fill" in p) return { ...p, fill: move(p.fill) };
  if ("line" in p) return { ...p, line: move(p.line) };
  if ("ink" in p) return { ...p, ink: move(p.ink) };
  return { dark: move(p.dark) };
}

/** What it stands on, given where the front leg and the back leg join. */
export const LEGS: Readonly<Record<string, (front: Join, back: Join) => Piece[]>> = {
  stubs: each([{ line: [[1, -5], [1, 5], [-6, 6]], w: 9 }]),
  noodles: each([{ line: [[0, -5], [1, 12], [0, 28], [-9, 29]], w: 5.5 }]),
  webbed: each([{ fill: [[-3, -6], [-5, 4], [-17, 11, 1], [-7, 11], [0, 14, 1], [4, 4], [4, -6]] }]),
  wheels: each([{ fill: round(0, 4, 9), over: true }, { dark: round(0, 4, 2.6) }]),
  /** Four of them, waving about. */
  tentacles: ([fx, fy], [bx, by]) => {
    const [from, to] = [Math.min(fx, bx) - 7, Math.max(fx, bx) + 7];
    return [0, 1, 2, 3].map((i) => {
      const x = from + ((to - from) * i) / 3;
      const y = fy + ((by - fy) * i) / 3;
      return { line: [[x, y - 6], [x - 3, y + 6], [x + 3, y + 14], [x - 1, y + 23]] as Pt[], w: 6 };
    });
  },
  /** A lamp, a wine glass, a trophy. */
  stand: ([fx, fy], [bx, by]) => {
    const [x, y] = [(fx + bx) / 2, Math.max(fy, by)];
    return [{ line: [[x, y - 8], [x, y + 15]], w: 7 }, { line: [[x - 15, y + 19], [x, y + 17], [x + 15, y + 19]], w: 8 }];
  },
  /** A rocking chair, a sled, a boat. */
  rocker: ([fx, fy], [bx, by]) => {
    const [x, y] = [(fx + bx) / 2, Math.max(fy, by)];
    const half = Math.max(24, Math.abs(bx - fx) / 2 + 13);
    return [
      { line: [[fx, fy - 5], [fx, y + 9]], w: 6 },
      { line: [[bx, by - 5], [bx, y + 9]], w: 6 },
      { line: [[x - half, y + 3], [x - half * 0.5, y + 11], [x, y + 13], [x + half * 0.5, y + 11], [x + half, y + 3]], w: 6.5 },
    ];
  },
  /** One leg on the floor, one in the air. */
  kick: ([fx, fy], [bx, by]) => [
    { line: [[fx, fy - 5], [fx + 1, fy + 12], [fx, fy + 27], [fx - 9, fy + 28]], w: 6 },
    { line: [[bx - 2, by - 5], [bx + 9, by + 9], [bx + 24, by + 9], [bx + 29, by - 1]], w: 6 },
  ],
};

export const ARMS: Parts = {
  wing: [{ fill: [[-6, -6], [8, -8], [24, -2, 1], [16, 7], [2, 9], [-8, 4]], over: true }],
};

export const HAT: readonly Piece[] = [{ dark: [[-15, 3, 1], [-15, -2, 1], [-9, -2, 1], [-8, -20, 1], [9, -20, 1], [10, -2, 1], [16, -2, 1], [16, 3, 1]] }];
