/**
 * What is on this phone at one instant. Pure: from what has happened and the
 * clock, so that a phone that is opened in the middle shows the same picture
 * as all the others, and so that the tests can look at it.
 *
 * Every scene answers with a Shot, and draw.ts puts that on the glass.
 */

import { easeOut, ramp } from "@/party/time";
import { clamp } from "@/party/rules";
import { LEGS, mixLegs, type Head, type Leg, type Pair } from "./dog";
import { alongRow, ASLEEP_SHOW, away, doneAt, GO, HOME_LATE, HOME_SHOW, LEGS_AT, meets, momentOf, REST_SHOW, restReady, SAT_LATE, SAT_SHOW, settledAt, slideAt, slideOf, SNIFF, WINDOW, type Event, type Plan, type Press, type Walked } from "./engine";
import type { Feet, Hands, Look } from "./people";
import { actOf, bend, climb, goneIn, hairAt, HALT, LIES, NEWS_AFTER, rippleAt, sighAt, sleepAct, STANDS, TANGLE, thrown, TOP, walking, waveAt, type Act, type Ripple } from "./stage";

/** Somebody on his back. `y` is what they sit on, over his ground; `at` is where, in phones from the head end. */
export interface Rider {
  at: number;
  y: number;
  turn: number;
  look: Look;
  hands: Hands;
  feet: Feet;
  snores: boolean;
  /** 1: all the way down, with their chin on his back. */
  low: number;
  /** Behind his back up to the eyes, with nothing in front of it. */
  hides: boolean;
}
export interface Shot {
  /** Which piece of the dog this phone shows: from here to one more. */
  from: number;
  back: (g: number) => number;
  pairs: Pair[];
  head: Head | null;
  tail: { wag: number; up: number } | null;
  hair?: (g: number) => number;
  /** By place. Whoever isn't in it isn't on this phone. */
  riders: Partial<Record<number, Rider>>;
}

/** On the last phone there is a tail to make room for. */
const seatAt = (place: number, n: number): number => place + LEGS_AT - (place === n - 1 ? 0.075 : 0);
const TURN = 2 * Math.PI;
const smooth = (k: number): number => k * k * (3 - 2 * k);
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const seat = (back: number): number => back + TOP;

/** He breathes, also when nobody looks. */
const breath = (g: number, t: number): number => 1.6 * Math.sin(TURN * (t / 3.6 - g * 0.16));

/* ------------------------------------------------------------------ */
/* His two ends                                                        */
/* ------------------------------------------------------------------ */

/** What his face does when nothing has happened: he is on his way home, and it shows. */
const PROUD: Head = { x: 128, y: 0, tilt: 6, face: 1, jaw: 0, lid: 0.34, look: [-0.5, 0], ear: 0, smile: 1 };
const ASLEEP: Partial<Head> = { x: 126, tilt: -2, lid: 1, look: [0, 0], smile: 0.6, ear: 0 };
/** How high his skull is over the ground when he stands, and when he lies with his chin on it. */
const HIGH = 186;
const FLOOR = 42;

const headOf = (part: Partial<Head>): Head => ({ ...PROUD, ...part });
/** Where his skull is, by how high his back is behind it. */
const skull = (back: number): number => mix(FLOOR, HIGH, clamp((back - LIES) / (STANDS - LIES), 0, 1.2));
/** Turning round goes through all the angles in between, and the ear comes after. */
const turned = (k: number): Pick<Head, "face" | "ear"> => ({ face: Math.cos(Math.PI * smooth(k)), ear: 26 * Math.sin(Math.PI * k) });

/* ------------------------------------------------------------------ */
/* Walking                                                             */
/* ------------------------------------------------------------------ */

/** What this phone knows about the walk. */
export interface Walk {
  plan: Plan;
  place: number;
  presses: readonly Press[];
  it: Walked;
  /** The next thing or the one that is just passing, and whether these legs have dealt with it. */
  next: Next | null;
  /** My own last trip: when everybody on this phone can see it. */
  hit: { at: number; k: number } | null;
  /** What has happened elsewhere, for everybody at the same time. */
  news: readonly News[];
  /** I am not awake enough to have done it myself. */
  asleep: boolean;
  /** He was lying until he set off. */
  slept: boolean;
  calm: boolean;
  /** I see things as they are. */
  sees: boolean;
  /** So far a rider can fly before their head is in the roof, in points. */
  air: number;
  /** The last pair of legs whose owner is still here. Whoever looks where the cat is looks no further than that. */
  last: number;
  /** What is left of the walk when the next scene has begun. */
  after?: After;
}
export interface After {
  /** When it began, in seconds of the walk and the same on all phones. From here on he goes no further. */
  at: number;
  /** When its own first picture takes over. By then he looks ahead again. */
  until: number;
  /** Nobody has woken her just now, so he and everybody on him can breathe out. Or the last one has, and that is news. Or he has no treats left, and nobody points at anybody. */
  mood: "glad" | "fright" | "sat";
  /** She has only just been woken. */
  late: boolean;
}
interface Next {
  k: number;
  at: number;
  kind: Plan["things"][number]["kind"];
  /** Since when it is certain that it will pass, or null. */
  over: number | null;
}
/** Somebody has tripped, and it has got round. */
export interface News extends Ripple {
  place: number;
}
type Trip = Extract<Event, { type: "trip" }>;
/** `when` everybody gets to know it. */
export const newsOf = (plan: Plan, legs: readonly string[], events: readonly Event[], when: (e: Trip) => number): News[] =>
  events.flatMap((e) => {
    if (e.type !== "trip") return [];
    const place = legs.indexOf(e.who);
    return place < 0 ? [] : [{ at: when(e), g: place + LEGS_AT, place, kind: plan.things[e.k].kind === "cat" ? ("fright" as const) : ("trip" as const) }];
  });

/** Which second of the walk it is on the ground, if everything there comes to a stop softly from `halt` on. */
function braked(t: number, halt: number): number {
  const x = clamp(t - halt, 0, HALT);
  return Math.min(t, halt) + x - (x * x) / (2 * HALT);
}
/** The last pair of legs stops with her still in the picture: nobody has her after them. */
const stopAt = (plan: Plan, place: number): number => doneAt(plan, place) + (place === plan.n - 1 ? -0.05 : 0.2);
/** How far he has walked, in phones, at these legs. After the cat they come to a stop. */
export const miles = (plan: Plan, place: number, t: number, halt = Infinity): number => (Math.max(GO, braked(t, Math.min(halt, stopAt(plan, place)))) - GO) / plan.step;
/** Which second it is for what comes his way. It goes on to the next phone without him. */
export const thingsAt = (plan: Plan, place: number, t: number, halt = Infinity): number => braked(t, place === plan.n - 1 ? Math.min(halt, stopAt(plan, place)) : halt);
/** When she screams, if these legs have woken her. */
const screamAt = (plan: Plan, place: number): number => momentOf(plan, plan.things[plan.things.length - 1], place) + NEWS_AFTER;
/** From here on he stands, with nothing more to do. */
const haltedAt = (plan: Plan, place: number): number => doneAt(plan, place) + 0.95;

/** So long it takes to get up, from the head to the tail. */
const UP = 0.5;
const upAt = (g: number, n: number, t: number, from: number, to: number): number => {
  const mine = mix(from, to - UP, clamp(g / n, 0, 1));
  return smooth(ramp(t, mine, mine + UP));
};

/** What goes on in him all the time. When the next scene has begun he falls in with its clock. */
function always(w: Pick<Walk, "after">, t: number, f: (t: number) => number): number {
  const { after } = w;
  return after ? mix(f(t), f(t - after.at), ramp(t, after.at, after.at + 0.4)) : f(t);
}

/** The height of his back without anybody's own thumb: the same for everybody who asks about the same place. */
function commonBack(w: Pick<Walk, "plan" | "news" | "calm" | "slept" | "after">, g: number, t: number): number {
  const { plan, after } = w;
  const up = w.slept ? upAt(g, plan.n, t, 0.1, 1.3) : 1;
  const base = mix(LIES, STANDS, up);
  if (w.calm) return base;
  const walks = walking(plan, g, t, GO, after?.at);
  const still = up * (1 - walks) * always(w, t, (x) => breath(g, x));
  const scene = after?.mood === "glad" ? sighAt(g, plan.n, t - after.at) : after?.mood === "sat" ? kneesAt(g, t - after.at, after.late) : 0;
  return base + walks * waveAt(g, t, plan.step) + still + rippleAt(w.news, g, plan.n, t) + scene;
}

function legsOf(w: Walk, act: Act, t: number, low: number): { near: Leg; far: Leg; bow?: boolean } {
  const { plan, place, calm } = w;
  const walks = walking(plan, place + LEGS_AT, t, GO, w.after?.at);
  const turn = (4 * Math.max(0, t - GO)) / plan.step;
  let legs = walks > 0.02 ? mixLegs(LEGS.stand(), w.asleep ? LEGS.tiptoe(turn / 2) : LEGS.walk(turn, calm ? 12 : 17), walks) : LEGS.stand();
  // With a paw on the cat he doesn't move at all.
  const since = w.hit && plan.things[w.hit.k].kind !== "cat" ? t - w.hit.at : Infinity;
  if (since >= 0 && since < TANGLE) legs = mixLegs(LEGS.tangle(calm ? 0 : Math.sin(since * 34) * (1 - since / TANGLE)), legs, ramp(since, TANGLE - 0.2, TANGLE));
  else if (w.it.knot > t && !act.hop && !act.flat) return { ...LEGS.stand(), bow: true };
  if (act.hop) legs = mixLegs(legs, LEGS.fold(low), act.hop);
  if (act.flat) legs = mixLegs(legs, LEGS.splay(), act.flat);
  return legs;
}

/** What my legs do: by my thumb, or in my sleep. */
function actAt(w: Walk, t: number): Act {
  if (w.asleep) return sleepAct(w.plan, w.place, t);
  // He never comes down on something that he has cleared.
  const under = w.next?.kind !== "high" && w.next?.over != null ? w.next.at + 0.2 : 0;
  return actOf(w.presses, t, under);
}

export function walkShot(w: Walk, t: number): Shot {
  const { plan, place, calm } = w;
  const { n } = plan;
  const act = actAt(w, t);
  const ends = { head: place === 0, tail: place === n - 1 };
  const back = (g: number) => commonBack(w, g, t) + (g >= place && g <= place + 1 ? bend(g - place, act, ends) : 0);
  const g = place + LEGS_AT;
  const low = back(g);
  return {
    from: place,
    back,
    pairs: [{ g, ...legsOf(w, act, t, low) }],
    head: ends.head ? walkingHead(w, act, back(0.36), t) : null,
    tail: ends.tail ? walkingTail(w, act, t) : null,
    hair: calm || !w.news.some((x) => x.kind === "fright" && t > x.at && t < x.at + 4) ? undefined : (x) => hairAt(w.news, x, n, t),
    riders: { [place]: walkingRider(w, act, low, t) },
  };
}

function walkingHead(w: Walk, act: Act, back: number, t: number): Head {
  const { plan, calm, next } = w;
  const walks = walking(plan, 0.3, t, GO, w.after?.at);
  const bob = calm ? 0 : walks * 3 * Math.sin((TURN * 2 * t) / plan.step);
  let head = headOf({ y: skull(back) + bob, tilt: 6 + bob * 0.8, ear: walks * (calm ? 0 : 5 + bob) });
  if (w.slept && t < 1) head = { ...head, lid: mix(1, PROUD.lid, ramp(t, 0.05, 0.4)) };
  if (w.asleep) head = { ...head, lid: 1, tilt: 2, jaw: 0.12 };
  // Nobody has to tell him about what is at the height of his nose.
  const dip = Math.max(0, ...plan.things.map((x) => (x.kind === "high" ? bow(LEGS_AT - away(plan, x, 0, t)) : 0)));
  if (dip) head = { ...head, y: head.y - 74 * dip, tilt: head.tilt - 12 * dip, ear: head.ear + 14 * dip };
  // He sees it before anybody does, and has an opinion.
  if (next && t < next.at && next.at - t < 1.2) head = { ...head, look: next.kind === "high" ? [-0.7, -0.8] : [-0.7, 0.75], lid: next.kind === "high" ? 0.12 : 0.3 };
  if (act.hop) head = { ...head, tilt: head.tilt + 5 * act.hop, ear: head.ear + 22 * act.hop, lid: 0.1 };
  if (act.flat) head = { ...head, tilt: mix(head.tilt, -3, act.flat), ear: mix(head.ear, 34, act.flat), lid: mix(head.lid, 0.5, act.flat), smile: 0.4 };
  const onCat = !!w.hit && plan.things[w.hit.k].kind === "cat";
  if (onCat && t >= w.hit!.at && t < screamAt(plan, 0)) return { ...head, lid: 0, look: [0.2, 0.9], smile: 0, tilt: 6 };
  const since = w.hit ? t - (onCat ? screamAt(plan, 0) : w.hit.at) : Infinity;
  if (since >= 0 && since < 1.5) {
    const k = 1 - ramp(since, 1, 1.5);
    // Nothing happened. Something flew past, perhaps.
    head = { ...head, tilt: head.tilt - 9 * k * (1 - ramp(since, 0.1, 0.5)), lid: since < 0.4 ? 0 : 0.55 * k + PROUD.lid * (1 - k), look: since < 0.5 ? [0, 0] : [0.2, -0.9 * k], smile: 1 - k, ear: head.ear + 40 * k * (1 - ramp(since, 0, 0.45)) };
  }
  if (act.flat > 0.3 || act.hop > 0.3) return head;

  const smelled = plan.sausages.find((s) => t >= s.at - SNIFF && t < s.at + (plan.n * slideOf(plan.step)) + 0.9);
  if (smelled) {
    const lands = smelled.at + (plan.n - 1.35) * slideOf(plan.step);
    const bite = smelled.at + (plan.n - 0.55) * slideOf(plan.step);
    if (t < lands) {
      const k = ramp(t, smelled.at - SNIFF, smelled.at - SNIFF + 0.3) * (1 - ramp(t, lands - 0.3, lands));
      head = { ...head, tilt: head.tilt + 17 * k + (calm ? 0 : 2.4 * k * Math.sin(t * 19)), lid: mix(head.lid, 0.62, k), smile: 1, look: [mix(-0.5, 0.2, k), -0.7 * k] };
    } else {
      const k = ramp(t, lands, lands + 0.22) * (1 - ramp(t, bite + 0.35, bite + 0.65));
      head = { ...head, ...turned(k), look: [-0.7, 0.4], lid: 0, jaw: t < bite ? 0.95 * k : 0.5 * Math.abs(Math.sin((t - bite) * 17)) * (1 - ramp(t, bite, bite + 0.5)), tilt: 3 };
    }
    return head;
  }
  // Whatever comes next, he looks where he is going when it does.
  const front = w.after ? ramp(t, w.after.until - 0.35, w.after.until) : 0;
  // When she comes to the last of them he can't look away any more.
  const cat = momentOf(plan, plan.things[plan.things.length - 1], w.last);
  const stares = plan.n > 1 ? ramp(t, cat - 1.6, cat - 1.25) * (w.last < plan.n - 1 ? 1 - ramp(t, cat + 1.2, cat + 1.55) : 1) : 0;
  // Behind him something has happened. He looks round, politely.
  const heard = [...w.news].reverse().find((x) => x.place > 0 && t > x.at + 0.15 && t < x.at + 1.75);
  if (heard) {
    const k = Math.max(stares, ramp(t, heard.at + 0.15, heard.at + 0.4) * (1 - ramp(t, heard.at + 1.45, heard.at + 1.75))) * (1 - front);
    return { ...head, ...turned(k), look: [-0.7, 0.1], lid: heard.kind === "fright" ? 0 : 0.42, smile: heard.kind === "fright" ? 0 : 0.3, tilt: 5 };
  }
  // He has arrived, and waits for the rest of himself.
  const waits = t - haltedAt(plan, 0);
  if (waits > 0 && plan.n > 1) {
    const round = (waits % 5.2) - 0.8;
    const k = Math.max(ramp(round, 0, 0.35) * (1 - ramp(round, 2.9, 3.25)), stares) * (1 - front);
    return { ...head, ...turned(k), tilt: 7, look: [-0.6, 0.15 * k], lid: 0.34 + 0.6 * (1 - ramp(Math.abs(round - 1.5), 0, 0.09)) };
  }
  return head;
}

/** How deep, by where on the phone it is. */
const bow = (x: number): number => smooth(ramp(x, -0.18, 0.06) * (1 - ramp(x, 0.55, 0.72)));

/** Times a second, when he is glad. */
const WAGS = 2.7;
function walkingTail(w: Walk, act: Act, t: number): { wag: number; up: number } {
  const { plan, calm } = w;
  const g = plan.n - 0.25;
  const walks = walking(plan, g, t, GO, w.after?.at);
  const smells = plan.sausages.some((s) => t >= s.at - SNIFF && t < s.at + plan.n * slideOf(plan.step) + 0.8);
  // Before he sets off it says what he thinks of going home.
  const glad = Math.max(1 - walks, smells ? 1 : 0);
  const wag = calm || w.asleep ? 0 : mix(20, 34, glad) * always(w, t, (x) => Math.sin(TURN * mix(1.7, WAGS, glad) * x));
  const shock = Math.max(0, ...w.news.map((x) => (x.kind === "fright" ? ramp(t, x.at, x.at + 0.2) * (1 - ramp(t, x.at + 1.6, x.at + 2)) : 0)));
  const hit = w.hit && t > w.hit.at && t < w.hit.at + TANGLE ? 1 : 0;
  return { wag: (wag + 7) * (1 - act.flat) * (1 - shock) * (1 - hit), up: mix(-0.34, -0.3, act.flat) - 0.3 * shock + 0.4 * hit };
}

/** The next thing, or the one that is just passing. */
export function nextOf(plan: Plan, place: number, presses: readonly Press[], t: number, it: Walked): Next | null {
  const k = plan.things.findIndex((x) => meets(plan, x, place) && momentOf(plan, x, place) + 0.45 > t);
  if (k < 0) return null;
  const { kind } = plan.things[k];
  const at = momentOf(plan, plan.things[k], place);
  const over = it.fates.some((f) => f.k === k && f.fate === "over") ? (kind === "high" ? at : (presses.find((p) => Math.abs(p.down - at) <= WINDOW)?.down ?? at)) : null;
  return { k, at, kind, over };
}

/** Whether something of mine is certain now, that is: a trip. Overhead it is as soon as it touches a nose. */
export const sureAt = (plan: Plan, k: number, place: number): number => (plan.things[k].kind === "high" ? momentOf(plan, plan.things[k], place) : settledAt(momentOf(plan, plan.things[k], place)));

/** When whoever has woken her, or has only been frightened, has got over the worst. */
const SHOCK = 1.1;
function walkingRider(w: Walk, act: Act, back: number, t: number): Rider {
  const { plan, place, calm, next, hit, after } = w;
  const me: Rider = { at: seatAt(place, plan.n), y: seat(back), turn: 0, look: "easy", hands: "hold", feet: "hang", snores: false, low: 0, hides: false };
  if (after?.mood === "glad" && t >= after.at + HOME_SHOW.cheer) return { ...me, look: "cheer", hands: "up" };
  if (w.slept && t < 1) return { ...me, look: "glad" };
  if (w.asleep) return { ...me, look: "snore", hands: "lap", snores: true, turn: calm ? 0 : 4 * Math.sin(t * 1.7) };
  if (hit && t >= hit.at && plan.things[hit.k].kind === "cat") {
    const s = t - screamAt(plan, place);
    if (s < 0) return { ...me, look: "hush", hands: "hush" };
    return s < SHOCK ? { ...me, look: "shock", hands: "up", feet: "fly", y: me.y + (calm ? 0 : Math.min(26, w.air) * thrown(s, 0.7)) } : { ...me, look: "sorry" };
  }
  if (hit && t >= hit.at && t < hit.at + 2.1) {
    const s = t - hit.at;
    const up = calm ? 0 : thrown(s, 0.8);
    if (s < 0.8) return { ...me, look: "ouch", hands: "up", feet: "fly", y: me.y + Math.min(34, w.air) * up, turn: calm ? 0 : 16 * (1 - ramp(s, 0.2, 0.8)) + 5 * up };
    return { ...me, look: "sorry" };
  }
  const flat = act.flat > 0.35;
  const cat = plan.things[plan.things.length - 1];
  const c = momentOf(plan, cat, place);
  // She comes, and nobody breathes. On the last phone not before everybody knows how it went.
  const gone = w.news.some((x) => x.kind === "fright" && t > x.at);
  if (!gone && t > c - 1.3 && (t < c + 0.95 || place === plan.n - 1)) return { ...me, look: "hush", hands: "hush" };
  if (flat) return { ...me, look: "duck", hands: "hug", feet: "none", low: act.flat };
  const sausage = plan.sausages.find((_, i) => {
    const from = slideAt(plan, plan.sausages[i], place);
    return t > from - 0.12 && t < from + slideOf(plan.step) + 0.05 && !w.it.drops.includes(i);
  });
  if (sausage) return { ...me, look: "whee", hands: "up", feet: "lift" };
  const heard = [...w.news].reverse().find((x) => x.place !== place && t > x.at && t < x.at + (x.kind === "fright" ? 2.4 : 1.5));
  const busy = next && next.at - t < 0.55 && t < next.at && !(gone && next.kind === "cat");
  if (heard && !busy) {
    const fright = heard.kind === "fright";
    if (fright && t < heard.at + 0.6) return { ...me, look: "shock", hands: "up", y: me.y + (calm ? 0 : Math.min(9, w.air) * Math.sin(Math.PI * ramp(t, heard.at, heard.at + 0.35))) };
    const ahead = heard.place < place;
    return { ...me, look: ahead ? "really-ahead" : "really-behind", hands: !fright || after?.mood === "sat" ? "hold" : ahead ? "point-ahead" : "point-behind" };
  }
  if (next && w.sees && t > next.at - 1 && t < next.at + 0.1 && !(gone && next.kind === "cat")) return { ...me, look: next.kind === "high" ? "high" : "low" };
  if (t > c + 0.95) {
    // My part is done. Where she is now, everybody looks.
    const theirs = momentOf(plan, cat, w.last) + WINDOW;
    if (place >= w.last || (w.last < plan.n - 1 && t > theirs + 1)) return { ...me, look: "glad" };
    return { ...me, look: "behind", hands: t < theirs && t % 7 < 2.2 ? "point-behind" : "hold" };
  }
  if (t < GO) return { ...me, look: place > 0 && t > GO / 2 ? "ahead" : "easy" };
  if (!w.sees) return { ...me, look: "dark" };
  return { ...me, look: place > 0 && Math.sin(t * 0.9 + place * 2) > 0.55 ? "ahead" : "easy" };
}

/* ------------------------------------------------------------------ */
/* Lying around, before the first stretch and between two               */
/* ------------------------------------------------------------------ */

interface Lying {
  n: number;
  place: number;
  calm: boolean;
  /** Seconds of the clock, and its length if he is about to get up. */
  t: number;
  going: number | null;
  /** He has just come in from a walk and lies down now. False: he has been lying for a while. */
  arrives: boolean;
  /** The cat has only just been woken, so all of that comes after the fright. */
  late: boolean;
  /** Seconds since I have tapped him, or null. */
  tapped: number | null;
  /** The pads are up. */
  asks: boolean;
}
/** While he still breathes out he lies down. Until `from` it is the end of the walk that we see. */
export const DOWN = { from: 0.45, to: 1.5 } as const;

export function lyingShot(l: Lying): Shot {
  const { n, place, calm, t, going, tapped } = l;
  const s = l.late ? t - REST_SHOW.fright : t;
  const lying = (g: number): number => {
    const down = l.arrives ? smooth(ramp(s, DOWN.from + 0.35 * clamp(g / n, 0, 1), DOWN.to - 0.35 + 0.35 * clamp(g / n, 0, 1))) : 1;
    return going === null ? down : Math.min(down, 1 - upAt(g, n, t, going - 1.35, going - 0.1));
  };
  const hop = tapped !== null && tapped < 0.5 && !calm ? 10 * Math.sin((Math.PI * tapped) / 0.5) : 0;
  const g0 = place + LEGS_AT;
  const back = (g: number) => mix(STANDS, LIES, lying(g)) + (calm ? 0 : breath(g, t) + (l.arrives ? sighAt(g, n, s) : 0)) + hop * Math.max(0, 1 - Math.abs(g - g0) / 0.25);
  const down = lying(g0);
  const asks = l.asks && going === null;
  // While he waits for a thumb his paws hang over the edge, and once in a while they say so.
  const wiggle = calm ? 0 : Math.max(0, Math.sin(TURN * (t / 1.9))) ** 3;
  const rest = asks && tapped === null ? LEGS.dangle(wiggle) : LEGS.lie();
  const at = l.arrives && tapped === null ? ramp(s, DOWN.to + 0.1, DOWN.to + 0.4) : 1;
  let legs = mixLegs(LEGS.stand(), mixLegs(LEGS.lie(), rest, at), down);
  if (tapped !== null && tapped < 0.6) {
    const from = LEGS.dangle(tapped < 0.1 ? 2.4 : 0);
    legs = tapped < 0.3 ? { near: { ...from.near, y: from.near.y + hop * 2.4 }, far: { ...from.far, y: from.far.y + hop * 2.4 } } : mixLegs(from, legs, smooth(ramp(tapped, 0.3, 0.6)));
  }
  const y = back(0.36);
  const up = 1 - lying(0.3);
  const doze = l.arrives ? ramp(s, DOWN.to, DOWN.to + 0.5) : 1;
  const nudged = tapped !== null && tapped < 1.2 ? ramp(tapped, 0, 0.1) * (1 - ramp(tapped, 0.9, 1.2)) : 0;
  const head = headOf({
    ...(up > 0.5 ? {} : ASLEEP),
    x: mix(126, 128, up),
    y: skull(y),
    tilt: mix(-2, 6, up),
    lid: mix(mix(PROUD.lid, 1, doze), PROUD.lid, Math.max(up, nudged)),
    look: [0.3 * nudged - 0.5 * up, -0.4 * nudged],
  });
  const tail = { wag: calm ? 0 : (going !== null ? 36 : 26 * nudged) * Math.sin(TURN * 2.6 * t), up: mix(-0.3, -0.36, 1 - lying(n)) };
  return { from: place, back, pairs: [{ g: g0, ...legs }], head: place === 0 ? head : null, tail: place === n - 1 ? tail : null, riders: { [place]: lyingRider(l, s, back(g0), down) } };
}

/** Only their eyes are over his back. */
const HIDES = 15;
function lyingRider(l: Lying, s: number, back: number, down: number): Rider {
  const { place, calm, t, tapped, going } = l;
  const me: Rider = { at: seatAt(place, l.n), y: seat(back), turn: 0, look: "easy", hands: "hold", feet: "hang", snores: false, low: 0, hides: false };
  if (tapped !== null) {
    const k = calm ? 1 : climb(tapped);
    return { ...me, y: me.y - HIDES * (1 - k), low: 1 - k, look: tapped < 0.9 || going !== null ? "glad" : place % 2 ? "ahead" : "easy", hides: k < 0.45, turn: calm ? 0 : -10 * (1 - k) };
  }
  // They get off when he lies down, and wait behind him for a sign.
  const off = l.arrives ? smooth(ramp(s, DOWN.to - 0.35, DOWN.to + 0.05)) : 1;
  if (off < 1) return { ...me, y: me.y - HIDES * off, low: off, look: down > 0.1 ? "glad" : "easy", hides: off > 0.4 };
  const peek = calm ? 0 : 3 * Math.sin(t * 1.4 + place);
  return { ...me, y: me.y - HIDES + peek, low: 1, look: Math.sin(t * 0.8 + place * 1.7) > 0 ? "ahead" : "behind", hides: true };
}

/* ------------------------------------------------------------------ */
/* Three endings                                                       */
/* ------------------------------------------------------------------ */

interface Ends {
  n: number;
  place: number;
  calm: boolean;
  t: number;
  /** The cat has only just been woken, and there is time to look at that first. */
  late: boolean;
}
export const homeShow = (late: boolean): Record<keyof typeof HOME_SHOW, number> => (late ? HOME_LATE : HOME_SHOW);
export const satShow = (late: boolean): Record<keyof typeof SAT_SHOW, number> => (late ? SAT_LATE : SAT_SHOW);
/** From here on we look in at the window. */
export const insideAt = (late: boolean): number => homeShow(late).gone + 0.05;

/** He has got his breath back already, unless this phone has seen nothing of the walk. */
export function homeShot({ n, place, calm, t, late }: Ends): Shot {
  const show = homeShow(late);
  const inside = insideAt(late);
  if (t < inside) {
    const gone = goneIn(n, t, show.in, show.gone);
    const walks = ramp(t, show.in, show.in + 0.3);
    const from = place + gone;
    const back = (g: number) => STANDS + (calm ? 0 : walks * waveAt(g, t, 1.6) + (1 - walks) * breath(g, t));
    const turn = gone * 3.4;
    const riders: Shot["riders"] = {};
    for (let q = place; q < n; q++) {
      const x = q + LEGS_AT - from;
      if (x < -0.4 || x > 1.4) continue;
      // The door is meant for dogs.
      const door = place === 0 ? 1 - ramp(x, 0.3, 0.48) : 0;
      // By who it is and when, never by the phone: on their way across a gap they are on two of them.
      const waves = Math.floor((t - show.in) / 0.9 + (q % 2)) % 2 === 0;
      // That isn't forgotten before they are on the couch.
      const sorry = late && q === n - 1;
      riders[q] = { at: seatAt(q, n), y: seat(back(q + LEGS_AT)), turn: 0, look: door > 0.5 ? "duck" : sorry ? "sorry" : "cheer", hands: door > 0.5 ? "hug" : !sorry && waves ? "up" : "hold", feet: door > 0.5 ? "none" : "hang", snores: false, low: door, hides: false };
    }
    const head = place === 0 && gone < 1 ? headOf({ y: skull(STANDS + (calm ? 0 : (1 - walks) * breath(0.36, t))) + (calm ? 0 : 3 * walks * Math.sin(turn * 9)), lid: mix(PROUD.lid, 0.2, walks), jaw: 0.2 * walks }) : null;
    return { from, back, pairs: [...Array(n).keys()].map((q) => ({ g: q + LEGS_AT, ...mixLegs(LEGS.stand(), LEGS.walk(turn, 17), walks) })), head, tail: { wag: calm ? 0 : 7 * (1 - walks) + 34 * Math.sin(TURN * WAGS * t), up: -0.34 }, riders };
  }
  const s = t - inside;
  const back = (g: number) => LIES + (calm ? 0 : breath(g, t) * 1.5);
  const g0 = place + LEGS_AT;
  // He sleeps. Whoever is under him has given up.
  const awake = place % 3 === 1 ? s < 4.2 : s < 1.1 + 0.3 * place;
  return {
    from: place,
    back,
    pairs: [{ g: g0, ...LEGS.lie() }],
    head: place === 0 ? headOf({ ...ASLEEP, y: FLOOR + (calm ? 0 : 0.8 * breath(0, t)), smile: 1 }) : null,
    tail: place === n - 1 ? { wag: calm ? 0 : 20 * Math.sin(TURN * 0.8 * t) * Math.max(0, Math.sin(t * 0.9)), up: -0.4 } : null,
    riders: { [place]: { at: seatAt(place, n), y: seat(back(g0)) - 14, turn: awake || calm ? 0 : 5 + 1.5 * Math.sin(t * 1.6), look: awake ? "glad" : "snore", hands: awake ? "hold" : "lap", feet: "none", snores: !awake, low: 0, hides: false } },
  };
}

/** That was the last treat, and he hasn't had it. How much his back trembles, and where. */
const trembles = (t: number, late: boolean): number => {
  const { wobble, sit } = satShow(late);
  return 5 * ramp(t, wobble - 0.3, wobble) * (1 - ramp(t, sit, sit + 0.5));
};
const kneesAt = (g: number, t: number, late: boolean): number => trembles(t, late) * Math.sin(t * 23 + g * 5);

export function satShot({ n, place, calm, t, late }: Ends): Shot {
  const { sit, down, sigh, line } = satShow(late);
  // The rear is first, and the news reaches his head last.
  const low = (g: number): number => {
    const at = alongRow(down - 0.55, sit, clamp(g, 0, n), n + 1);
    return easeOut(ramp(t, at, at + 0.42)) * 1.06 - 0.06 * smooth(ramp(t, at + 0.42, at + 0.62));
  };
  const shakes = calm ? 0 : trembles(t, late);
  const sighs = calm ? 0 : 6 * Math.sin(Math.PI * ramp(t, sigh, sigh + 0.8));
  const back = (g: number) => mix(STANDS, LIES, low(g)) + (calm ? 0 : kneesAt(g, t, late) * (1 - low(g))) + sighs + (calm ? 0 : breath(g, t) * low(g));
  const g0 = place + LEGS_AT;
  const k = clamp(low(g0), 0, 1);
  const y = back(0.36);
  const lies = clamp(low(0.3), 0, 1);
  const off = smooth(ramp(t, line - 0.5, line));
  const rider: Rider = { at: seatAt(place, n) - 0.1 * off, y: seat(back(g0)) - 34 * off, turn: calm ? 0 : shakes * 1.6 * Math.sin(t * 17), look: t < sit ? "shock" : t < sigh ? "ahead" : "sorry", hands: off > 0.5 ? "pat" : "hold", feet: off > 0.5 ? "none" : "hang", snores: false, low: 0, hides: false };
  return {
    from: place,
    back,
    pairs: [{ g: g0, ...mixLegs(mixLegs(LEGS.stand(), LEGS.tangle(calm ? 0 : Math.sin(t * 24)), shakes > 1 ? 0.6 : 0), LEGS.lie(), k) }],
    head: place === 0 ? headOf({ y: skull(y), tilt: mix(4, -2, lies) + 7 * Math.sin(Math.PI * ramp(t, sigh, sigh + 0.9)), lid: t < sit ? 0.05 : mix(0.3, 0.62, lies), look: t < sit ? [0.8, 0] : [-0.9, -0.5 * lies], jaw: 0.35 * Math.sin(Math.PI * ramp(t, sigh, sigh + 0.9)), smile: 0, ear: -4 * lies }) : null,
    tail: place === n - 1 ? { wag: calm ? 0 : 16 * ramp(t, line, line + 0.4) * Math.sin(TURN * 1.1 * t), up: mix(-0.5, -0.4, k) } : null,
    riders: { [place]: rider },
  };
}

export function asleepShot({ n, place, calm, t }: Ends, stood: boolean): Shot {
  const { yawn, down } = ASLEEP_SHOW;
  const low = (g: number): number => (stood ? smooth(ramp(t, 0.6 + (0.5 * clamp(g, 0, n)) / n, down - 0.3 + (0.5 * clamp(g, 0, n)) / n)) : 1);
  const back = (g: number) => mix(STANDS, LIES, low(g)) + (calm ? 0 : breath(g, t) * 1.3);
  const g0 = place + LEGS_AT;
  const mouth = Math.sin(Math.PI * ramp(t, yawn, yawn + 1));
  // A yawn is catching.
  const mine = yawn + 0.25 + 0.16 * place;
  const y = back(0.36);
  const gone = t > mine + 0.9;
  return {
    from: place,
    back,
    pairs: [{ g: g0, ...mixLegs(LEGS.stand(), LEGS.lie(), clamp(low(g0), 0, 1)) }],
    head: place === 0 ? headOf({ ...ASLEEP, x: 128, y: skull(y) + 10 * mouth, tilt: -2 + 14 * mouth, jaw: 0.95 * mouth, lid: t < yawn ? PROUD.lid : 1 }) : null,
    tail: place === n - 1 ? { wag: 0, up: -0.4 } : null,
    riders: { [place]: { at: seatAt(place, n), y: seat(back(g0)), turn: gone && !calm ? 5 + 1.5 * Math.sin(t * 1.6) : 0, look: t < mine ? "easy" : gone ? "snore" : "shock", hands: gone ? "lap" : "hold", feet: "hang", snores: gone, low: 0, hides: false } },
  };
}

/** When he says what, and at the end asks for a thumb. Her scream comes before the line that says who it was. */
export function restSpoken(lines: number, late = false): readonly number[] {
  const [first, asks] = [late ? 1 : REST_SHOW.first, restReady(lines)];
  return Array.from({ length: lines + 1 }, (_, i) => first + (i * (asks - first)) / lines);
}
