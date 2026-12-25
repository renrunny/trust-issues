/** Who pulls which face and holds up what, at any moment of a question. Pure. */

import type { PlayerId } from "@/hub/contract";
import type { Aside, Rule, SideResult } from "./engine";
import type { ArmLook, Look } from "./people";
import type { View } from "./rules";
import { lostOf } from "./show";
import { introNumber, onHands, share, starsOf, type Room, type Spot } from "./stage";

/** The first picture of the night: one finger too many, until too many people help. */
export interface First {
  /** What it should be. */
  number: number;
  /** What everybody holds up before anybody helps. */
  shares: Record<PlayerId, number>;
  helpers: PlayerId[];
}

export const sidesOf = (room: Room): Spot[][] => room.towers.map((_, k) => room.spots.filter((s) => s.side === k)).filter((side) => side.length > 0);

export function firstPicture(room: Room): First {
  const sides = sidesOf(room);
  const number = introNumber(Math.min(...sides.map((s) => s.length)));
  const shares = Object.fromEntries(sides.flatMap((side) => share(number + 1, side.length).map((n, i) => [side[i].id, n])));
  const helpers = sides.flatMap((side, k) => {
    // Whoever can fold a finger without a whole hand going down with it. As far apart as possible, so that everybody sees both.
    const can = side.filter((s) => shares[s.id] > 1 && shares[s.id] !== 6);
    const [a, b] = [can[0] ?? side[0], can.at(-1) ?? side[side.length - 1]];
    // The other team gets it right. That is possible, too.
    return k || a === b ? [a.id] : [a.id, b.id];
  });
  return { number, shares, helpers };
}

/** Where the show is. */
export interface Now {
  view: View;
  room: Room;
  past: (moment: string) => boolean;
  first: First;
  /** The hands went up, the gong has sounded, nobody may look. */
  raised: boolean;
  gonged: boolean;
  blind: boolean;
  /** Two people who are looking at each other just now. */
  glancing: readonly Spot[];
  /** Goes up all the time while somebody is out counting: every time somebody else has a better idea where it is. */
  ideas: number;
  /** Whom the light is on, and what is being said about whom, on each side. */
  lights: readonly (PlayerId | null)[];
  asides: readonly (Aside | null)[];
  /** How many people who moved have been named, on each side. */
  moved: readonly number[];
}

export const DOWN: ArmLook = { pose: "down", n: 0 };
const both = (pose: ArmLook["pose"], n = 0) => ({ l: { pose, n }, r: { pose, n } });
const pointing = (to: -1 | 1) => (to < 0 ? { l: { pose: "point", n: 1 } as ArmLook, r: DOWN } : { l: DOWN, r: { pose: "point", n: 1 } as ArmLook });

/** A number on two raised hands. */
export function showing(n: number, rule: Rule | null): { l: ArmLook; r: ArmLook } {
  const { l, r, ten } = onHands(n, rule);
  return { l: l === null ? DOWN : { pose: "up", n: l }, r: r === null ? DOWN : { pose: "up", n: r, ten } };
}

/** What somebody's fingers show in the count, when `moved` of the changes have been told. */
export function fingersOf(side: SideResult, moved: number, id: PlayerId): number {
  const i = side.changes.findIndex((c) => c.who === id);
  return i >= 0 && i < moved ? side.changes[i].to : (side.first[id] ?? 0);
}

const faceTo = (from: Spot, x: number): -1 | 1 => (x < from.x ? -1 : 1);
/** Delighted. */
const CHEER: Look = { mood: "win", ...both("up", 5), jump: true };

/** Everybody knows exactly where it is, and nobody points off the edge of the TV. */
function guessing(s: Spot, i: number, { ideas, room }: Now, ahead: -1 | 1): Look {
  const mind = Math.floor((ideas + 40 - (i % 4)) / 4) + i;
  const xs = room.spots.map((o) => o.x);
  const ways = [...(s.x > Math.min(...xs) ? [-1 as const] : []), 0 as const, ...(s.x < Math.max(...xs) ? [1 as const] : [])];
  const way = ways[(mind * (ways.length === 3 ? 2 : 1)) % ways.length];
  if (way) return { mood: "point", face: way, ...pointing(way) };
  const finger: ArmLook = { pose: "up", n: 1 };
  return { mood: "happy", face: ahead, ...(mind % 2 ? { l: finger, r: DOWN } : { l: DOWN, r: finger }) };
}

export function lookOf(s: Spot, i: number, now: Now): Look {
  const { view, room, past, first, asides, lights } = now;
  const { phase, question: q, round, run } = view;
  const { id } = s;
  const spotOf = (who: PlayerId | null | undefined) => room.spots.find((x) => x.id === who);
  const toward = (who: PlayerId | null | undefined): -1 | 1 => {
    const other = spotOf(who);
    return other ? faceTo(s, other.x) : i % 2 ? -1 : 1;
  };
  const teams = room.towers.length > 1;
  const tower = faceTo(s, room.towers[s.side].x);
  /** One family looks at its tower. Two teams have their backs to each other. */
  const ahead: -1 | 1 = teams ? (s.side ? 1 : -1) : tower;
  const middle = teams ? faceTo(s, 608) : tower;
  const side = round?.sides[s.side];

  switch (phase) {
    case "intro": {
      const helped = first.helpers.includes(id);
      const hands = showing(past(`fold:${i}`) ? first.shares[id] - Number(helped && past("help")) : 10, null);
      if (past("smash")) {
        if (helped && s.side === 0) return { mood: "shock", face: tower, lean: true, ...hands };
        const [nearest] = first.helpers.filter((x) => spotOf(x)?.side === 0).sort((a, b) => Math.abs(spotOf(a)!.x - s.x) - Math.abs(spotOf(b)!.x - s.x));
        return { mood: "sly", face: toward(nearest), lean: true, ...hands };
      }
      // Two people think they have just saved the evening.
      if (past("help")) return { mood: helped ? "happy" : "think", face: middle, ...hands };
      if (past("over")) {
        const eyes = [0, 1, 2].filter((n) => past(`eyes:${n}`)).length;
        return eyes ? { mood: "sly", face: eyes % 2 ? -1 : 1, lean: true, ...hands } : { mood: "deadpan", face: middle, ...hands };
      }
      return { mood: past("number") ? "think" : "happy", face: middle, ...hands };
    }
    case "ask":
      return { mood: past("question") ? "think" : "idle", face: middle, ...both("back") };
    case "stare":
    case "fuse":
    case "gong": {
      if (!now.raised) {
        // From left to right, the last ones on the third drum.
        const turn = 2 - Math.floor((room.spots.filter((o) => o.x > s.x).length * 3) / room.spots.length);
        const shut = q?.rule === "eyes" && past(`drum:${turn}`);
        return { mood: shut ? "asleep" : "deadpan", face: ahead, ...both("back"), frozen: true };
      }
      const still = { ...both("up"), mitts: true, frozen: true };
      if (now.gonged) return teams && past("turned") ? { mood: "sly", face: s.side ? -1 : 1, lean: true, ...still } : { mood: "shock", face: ahead, ...still };
      if (now.blind) return { mood: "asleep", face: ahead, ...still };
      const other = now.glancing.includes(s) && now.glancing.find((o) => o !== s);
      return other ? { mood: "sly", face: faceTo(s, other.x), lean: true, ...still } : { mood: "deadpan", face: ahead, ...still };
    }
    case "report":
    case "fill":
    case "lock": {
      const missing = lostOf(view);
      const [lost] = missing;
      if (missing.includes(id)) return { mood: "think", face: i % 2 ? -1 : 1, ...both("down") };
      return { mood: lost ? "sly" : view.in.includes(id) ? "happy" : "idle", face: lost ? toward(lost) : ahead, ...both("down") };
    }
    case "tally": {
      if (!run) break;
      if (run.stage !== "doubt") return guessing(s, i, now, ahead);
      const by = run.counted?.by;
      return id === by ? { mood: "shock", ...both("down") } : { mood: "sly", face: toward(by), lean: true, ...both("down") };
    }
  }
  if (!side || (phase === "truth" && round?.truth === null)) return { mood: "deadpan", ...both("down") };
  if (past(`words:${s.side}`)) return afterwards(s, i, side, now, { toward, tower });
  // For a moment everything is fine.
  if (past(`joy:${s.side}`)) return CHEER;

  /* ---- the count ---- */
  const fell = side.asides.findIndex((a) => a.kind === "dropped" && a.who[0] === id);
  const hands = phase !== "count" ? both("down") : side.unknown.includes(id) ? both("shrug", 5) : fell >= 0 && past(`then:${fell}`) ? both("down") : showing(fingersOf(side, now.moved[s.side], id), q?.rule ?? null);
  if (past("react")) return { mood: "shock", face: tower, ...hands };
  if (phase !== "count" || past("total")) return { mood: "think", face: tower, ...hands, frozen: true };
  const aside = asides[s.side];
  if (aside) {
    if (!aside.who.includes(id)) return { mood: "sly", face: toward(aside.who[0]), lean: true, ...hands };
    if (aside.kind === "glued" || aside.kind === "slipped") return { mood: aside.kind === "glued" ? "sad" : "shock", ...both("stuck", 5) };
    return { mood: aside.kind === "dropped" ? "shock" : "think", ...hands };
  }
  const lit = lights[s.side];
  if (lit) return lit === id ? { mood: "shock", ...hands } : { mood: "sly", face: toward(lit), lean: true, ...hands };
  // Nobody moved: then everybody looks at everybody.
  return past("change:0") && !side.changes.length ? { mood: "sly", face: i % 2 ? -1 : 1, lean: true, ...hands } : { mood: "idle", face: ahead, ...hands };
}

/** The picture that goes with the verdict. First everybody turns on somebody, then everybody watches the plates. */
function afterwards(s: Spot, i: number, side: SideResult, { past }: Now, { toward, tower }: { toward: (id: PlayerId | undefined) => -1 | 1; tower: -1 | 1 }): Look {
  const { story } = side;
  const stars = starsOf(story);
  const star = stars.includes(s.id);
  const at = toward(stars.find((id) => id !== s.id));
  const falling = past(`go:${s.side}`) && side.broke > 0;
  const over = past(`shrug:${s.side}`);
  const aghast: Look = { mood: "shock", face: tower, lean: true, ...both("down") };
  // The very last look at the tower, or at where it was.
  if (past("stands")) return CHEER;
  if (past("hush")) return side.after.plates ? aghast : { mood: "deadpan", face: tower, lean: true, ...both("down") };
  switch (story.kind) {
    case "solo":
      return star ? CHEER : { mood: "happy", face: at, ...both("up", 5), jazz: true };
    case "exact":
      return CHEER;
    case "still":
      // Overjoyed. For a moment they notice what the plates are doing.
      return past(`go:${s.side}`) && !past(`done:${s.side}`) ? { mood: "shock", face: tower, lean: true, ...both("up", 5), frozen: true } : CHEER;
    case "until":
    case "had":
    case "worse":
      // The ceiling is very interesting just now.
      if (stars.length ? star : side.changes.some((c) => c.who === s.id)) return { mood: "think", face: i % 2 ? -1 : 1, guilty: true, ...both("down") };
      if (falling && !over) return aghast;
      if (over || !stars.length) return { mood: "sly", face: at, lean: true, ...both("down") };
      return { mood: "point", face: at, lean: true, ...pointing(at) };
    case "both":
      if (falling && !over) return aghast;
      return star ? { mood: "point", face: at, lean: true, ...pointing(at) } : { mood: over ? "sly" : "shock", face: at, ...both("down") };
    case "stared":
      if (falling && !over) return aghast;
      // Whistling at the ceiling. It wasn't them.
      return star ? { mood: "sad", ...both("stuck", 5) } : { mood: "think", face: i % 2 ? -1 : 1, ...both("down") };
    case "off":
    case "close":
      if (!over) return falling ? aghast : { mood: "deadpan", face: tower, lean: true, ...both("down") };
      // Nobody shrugs about that many.
      return Math.abs(side.off ?? 0) >= 5 ? { mood: "sad", face: tower, lean: true, ...both("down") } : { mood: "deadpan", ...both("shrug", 5) };
    default:
      return { mood: "deadpan", ...both("down") };
  }
}
