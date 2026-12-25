/** What a bark was worth, to whom, and what Kevin did. Pure. */

import type { PlayerId } from "@/hub/contract";
import type { Did, Mood } from "./content";
import { fromGate, KEVIN_OWN, KEVIN_WORTH, onStraw, SHEEP, type Field, type Landmark, type Spot } from "./field";
import { bark, reach, RUN_SECONDS, walkHome, type Bark } from "./flock";

export const FIELDS_A_GAME = 3;
export const BARKS = 4;
/** The last field counts double, the last bark included. */
export const timesOf = (field: number): 1 | 2 => (field >= FIELDS_A_GAME ? 2 : 1);
/** The very last bark is about Kevin alone. */
export const isLast = (field: number, bark: number): boolean => field === FIELDS_A_GAME && bark === BARKS;
/** The bark after which a field is counted. In the last field Kevin's own bark comes after that. */
export const barksIn = (field: number): number => (field === FIELDS_A_GAME ? BARKS - 1 : BARKS);
/** What the family gets for a sheep. Who went through the wedding tent counts double, Kevin too. */
export const worth = (sheep: number, kevin: number, dressed: readonly number[], him = KEVIN_WORTH): number => (sheep === kevin ? him : 1) * (dressed.includes(sheep) ? 2 : 1);
/** Everybody in three times, at the wedding all of them through the tent, and Kevin once more: 30 + 60 + 60 + 20. */
export const PERFECT = (SHEEP + KEVIN_WORTH) * (FIELDS_A_GAME + 2) + KEVIN_WORTH * 2;

/**
 * The show after "ears up", in seconds from its start. The TV plays by these
 * numbers and the rules set their timer by them. All phones bark at `woof`.
 * `runs` is how long there is something to see (pace.ts), and nobody has to
 * look at a field in which everybody has stopped.
 */
export const showTimes = (runs: number = RUN_SECONDS) => ({
  /** All the dogs pop up where they really are, and nobody moves. The first laugh. */
  dogs: 0.1,
  /** WOOF. Second 0 of the path. */
  woof: 1,
  /** Everybody has stopped: every sheep takes the color of the dog that moved it. */
  names: 1 + runs + 0.1,
  /** What Kevin did, in words, and the points. */
  line: 1 + runs + 0.7,
  end: 1 + runs + 3.2,
});

/**
 * The end of the first two fields: the camera goes to the pen, it is counted,
 * and the family gets it. Then Kevin turns round and says nothing for a while.
 */
export const TALLY = { count: 0.7, family: 1.4, kevin: 2.3, line: 3.2, end: 5.8 } as const;
/** The last field is counted before Kevin's own bark. No verdict yet: it isn't over. */
export const COUNT = { count: 0.5, family: 1.4, end: 2.6 } as const;
/** After the last bark there is nothing left but him. */
export const VERDICT = { kevin: 0, line: 1, end: 3.8 } as const;

/** What one dog did with one bark. */
export interface Deed {
  /** Sheep that ran because of this dog. If Kevin came to it: him and his friends too. Two dogs side by side have both moved them. */
  moved: number;
  /** Of those, how many ended clearly nearer to the gate, or went in. */
  closer: number;
  /** Of those, how many ended clearly farther from it. */
  wrong: number;
  /** Sheep that went in on this bark and that it has helped along, now or earlier in this field. Without Kevin. */
  helped: number;
  /** Kevin went in, and it helped with that. */
  kevin: boolean;
  /** Kevin went in, whoever it was that helped. */
  kevinIn: boolean;
  /** Kevin ran to this dog. Its owner knows, even when nobody else can tell which one was Kevin. */
  called: boolean;
  /** And he got there, instead of stopping halfway out of breath. */
  met: boolean;
  /** Sheep around this dog ran from somebody closer to them, more than it moved itself. This is who most of them ran from. */
  louder: PlayerId | null;
  /** What it has brought in by itself: the number behind its name. */
  own: number;
  /** What the dog's owner gets: everybody's share plus their own. */
  points: number;
}

export interface Outcome {
  path: number[][];
  end: Spot[];
  penned: number[];
  /** Went in on this bark, with the second at which they passed the gate. */
  inAt: Bark["inAt"];
  /** Went through the marquee on this bark. */
  dressed: number[];
  /** The dog Kevin ran to. On the last bark the last one he got to. */
  caller: PlayerId | null;
  /** Last bark only: the dogs he visited on his way, with the second at which he got there. */
  visits: { id: PlayerId; t: number }[];
  /** Before.helpers with this bark added. */
  helpers: PlayerId[][];
  /** Who moved each sheep on this bark. If several did, the closest one: the sheep takes one color. */
  by: (PlayerId | null)[];
  deeds: Record<PlayerId, Deed>;
  /** Kevin ran to `caller` and got there. */
  met: boolean;
  /** For the family: sheep that went in, Kevin ten, twice that if they went through the tent, times two in the last field. */
  family: number;
  did: Did;
  /** What to put into the line. */
  who: PlayerId | null;
  n: number;
  thing: Landmark | null;
}

export interface Before {
  field: Field;
  sheep: readonly Spot[];
  penned: readonly number[];
  kevin: number;
  dressed: readonly number[];
  /** For each sheep, the dogs that have brought it closer to the gate in this field. */
  helpers: readonly (readonly PlayerId[])[];
  dogs: Readonly<Record<PlayerId, Spot>>;
  /** How many dogs the family has, awake or not. */
  pack: number;
  times: 1 | 2;
}

/** Dogs this close to each other are "in one spot", and it takes this many of them to be worth a line. */
const CROWD = 140;
const crowdOf = (dogs: number) => (dogs <= 2 ? 2 : dogs <= 5 ? 3 : dogs <= 7 ? 4 : 5);
/** Kevin has said no when he ends up this much further from the gate, or half of that if he was nearly in. */
const TURNED = 200;
const NEARLY = 450;
/** A sheep that ends this much further from the gate has been sent the wrong way. */
const WRONG_WAY = 90;
/** A dog has helped a sheep along if its bark brought the sheep this much closer. And as much the other way is the wrong way. */
const HELP = 60;
/** Less than this, and Kevin is about where he was. */
const NOWHERE = 80;
/** This near to a dog, he is with it. */
const CLOSE_BY = 130;
/** The fullest spot is at something if it is no further from its edge than this. */
const AT_THING = 160;

const far = (a: Spot, b: Spot) => Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]));
/** In the order of their names, so that the same dogs give the same answer whoever placed theirs first. */
const inOrder = (dogs: Before["dogs"]) => Object.keys(dogs).sort();
const asDogs = (b: Before, ids: PlayerId[]) => ids.map((id) => ({ x: b.dogs[id][0], y: b.dogs[id][1] }));

export function outcome(b: Before): Outcome {
  const ids = inOrder(b.dogs);
  const run = bark(b.field, b.sheep, b.penned, b.kevin, asDogs(b, ids), b.pack);
  const by = run.by.map((k) => (k === null ? null : ids[k]));
  const pushers = run.pushers.map((all) => all.map((k) => ids[k]));
  const inNow = run.inAt.map((e) => e.sheep);
  const kevinIn = inNow.includes(b.kevin);
  const sheepIn = inNow.length - (kevinIn ? 1 : 0);
  const dressed = [...b.dressed, ...run.dressed];
  const sum = (sheep: readonly number[], him: number) => sheep.reduce((n, i) => n + worth(i, b.kevin, dressed, him), 0) * b.times;
  const family = sum(inNow, KEVIN_WORTH);

  const gate = (at: Spot) => fromGate(b.field, at);
  /** How much nearer to the gate each one got. */
  const gained = b.sheep.map((at, i) => (inNow.includes(i) ? Infinity : gate(at) - gate(run.end[i])));
  const helpers = b.helpers.map((list, i) => (gained[i] >= HELP ? [...new Set([...list, ...pushers[i]])] : [...list]));
  const caller = run.caller === null ? null : ids[run.caller];
  const met = caller !== null && (kevinIn || far(run.end[b.kevin], b.dogs[caller]) < CLOSE_BY);
  const deeds: Record<PlayerId, Deed> = {};
  for (const id of ids) {
    const mine = inNow.filter((i) => helpers[i].includes(id));
    const kevin = mine.includes(b.kevin);
    const mover = pushers.flatMap((all, i) => (all.includes(id) ? [i] : []));
    // Sheep in earshot that ran from somebody else. Not those that went with Kevin.
    const lost: Record<PlayerId, number> = {};
    b.sheep.forEach((at, i) => {
      const other = by[i];
      if (other && i !== b.kevin && !run.fans.includes(i) && !mover.includes(i) && far(at, b.dogs[id]) < reach(b.pack)) lost[other] = (lost[other] ?? 0) + 1;
    });
    const thieves = Object.entries(lost).sort((p, q) => q[1] - p[1] || (p[0] < q[0] ? -1 : 1));
    const own = sum(mine, KEVIN_OWN);
    deeds[id] = {
      moved: mover.length,
      closer: mover.filter((i) => gained[i] >= HELP).length,
      wrong: mover.filter((i) => gained[i] <= -HELP).length,
      helped: mine.length - (kevin ? 1 : 0),
      kevin,
      kevinIn,
      called: caller === id,
      met: caller === id && met,
      louder: thieves.reduce((n, [, k]) => n + k, 0) > mover.length ? thieves[0][0] : null,
      own,
      points: family + own,
    };
  }

  const { path, end, penned, inAt } = run;
  return { path, end, penned, inAt, dressed: run.dressed, caller, met, visits: [], by, helpers, deeds, family, ...whatKevinDid(b, ids, run, by, sheepIn, kevinIn) };
}

/**
 * What a dog gets for being number k of m in the row that brought Kevin home,
 * on top of everybody's share. The later he meets you, the more: so everybody
 * would like to be the one in the pen, and somebody has to stand out there.
 */
export const thanks = (k: number, m: number): number => (m < 2 ? 25 : 10 + Math.round((15 * (k - 1)) / (m - 1)));

/** The last bark: only Kevin moves, from dog to dog. Everybody he said hello to on the way home helped. */
export function lastOutcome(b: Before): Outcome {
  const ids = inOrder(b.dogs);
  const { path, end, visits, home } = walkHome(b.field, b.sheep, b.kevin, asDogs(b, ids), b.pack);
  const met = visits.map((v) => ({ id: ids[v.dog], t: v.t }));
  const isHome = home !== null;
  const caller = met[met.length - 1]?.id ?? null;
  const family = isHome ? KEVIN_WORTH * b.times : 0;
  const deeds = Object.fromEntries(
    ids.map((id): [PlayerId, Deed] => {
      const k = met.findIndex((v) => v.id === id) + 1;
      const called = k > 0;
      const kevin = isHome && called;
      const own = kevin ? thanks(k, met.length) : 0;
      return [id, { moved: called ? 1 : 0, closer: 0, wrong: 0, helped: 0, kevin, kevinIn: isHome, called, met: called, louder: null, own, points: family + own }];
    }),
  );
  return {
    path,
    end,
    penned: isHome ? [...b.penned, b.kevin] : [...b.penned],
    inAt: isHome ? [{ sheep: b.kevin, t: home }] : [],
    dressed: [],
    caller,
    met: caller !== null,
    visits: met,
    helpers: b.helpers.map((list) => [...list]),
    by: b.sheep.map((_, i) => (i === b.kevin ? caller : null)),
    deeds,
    family,
    did: !ids.length ? "asleep" : isHome ? "lastIn" : met.length ? "lastNo" : "lastDeaf",
    who: caller,
    n: met.length,
    thing: null,
  };
}

/** One bark, one line, and it is always about Kevin: what he did, or what he makes of what the others did. */
function whatKevinDid(b: Before, ids: PlayerId[], run: Bark, by: (PlayerId | null)[], sheepIn: number, kevinIn: boolean): Pick<Outcome, "did" | "who" | "n" | "thing"> {
  const say = (did: Did, who: PlayerId | null = null, n = 0, thing: Landmark | null = null) => ({ did, who, n, thing });
  if (!ids.length) return say("asleep");
  if (run.penned.length === b.sheep.length) return say("clear");
  const caller = run.caller === null ? null : ids[run.caller];
  if (kevinIn) return say("in", caller);
  const gate = (at: Spot) => fromGate(b.field, at);
  const start = gate(b.sheep[b.kevin]);
  const away = gate(run.end[b.kevin]) - start;
  if (caller && away >= (start <= NEARLY ? TURNED / 2 : TURNED)) return say("no", caller);
  if (caller && run.dressed.includes(b.kevin) && !b.dressed.includes(b.kevin)) return say("guest", caller);
  // All that way, and then he stops in front of the gate: nobody on the couch is looking at the dogs.
  const nearlyIn = !!caller && away <= -NOWHERE && onStraw(b.field, run.end[b.kevin][0], run.end[b.kevin][1]);

  // The fullest spot: the dog with the most others around it.
  const spots = ids.map((id) => b.dogs[id]);
  const crowds = spots.map((s) => spots.filter((o) => far(s, o) <= CROWD).length);
  const most = Math.max(...crowds);
  if (most >= crowdOf(b.pack) && !nearlyIn) {
    const spot = spots[crowds.indexOf(most)];
    const near = b.field.things.map((t) => ({ kind: t.kind, d: far(spot, [t.x, t.y]) - t.r })).sort((p, q) => p.d - q.d)[0];
    return near && near.d <= AT_THING ? say("crowdAt", null, most, near.kind) : say("crowd", null, most);
  }

  // Who sent sheep the wrong way? Not those who went with Kevin: that was Kevin.
  const wrong = (id: PlayerId) => run.end.filter((end, i) => by[i] === id && i !== b.kevin && !run.fans.includes(i) && !run.penned.includes(i) && gate(end) - gate(b.sheep[i]) >= WRONG_WAY).length;
  const worst = ids.map((id) => ({ id, n: wrong(id) })).sort((p, q) => q.n - p.n)[0];
  if (worst.n >= 3 && worst.n > sheepIn && !nearlyIn) return say("escape", worst.id, worst.n);
  const dressed = run.dressed.filter((i) => !b.dressed.includes(i)).length;
  if (dressed >= 2) return say("wedding", null, dressed);

  if (!caller) return sheepIn ? say("homeSome", null, sheepIn) : say("homeNone");
  if (sheepIn >= 5) return say("big", null, sheepIn);
  return say(away <= -NOWHERE ? "closer" : away >= NOWHERE ? "farther" : "beside", caller);
}

/** Kevin's verdict on a field. On the last one: is he home for the night? */
export function moodOf(field: number, sheep: number, kevin: boolean): Mood {
  if (field === FIELDS_A_GAME) return kevin ? "nightIn" : "nightOut";
  return sheep >= 12 ? (kevin ? "inMany" : "outMany") : kevin ? "inFew" : "outFew";
}

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const inWords = (n: number): string => WORDS[n] ?? String(n);

/** Puts the names and numbers into a line. */
export function fill(text: string, what: { dog?: string; n?: number; thing?: string }): string {
  const n = inWords(what.n ?? 0);
  return text
    .replaceAll("{dog}", what.dog ?? "Somebody")
    .replaceAll("{n}", n)
    .replaceAll("{N}", n[0].toUpperCase() + n.slice(1))
    .replaceAll("{thing}", what.thing ?? "bush");
}

/** "47 sheep and Kevin twice", the way the family will quote it. He can come home four times a game. */
export function haul(sheep: number, kevins: number): string {
  const s = sheep === 0 ? "No sheep" : sheep === 1 ? "One sheep" : `${sheep} sheep`;
  if (!kevins) return `${s}, no Kevin`;
  const k = `Kevin${["", "", " twice", " 3 times", " every time"][kevins] ?? ""}`;
  return sheep === 0 ? `Just ${k}` : `${s} and ${k}`;
}
