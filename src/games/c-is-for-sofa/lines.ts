/**
 * Every sentence the game says that isn't content or a verdict (verdicts.ts),
 * in one place. Safe in the browser.
 */

export const LINES = {
  /** The warm-up: the TV has spelled one itself. */
  warmup: "What does this spell? Take the first letter of each picture.",
  warmupShort: "First letter of each picture.",

  /** Finding each other. */
  pairs: "Go and stand with your partner.",
  pairsAlone: "You are on your own this round. Trust nobody.",
  cameraOn: "Camera on. Let's go",
  cameraOff: "No camera. I'll point",
  cameraOffAlone: "No camera. Give me drawings",
  /** Later rounds, small: a change of mind about the camera. */
  justPoint: "I'll just point",
  cameraAfterAll: "Use my camera after all",
  photosStay: "Photos stay in this game. After two hours nobody can open them.",
  bare: "Not one photo last round. Very modern.",

  /** The hunt. */
  things: "One photo for each letter. Go.",
  thingsHow: "C could be a couch.",
  bodies: "No things this time. You are the letters.",
  bodiesHow: "Hands, arms or whole people.",
  swap: "One poses, one shoots. Swap whenever you like.",
  swapAlone: "You pose and you shoot. Use the flip button.",
  noWriting: "No writing in the picture. That includes the cereal box.",
  box: "No camera, no problem. Pick a drawing for each letter.",
  /** In place of the catch, which makes no sense above a drawing of an ax. */
  drawnOnly: "No camera. Drawings only.",
  lastTen: "Ten seconds.",
  settled: "Everybody is done. Last chance to retake one.",
  developing: "Developing.",

  /** The reading. */
  hands: "Both hands over your mouth.",
  handsHow: "Until the last plate has turned. Yes, both.",
  handsDown: "Hands down. Defend yourselves.",
  handsDownAlone: "Hands down. Defend yourself.",
  lockIn: "Lock it in",
  /** On the button, once the boxes are full and somebody else has locked in. */
  lockInNow: "Lock it in. They are waiting.",
  handsOff: "Pencils down.",

  over: "Tonight's exhibition.",
  overBare: "An empty wall. Do look at the thermostat.",
} as const;

/** Over a team's photos. `makers`: how many people have to keep quiet. */
export const readLine = (makers: number): string => `What does it spell? ${makers === 1 ? "Photographer, hands over your mouth." : "Photographers, hands over your mouths."}`;

/** The button in the partner step once we know about the camera. `partners` are names. */
export const foundLine = (partners: readonly string[]): string => (partners.length === 0 ? "Ready" : partners.length === 1 ? `Found ${partners[0]}` : "Found them both");

/** "an S", "a C". By how the letter sounds. */
export const aLetter = (letter: string): string => `${"AEFHILMNORSX".includes(letter) ? "an" : "a"} ${letter}`;
