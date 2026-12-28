"use client";

/**
 * One picture of the night, sixty times a second: Night.tsx has put everything
 * on the page, and this moves it. What has happened comes from judge() and from
 * the server's news, where he is and what he does comes from direct.ts, and
 * nothing here waits for React.
 *
 * The walk doesn't end on this phone when the server says so. It runs on, by
 * the same clock on all phones, until the next scene has a picture that goes on
 * from there. So the news of the last pair of legs still happens to everybody
 * at the same moment, and nobody comes down out of a hop with a jolt.
 */

import { buzz } from "@/client/sound";
import type { TableView } from "@/hub/contract";
import { easeInOut, easeOut, ramp } from "@/party/time";
import { paintDog } from "./dog";
import { asleepShot, DOWN, homeShot, homeShow, insideAt, lyingShot, miles, newsOf, nextOf, restSpoken, satShot, satShow, sureAt, thingsAt, walkShot, type After, type News, type Rider, type Shot, type Walk } from "./direct";
import { CAT, doneAt, FEET, floorOf, GO, HOMESTRETCH, judge, LEGS_AT, lightAt, meets, momentOf, paidFor, REST_SHOW, REVEAL, settledAt, slideAt, slideOf, slidTo, SNIFF, STRETCHES, TRIP, type Event, type Legs, type Plan, type Press, type Walked } from "./engine";
import type { Fly, Near, RiderCells } from "./parts";
import { ducks, tall } from "./people";
import { hang } from "./roof";
import type { View } from "./rules";
import { move, put, show, type Cell, type Parts } from "./scene";
import * as sounds from "./sounds";
import { across, catUnder, EYES, GROUND, LESS, LOW, NEWS_AFTER, OVERHEAD, PAPER, STANDS, stopped, thrown, TOP, topOf } from "./stage";
import { along, type smallOf, type StripHandle, type Tiny } from "./strip";
import { LATEST } from "./thumb";
import { lookLine, NEWS_SHOW, PADS, restLines, tripNews, walkLine } from "./told";
import { placeOf, SPEEDS, type PlaceName, type Strip } from "./world";

export interface Size {
  w: number;
  h: number;
  /** How many points a rem has, over 16. */
  rem: number;
}

/** What changes a few times in a walk, and is drawn by React then. */
export interface Cells {
  line: Cell<string | null>;
  near: Cell<Near>;
  cat: Cell<"asleep" | "awake" | "none">;
  tiny: Cell<readonly Tiny[]>;
  bag: Cell<number>;
  flies: Cell<readonly Fly[]>;
  riders: Map<number, RiderCells>;
}

/** Everything that a picture is made of. */
export interface Glass {
  view: View;
  table: TableView;
  me: string;
  /** Null if I came too late for this stretch. */
  place: number | null;
  size: Size;
  parts: Parts;
  canvas: { current: HTMLCanvasElement | null };
  strip: { current: StripHandle | null };
  small: ReturnType<typeof smallOf>;
  cells: Cells;
  name: (id: string) => string;
  presses: { current: Press[] };
  memory: { current: Memory };
  box: { current: HTMLDivElement | null };
  /** The pads are up, and mine has been tapped. */
  asks: boolean;
  ready: boolean;
  /** The cat has only just been woken, by the last who could, or for the last treats. All the rest waits for her. */
  late: boolean;
  plan: Plan | null;
}

/** What a phone has to remember about a walk. */
interface WalkMemory {
  step: string;
  plan: Plan;
  place: number;
  legs: readonly string[];
  look: { awake: boolean; free: [number, number][]; since?: number };
  /** The last message that has arrived, and whether another one is under way. */
  told: Legs | null;
  sending: boolean;
  /** When I first heard of something, by what and who. */
  heard: Map<string, number>;
  /** The second of the last picture, and when that was on this phone's own clock. */
  t: number;
  drawn: number;
  /** Up to here every thumb is known. After a hiccup we wait for news until `waits`. */
  sure: number;
  waits: number;
  miles: number;
  /** Things that have made their sound or their number. */
  done: Set<string>;
  /** He was still lying when it was time to go. */
  slept: boolean;
  /** What was known in the last picture. */
  known: Known | null;
  /** When the walk was over for the server, in seconds of the walk, with everything that has happened in it and all my thumbs. Null while it goes on. */
  ended: { at: number; events: readonly Event[]; presses: readonly Press[] } | null;
  tick: number;
  knot: number;
}
/** What has become of what, as far as this phone can tell. */
interface Known {
  it: Walked;
  next: ReturnType<typeof nextOf>;
  hit: { at: number; k: number } | null;
  events: readonly Event[];
  /** Of `events` those of mine that the server hasn't heard of yet. */
  own: readonly Event[];
  news: readonly News[];
  /** Of `events` those that this phone lets on by now: a trip elsewhere when it gets round, and the cat when she screams. */
  open: readonly Event[];
  /** Since when everybody on this phone knows that she is awake, or null if she isn't. It may be still to come. */
  scream: number | null;
  /** Whose paw she is under by now, and since when this phone knows. */
  caught: { place: number; since: number } | null;
}
export interface Memory {
  walk: WalkMemory | null;
  /** The step in which he has been seen lying with everything said. */
  lay: string;
  /** He got up in time. */
  stood: boolean;
  /** The step of the last picture, its second, and how many of them there have been. */
  step: string;
  t: number;
  scenes: number;
  /** When I have tapped him, on this phone's own clock. */
  tapped: { step: string; at: number } | null;
  over: number;
}
export const memory = (): Memory => ({ walk: null, lay: "", stood: false, step: "", t: 0, scenes: 0, tapped: null, over: 0 });

const keyOf = (e: Event): string => (e.type === "trip" ? `trip:${e.who}:${e.k}` : `${e.type}:${e.sausage}`);
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
/** Seconds between two pictures from which on we don't trust the second one. */
const HICCUP = 0.12;
/** Seconds that no show reaches. */
const LONG_AFTER = 60;
/** What a phone needs to hear of the end of a walk, once the server knows. */
const HEARS = 0.3;
/** First everybody sees it, and so much later the phones say it. */
const SAYS = 0.3;
/** "She's still asleep." stays for so long when everybody may know it. */
const RELIEF = 1.8;

/* ------------------------------------------------------------------ */
/* Which scene                                                         */
/* ------------------------------------------------------------------ */

export function draw(c: Glass, t: number): void {
  const { view, table, plan } = c;
  const m = c.memory.current;
  const { phase } = view;
  if (m.step !== table.step || t < m.t - 1) {
    // Another scene, or the same one with its clock started again.
    if (m.step === table.step) {
      if (phase === "lay" || phase === "rest") m.lay = m.step;
    } else {
      m.scenes++;
      if (phase === "over") m.over = performance.now();
    }
    m.step = table.step;
  }
  m.t = t;
  if (plan && (phase === "walk" || phase === "lock")) return drawWalk(c, plan, phase === "lock" ? plan.end + HOMESTRETCH + t : t, null);
  const w = m.walk;
  if (w && !w.ended) w.ended = endOf(c, w, t);
  if (phase === "lay" || phase === "rest") drawLying(c, w, t);
  else drawEnd(c, w, phase === "over" ? LONG_AFTER + (performance.now() - m.over) / 1000 : t);
}

function drawLying(c: Glass, w: WalkMemory | null, t: number): void {
  const { view, table, cells } = c;
  const m = c.memory.current;
  const { phase, tale } = view;
  if (view.going) m.lay = table.step;
  m.stood = view.going;
  const arrives = phase === "rest" && m.lay !== table.step;
  const fills = phase === "rest" && !c.asks && !!tale && tale.after > tale.left && t < fillsAt(c);
  const until = c.late ? REST_SHOW.fright : DOWN.from;
  // Unless somebody has left or sat down in the meantime, and he isn't the same dog any more.
  if (arrives && w && t < until && w.legs.join() === view.legs.join()) return drawWalk(c, w.plan, w.ended!.at + t, { s: t, until, mood: c.late ? "fright" : "glad", left: tale!.left });

  scroll(c, placeOf(view.stretch), 0);
  if (phase === "rest") scroll(c, placeOf(view.stretch - 1), w && w.plan.stretch === view.stretch - 1 ? w.miles : 0);
  if (view.stretch === STRETCHES) {
    put(c.parts.on["dark"], "transform", "none");
    farDoor(c, 0.62, 1);
    show(c.parts.on["door"], false);
  }
  if (arrives && w && !c.asks) drawThings(c, w, w.ended!.at + t);
  if (c.place !== null) {
    const tapped = c.ready ? (m.tapped?.step === table.step ? (performance.now() - m.tapped.at) / 1000 : LONG_AFTER) : null;
    const going = view.going && table.clock ? table.clock.total / 1000 : null;
    paint(c, lyingShot({ n: view.legs.length, place: c.place, calm: table.calm, t, going, arrives, late: c.late, tapped, asks: c.asks }));
  }
  // The small one goes down at once, when the large one is halfway there.
  const down = !arrives || t > (DOWN.from + DOWN.to) / 2 + (c.late ? REST_SHOW.fright : 0);
  c.strip.current?.draw({ lies: down, t: 0, cat: null, sausage: null, head: {} });
  setTiny(c, view.legs.map((id) => (view.ready.includes(id) || (id === c.me && c.ready) ? { look: "glad" } : { look: "easy", hides: down })));
  cells.bag.set(fills ? tale!.left : view.bag);
}

function drawEnd(c: Glass, w: WalkMemory | null, s: number): void {
  const { view, table, parts, cells, late } = c;
  const { end, tale } = view;
  if (!end) return;
  const place = c.place ?? 0;
  const ends = { n: view.legs.length, place, calm: table.calm, t: s, late };
  if (end.how === "home") {
    const home = homeShow(late);
    if (w && s < home.in) return drawWalk(c, w.plan, w.ended!.at + s, { s, until: home.in, mood: late ? "fright" : "glad", left: view.bag });
    const inside = s >= insideAt(late);
    cells.bag.set(view.bag);
    cells.line.set(!tale?.woke && s < RELIEF ? lookLine(null, c.name) : null);
    if (w && !inside) drawThings(c, w, w.ended!.at + s);
    if (inside) cells.near.set(NOTHING);
    scroll(c, "yard", w?.miles ?? 0);
    show(parts.on["next"], inside);
    show(parts.on["frame"], inside);
    if (inside) scroll(c, "home", 0);
    show(parts.on["dark"], false);
    put(parts.on["shade"], "opacity", "0");
    // Somebody finds the switch.
    const on = home.windows + 0.12 * place;
    const lit = table.calm ? ramp(s, on, on + 0.5) : s < on ? 0 : s < on + 0.07 ? 1 : s < on + 0.15 ? 0.25 : 1;
    put(parts.on["blink"], "opacity", (0.92 * (inside ? 1 - lit : ramp(s, home.gone - 0.25, home.gone))).toFixed(2));
    show(parts.on["far-door"], false);
    show(parts.on["door"], !inside);
    if (place === 0) doorAt(c, 0, opens(s, home.in));
    if (c.place !== null) {
      const eaten = Math.min(end.sausages.eaten, Math.max(1, ends.n - 1));
      const lumps = inside ? Array.from({ length: eaten }, (_, i) => ({ g: 1.12 + i * Math.max(0.42, (ends.n - 1.4) / Math.max(1, eaten)), size: 0.92 })) : [];
      paint(c, homeShot(ends), lumps);
    }
    c.strip.current?.draw({ lies: inside, t: s, cat: null, sausage: null, head: {} });
    setTiny(c, view.legs.map(() => ({ look: "cheer" })));
    return;
  }

  const sat = end.how === "sat";
  const { sit } = satShow(late);
  if (sat && w && s < sit) return drawWalk(c, w.plan, w.ended!.at + s, { s, until: sit, mood: "sat", left: 0 });
  cells.bag.set(view.bag);
  cells.line.set(null);
  if (sat && w) drawThings(c, w, w.ended!.at + s);
  const at = placeOf(sat ? STRETCHES : (tale?.stretch ?? 1));
  scroll(c, at, w?.miles ?? 0);
  if (at === "yard") {
    wipe(c, sat ? Math.max(comesOn(s, place), w ? lit(w.plan, place, w.ended!.at + s) : 0) : 0, 1);
    if (sat && w && place === 0) house(c, w, AJAR);
    else {
      farDoor(c, sat ? 0.8 - 0.3 * (end.feet / FEET) : 0.62, 1);
      show(parts.on["door"], false);
    }
  }
  if (c.place !== null) paint(c, sat ? satShot(ends) : asleepShot(ends, !!w && w.plan.stretch === tale?.stretch));
  c.strip.current?.draw({ lies: true, t: 0, cat: null, sausage: null, head: sat ? { lid: 0.6 } : {} });
  setTiny(c, view.legs.map(() => ({ look: sat ? "sorry" : "snore" })));
}

/** When whoever feels bad for him has filled the bag: with the line that says so, the last one. */
const fillsAt = (c: Glass): number => restSpoken(restLines(c.view.tale!, c.name).length, c.late).slice(-2)[0] + 0.75;

/** The same list if nothing has changed, so that nothing is drawn again. */
function setTiny(c: Glass, all: Tiny[]): void {
  const old = c.cells.tiny.now;
  const same = old.length === all.length && all.every((x, i) => x.look === old[i].look && !!x.hop === !!old[i].hop && !!x.hand === !!old[i].hand && !!x.hides === !!old[i].hides);
  if (!same) c.cells.tiny.set(all);
}

/* ------------------------------------------------------------------ */
/* The place                                                           */
/* ------------------------------------------------------------------ */

function scroll(c: Glass, name: PlaceName, walked: number): void {
  for (const strip of ["far", "mid", "floor"] as const satisfies readonly Strip[]) {
    const at = ((((c.place ?? 0) - SPEEDS[strip] * walked) % 2) + 2) % 2;
    put(c.parts.on[`${strip}:${name}`], "transform", `translate3d(${(-at * c.size.w).toFixed(2)}px,0,0)`);
  }
}
/** The porch light comes on when there is only the cat left, and gets to one phone after the other. */
const lit = (plan: Plan, place: number, t: number): number => ramp(t, lightAt(plan, place) + 0.05, lightAt(plan, place) + 0.55);
/** When he sits down in the dark somebody turns it on, and it finds one phone after the other. */
const comesOn = (s: number, place: number): number => ramp(s, 0.2 + 0.1 * place, 0.7 + 0.1 * place);
/** The light comes from his door: the dark goes off at the other side. `dims`: how much of the night there is on him and on everybody. */
function wipe(c: Glass, k: number, dims: number): void {
  const el = c.parts.on["dark"];
  put(c.parts.on["shade"], "opacity", (0.27 * (1 - k) * dims).toFixed(2));
  show(el, k < 1);
  if (c.table.calm) put(el, "opacity", (0.86 * (1 - k)).toFixed(2));
  else put(el, "transform", `translate3d(${(easeInOut(k) * 135).toFixed(1)}%,0,0)`);
}
function farDoor(c: Glass, scale: number, seen: number): void {
  const el = c.parts.on["far-door"];
  show(el, seen > 0);
  put(el, "opacity", seen.toFixed(2));
  put(el, "transform", move(62, -GROUND - 34, ` scale(${scale.toFixed(3)})`));
}
/** Somebody has left it like that for him, and it opens when he comes. */
const AJAR = 0.42;
const opens = (s: number, at: number): number => mix(AJAR, 1, easeOut(ramp(s, at - 0.6, at)));
/** Where he lives: a light far away, and when he has got there it's a door. He stays where he was when the walk was over. */
function house(c: Glass, w: WalkMemory, open: number): void {
  const from = lightAt(w.plan, 0);
  const near = w.t > from + 0.3;
  farDoor(c, 0.5 + 0.3 * ramp(w.t, GO, from), near ? 0 : 1);
  show(c.parts.on["door"], near);
  if (near) doorAt(c, miles(w.plan, 0, 999) - w.miles, open);
}
/** How far it still is, in phones, and how far it is open. */
function doorAt(c: Glass, away: number, open: number): void {
  put(c.parts.on["door"], "transform", move(-14 - away * c.size.w, -GROUND + 2));
  put(c.parts.on["leaf"], "transform", `translate(22px,0) scaleX(${(0.14 + 0.86 * open).toFixed(3)}) translate(-22px,0)`);
  put(c.parts.on["glow"], "opacity", ramp(open, 0, 0.6).toFixed(2));
}

/* ------------------------------------------------------------------ */
/* He, and who is on him                                               */
/* ------------------------------------------------------------------ */

function paint(c: Glass, shot: Shot, lumps?: readonly { g: number; size: number }[]): void {
  const el = c.canvas.current;
  const { w } = c.size;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (el && (el.width !== Math.round(w * dpr) || el.height !== PAPER * dpr)) {
    el.width = Math.round(w * dpr);
    el.height = PAPER * dpr;
  }
  const g = el?.getContext("2d");
  if (!g) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, PAPER);
  paintDog(g, w, shot.from, c.view.legs.length, { ...shot, lumps });
  for (const [q, cells] of c.cells.riders) rider(c, q, cells, shot.riders[q], shot.from);
}

const sizeOf = (c: Glass): number => (c.size.h < LOW ? LESS : 1);
function rider(c: Glass, q: number, cells: RiderCells, r: Rider | undefined, from: number): void {
  const [body, limbs] = [c.parts.on[`body:${q}`], c.parts.on[`limbs:${q}`]];
  show(body, !!r);
  show(limbs, !!r && !r.hides);
  if (!r) return;
  const k = sizeOf(c);
  const index = c.table.who(c.view.legs[q]).avatar;
  const at = move((r.at - from) * c.size.w, -GROUND - r.y + k * ducks(index) * r.low, `${r.turn ? ` rotate(${r.turn.toFixed(2)}deg)` : ""}${k < 1 ? ` scale(${k})` : ""}`);
  put(body, "transform", at);
  put(limbs, "transform", at);
  cells.look.set(r.look);
  cells.limbs.set(`${r.hands} ${r.feet} ${r.snores ? "z" : ""}`);
}
/** How far I can fly before my face is behind the roof. */
function airOver(c: Glass, name: PlaceName): number {
  const roof = topOf(c.size.h, c.view.legs.length).high + hang(name, c.size.h < LOW);
  return Math.max(0, c.size.h - GROUND - STANDS - TOP - sizeOf(c) * tall(c.table.who(c.me).avatar) - roof - 4);
}

/* ------------------------------------------------------------------ */
/* The walk                                                            */
/* ------------------------------------------------------------------ */

/** The next scene has begun `s` seconds ago, and this phone has only just heard of it. */
function endOf(c: Glass, w: WalkMemory, s: number): NonNullable<WalkMemory["ended"]> {
  const { end, tale } = c.view;
  const { plan } = w;
  const at = w.t + (performance.now() - w.drawn) / 1000 - s;
  const events = [...(w.known?.events ?? [])];
  // What it was that ended it is news here, unless it was me.
  const [who, what] = end?.how === "sat" ? [end.last?.who, end.last?.what] : [tale?.woke, "cat"];
  if (who) {
    const place = w.legs.indexOf(who);
    let k = plan.things.length - 1;
    while (k > 0 && (plan.things[k].what !== what || settledAt(momentOf(plan, plan.things[k], place)) > at + HEARS)) k--;
    if (!events.some((e) => e.type === "trip" && e.who === who && e.k === k)) {
      const e: Event = { type: "trip", at: momentOf(plan, plan.things[k], place), who, k, cost: what === "cat" ? CAT : TRIP };
      events.push(e);
      w.heard.set(keyOf(e), Math.max(e.at + NEWS_AFTER, at + Math.max(s, HEARS)));
    }
  }
  return { at, events, presses: c.presses.current.map((p) => (p.up === null ? { ...p, up: Math.max(p.down, at) } : p)) };
}

/** What a picture has to know that is drawn when the walk is over: how it will go on, and what is left in the bag. */
type Rest = Omit<After, "at" | "late"> & { s: number; left: number };

function drawWalk(c: Glass, plan: Plan, t: number, rest: Rest | null): void {
  const { view, table, me, place, cells, name } = c;
  const { calm } = table;
  const m = c.memory.current;
  const here = place !== null;
  const p = place ?? 0;
  let w = m.walk;
  if (!w || (!rest && w.step !== table.step)) {
    // Opened in the middle: what came before is judged on what was heard of it.
    const since = m.scenes === 1 && t > 1 ? Math.min(t, plan.end) : undefined;
    w = m.walk = { step: table.step, plan, place: p, legs: view.legs, look: { awake: !view.sleepers.includes(me), free: [], since }, told: view.mine?.heard ?? null, sending: false, heard: new Map(view.events.map((e) => [keyOf(e), -9])), t, drawn: 0, sure: t, waits: -1, miles: 0, done: new Set(view.events.map(keyOf)), slept: !m.stood && m.scenes > 1, known: null, ended: null, tick: -1, knot: -1 };
  }
  if (!rest) {
    // After a picture that took too long there may be a thumb that nobody has told us about yet. It comes with one of the next.
    if (t - w.t > HICCUP) w.waits = t + HICCUP;
    w.sure = t < w.waits ? Math.max(w.sure, t - LATEST) : t;
    w.t = t;
    w.drawn = performance.now();
  }
  const { legs, ended } = w;
  const catKey = plan.things.length - 1;
  const known = (w.known = knownAt(c, w, t));
  const { it, next, hit, events, own, news, open, scream } = known;

  /* Him, and me on him */
  const asleep = it.asleep && here;
  const gone = legs.filter((id) => table.who(id).gone);
  const last = legs.reduce((q, id, i) => (gone.includes(id) ? q : i), p);
  const scene: Walk = { plan, place: p, presses: ended?.presses ?? c.presses.current, it, next, hit, news, asleep, slept: w.slept, calm, sees: sees(c, w, t), air: airOver(c, placeOf(plan.stretch)), last, after: rest && ended ? { at: ended.at, until: ended.at + rest.until, mood: rest.mood, late: c.late } : undefined };
  const lumps = plan.sausages.flatMap((s, i) => {
    const bite = s.at + (plan.n - 0.6) * slideOf(plan.step);
    if (t < bite + 0.15 || events.some((e) => e.type === "drop" && e.sausage === i)) return [];
    const g = 0.42 + (t - bite - 0.15) * 1.9;
    return g < plan.n - 0.3 ? [{ g, size: 0.9 }] : [];
  });
  const shot = walkShot(scene, t);
  if (here) paint(c, shot, lumps);
  w.miles = miles(plan, p, t, ended?.at);
  scroll(c, placeOf(plan.stretch), w.miles);
  if (plan.stretch === STRETCHES) {
    wipe(c, Math.max(lit(plan, p, t), rest?.mood === "sat" ? comesOn(rest.s, p) : 0), ramp(t, 0, 0.6));
    if (p === 0) house(c, w, view.end?.how === "home" ? opens(rest!.s, rest!.until) : AJAR);
  }
  drawThings(c, w, t);
  drawSausage(c, w, events, t, shot, hit);

  /* The dog at the top */
  const smelled = rest ? -1 : plan.sausages.findIndex((s, i) => t >= s.at - SNIFF && t < s.at + (plan.n - 0.6) * slideOf(plan.step) && !events.some((e) => e.type === "drop" && e.sausage === i));
  const sausage = plan.sausages.find((s, i) => i === smelled && t >= s.at - 0.1);
  const under = Math.min((t - catUnder(plan, 0)) / plan.step, known.caught ? known.caught.place + LEGS_AT + 0.1 : Infinity);
  const awake = scream !== null && t >= scream;
  c.strip.current?.draw({ lies: false, t, cat: !awake && under > -0.1 && under < plan.n + 0.3 ? under : null, sausage: sausage ? slidTo(plan, sausage, t) : null, head: smelled >= 0 ? { tilt: 18 } : {} });
  const cheers = scene.after?.mood === "glad" && t >= scene.after.at + homeShow(false).cheer;
  setTiny(
    c,
    legs.map((id, q): Tiny => {
      if (cheers) return { look: "cheer" };
      const sleeps = q === p && here ? it.asleep : view.sleepers.includes(id);
      const fell = news.some((x) => x.place === q && t > x.at - (id === me && x.kind === "trip" ? NEWS_AFTER - 0.25 : 0) && t < x.at + 0.9);
      const hand = smelled >= 0 && t < plan.sausages[smelled].at + plan.n * slideOf(plan.step) && plan.sausages[smelled].price.includes(q) && !view.sleepers.includes(id) && !sleeps;
      return { look: fell ? "ouch" : sleeps ? "snore" : "easy", hop: fell, hand };
    }),
  );

  /* The bag, and what flies in and out of it */
  const from = cells.bag.now;
  let left = rest?.left ?? view.bag;
  // Paid already, and not let on yet.
  const owes = events.reduce((sum, e) => sum + (e.type === "trip" && !own.includes(e) && !open.includes(e) ? e.cost : 0), 0);
  if (owes) left = Math.min(Math.max(from, left), left + owes);
  // And the other way round: mine, and the server doesn't know yet.
  for (const e of own) if (e.type === "trip" && open.includes(e)) left = Math.max(floorOf(plan.stretch), left - e.cost);
  if (from !== left && (w.done.size > 0 || t > 0.3)) flyFor(c, w, open, from, left, shot);
  cells.bag.set(left);

  noises(c, w, t, known);

  /* The line */
  if (Math.floor(t * 12) === w.tick) return;
  w.tick = Math.floor(t * 12);
  const said = scream !== null && t >= scream + SAYS;
  if (rest) {
    // While he lies down the rest has words of its own.
    if (!view.end) return;
    const woke = events.find((e) => e.type === "trip" && e.k === catKey);
    if (said && woke?.type === "trip") cells.line.set(tripNews(woke.who === me ? "You" : name(woke.who), "cat"));
    else if (scream === null || hit?.k === catKey) cells.line.set(rest.mood === "glad" ? lookLine(null, name) : null);
    return;
  }
  let latest: Event | null = null;
  let when = -9;
  for (const e of open) {
    if (own.includes(e)) continue;
    const at = Math.max(w.heard.get(keyOf(e)) ?? -9, e.type === "trip" ? Math.min(t, e.at + NEWS_AFTER) : -9);
    if ((e.type === "eat" || e.who !== me) && at > when && t - at < NEWS_SHOW) [latest, when] = [e, at];
  }
  // One eye has opened. Nobody says a word.
  const hush = hit?.k === catKey && !said;
  const told = said ? open : open.filter((e) => e.type !== "trip" || e.k !== catKey);
  cells.line.set(asleep ? PADS.wake : hush ? null : walkLine({ plan, legs, gone, sleepers: view.sleepers, fee: view.fee, events: told }, me, t, latest, name));
  const soon = here ? plan.things.find((x) => meets(plan, x, p) && momentOf(plan, x, p) > t) : undefined;
  // For whoever films this: what comes next and when, and when the walk began on this page's clock.
  put(c.box.current, "data-next", soon ? `${soon.kind} ${momentOf(plan, soon, p).toFixed(3)}` : "");
  put(c.box.current, "data-zero", (performance.now() - t * 1000).toFixed(0));
}

/** From my thumbs and from what the server has told us, with my own trips in it at once. */
function knownAt(c: Glass, w: WalkMemory, t: number): Known {
  const { me } = c;
  const { plan, place: p, ended } = w;
  const here = c.place !== null;
  const catKey = plan.things.length - 1;
  const presses = ended?.presses ?? c.presses.current;
  const events: readonly Event[] = ended?.events ?? c.view.events;
  const sure = ended ? Math.max(w.sure, ended.at) : w.sure;
  const first = judge(plan, p, presses, here ? sure : 0, w.look);
  const about = here ? nextOf(plan, p, presses, t, first) : null;
  // What flies into a nose is certain at once.
  const it = about && !ended && sure >= sureAt(plan, about.k, p) && sure < settledAt(about.at) ? judge(plan, p, presses, settledAt(about.at) + 0.001, w.look) : first;

  for (const e of events) if (!w.heard.has(keyOf(e))) w.heard.set(keyOf(e), t);
  const isCat = (e: Event): e is Extract<Event, { type: "trip" }> => e.type === "trip" && e.k === catKey;
  const woke = events.some((e) => isCat(e) && e.who !== me);
  const trips = it.fates.filter((f) => f.fate === "trip" && !(f.k === catKey && woke));
  const own: Event[] = [];
  if (!ended) {
    for (const { k } of trips) if (!events.some((e) => e.type === "trip" && e.who === me && e.k === k)) own.push({ type: "trip", at: momentOf(plan, plan.things[k], p), who: me, k, cost: k === catKey ? CAT : TRIP });
    for (const i of it.drops) if (!events.some((e) => e.type === "drop" && e.sausage === i)) own.push({ type: "drop", at: slideAt(plan, plan.sausages[i], p), who: me, sausage: i });
  }
  const all = own.length ? [...events, ...own].sort((a, b) => a.at - b.at) : events;
  // On all phones together, unless this one hears of it too late for that.
  const round = (e: Extract<Event, { type: "trip" }>): number => {
    const [at, heard] = [e.at + NEWS_AFTER, w.heard.get(keyOf(e)) ?? t];
    return e.who !== me && heard > at && heard - at < 3 ? heard : at;
  };
  const cat = all.find(isCat);
  const scream = cat ? round(cat) : null;
  const k = trips.length ? trips[trips.length - 1].k : -1;
  return {
    it,
    next: here ? nextOf(plan, p, presses, t, it) : null,
    hit: k < 0 ? null : { k, at: sureAt(plan, k, p) },
    events: all,
    own,
    news: newsOf(plan, w.legs, all, round),
    open: all.filter((e) => e.type !== "trip" || (e.who === me && e.k !== catKey) || t >= round(e)),
    scream,
    caught: cat ? { place: w.legs.indexOf(cat.who), since: w.heard.get(keyOf(cat)) ?? t } : null,
  };
}

/** In the dark only the head sees what a thing is, until she comes and there is light. */
const sees = (c: Glass, w: WalkMemory, t: number): boolean => !w.plan.dark || w.place === 0 || !!w.ended || t > lightAt(w.plan, w.place);

const NOTHING: Near = { plan: null, all: [] };
/** What comes, at second `t` of the walk. */
function drawThings(c: Glass, w: WalkMemory, t: number): void {
  if (!w.known) return;
  const { parts, cells, size } = c;
  const { calm } = c.table;
  const { plan, place: p } = w;
  const { it, next, hit, scream, caught } = w.known;
  const here = c.place !== null;
  const world = thingsAt(plan, p, t, w.ended?.at);
  const seesAll = sees(c, w, t);
  const catKey = plan.things.length - 1;
  const near: { k: number; plain: boolean; open: boolean }[] = [];
  plan.things.forEach((thing, k) => {
    const at = momentOf(plan, thing, p);
    if (Math.abs(across(plan, thing, p, world) - 0.5) > 0.95 && hit?.k !== k) return;
    const el = parts.on[`thing:${k}`];
    const mineNow = here && meets(plan, thing, p);
    const fate = it.fates.find((f) => f.k === k)?.fate;
    const cleared = next?.k === k ? next.over : fate && fate !== "trip" ? at : null;
    const low = thing.kind !== "high";
    let x = low && mineNow && !(it.asleep && here) && fate !== "free" ? stopped(plan, thing, p, world, cleared ?? (fate ? settledAt(at) : null)) : across(plan, thing, p, world);
    let y = low ? 0 : OVERHEAD - GROUND + (calm ? 0 : 4 * Math.sin(t * 4.2 + k));
    let turn = low || calm ? 0 : 2.4 * Math.sin(t * 2.6 + k);
    const s = hit?.k === k ? t - hit.at : -1;
    if (k === catKey) {
      // His paw is on her and keeps her here, where one can see her eye.
      if (s >= 0) x = stopped(plan, thing, p, hit!.at, null) - 0.02;
      const jump = s >= 0 && scream !== null ? t - scream : -1;
      cells.cat.set(jump >= 0 ? "awake" : scream !== null && t >= scream ? "none" : "asleep");
      // She can't get here any more. There is her mat, and nobody has said anything yet.
      put(parts.on["cat"], "opacity", s < 0 && caught ? (1 - ramp(t, caught.since, caught.since + 0.15)).toFixed(2) : "1");
      put(parts.on["cat-at"], "opacity", "1");
      put(parts.on["cat-at"], "transform", move(x * size.w, -GROUND));
      if (jump >= 0) {
        // Straight up, all four legs stiff, and then she is somewhere else: past his tail, where nobody else is.
        const go = ramp(jump, 0.85, 1.3);
        // First to where everybody can see her face. It is the first thing that whoever woke her sees.
        const aside = (x - (p === 0 ? 0.6 : 0.46)) * size.w * easeOut(ramp(jump, 0, 0.24));
        put(parts.on["cat-up"], "transform", move((calm ? 0 : go * go * size.w * 1.3) - aside, calm ? 0 : -86 * thrown(jump, 0.9) - 40 * go, calm ? "" : ` rotate(${(-14 * go).toFixed(1)}deg)`));
        put(parts.on["cat-up"], "opacity", (calm ? 1 - go : go < 1 ? 1 : 0).toFixed(2));
      }
      const eye = s >= 0 && jump < 0;
      show(parts.on["cat-open"], eye);
      show(parts.on["cat-shut"], !eye);
      // Something has gone over her. One ear thinks about it.
      const heard = cleared !== null ? t - settledAt(at) : -1;
      put(parts.on["cat-ear"], "transform", heard > 0 && heard < 0.7 && !calm ? `rotate(${(-30 * Math.sin(Math.min(1, heard / 0.12) * Math.PI * 0.5) * (1 - ramp(heard, 0.45, 0.7))).toFixed(1)}deg)` : "none");
    } else if (s >= 0 && s < 0.6 && !calm) {
      if (low) turn += 11 * Math.sin(s * 21) * (1 - s / 0.6);
      else {
        // It has met somebody's nose.
        x += 0.05 * Math.sin(Math.PI * ramp(s, 0, 0.3));
        y += 12 * Math.sin(Math.PI * ramp(s, 0, 0.45));
        turn += 15 * Math.sin(s * 14) * (1 - s / 0.6);
      }
    }
    put(el, "opacity", "1");
    put(el, "transform", move(x * size.w, -GROUND - y + (low ? 3 : 0), turn ? ` rotate(${turn.toFixed(2)}deg)` : ""));
    // In the dark there is a piece of it with eyes, until it is nearly here.
    const plain = seesAll || k === catKey || at - t < REVEAL || !mineNow;
    // Nothing is to be done about it any more once it is behind me, or if somebody has woken her: then it is only a mat.
    near.push({ k, plain, open: !w.ended && !fate && cleared === null && !(k === catKey && caught) });
    if (!seesAll || plan.dark) {
      const pop = seesAll || p === 0 ? 1 : easeOut(ramp(t, at - REVEAL, at - REVEAL + 0.16));
      put(parts.on[`art:${k}`], "transform", k === catKey ? "none" : `translateY(${((1 - pop) * (low ? GROUND - EYES + 14 : OVERHEAD - EYES - 20)).toFixed(1)}px) scale(${(0.5 + 0.5 * pop).toFixed(3)})`);
      const eyes = parts.on[`eyes:${k}`];
      show(eyes, !plain);
      put(eyes, "transform", move(x * size.w, -EYES));
    }
  });
  const old = cells.near.now;
  if (old.plan !== plan || old.all.length !== near.length || near.some((x, i) => x.k !== old.all[i].k || x.plain !== old.all[i].plain || x.open !== old.all[i].open)) cells.near.set({ plan, all: near });
}

/** Where it is on my phone, and who has it if somebody hopped. */
function drawSausage(c: Glass, w: WalkMemory, events: readonly Event[], t: number, shot: Shot, hit: Known["hit"]): void {
  const { parts, size } = c;
  const { calm } = c.table;
  const { plan, place: p } = w;
  const [el, worth, thief] = [parts.on["sausage"], parts.on["worth"], parts.on["thief"]];
  const i = c.place === null ? -1 : plan.sausages.findIndex((s) => t > slideAt(plan, s, p) - 0.3 && t < slideAt(plan, s, p) + slideOf(plan.step) + 1.6);
  const s = plan.sausages[i];
  const drop = events.find((e) => e.type === "drop" && e.sausage === i);
  // On the phone where it happened that is at once, and everywhere else when the news is there.
  const press = s && drop?.type === "drop" && drop.who === c.me ? c.presses.current.find((x) => x.down >= slideAt(plan, s, p) && x.down <= slideAt(plan, s, p) + slideOf(plan.step))?.down : undefined;
  const taken = drop ? (press ?? w.heard.get(keyOf(drop)) ?? t) : null;
  const g = s ? slidTo(plan, s, Math.min(t, taken ?? t)) : -9;
  const x = g - p;
  const on = x > -0.2 && x < 1.2 && !(p === 0 && x < 0.6 && taken === null);
  const past = taken === null ? 0 : t - taken;
  show(el, on && past < 0.75);
  show(worth, on && taken === null);
  show(thief, on && taken !== null && past < 1.5);
  if (!on) return;
  // It lands on the tail, and it hops where somebody trips for it.
  const lands = Math.max(0, x - (plan.n - 0.45 - p)) * 260 * (p === plan.n - 1 ? 1 : 0);
  const paid = hit && paidFor(plan, hit.k, p) === i && t > hit.at ? 26 * Math.sin(Math.PI * ramp(t, hit.at, hit.at + 0.3)) : 0;
  const base = GROUND + shot.back(g) + TOP - 2;
  const up = easeOut(ramp(past, 0, 0.36)) * 122;
  // And off, with whoever has been waiting for this.
  const off = ramp(past, 0.42, 1.4);
  put(el, "transform", move(x * size.w - off * off * size.w * 0.9, -(base + lands + paid + up + off * 150), calm ? "" : ` rotate(${(past * 420 * (1 - off) + (taken === null ? 5 * Math.sin(t * 13) : 0)).toFixed(1)}deg)`));
  // What it is worth comes along behind it.
  put(worth, "transform", move(x * size.w + 98, -(base + lands + paid + 16)));
  if (taken === null) return;
  const come = easeOut(ramp(past, 0, 0.4));
  if (plan.dark) put(thief, "transform", move(x * size.w - off * off * size.w * 0.9, -(base + 122 + 26 + (1 - come) * 260 + off * 260)));
  else put(thief, "transform", move(x * size.w + (1 - come) * size.w * 0.8 - off * off * size.w * 0.9, -(base + 122 + 32 + (1 - come) * 90 + off * 150), calm ? "" : ` scaleY(${(1 + 0.12 * Math.sin(t * 30)).toFixed(2)})`));
}

let flights = 0;
/** The number that goes between a pair of legs and the bag. */
function flyFor(c: Glass, w: WalkMemory, events: readonly Event[], from: number, to: number, shot: Shot): void {
  if (c.table.calm) return;
  const fresh = events.filter((e) => !w.done.has(keyOf(e)));
  for (const e of fresh) w.done.add(keyOf(e));
  const e = fresh[fresh.length - 1];
  if (!e || e.type === "drop") return;
  const q = e.type === "trip" ? w.legs.indexOf(e.who) : 0;
  const { small, size } = c;
  const mine = e.type === "trip" && e.who === c.me;
  const start = mine ? { x: 0.92 * size.w, y: size.h - GROUND - shot.back(w.place + LEGS_AT) - 60 } : { x: along(small, q + LEGS_AT), y: small.h };
  const fly: Fly = { id: ++flights, text: to > from ? `+${to - from}` : `−${from - to}`, x: start.x, y: start.y, dx: small.bag - start.x, dy: small.h - 26 - start.y, good: to > from };
  c.cells.flies.set([...c.cells.flies.now.slice(-3), fly]);
}

/** The sounds of a walk come from what my own legs do, and of the rest what everybody gets to know. */
function noises(c: Glass, w: WalkMemory, t: number, { it, next, hit, events, scream }: Known): void {
  const { plan, place } = w;
  const once = (key: string, at: number, play: () => void): void => {
    if (t < at || w.done.has(key)) return;
    w.done.add(key);
    if (t - at < 0.4) play();
  };
  const cat = plan.things.length - 1;
  if (hit) {
    const high = plan.things[hit.k].kind === "high";
    once(`hit:${hit.k}`, hit.at, () => {
      buzz(high ? [20, 40, 20] : [30, 30, 30]);
      if (hit.k !== cat) (high ? sounds.bonk : sounds.trip)();
    });
  }
  if (scream !== null)
    once("scream", scream, () => {
      if (hit?.k !== cat) return sounds.fright();
      buzz([60, 40, 160]);
      sounds.scream();
    });
  const over = next?.over ?? null;
  if (next && over !== null && next.k !== cat) once(`over:${next.k}`, next.kind === "high" ? over : over + 0.02, () => (next.kind === "high" ? sounds.down() : sounds.clean(place)));
  if (it.knot > t && w.knot < 0) sounds.knot();
  w.knot = it.knot;
  for (const [i, s] of plan.sausages.entries()) {
    once(`sniff:${i}`, s.at - SNIFF, sounds.sniff);
    const drop = events.find((e) => e.type === "drop" && e.sausage === i);
    if (!drop) once(`slide:${i}`, slideAt(plan, s, place), sounds.slide);
    if (drop) once(`gone:${i}`, w.heard.get(keyOf(drop)) ?? t, sounds.gone);
    else if (events.some((e) => e.type === "eat" && e.sausage === i)) once(`gulp:${i}`, w.heard.get(`eat:${i}`) ?? t, sounds.gulp);
  }
  if (plan.dark) once("light", lightAt(plan, place), sounds.light);
  if (place < plan.n - 1) once("mine-done", doneAt(plan, place) + 0.4, () => buzz(20));
}
