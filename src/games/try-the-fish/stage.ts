/**
 * What goes where, in the units of <PocketScene> (390 wide, whatever height is
 * left), and when things in a reveal happen. Pure arithmetic.
 *
 * There are two pictures. On the bar lie the props: a menu that fills the
 * guest's phone, and a tray that the waiter holds. And there is the dining
 * room, for everything that all of them watch together: the wall with the
 * hatch, people behind a table with a white cloth, and on it the plates.
 */

import { HOLD_SECONDS, LIFT } from "./engine";

export const WIDE = 390;
export const MIDDLE = WIDE / 2;

/** A phone with less room than this is a small one. */
const SMALL = 560;
export const isSmall = (h: number): boolean => h < SMALL;

/* ------------------------------------------------------------------ */
/* The menu                                                            */
/* ------------------------------------------------------------------ */

interface MenuPlan {
  /** The question. */
  head: number;
  /** Each of the three dishes. */
  row: number;
  /** The line at the bottom. */
  hint: number;
}

export function menuPlan(h: number): MenuPlan {
  const hint = isSmall(h) ? 54 : 62;
  const head = isSmall(h) ? 96 : 116;
  return { head, hint, row: (h - head - hint) / 3 };
}

/** How much of the row the light has filled after so many seconds: slowly at first. */
export const filled = (seconds: number): number => Math.min(1, Math.max(0, seconds / HOLD_SECONDS)) ** 2;

/* ------------------------------------------------------------------ */
/* The dining room                                                     */
/* ------------------------------------------------------------------ */

/** Somebody behind the table: the middle of their feet, and how large they are. Figures are 200 wide at 1. */
export interface Stand {
  x: number;
  y: number;
  k: number;
}

/** The middle of a plate. A plate is 228 wide at 1. */
export interface Place extends Stand {
  /** Whose Fish looks which way: towards them. */
  left: boolean;
}

interface TablePlan {
  /** The words at the top end here, and what it was with the kitchen's line about it here: down to the hatch. */
  caption: number;
  verdict: number;
  /** The far edge of the table. */
  edge: number;
  /** Where the lower part begins: the small menu, and then the row. */
  low: number;
  waiter: Stand;
  guests: Stand[];
  /** For as long as they are the show, and there is nothing below them. */
  plates: Place[];
  /** Where they go to make room for the small menu. */
  aside: Stand[];
}

/** Everybody's feet are under the table, so much of a figure. */
const LEGS = 46;

/** A waiter with one guest or two. */
export function tablePlan(h: number, guests: number): TablePlan {
  const small = isSmall(h);
  const caption = small ? 72 : 86;
  const verdict = small ? 74 : 102;
  const edge = small ? 218 : 274;
  const stand = (x: number, k: number): Stand => ({ x, y: edge + LEGS * k, k });
  if (guests < 2) {
    const low = h - (small ? 126 : 146);
    const k = small ? 0.78 : 0.96;
    const aside = { x: MIDDLE, y: low - (small ? 32 : 38), k: small ? 0.88 : 1.04 };
    return { caption, verdict, edge, low, waiter: stand(72, k), guests: [stand(318, k)], plates: [{ x: MIDDLE, y: h - (small ? 56 : 62), k: aside.k * 1.3, left: false }], aside: [aside] };
  }
  // No room to grow, and no line below them either: they stand low, so that no hat gets as high as the names.
  const low = h - (small ? 84 : 100);
  const k = small ? 0.7 : 0.8;
  const plates = [98, 292].map((x, i): Place => ({ x, y: low - (small ? 26 : 34), k: small ? 0.7 : 0.76, left: i === 0 }));
  return { caption, verdict, edge, low, waiter: stand(MIDDLE, k * 1.04), guests: [stand(58, k), stand(332, k)], plates, aside: plates };
}

/** Plates without the people, for whoever has none: they get as large as they can. */
export function platesPlan(h: number, n: number): { plates: Place[]; caption: number } {
  const caption = isSmall(h) ? 60 : 76;
  const across = n < 3 ? n : 2;
  const rows = Math.ceil(n / across);
  const high = (h - caption - 10) / rows;
  const wide = WIDE / across;
  // A Fish with a hat on is 226 high, and below the plate are two lines.
  const k = Math.min(wide / 262, (high - 42) / 264, 1.15);
  return {
    caption,
    plates: Array.from({ length: n }, (_, i) => {
      const row = Math.floor(i / across);
      const alone = row === rows - 1 && n % across === 1 && across > 1;
      const x = alone ? MIDDLE : wide * ((i % across) + 0.5);
      return { x, y: caption + high * (row + 0.5) + 94 * k - 21, k, left: across > 1 && i % across === 0 && !alone };
    }),
  };
}

/* ------------------------------------------------------------------ */
/* When                                                                */
/* ------------------------------------------------------------------ */

/** The smaller moments between those of LIFT, in seconds. */
export const SHOT = {
  /** A plate that nobody ordered comes through the hatch by itself. */
  push: 0.05,
  pushed: 0.75,
  /** The lid trembles twice. */
  shake2: LIFT.shake + 0.55,
  /** It holds its breath. */
  hush: 1.32,
  /** The old fish: something moves in there, the top comes up, and it is dark underneath. */
  gap: LIFT.fate + 0.1,
  gapped: LIFT.fate + 0.22,
  /** One eyelid. It is heavy. */
  eye: LIFT.fate + 0.28,
  open: LIFT.fate + 0.68,
  /** And then he looks at whoever ordered him. For a moment that is all there is. */
  look: LIFT.fate + 0.74,
  looked: LIFT.fate + 0.82,
  /** He sits up, because now he is awake anyway. */
  rise: LIFT.fate + 1.45,
  risen: LIFT.fate + 1.8,
  /** Once, slowly. */
  blink: LIFT.fate + 2.35,
  blinked: LIFT.fate + 2.8,
  /** The plate has made room for what else there is to say. */
  aside: LIFT.others + 0.34,
  sigh: LIFT.others + 0.5,
  sighed: LIFT.others + 1.4,
  /** The chef's best: the light swings over. */
  beam: LIFT.fate + 0.05,
  beamed: LIFT.fate + 0.35,
  flag: LIFT.fate + 0.3,
} as const;

/** When people see it, and when it is stamped. Nobody says a word before the picture is complete, and the old fish takes his time. */
export const TOLD = {
  old: { react: LIFT.fate + 1.15, words: LIFT.fate + 1.9 },
  other: { react: LIFT.fate + 0.56, words: LIFT.fate + 0.92 },
} as const;
