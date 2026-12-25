"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { PlayerId, TableView, TvProps } from "@/hub/contract";
import { cue, cx, ems, memberOf, useClock } from "@/hub/kit";
import { bell, easeInOut, fx, Gain, marimba, Puppet, ramp, Rounds, Scene, tone, useFrames, useMusic } from "@/party";
import "./cow.css";
import { CowArt } from "./cow";
import { CrateArt, heightOf, labelAt, Sticker, SuitcaseArt } from "./crates";
import { SHOW } from "./engine";
import { Evening } from "./Evening";
import { carrying, Figure, headOf } from "./figure";
import { blameLine, factTitle, hushLine, mostLine, passengerLine, payLine, pounds, stepLine, talkLine, verdictLine, versus, type Who } from "./lines";
import type { PileItem, View } from "./rules";
import { appear, look, move, push, put, useMoments, type Moment } from "./scene";
import { clonk, moo, ping } from "./sounds";
import { dangling, direct, FADE, GAUGE, hang, HELD, homes, isCow, LAND, LANDING, LAST, LEDGE, LEFT, lifts, LIMP, MIDDLE, nameType, noteType, OVER, PAN, restSag, RIGHT, SIGN, SNAP, SPAN, TREES, wetCows, type Stage } from "./stage";
import { Limit, mark, planksOf, Post, Prop, Rock, Segment, SplashArt, Staff, stumpOf, Treetops, UmbrellaArt, Weed } from "./world";

type Show = NonNullable<View["show"]>;

/** Somebody's color on old wood: 45 parts of it in 100. */
const faded = (color: string) => `#${["f6", "e3", "b4"].map((wood, i) => Math.round(parseInt(wood, 16) * 0.55 + parseInt(color.slice(1 + i * 2, 3 + i * 2), 16) * 0.45).toString(16).padStart(2, "0")).join("")}`;

/** Too much on the gauge, and nothing else in this game. */
const CORAL = "#ff5470";
/** From this many people on, there is no time to read a line for each of them. */
const CROWD = 7;
/** Where a number goes on a suitcase: its lower edge is this far up, just above the face. */
const HANDLE = 84;
/** The long way round, high up on the other side of the gorge. */
const FAR_PATH = { y: 290, size: 46 } as const;
/** A hyphen that no line ends after: "a king-size waterbed" breaks before "waterbed". */
const UNBROKEN = "-\u2060";
/** One note for everybody, a step lower each: when they step on, and again when their block lands on the measuring board. */
const NOTES = [72, 67, 64, 60, 57, 55, 52, 50, 48, 45] as const;

/* ------------------------------------------------------------------ */
/* The show, moment by moment                                          */
/* ------------------------------------------------------------------ */

/** Everything that happens on the bridge, in order: what is heard, what is said and who pulls which face hangs on these. */
function momentsOf(view: View, show: Show, stage: Stage, who: Who, calm: boolean): Moment[] {
  const { trip, times } = show;
  const { walk, snapped } = trip;
  const n = walk.length;
  const last = n - 1;
  const V = times.verdict;
  const list: Moment[] = [];
  const add = (at: number, name: string, say?: string | null) => list.push({ at, name, ...(say ? { say } : {}) });

  if (times.already !== null) add(times.already, "already", passengerLine(view, show));
  walk.forEach((w, i) => {
    const slowly = i === last && n > 1;
    if (slowly) add(times.on[i] - LAST.lead, "enter");
    if (slowly && isCow(w.what)) add(times.on[i] - 1, "chew");
    // In a crowd the line stays on the last thing that was new, but nobody waits for somebody who is there already.
    add(times.on[i], `on:${i}`, n < CROWD || i === 0 || i === last || walk[i - 1].what !== w.what ? stepLine(view, show, i, who) : null);
    if (i > 0 && w.weight / trip.limit > 0.2) {
      add(times.on[i] + 0.1, `heavy:${i}`);
      add(times.on[i] + 0.62, `easy:${i}`);
    }
  });
  if (times.hush !== null) add(times.hush, "hush", hushLine(show, who));
  if (n) {
    add(times.climb, "climb");
    stage.lands.forEach((at, j) => add(at, `block:${j}`));
    add(stage.rises, "rise");
  }
  add(V, "verdict", verdictLine(view, show));
  if (n && !snapped) {
    if (!calm) add(V + HELD.land, "land");
    add(V + (calm ? OVER : HELD.down), "down");
    add(V + HELD.down + 0.3, "phew");
  } else if (snapped) {
    for (let k = 0; k < SNAP.ropes; k++) add(V + k * SNAP.rope, `ping:${k}`);
    add(V + (calm ? FADE : SNAP.drop), "drop");
    stage.splash.forEach((s, i) => {
      if (s.person !== null) add(s.person, `splash:${i}`);
      if (s.thing !== null) add(s.thing, stage.show.trip.blamed.includes(walk[i].id) || isCow(walk[i].what) ? `big:${i}` : `plop:${i}`);
    });
    add(times.blame!, "blame", blameLine(view, show, who));
    add(V + SNAP.last - 0.1, "last");
    // Early, so that the weed is on their heads before they climb into the picture.
    add(stage.back - 0.4, "back");
    if (trip.saved) add(stage.back + (calm ? 0 : LANDING.cheer), "dry");
    if (wetCows(trip)) add(stage.back + 0.9, "cow");
    if (trip.tied.length) add(times.pay + SNAP.let, "let");
  }
  if (n) add(times.pay, "pay", payLine(view, show, who));
  if (n && view.times > 1) {
    add(times.pay + SHOW.times, "times");
    add(times.pay + SHOW.sum, "sum");
  }
  show.left.forEach((_, i) => add(times.left[i], `left:${i}`));
  // If nothing was left behind the fact would come at once, and cover the umbrella.
  if (times.fact !== null) add(snapped ? Math.max(times.fact, stage.back + LANDING.cheer) : times.fact, "fact");
  else if (n) {
    add(stage.back - 0.4, "open");
    add((times.left.at(-1) ?? stage.back) + 0.4, "most", mostLine(view, show, who));
  }
  return list.sort((a, b) => a.at - b.at);
}

/* ------------------------------------------------------------------ */
/* Paper                                                               */
/* ------------------------------------------------------------------ */

/** "1,500 pounds" as a number and a word below it. */
function halves(text: string): [string, string] {
  if (text === "next to nothing") return ["next to", "nothing"];
  const cut = text.indexOf(" ");
  return cut < 0 ? [text, ""] : [text.slice(0, cut), text.slice(cut + 1)];
}

/** Pounds go without saying in a crowd. Ounces don't. */
const brief = (word: string): string => (word === "pounds" ? "" : word);

/** About how big a small, terse tag is, in scene units. */
function sizeOf(text: string): { wide: number; high: number } {
  const [number, word] = halves(text);
  return { wide: 26 + Math.max(26.5 * ems(number), 24 * ems(brief(word))), high: brief(word) ? 59 : 37 };
}

/** What it says on a crate. `text` null is still a secret. `from` is which edge sits at `y`. */
function Tag({ text, name, y, from = "middle", small, terse, x = 0 }: { text: string | null; name?: string; y: number; from?: "middle" | "bottom"; small?: boolean; /** Pounds go without saying. */ terse?: boolean; x?: number }) {
  const [number, word] = text === null ? ["?", ""] : halves(text);
  const unit = terse ? brief(word) : word;
  return (
    <div className="cow-hold" style={{ transform: `translate(${x / 16}rem,${y / 16}rem) translate(-50%,${from === "middle" ? "-50%" : "-100%"})` }}>
      <span key={text ?? "?"} className={cx("cow-tag", text !== null && "cow-flip")} style={small || number.length > 7 ? { fontSize: "1.5rem" } : undefined}>
        {name && <small>{name}</small>}
        {number}
        {unit && <small>{unit}</small>}
      </span>
    </div>
  );
}

function Sign({ view, wait }: { view: View; wait: number | null }) {
  const { limit } = view;
  if (!limit) return null;
  const number = limit.n.toLocaleString("en-US");
  const unit = limit.unit[limit.n === 1 ? 0 : 1];
  const note = view.kind === "luggage";
  return (
    <div className="cow-sign cow-fade" data-note={note ? "" : undefined} data-new={wait === null ? undefined : ""} style={{ "--wait": `${wait}s` } as CSSProperties}>
      <div className="cow-board" style={{ fontSize: `${note ? noteType(unit) : 1.45}rem` }}>
        {note && <Pin />}
        <span>Holds</span>
        <b style={{ fontSize: `${Math.min(3, 7.6 / ems(number))}rem`, lineHeight: 0.98 }}>{number}</b>
        <span>{unit}</span>
      </div>
      {view.phase !== "show" && (
        <p className="cow-plate">
          If it snaps, the lightest gets <b>{view.salvage}</b>
        </p>
      )}
    </div>
  );
}

/** What holds the paper up on the luggage crossing. */
function Pin() {
  return (
    <svg viewBox="0 0 24 24" className="absolute -top-[0.8rem] left-[calc(50%-0.8rem)] w-[1.6rem]" aria-hidden>
      <circle cx="12" cy="12" r="8.5" fill="#b98cff" stroke="#22143f" strokeWidth="4" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Things to carry                                                     */
/* ------------------------------------------------------------------ */

function Carried({ table, item, still }: { table: TableView; item: PileItem; still: boolean }) {
  if (item.look === "suitcase") return <SuitcaseArt avatar={table.who(item.owner!).avatar} id={`carry-${item.id}`} />;
  return <CrateArt id={item.id} look={item.look} passenger={isCow(item.id)} still={still} />;
}

interface Shelf {
  x: number[];
  gap: number;
  size: number;
}

/** Where the things stand on the rock in front. Five crates leave a gap for the sign behind them. */
function shelf(n: number): Shelf {
  if (n === 5) return { x: [76, 268, 460, 772, 964], gap: 192, size: 0.8 };
  const gap = Math.min(208, 1224 / n);
  return { x: Array.from({ length: n }, (_, i) => 608 + (i - (n - 1) / 2) * gap), gap, size: Math.min(0.8, (gap - 10) / 172) };
}

/** The same at the end of the show: on whichever side nobody is standing, as long as there is room. `guest` is still on the bridge, and wants to be seen. */
function leftovers(n: number, snapped: boolean, guest: boolean): Shelf {
  if (n > 4) return shelf(n);
  const gap = n === 4 ? 192 : 206;
  const x = (from: number) => Array.from({ length: n }, (_, i) => from + i * gap);
  if (snapped) return { x: x((n === 4 ? 1132 : 1088) - (n - 1) * gap), gap, size: 0.8 };
  if (!guest) return { x: x(n < 3 ? 250 : 92), gap, size: 0.8 };
  return { x: n < 3 ? x(400) : [70, ...x(340).slice(0, -1)], gap, size: 0.8 };
}

/** The cow stands to the right of the sign. Behind the first three there are people, and she is taller than a crate. */
function inOrder(pile: readonly PileItem[]): PileItem[] {
  const all = [...pile];
  const at = all.findIndex((x) => isCow(x.id));
  if (at >= 0 && at < 3 && all.length === 5) [all[at], all[4]] = [all[4], all[at]];
  return all;
}

/* ------------------------------------------------------------------ */
/* The TV                                                              */
/* ------------------------------------------------------------------ */

export function Tv({ view, table }: TvProps<View>) {
  const [first] = useState(view.phase === "over" ? 0 : view.crossing);
  if (view.phase === "over") return <Evening view={view} table={table} />;
  return <Crossing key={view.crossing} view={view} table={table} opening={view.crossing === 1 && first === 1} />;
}

type Refs<T> = React.RefObject<Record<string, T | null>>;
const useRefs = <T,>(): Refs<T> => useRef<Record<string, T | null>>({});

/** One crossing, from the sign swinging in to everybody back on dry land. */
function Crossing({ view, table, opening }: { view: View; table: TableView; opening: boolean }) {
  const { phase, show, kind, passenger } = view;
  const pile = useMemo(() => inOrder(view.pile), [view.pile]);
  const { calm } = table;
  const showing = phase === "show" && !!show;
  const packing = phase === "pack" || (phase === "lock" && view.from === "pack");
  /** Everybody who is here. Whoever has gone home still crosses if they had picked something. */
  const here = table.seats
    .filter((s) => !s.gone || (showing && show!.trip.walk.some((w) => w.id === s.id)))
    .map((s) => s.id)
    .join(" ");
  const seats = useMemo(() => here.split(" ").filter(Boolean), [here]);
  const people = table.seats.map((s) => `${s.id}\t${s.avatar}\t${s.name}`).join("\n");
  const [who, heads] = useMemo(() => {
    const all = people.split("\n").map((p) => p.split("\t"));
    const name: Who = (id) => all.find((p) => p[0] === id)?.[2] ?? "Someone";
    return [name, Object.fromEntries(all.map(([id, avatar]) => [id, headOf(Number(avatar))]))];
  }, [people]);
  const stage = useMemo(() => (showing && show ? direct(show, seats, passenger?.id ?? null, heads, calm) : null), [showing, show, seats, passenger, heads, calm]);
  const moments = useMemo(() => (stage && show ? momentsOf(view, show, stage, who, calm) : []), [stage, show, view, who, calm]);

  const trip = show?.trip;
  const walk = useMemo(() => trip?.walk ?? [], [trip]);
  const n = walk.length;
  const crowd = n >= CROWD;
  const home = useMemo(() => homes(seats.length), [seats]);
  const boards = planksOf(kind);
  /** Things on the bridge are a little smaller when everybody is. */
  const box = (stage?.size ?? 148) / 200;
  const luggage = view.kind === "luggage";
  /** How much higher everybody's tag hangs, so that no number covers the one next to it. Only a crowd stands that close. */
  const lift = useMemo(() => {
    if (!stage || !crowd) return [];
    const { on, climb, verdict } = stage.show.times;
    // From when somebody isn't the newest any more until the end, and the bridge sinks a little with everybody who comes.
    const when = [...on.slice(2), verdict].map((t) => t - 0.05);
    return lifts(
      walk.map((w, i) => {
        const item = pile.find((p) => p.id === w.what);
        const cow = isCow(w.what);
        const up = !item ? 0 : item.owner ? HANDLE * box + 18 : (cow ? 90 : labelAt(item.look)) * box;
        return { x: stage.x[i] - (cow ? 34 * box : 0), y: when.map((t) => (t >= (on[i + 1] ?? climb) ? stage.thing(i, t, 0).y - up : null)), ...sizeOf(luggage ? w.weight.toLocaleString("en-US") : pounds(w.weight)) };
      }),
    );
  }, [stage, crowd, walk, pile, box, luggage]);
  const standing = seats.length > 6 ? 0.68 : 0.74;

  /* ---- the way in ---- */
  const [born] = useState(() => performance.now() / 1000);
  // Everything slides in as a crossing begins. Whoever opens the TV in the middle of one finds it there.
  const [enters] = useState(() => !calm && !showing && (packing || !table.clock || table.clock.total - (table.clock.deadline - table.serverNow()) < 2500));
  const wait = opening ? 0.8 : 0.25;
  useEffect(() => {
    if (!enters || phase !== "pick") return;
    const from = Math.max(0, born + wait - performance.now() / 1000);
    if (from <= 0 && performance.now() / 1000 - born > wait + 1) return;
    fx.knock(from + 0.42, 0.5);
    fx.creak(from + 0.5, 0.4, 0.06);
    for (let i = 0; i < pile.length; i++) fx.thud(from + 0.7 + i * 0.12, 0.26);
    // Once, when the pile first turns up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enters, phase === "pick"]);

  /* ---- what the room hears ---- */
  const thick = kind === "string" ? 0 : kind === "big" ? 2 : 1;
  const { past, line } = useMoments(table, moments, `${view.crossing}:${phase}`, (what) => {
    const [name, of] = what.split(":");
    const i = Number(of);
    if (!stage || !show) return;
    if (name === "on") {
      const share = walk[i].weight / show.trip.limit;
      // A step lower with everybody who comes, and the ropes have an opinion.
      marimba(NOTES[Math.min(i, 9)], 0, 0.5);
      if (share > 0.2) fx.thud(0, Math.min(0.85, 0.3 + share));
      fx.creak(0.12, 0.25 + Math.min(0.7, share * 1.2), 0.07 + Math.min(0.1, share * 0.16));
      if (isCow(walk[i].what)) clonk(0.05);
    } else if (name === "already") fx.creak(0, 0.4, 0.08);
    else if (name === "hush") fx.creak(0.45, 0.75, 0.09);
    else if (name === "chew") clonk(0.2, 0.14);
    else if (name === "block") {
      const at = walk.findIndex((w) => w.id === stage.blocks[i].id);
      if (at < 0) fx.thud(0, 0.24);
      else marimba(NOTES[Math.min(at, 9)], 0, 0.42);
    } else if (name === "rise") {
      // Always up to the same note, wherever it stops.
      if (!calm) tone({ f: 165, len: show.times.verdict - stage.rises, type: "triangle", gain: 0.2, to: 620, attack: 0.05, flat: true });
    } else if (name === "verdict" && n && !show.trip.snapped) fx.boing(0.02, 0.2);
    else if (name === "land") {
      fx.thud(0, 0.4);
      fx.ding(0, 0.4);
    } else if (name === "ping") {
      ping([84, 81, 77, 72][i], thick / 2);
      if (i === SNAP.ropes - 1 && kind === "big") fx.thud(0, 0.5);
    } else if (name === "drop" && !calm) fx.fall(0, 0.5, 0.16);
    else if (name === "splash") fx.splash(0, Math.min(0.34, 0.9 / n + 0.1));
    else if (name === "plop") fx.thud(0, 0.2);
    else if (name === "last") {
      if (isCow(walk[n - 1].what)) moo(0, 0.42);
      else if (!calm) fx.fall(0.1, 0.6, 0.18);
    } else if (name === "big") {
      if (show.trip.blamed[0] !== walk[i].id && !isCow(walk[i].what)) return;
      fx.boom(0, 0.42);
      fx.splash(0.04, 0.5);
      if (isCow(walk[i].what)) moo(0.75, 0.42, true);
    } else if (name === "pay") {
      const { saved, tied, points } = show.trip;
      if (saved) [76, 79, 84, 83, 79, 76].forEach((m, k) => bell(m, k * 0.24, 0.2));
      else if (tied.length) {
        fx.slap(SNAP.fold, 0.4);
        return;
      }
      if (Object.values(points).some((p) => p > 0)) cue("score");
    } else if (name === "let" && !calm) fx.fall(0, 0.5, 0.2);
    else if (name === "times") fx.pop(0, 0.3);
    else if (name === "sum") fx.coins(0, 4);
    else if (name === "back") {
      for (let k = 0; k < Math.min(4, n); k++) fx.slap(0.4 + k * 0.12, 0.16);
    } else if (name === "dry") fx.pop(0, 0.2);
    else if (name === "cow") clonk();
    else if (name === "left") marimba([60, 64, 67, 72, 76, 79, 84, 88, 91][Math.min(i, 8)], 0, 0.34);
  });
  const snapped = showing && !!trip?.snapped;
  /** After a snap: everybody is back where they came from, or on the way there. */
  const ashore = snapped && past("back");
  /** The sign stands in front of whoever walks past, until nobody has to add up any more. */
  const signZ = snapped && past("pay") ? 3 : 22;
  const fallen = snapped && past("ping:0");
  const paid = showing && past("pay");
  const holds = showing && !snapped && past("verdict");

  // The band plays while people talk, tiptoes over the bridge, and shuts up when it matters.
  const quiet = showing && (past("hush") || (n === 1 && past("climb"))) && !(holds || paid);
  useMusic(table, quiet ? null : "walk", phase === "lock" || (showing && !past("verdict") && n > 0) ? "tense" : showing && fallen ? "soft" : "easy");

  /* ---- the line ---- */
  /** Before the show it hangs on the clock: see Talk, which tells us as much as we need. */
  const [asks, setAsks] = useState(false);
  const [late, setLate] = useState(false);
  const fact = showing && past("fact") ? show!.fact : null;
  const text = fact ? fact.why : (line ?? (n ? "Here they go." : null));
  const asking = phase === "pick" && asks ? view.versus : null;

  /* ---- movement ---- */
  const world = useRef<HTMLDivElement>(null);
  const rock = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const figure = useRefs<HTMLDivElement>();
  const thing = useRefs<HTMLDivElement>();
  const tag = useRefs<HTMLDivElement>();
  const gain = useRefs<HTMLDivElement>();
  const tiny = useRefs<HTMLDivElement>();
  const plank = useRefs<HTMLDivElement>();
  const splash = useRefs<HTMLDivElement>();
  const guest = useRef<HTMLDivElement>(null);
  const brolly = useRef<HTMLDivElement>(null);
  const canopy = useRef<SVGGElement>(null);
  const rise = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLDivElement>(null);
  const gauge = useRef<HTMLDivElement>(null);
  /** When somebody turned up on the bank. Those who were there when the crossing began have always been there. */
  const arrived = useRef<Record<PlayerId, number>>({});
  const leaving = useRef<number | null>(null);
  const passengerIn = passenger !== null;
  const inside = view.in;

  const draw = useCallback(
    (t: number) => {
      const idle = calm ? 0 : performance.now() / 1000;
      const now = performance.now() / 1000;
      const e = look(view, table, t);
      put(world.current, "transform", move(push(e, 1), 0));
      put(rock.current, "transform", move(0, (1 - e.ledge) * 220));
      put(rock.current, "display", e.ledge > 0 ? "block" : "none");
      put(veil.current, "opacity", e.veil.toFixed(2));
      put(veil.current, "display", e.veil > 0 ? "block" : "none");

      /* The bridge: every piece is sheared so that its ends meet its neighbours'. */
      const w = SPAN / boards;
      const sway = restSag(passengerIn) + Math.sin(idle * 1.3) * 1.6;
      const at = (x: number) => (stage ? stage.deck(x, t, idle) : hang(x, sway));
      const verdict = stage && trip?.snapped ? stage.show.times.verdict : null;
      let y0 = at(LEFT);
      for (let i = 0; i < boards; i++) {
        const x0 = LEFT + i * w;
        const y1 = at(x0 + w);
        const slope = (y1 - y0) / w;
        let css = `${move(x0, y0)} matrix(1,${slope.toFixed(4)},0,1,0,0)`;
        let seen = true;
        const u = (i + 0.5) / boards;
        if (verdict !== null && t >= verdict) {
          const own = stumpOf(boards);
          const end = i < own ? -1 : i >= boards - own ? 1 : 0;
          const nth = end < 0 ? i : boards - 1 - i;
          const since = t - verdict - (calm ? FADE : (1 - u) * SNAP.rope * (SNAP.ropes - 1));
          if (calm && (!end || since < 0)) seen = false;
          else if (end && since > 0) {
            // What is still tied up swings down against the rock.
            const start = Math.atan(slope) * end * -1;
            const p = dangling(end, nth, own, w, calm ? LIMP : LIMP - Math.abs((LIMP - start) * Math.cos(4.6 * since)) * Math.exp(-1.5 * since));
            css = `${move(p.x, p.y)} rotate(${p.turn.toFixed(3)}rad)`;
          } else if (!end && since > 0) {
            // A few planks don't notice at first.
            const fell = since - (i * 5) % 7 / 40 - (i % 6 === 2 ? 0.75 : 0);
            const drop = fell > 0 ? 0.5 * 2100 * fell * fell : 0;
            const spin = fell > 0 ? (i % 2 ? 1 : -1) * fell * (1.3 + (i % 3) * 0.5) : 0;
            css = `${move(x0, y0 + drop)} rotate(${(Math.atan(slope) + spin).toFixed(3)}rad)`;
            seen = drop < 420;
          }
        }
        for (const side of ["back", "front"]) {
          const el = plank.current[`${side}:${i}`];
          appear(el, seen, calm);
          if (seen) put(el, "transform", css);
        }
        y0 = y1;
      }

      /* People */
      if (phase === "lock" && view.from === "pick") leaving.current ??= now;
      else leaving.current = null;
      seats.forEach((id, i) => {
        const el = figure.current[id];
        const spot = home.at[i];
        if (!stage) {
          const here = !packing || inside.includes(id);
          // Whoever was on the far bank a moment ago comes trotting back, the first in the row first.
          if (here) arrived.current[id] ??= now - born > 0.5 ? now : e.far && !calm ? now + 0.12 + 0.05 * (seats.length - 1 - i) : -Infinity;
          // Off to get their things, all at once.
          const run = leaving.current === null || calm ? 0 : easeInOut(ramp(now - leaving.current, 0.04 * (seats.length - 1 - i), 0.9));
          const k = here ? (calm ? 1 : ramp(now - arrived.current[id], 0, 0.7)) : 0;
          const x = spot.x - (1 - k * (2 - k)) * 560 - run * 620;
          appear(el, here, calm);
          put(el, "transform", move(x, spot.y - (k < 1 || run ? Math.abs(Math.sin(idle * 13)) * 6 : 0)));
          put(el, "data-walk", (k < 1 && k > 0) || run > 0 ? "yes" : "no");
          appear(thing.current[`bag:${id}`], here, calm);
          put(thing.current[`bag:${id}`], "transform", move(x + home.size * 0.26, spot.y + 6));
          return;
        }
        const p = stage.person(id, t, idle);
        appear(el, !p.out, calm);
        put(el, "transform", move(p.x, p.y, p.turn ? ` rotate(${p.turn.toFixed(2)}deg)` : ""));
        put(el, "data-walk", p.walk ? "yes" : "no");
        const floats = stage.show.trip.saved === id;
        // Beside the umbrella, and not on that side of it where the sign is going to be.
        const beside = spot.x > 340 - PAN ? [-0.86, 0.95] : [0.86, 0.7];
        put(gain.current[id], "transform", floats ? move(p.x + stage.size * beside[0], p.y - stage.size * beside[1]) : move(p.x, p.y - stage.size * (heads[id] + 0.14)));
        appear(gain.current[id], !p.out, calm);
        const d = stage.distant(id, t);
        appear(tiny.current[id], !d.out, calm);
        put(tiny.current[id], "transform", move(d.x + push(e, 0.34) - push(e, 1), FAR_PATH.y - (calm ? 0 : Math.abs(Math.sin(idle * 9 + i)) * 2.5)));
      });
      if (!stage) return;

      /* What they carry, and what that does to the river */
      stage.show.trip.walk.forEach((_, i) => {
        const o = stage.thing(i, t, idle);
        for (const el of [thing.current[i], tag.current[i]]) {
          appear(el, !o.out, calm);
          put(el, "transform", move(o.x, o.y, `${o.turn ? ` rotate(${o.turn.toFixed(2)}deg)` : ""}${o.scale === 1 ? "" : ` scale(${o.scale.toFixed(3)})`}`));
        }
        const s = stage.splash[i];
        const by = (from: number | null) => (from !== null && t >= from && t < from + 0.62 ? (t - from) / 0.62 : -1);
        const heavy = by(s.thing);
        const k = heavy >= 0 ? heavy : by(s.person);
        put(splash.current[i], "display", k < 0 ? "none" : "block");
        if (k >= 0) {
          const { what, id } = walk[i];
          const big = heavy < 0 ? 0.62 : isCow(what) ? 2.3 : stage.show.trip.blamed.includes(id) ? 1.5 : 0.45;
          put(splash.current[i], "transform", move(stage.x[i], TREES + 6 + 44 * k, ` scale(${(big * (0.7 + 0.4 * k)).toFixed(3)},${(big * Math.sin(Math.min(1, k * 1.25) * Math.PI)).toFixed(3)})`));
        }
      });
      const p = stage.passenger(t, idle);
      appear(guest.current, !p.out, calm);
      put(guest.current, "transform", move(p.x, p.y));
      const u = stage.umbrella(t, idle);
      appear(brolly.current, u !== null, calm);
      if (u) {
        const alone = stage.under.length === 1;
        const top = Math.max(...stage.under.map((id) => heads[id]));
        const high = stage.size * (alone ? top + 0.02 : top + 0.2);
        const lean = (u.turn * Math.PI) / 180;
        const side = alone ? stage.size * 0.25 : 0;
        const k = (stage.size / 200) * (alone ? 1 : 1.2);
        put(brolly.current, "transform", move(u.x + side * Math.cos(lean) + high * Math.sin(lean), u.y - high * Math.cos(lean) + side * Math.sin(lean), ` rotate(${u.turn.toFixed(2)}deg) scale(${k.toFixed(3)})`));
        put(canopy.current, "transform", `scale(${u.open.toFixed(3)},1)`);
      }

      /* The board: a window that opens upwards, with the blocks standing still behind it. */
      const high = Math.min(GAUGE.most, stage.load(t));
      const closed = mark(GAUGE.most - high);
      put(rise.current, "transform", move(0, closed));
      put(fill.current, "transform", move(0, -closed));
      put(gauge.current, "transform", move(GAUGE.x, GAUGE.foot + stage.sunk(t)));
    },
    [view, table, calm, stage, trip, walk, boards, seats, home, packing, phase, born, passengerIn, inside, heads, world, rock, veil, figure, thing, tag, gain, tiny, plank, splash, guest, brolly, canopy, rise, fill, gauge],
  );
  useFrames(table, draw);

  /* ---- faces and hands ---- */
  const carries = (i: number) => {
    const { id, what } = walk[i];
    const { avatar } = table.who(id);
    return carrying(avatar, isCow(what));
  };
  const under = stage?.under ?? [];
  const pose = (id: PlayerId): Pick<React.ComponentProps<typeof Figure>, "mood" | "l" | "r" | "flip" | "hat" | "hop"> => {
    if (!showing || !trip) {
      const ready = inside.includes(id);
      if (phase === "lock" && !packing) return { mood: "happy", l: "hang", r: "hang" };
      return ready ? { mood: "sly", l: "hip", r: packing ? "hang" : "hip", hop: true } : { mood: late ? "think" : "idle", l: "hang", r: "hang" };
    }
    const i = walk.findIndex((w) => w.id === id);
    if (i < 0) return { mood: "happy", l: "hang", r: "hang" };
    const { avatar } = table.who(id);
    const hands = carries(i);
    if (!snapped) {
      if (past("verdict")) return { mood: "win", ...(past("down") ? { l: "up", r: "up" } : hands) };
    } else if (fallen) {
      const c = headOf(avatar);
      if (trip.saved === id) {
        const reach = { l: { x: 34, y: 150, bend: -16 }, r: { x: 150, y: 222 - (c + 0.02) * 200, bend: 18 } };
        if (past("dry")) return { mood: "win", l: "up", r: "up" };
        return past("drop") ? { mood: past("blame") ? "happy" : "shock", ...reach } : { mood: "shock", ...hands };
      }
      if (past("back") && (!trip.tied.includes(id) || past("let"))) return { mood: trip.blamed.includes(id) ? "sly" : "deadpan", l: "hang", r: "hang", hat: <Weed /> };
      if (trip.tied.includes(id) && past("drop") && stage) {
        const nth = under.indexOf(id) - (under.length - 1) / 2;
        const top = Math.max(...under.map((o) => heads[o]));
        const pole = { x: 100 - (nth * stage.bunch * 200) / stage.size, y: 222 - (top + 0.2) * 200 - ((under.indexOf(id) * 17) % 50) };
        const right = pole.x > 100;
        return { mood: past("pay") ? "shock" : past("blame") ? "happy" : "shock", l: right ? "hang" : { ...pole, bend: -14 }, r: right ? { ...pole, bend: 14 } : "hang" };
      }
      return { mood: "shock", ...(past("drop") ? { l: "up", r: "up" } : hands) };
    }
    const lastOn = past(`on:${n - 1}`);
    if (past("climb")) return { mood: "think", ...hands };
    if (n > 1 && i === n - 1) return { mood: lastOn ? "happy" : "idle", ...hands };
    // Dead still, looking left.
    if (past("hush") && !lastOn) return { mood: "sly", flip: true, ...hands };
    const jolted = walk.some((_, j) => j > i && past(`heavy:${j}`) && !past(`easy:${j}`));
    return { mood: jolted ? "shock" : lastOn ? "think" : "idle", ...hands };
  };

  /** The rock came up again at the end, and this is what's on it: the things nobody took, or everybody's suitcase from the lightest to the heaviest. */
  const later = showing && past("on:0");
  const rocky = !later ? pile : luggage ? [...pile].sort((a, b) => show!.weights[a.id] - show!.weights[b.id]) : pile.filter((x) => show!.left.includes(x.id));
  const goods = later ? leftovers(rocky.length, snapped, passenger !== null) : shelf(Math.max(1, pile.length));
  /** She climbs out as well, with whoever else brought her. */
  const cows = later && trip ? Math.min(4, wetCows(trip)) : 0;
  const seenWeight = (id: string) => later && (!show!.left.includes(id) || show!.left.some((x, i) => x === id && past(`left:${i}`)));
  const nameOf = (item: PileItem) => (item.owner ? who(item.owner) : item.name);
  const points = trip?.points ?? {};

  return (
    <Scene className={calm ? "cow-calm" : undefined}>
      <div className="cow-clip">
        <div ref={world} className="cow-world">
          {/* The long way round */}
          {showing &&
            seats
              .filter((id) => points[id] === undefined)
              .map((id) => (
                <div key={id} ref={(el) => void (tiny.current[id] = el)} className="party-at" style={{ zIndex: 1, display: "none", fontSize: `${FAR_PATH.size / 16}rem` }}>
                  <div className="cow-body">
                    <Puppet index={table.who(id).avatar} still l="hang" r="hang" />
                  </div>
                </div>
              ))}

          <div className="party-at" style={{ zIndex: 2, transform: move(LEFT, LAND) }}>
            <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
              <Post kind={kind} side="back" x3={view.times > 1} />
              <g transform={`translate(${SPAN} 0)`}>
                <Post kind={kind} side="back" />
              </g>
            </svg>
          </div>
          {!packing && (
            <Prop z={signZ}>
              {([["#22143f", 21], ["#a86d40", 11]] as const).map(([c, w]) => (
                <path key={c} d={`M${SIGN.x} ${LAND + 14}V${SIGN.y + 8}`} stroke={c} strokeWidth={w} strokeLinecap="round" />
              ))}
            </Prop>
          )}
          <div className="party-at" style={{ zIndex: signZ, transform: move(SIGN.x, SIGN.y) }}>
            <Sign key={packing ? "none" : "sign"} view={view} wait={enters ? wait : null} />
          </div>

          {Array.from({ length: boards }, (_, i) => (
            <Prop key={`back:${i}`} z={4} ref={(el) => void (plank.current[`back:${i}`] = el)}>
              <Segment kind={kind} side="back" i={i} />
            </Prop>
          ))}

          {/* Somebody was here first */}
          {passenger && (
            <div ref={guest} className="party-at" style={{ zIndex: ashore ? 23 : 12, transform: move(MIDDLE, hang(MIDDLE, restSag(true))) }}>
              <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
                {/* The cow looks at the people, and stays in the picture. */}
                <g transform={`scale(${isCow(passenger.id) ? -standing : standing} ${standing})`}>
                  <CrateArt id={passenger.id} look={passenger.look} passenger many={passenger.many} still={calm} />
                </g>
              </svg>
              {!fallen && <Tag name={past("on:0") ? undefined : passenger.name} text={past("already") && trip ? pounds(trip.already) : null} x={showing ? 0 : Math.min(0, 86 - (ems(passenger.name) * 23) / 2)} y={-heightOf(passenger.id, passenger.look) * standing - 8} from="bottom" small terse={crowd} />}
            </div>
          )}

          {seats.map((id, i) => {
            const s = table.who(id);
            const at = walk.findIndex((w) => w.id === id);
            const over = showing && !snapped && past("down");
            const z = over ? (stage?.behind(id) ? 6 : 10) : showing ? 10 : 10 + (home.at[i].y > LAND ? 2 : 0);
            return (
              <div key={id} className="contents">
                <Figure ref={(el) => void (figure.current[id] = el)} avatar={s.avatar} size={showing && !(ashore && trip!.saved !== id) ? (stage?.size ?? home.size) : home.size} z={z} calm={calm} {...pose(id)} />
                {packing && (
                  <Prop z={z + 1} ref={(el) => void (thing.current[`bag:${id}`] = el)} hidden>
                    <g transform={`scale(${(home.size / 200) * 0.62})`}>
                      <SuitcaseArt avatar={s.avatar} />
                    </g>
                  </Prop>
                )}
                {showing && paid && !past("fact") && !(trip!.saved === id && past("dry")) && (points[id] ?? 0) > 0 && at >= 0 && (
                  <div ref={(el) => void (gain.current[id] = el)} className="party-at" style={{ zIndex: 50, display: "none" }}>
                    <span className="cow-gain">
                      {/* On the last crossing: +33, x3, +99. */}
                      {past("times") && !past("sum") ? (
                        <b key="times" className="party-gain" style={{ fontSize: `${crowd ? 2 : 2.8}rem` }}>
                          x{view.times}
                        </b>
                      ) : (
                        <Gain key={past("sum") ? "sum" : "once"} n={past("sum") || view.times === 1 ? points[id] : Math.round(points[id] / view.times)} size={crowd ? 2 : past("sum") ? 3.2 : 2.8} />
                      )}
                    </span>
                  </div>
                )}
              </div>
            );
          })}

          {walk.map((w, i) => {
            const item = pile.find((p) => p.id === w.what);
            if (!item) return null;
            const known = past(`on:${i}`);
            const cow = isCow(item.id);
            const weight = !known ? null : luggage ? w.weight.toLocaleString("en-US") : pounds(w.weight);
            /** In a crowd whoever came last also says what it is, until the very last one needs the room. */
            const fresh = crowd && known && !past(`on:${i + 1}`) && !past(i === n - 2 ? "enter" : "climb");
            const high = known ? (lift[i] ?? 0) : 0;
            // On the boards of a crate, on the handle of a suitcase, on her side.
            const [y, from] = fresh ? ([-heightOf(item.id, item.look) * box - 5, "bottom"] as const) : item.owner ? ([-HANDLE * box - high, "bottom"] as const) : ([-(cow ? 90 : labelAt(item.look)) * box - high, "middle"] as const);
            if (item.owner && past("open")) return null;
            return (
              <div key={w.id} className="contents">
                <div ref={(el) => void (thing.current[i] = el)} className="party-at" style={{ zIndex: fresh ? 16 : past("down") ? (stage?.behind(w.id) ? 7 : 14) : trip!.saved === w.id && past("drop") ? 14 : 8, display: "none" }}>
                  <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
                    <g transform={`scale(${box})`}>
                      <Carried table={table} item={item} still={calm} />
                    </g>
                  </svg>
                </div>
                {/* In front of everybody's crates and not only their own, and in a crowd in front of everybody's hands, until it all comes down. */}
                {!past("down") && !(fallen && (cow || (past("drop") && trip!.saved === w.id))) && (
                  <div ref={(el) => void (tag.current[i] = el)} className="party-at" style={{ zIndex: fresh ? 16 : crowd && !fallen ? 13 : 9, display: "none" }}>
                    <Tag name={fresh ? nameOf(item) : undefined} text={weight} y={y} x={cow && !fresh ? -34 * box : 0} from={from} small={crowd || cow} terse={crowd && !fresh} />
                  </div>
                )}
              </div>
            );
          })}

          <Prop z={9} ref={brolly} hidden>
            <UmbrellaArt canopy={canopy} />
          </Prop>

          {Array.from({ length: boards }, (_, i) => (
            <Prop key={`front:${i}`} z={20} ref={(el) => void (plank.current[`front:${i}`] = el)}>
              <Segment kind={kind} side="front" i={i} torn={fallen ? (i === stumpOf(boards) - 1 ? 1 : i === boards - stumpOf(boards) ? -1 : undefined) : undefined} />
            </Prop>
          ))}
          <Prop z={21}>
            <g transform={`translate(${LEFT} ${LAND})`}>
              <Post kind={kind} side="front" />
            </g>
            <g transform={`translate(${RIGHT} ${LAND})`}>
              <Post kind={kind} side="front" />
            </g>
          </Prop>

          {/* What it all adds up to */}
          <div ref={gauge} className="party-at" style={{ zIndex: 30, transform: move(GAUGE.x, GAUGE.foot) }}>
            <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
              <Staff />
            </svg>
            {stage && n > 0 && <Blocks table={table} stage={stage} seen={(j) => !calm || past("verdict") || past(`block:${j}`)} rise={rise} fill={fill} />}
            <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
              <Limit />
            </svg>
          </div>

          {snapped &&
            walk.map((w, i) => (
              <Prop key={w.id} z={36} ref={(el) => void (splash.current[i] = el)} hidden>
                <SplashArt />
              </Prop>
            ))}
          <Prop z={40}>
            <Treetops />
          </Prop>
        </div>

        {/* The things nobody is carrying yet */}
        <div ref={rock} style={{ zIndex: 50, display: "none" }}>
          <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
            <Rock />
          </svg>
          {rocky.map((item, i) => {
            const known = seenWeight(item.id);
            const suitcase = item.look === "suitcase";
            const weight = known ? show!.weights[item.id] : null;
            const label = nameOf(item);
            /** So many suitcases that their names take turns: one high, one low. There is no room for a number below the low ones, so then it goes on the handle. */
            const turns = rocky.length > 6;
            const room = goods.gap / (turns ? 9 : 16) - 0.4;
            const type = turns ? Math.max(1.4, Math.min(1.55, (room + 0.2) / ems(label))) : nameType(label, room);
            return (
              <div key={item.id} className="party-at" style={{ transform: move(goods.x[i], LEDGE + 7) }}>
                <div className="cow-slide cow-fade" data-new={enters && !view.question ? "" : undefined} style={{ "--wait": `${wait + 0.3 + i * 0.12}s` } as CSSProperties}>
                  <div className="cow-hop" data-hop={asking?.includes(item.id) && !calm ? "" : undefined}>
                    <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
                      <g transform={`scale(${goods.size})`}>{suitcase ? <SuitcaseArt avatar={table.who(item.owner!).avatar} id={`rock-${item.id}`} /> : <CrateArt id={item.id} look={item.look} still={calm} />}</g>
                    </svg>
                    {weight !== null && !suitcase && <Tag text={pounds(weight)} y={-labelAt(item.look) * goods.size} />}
                    {weight !== null && suitcase && turns && <Tag text={weight.toLocaleString("en-US")} y={-HANDLE * goods.size} from="bottom" small />}
                  </div>
                  <p className="cow-name" style={{ left: `${-room / 2}rem`, width: `${room}rem`, fontSize: `${type}rem`, whiteSpace: turns ? "nowrap" : undefined, marginTop: turns && i % 2 ? "1.6rem" : undefined }}>
                    {label.replaceAll("-", UNBROKEN)}
                    {weight !== null && suitcase && !turns && <b className="cow-flip">{weight.toLocaleString("en-US")}</b>}
                  </p>
                </div>
              </div>
            );
          })}
          <Prop z={1}>
            {Array.from({ length: cows }, (_, i) => (
              <g key={i} transform={`translate(${330 - i * Math.min(150, 260 / Math.max(1, cows - 1))} ${LEDGE + 7}) scale(0.62)`}>
                <CowArt still={calm} />
                <g transform="translate(84 -194)">
                  <Weed />
                </g>
              </g>
            ))}
          </Prop>
        </div>
        <div ref={veil} className="cow-veil" />
      </div>

      {phase === "pack" && view.question && (
        <p className="cow-question cow-fade">
          <Pin />
          {view.question.ask}
        </p>
      )}

      <div className="absolute inset-x-0 top-0 z-60 flex flex-col items-center gap-[0.2rem]">
        <Rounds label="Crossing" n={view.crossing} of={view.crossings} />
        {!showing ? <Talk key={table.step} view={view} table={table} who={who} onAsk={setAsks} onLate={setLate} /> : text && <Words key={text} title={fact ? factTitle(fact) : null} text={text} alarm={fallen && text === line && !past("blame")} />}
      </div>
    </Scene>
  );
}

/** What the TV says while people talk. It looks at the clock five times a second, so that nothing else has to. */
function Talk({ view, table, who, onAsk, onLate }: { view: View; table: TableView; who: Who; /** The two crates it is asking about get to hop. */ onAsk: (asks: boolean) => void; /** Ten seconds left: time to look worried. */ onLate: (late: boolean) => void }) {
  const { seconds } = useClock(table);
  const left = seconds ?? 30;
  const text = talkLine(view, who, view.talked + Math.max(0, (table.clock?.total ?? 0) / 1000 - left), left);
  const asks = text === versus(view, who);
  const late = left < 10;
  useEffect(() => onAsk(asks), [asks, onAsk]);
  useEffect(() => onLate(late), [late, onLate]);
  return <Words key={text} title={null} text={text} />;
}

/** The one line. Long ones get smaller type, so that they stay on one line and out of everybody's hair. */
function Words({ title, text, alarm }: { title: string | null; text: string; /** No fading in. This one is a surprise. */ alarm?: boolean }) {
  return (
    <div className={cx("party-line flex-col gap-0!", !alarm && "cow-line")} style={{ fontSize: `${Math.max(1.6, Math.min(2.2, 64 / ems(text)))}rem`, color: alarm ? CORAL : undefined }}>
      {title && <span className="text-gold text-[1.5rem]">{title}</span>}
      <span>{text}</span>
    </div>
  );
}

/**
 * One block for everybody, as high as their share of what the bridge can hold.
 * Whatever was there before is grey. Everybody's colour is mixed into the
 * paper, because only one thing here may be red: what is too much.
 */
function Blocks({ table, stage, seen, rise, fill }: { table: TableView; stage: Stage; /** In calm mode they turn up one after the other. */ seen: (j: number) => boolean; rise: React.Ref<HTMLDivElement>; fill: React.Ref<HTMLDivElement> }) {
  const w = GAUGE.wide - 18;
  const h = mark(GAUGE.most);
  return (
    <div className="cow-gauge" style={{ left: `${-w / 32}rem`, top: `${-h / 16}rem`, width: `${w / 16}rem`, height: `${h / 16}rem` }} aria-hidden>
      <div ref={rise}>
        <div ref={fill}>
          <svg viewBox={`${-w / 2} ${-h} ${w} ${h}`}>
            <pattern id="cow-stripes" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="16" height="16" fill={CORAL} />
              <rect width="6" height="16" fill="#8f1f45" />
            </pattern>
            {stage.blocks.map((b, j) => {
              if (!seen(j)) return null;
              const part = (from: number, to: number, fill: string) => to > from && <rect x={-w / 2 + 1.5} y={-mark(to)} width={w - 3} height={Math.max(2, mark(to - from))} fill={fill} stroke="#22143f" strokeWidth="3.5" />;
              const top = Math.min(b.to, GAUGE.most);
              const avatar = b.id === null ? null : table.who(b.id).avatar;
              // Their face goes where most of the block is: below the line or above it.
              const [from, to] = top - 1 > 1 - b.from ? [Math.max(1, b.from), top] : [b.from, Math.min(1, top)];
              const high = mark(to - from);
              return (
                <g key={b.id ?? "guest"} className="cow-fade">
                  {part(b.from, Math.min(1, b.to), avatar === null ? "#a39fb8" : faded(memberOf(avatar).color))}
                  {part(Math.max(1, b.from), b.to, "url(#cow-stripes)")}
                  {avatar !== null && high >= 19 && (
                    <g transform={`translate(0 ${-mark(from) - high / 2})`}>
                      <Sticker avatar={avatar} r={Math.min(19, high / 2 - 2)} id={`block-${b.id}`} />
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
}
