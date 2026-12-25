/** The show, moment by moment: what is heard, what is said and who pulls which face hangs on these names. Pure. */

import type { PlayerId } from "@/hub/contract";
import { askTimes, countOf, countTimes, INTRO, LEAD, stareTimes, truthTimes, type CountTimes, type Round, type TruthTimes } from "./engine";
import { signOf } from "./lines";
import type { View } from "./rules";

export interface Moment {
  at: number;
  /** "opening", "change:1", "smash:0:2" (side 0, its third plate). */
  name: string;
}

/** A plate leaves the tower this long before it lands, so that it breaks on the beat. */
export const FALL = 0.44;
/** A patched one comes up from under the table and settles on the beat. */
export const CLIMB = 0.5;
/** The arm of the closer team is on its way before the first plate moves. */
export const REACH = 0.3;
/** Two numbers that are the same number slide into each other this long. */
const FLY = 0.22;
/** In the first picture people pop up one after the other. The hub shows the box until about now. */
const POP = { from: 1.75, step: 0.16 } as const;
/** The fingers of the first picture fold down one person at a time. */
const FOLD = 0.24;
/** Under the big number: ours. */
const SUM = 1.5;
/** One too many, and all eyes go left, right, left. */
const EYES = { from: 0.15, step: 0.5, n: 3 } as const;
/** How long "Hands up" stands there. */
const SHOUT = 0.8;
/** On the first question the TV says once more what may happen now. */
const TEACH = 3.5;
/** After the last question everybody looks at the tower and nobody breathes, this long. */
const HUSH = 1.8;
/** On the "eyes" question, seconds after HANDS UP: in, look at the room, eat, out. Gone half a second before the bell. */
export const FLAMINGO = { from: 0.35, in: 1.25, bite: 1.9, chew: 2.3, out: 2.55, to: 3.4 } as const;

export const signFor = (view: View) => (view.question ? signOf(view.question, view.q, view.sides.length > 1) : null);

/** One family, one tower, and no more questions: then everybody takes a last look at it. */
export const lastLook = ({ q, of, sides }: View): boolean => q === of && sides.length === 1;

/** Nobody has said a number for them, and now the others are asked. Before that it's everybody's turn, so the TV points at nobody. */
export const lostOf = ({ phase, missing }: View): PlayerId[] => (phase === "report" ? [] : missing);

function truthMoments(t: TruthTimes, round: Round): Moment[] {
  const list: Moment[] = [];
  const add = (at: number, name: string) => list.push({ at, name });
  add(t.truth, "truth");
  // First the number, then the faces.
  add(t.truth + 0.25, "react");
  t.sides.forEach(({ turn, meet, words, plates, done }, side) => {
    const { mended } = round.sides[side];
    add(turn, `turn:${side}`);
    if (meet !== null) {
      add(meet - FLY, `fly:${side}`);
      add(meet, `meet:${side}`);
      add(meet + 0.25, `joy:${side}`);
    }
    add(words, `words:${side}`);
    // Until here the light stays on whoever it was.
    add(plates.length ? plates[0] - (mended ? CLIMB : FALL) : done, `go:${side}`);
    plates.forEach((at, i) => {
      add(at - (mended ? CLIMB : FALL), `${mended ? "climb" : "slip"}:${side}:${i}`);
      add(at, `${mended ? "mend" : "smash"}:${side}:${i}`);
    });
    add(done + 0.2, `done:${side}`);
    add(done + 0.3, `shrug:${side}`);
  });
  if (t.closer !== null) add(t.closer, "closer");
  t.take.forEach((at, i) => add(at, `take:${i}`));
  add(t.tail, "tail");
  return list;
}

/** The times of the count, for everybody who plays along with it. */
export const timesOf = ({ phase, round, question: q, q: n }: View): CountTimes | null => (phase === "count" && round && q ? countTimes(round, countOf(q.kind, q.rule, n)) : null);

/** Everything that happens in the step that is on, in order. Steps without a timeline have none. */
export function momentsOf(view: View): Moment[] {
  const { phase, question: q, round, sides } = view;
  const people = sides.reduce((n, s) => n + s.ids.length, 0);
  const list: Moment[] = [];
  const add = (at: number, name: string) => list.push({ at, name });

  if (phase === "intro") {
    add(INTRO.title, "title");
    const step = Math.min(POP.step, 1.3 / Math.max(1, people));
    for (let i = 0; i < people; i++) add(POP.from + i * step, `pop:${i}`);
    add(INTRO.hands, "hands");
    add(INTRO.number, "number");
    for (let i = 0; i < people; i++) add(INTRO.number + 0.25 + i * Math.min(FOLD, 1.4 / Math.max(1, people)), `fold:${i}`);
    add(INTRO.number + SUM, "sum");
    add(INTRO.over, "over");
    for (let i = 0; i < EYES.n; i++) add(INTRO.over + EYES.from + i * EYES.step, `eyes:${i}`);
    add(INTRO.help, "help");
    add(INTRO.plates - 0.1 - FALL, "slip");
    add(INTRO.plates - 0.1, "smash");
    add(INTRO.plates, "plates");
  } else if (phase === "ask" && q) {
    const t = askTimes(view.q, signFor(view) !== null);
    if (t.sign !== null) add(t.sign, "sign");
    add(t.question, "question");
  } else if (phase === "stare" && q) {
    const t = stareTimes({ rule: q.rule, secret: q.secret, teams: sides.length > 1 });
    t.drums.forEach((at, i) => add(at, `drum:${i}`));
    add(t.up, "up");
    add(t.up + SHOUT, "quiet");
    if (view.q === 1) add(t.up + SHOUT + TEACH, "taught");
    if (t.look !== null) {
      add(t.up + FLAMINGO.chew, "bitten");
      add(t.look, "look");
      add(t.look + 1.4, "looked");
    }
    if (t.gong !== null) {
      add(t.gong - 4, "late");
      add(t.gong - 3, "sweat");
      add(t.gong, "gong");
      add(t.gong + 0.9, "turned");
    }
  } else if (phase === "gong") {
    // The gong itself hangs on no moment: this screen may hear of it late, and it has to sound all the same.
    add(0.9, "turned");
  } else if (phase === "count" && round) {
    const t = timesOf(view)!;
    t.people.forEach((at, i) => add(at, `person:${i}`));
    add(t.opening, "opening");
    t.changes.forEach((at, i) => {
      add(at - LEAD, `light:${i}`);
      add(at, `change:${i}`);
    });
    t.asides.forEach((at, i) => {
      add(at - LEAD, `lamp:${i}`);
      add(at, `aside:${i}`);
      add(at + 0.75, `then:${i}`);
    });
    add(t.total, "total");
    if (t.truth) list.push(...truthMoments(t.truth, round));
    if (t.truth && lastLook(view)) {
      add(t.truth.tail, "hush");
      if (round.sides[0].after.plates) add(t.truth.tail + HUSH, "stands");
    }
  } else if (phase === "truth" && round && round.truth !== null) {
    list.push(...truthMoments(truthTimes(round), round));
  }
  return list.sort((a, b) => a.at - b.at);
}
