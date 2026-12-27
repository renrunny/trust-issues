"use client";

/** Over the bridge, on every phone at the same instant. reel.ts knows where everything is; this moves it there. */

import { useCallback, useMemo, useRef, type ComponentProps, type RefObject } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId, SeatView, TableView } from "@/hub/contract";
import { cue, cx } from "@/hub/kit";
import { easeBack, fx, Gain, marimba, ramp, useFrames } from "@/party";
import { CrateArt, heightOf, labelAt, SuitcaseArt } from "./crates";
import { SHOW } from "./engine";
import { carrying, Figure, headOf } from "./figure";
import { bestLine, blameLine, payLine, pounds, thingLine, units, verdictLine, type Who } from "./lines";
import { Banks, Below, ClothArt, Hills, Layer, Name, Ripple, RiverPaint, Sign, Sky, Stone, WATER, Words } from "./pocketArt";
import { direct, FALL, OVER, SHUT, WIDE, woods, type Reel } from "./reel";
import type { PileItem, View } from "./rules";
import { appear, move, put, useMoments, type Moment } from "./scene";
import { clonk, moo, ping } from "./sounds";
import { isCow, LIMP } from "./stage";
import { Post, Prop, Segment, SplashArt, UmbrellaArt, Weed } from "./world";

type Show = NonNullable<View["show"]>;
type Refs = RefObject<Record<string, HTMLDivElement | null>>;
const useRefs = (): Refs => useRef<Record<string, HTMLDivElement | null>>({});
/** For what sways by itself, also during a pause. */
const drifting = (): number => performance.now() / 1000;
const soften = (k: number): number => 1 - (1 - k) ** 2;
/** Every step on the bridge is a step lower. */
const NOTES = [72, 67, 64, 60, 57, 55, 52, 50, 48, 45] as const;

function momentsOf(view: View, show: Show, reel: Reel, who: Who, calm: boolean): Moment[] {
  const { trip, times } = show;
  const { walk, snapped } = trip;
  const n = walk.length;
  const V = times.verdict;
  const list: Moment[] = [];
  const add = (at: number, name: string, say?: string | null) => list.push({ at, name, ...(say ? { say } : {}) });
  if (times.already !== null) add(times.already - 0.3, "guest");
  if (times.already !== null) add(times.already, "already");
  walk.forEach((w, i) => {
    add(i === n - 1 && times.hush !== null ? times.on[i] - 0.8 : i ? times.on[i] - Math.min(0.6, (times.on[i] - times.on[i - 1]) * 0.42) : Math.max(0.2, times.on[0] - 0.9), `come:${i}`);
    add(times.on[i], `on:${i}`);
    if (i > 0 && w.weight / trip.limit > 0.2) {
      add(times.on[i] + 0.08, `heavy:${i}`);
      add(times.on[i] + 0.6, `easy:${i}`);
    }
  });
  if (times.hush !== null) add(times.hush + 0.2, "hush");
  if (n) {
    add(times.climb - 0.55, "wide");
    add(times.climb, "climb");
    reel.lands.forEach((at, j) => add(at + 0.1, `block:${j}`));
    add(reel.creeps, "creep");
  }
  add(V, "verdict");
  if (n && !snapped) {
    add(V + 0.12, "held", verdictLine(view, show));
    add(V + OVER.land, "land");
    add(V + OVER.go + 0.6, "over");
    add(V + (calm ? OVER.go + 0.75 : OVER.down + 0.1), "down");
  } else if (n) {
    for (let k = 0; k < FALL.ropes; k++) add(V + k * FALL.rope, `ping:${k}`);
    add(V + 0.3, "snap", verdictLine(view, show));
    add(V + FALL.hang, "drop");
    add(times.blame!, "blame", blameLine(view, show, who));
    add(V + FALL.last, "last");
    // Nobody reads while they fall, and somebody comes down through the words.
    add(V + FALL.last + (calm ? 0.4 : 0.55), "deep");
    add(V + FALL.last + (calm ? 0.5 : FALL.splash), "river");
    if (trip.tied.length) {
      add(times.pay + SHUT.fold, "fold");
      add(times.pay + SHUT.drop, "let");
    }
  }
  if (n) add(times.pay, "pay", snapped ? payLine(view, show, who) : view.times > 1 ? null : bestLine(show, who));
  if (n && view.times > 1) {
    add(times.pay + SHOW.times, "times");
    add(times.pay + SHOW.sum, "sum", snapped ? null : bestLine(show, who));
  }
  return list.sort((a, b) => a.at - b.at);
}

function Load({ table, item, still }: { table: TableView; item: PileItem; still: boolean }) {
  if (item.look === "suitcase") return <SuitcaseArt avatar={table.who(item.owner!).avatar} id={`p-${item.id}`} />;
  return <CrateArt id={item.id} look={item.look} passenger={isCow(item.id)} still={still} />;
}

/** "1,500 pounds" as a number with a word below it. */
function Weight({ text, small }: { text: string; small?: boolean }) {
  const cut = text === "next to nothing" ? 7 : text.indexOf(" ");
  return (
    <span className="cow-tag cow-flip" data-small={small ? "" : undefined}>
      {text.slice(0, cut)}
      <small>{text.slice(cut + 1)}</small>
    </span>
  );
}

export function PocketShow({ view, table, me, h }: { view: View; table: TableView; me: SeatView; h: number }) {
  const { calm } = table;
  const show = view.show!;
  const { trip, times } = show;
  const { walk, snapped, points, saved, tied, blamed } = trip;
  const n = walk.length;
  const V = times.verdict;
  const who: Who = useCallback((id) => table.who(id).name, [table]);
  const cast = table.seats.map((s) => `${s.id}:${s.avatar}:${s.gone && points[s.id] === undefined ? "gone" : ""}`).join();
  const seats = useMemo(() => cast.split(",").map((s) => s.split(":")).filter(([, , gone]) => !gone).map(([id, avatar]) => ({ id, avatar: Number(avatar) })), [cast]);
  const heads = useMemo(() => Object.fromEntries(seats.map((s) => [s.id, headOf(s.avatar)])), [seats]);
  const reel = useMemo(() => direct(show, { kind: view.kind, passenger: view.passenger !== null, seats: seats.map((s) => s.id), h, calm, heads }), [show, view.kind, view.passenger, seats, h, calm, heads]);
  const { size, planks, plank, long } = reel;
  const luggage = view.kind === "luggage";
  /** Nobody ever puts anything down: a crate is as big as the person under it. */
  const box = size / 200;
  const items = walk.map((w): PileItem => view.pile.find((p) => p.id === w.what) ?? { id: w.what, name: "", look: "suitcase", owner: w.what });

  /* ---- what is said and heard ---- */
  const moments = useMemo(() => momentsOf(view, show, reel, who, calm), [view, show, reel, who, calm]);
  const thick = view.kind === "string" ? 0 : view.kind === "big" ? 2 : 1;
  const { past, line } = useMoments(table, moments, table.step, (what) => {
    const [name, of] = what.split(":");
    const i = Number(of);
    if (name === "on") {
      const share = walk[i].weight / trip.limit;
      marimba(NOTES[Math.min(i, 9)], 0, 0.5);
      if (share > 0.2) fx.thud(0, Math.min(0.85, 0.3 + share));
      fx.creak(0.12, 0.25 + Math.min(0.7, share * 1.2), 0.07 + Math.min(0.1, share * 0.16));
      if (isCow(walk[i].what)) moo(0.05, 0.4);
    } else if (name === "hush") fx.creak(0.45, 0.75, 0.09);
    else if (name === "block") marimba(NOTES[Math.min(i, 9)], 0, 0.42);
    else if (name === "land") {
      fx.thud(0, 0.4);
      fx.ding(0, 0.4);
    } else if (name === "ping") ping([84, 81, 77, 72][i], thick / 2);
    else if (name === "drop" && !calm) fx.fall(0, 0.5, 0.16);
    else if (name === "last") {
      if (isCow(walk[n - 1].what)) moo(0, 0.42);
      if (!calm) fx.fall(0.1, 0.8, 0.18);
    } else if (name === "river") {
      fx.splash(0, 0.5);
      if (isCow(walk[n - 1].what)) clonk(0.6);
    } else if (name === "let") fx.splash(0.1, 0.4);
    else if (name === "pay" && Object.values(points).some((p) => p > 0)) cue("score");
  });

  /* ---- movement ---- */
  const hills = useRef<SVGSVGElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const trees = useRef<SVGSVGElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const red = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLDivElement>(null);
  const digits = useRef<HTMLElement>(null);
  const figure = useRefs();
  const thing = useRefs();
  const cloth = useRefs();
  const tag = useRefs();
  const gain = useRefs();
  const planksRef = useRefs();
  const swims = useRefs();
  const splash = useRefs();
  const names = useRefs();
  const brolly = useRef<HTMLDivElement>(null);
  const canopy = useRef<SVGGElement>(null);
  const brolly2 = useRef<HTMLDivElement>(null);
  const canopy2 = useRef<SVGGElement>(null);
  const floats = useRefs();
  const cow = useRef<HTMLDivElement>(null);
  const plume = useRef<HTMLDivElement>(null);
  const reward = useRef<HTMLDivElement>(null);

  const landed = V + FALL.last + FALL.splash;
  /** Under the umbrella on the way down, from left to right. */
  const under = useMemo(() => (saved ? [saved] : seats.map((s) => s.id).filter((id) => tied.includes(id))), [saved, tied, seats]);
  const floatSize = under.length > 1 ? Math.min(104, 460 / under.length) : 112;
  const bunch = under.length > 1 ? Math.min(floatSize * 0.62, 290 / under.length) : 0;
  const heavy = snapped ? items[n - 1] : null;
  const grassRoom = seats.length <= 4 ? 176 : seats.length <= 6 ? 122 : 92;
  const swimmers = Object.keys(reel.water.at).length;
  /** Where the umbrella comes down, and where the thing went in: higher up if two rows of heads swim in front of it. */
  const dry = { x: saved ? 104 : WIDE / 2, y: (swimmers > 3 ? 0.475 : 0.545) * h };
  const wet = { x: saved ? 290 : WIDE / 2, y: (saved && swimmers > 3 ? 0.575 : 0.615) * h };
  const wetRoom = 372 / Math.max(2, swimmers > 3 ? Math.ceil(swimmers / 2) : swimmers);
  const wetSize = heavy && isCow(heavy.id) ? 0.6 : 0.56;

  useFrames(table, (t) => {
    const idle = calm ? 0 : drifting();
    const c = reel.camera(t);
    const down = c.fall * c.k;
    put(hills.current, "transform", move(-(c.x - 60) * c.k * 0.1, 0.47 * h + (c.land - 0.5 * h) * 0.4 - down * 0.5));
    put(world.current, "transform", move(WIDE / 2 - c.x * c.k, c.land - down, ` scale(${c.k.toFixed(4)})`));
    put(trees.current, "transform", move(-(c.x - 60) * c.k * 0.4, woods(c, h) - down * 1.25));
    put(veil.current, "opacity", c.veil.toFixed(2));
    put(veil.current, "display", c.veil > 0 ? "block" : "none");
    const deep = reel.below(t);
    put(bottom.current, "display", snapped && n && deep < h * 1.1 ? "block" : "none");
    put(bottom.current, "transform", move(0, deep));

    /* The bridge */
    const at = (x: number) => reel.deck(x, t, idle);
    const gone = snapped && n > 0 && t >= V;
    let y0 = at(0);
    for (let i = 0; i < planks; i++) {
      const x0 = i * plank;
      const y1 = at(x0 + plank);
      const slope = (y1 - y0) / plank;
      let css = `${move(x0, y0)} matrix(1,${slope.toFixed(4)},0,1,0,0)`;
      let seen = true;
      if (gone) {
        const { own } = reel;
        const end = i < own ? -1 : i >= planks - own ? 1 : 0;
        const nth = end < 0 ? i : planks - 1 - i;
        const since = t - V - (calm ? 0.35 : (1 - (i + 0.5) / planks) * FALL.rope * (FALL.ropes - 1));
        if (calm && !end) seen = since < 0;
        else if (end && since > 0) {
          // What is still tied up swings down against the rock.
          const start = -Math.atan(slope) * end;
          const bend = (calm ? LIMP : LIMP - Math.abs((LIMP - start) * Math.cos(4.6 * since)) * Math.exp(-1.5 * since)) * (1 - 0.1 * (own - nth - 1));
          const [dx, dy] = [Math.cos(bend) * plank, Math.sin(bend) * plank];
          css = end < 0 ? `${move(dx * nth, dy * nth)} rotate(${bend.toFixed(3)}rad)` : `${move(long - dx * (nth + 1), dy * (nth + 1))} rotate(${(-bend).toFixed(3)}rad)`;
        } else if (since > 0) {
          const fell = since - ((i * 5) % 7) / 40 - (i % 6 === 2 ? 0.6 : 0);
          const drop = fell > 0 ? 1050 * fell * fell : 0;
          css = `${move(x0, y0 + drop)} rotate(${(Math.atan(slope) + (fell > 0 ? (i % 2 ? 1 : -1) * fell * (1.3 + (i % 3) * 0.5) : 0)).toFixed(3)}rad)`;
          seen = drop < 900;
        }
      }
      for (const side of ["back", "front"]) {
        const el = planksRef.current[`${side}:${i}`];
        put(el, "display", seen ? "block" : "none");
        if (seen) put(el, "transform", css);
      }
      y0 = y1;
    }
    // The red line hangs in the gorge while the number climbs.
    const shows = n ? Math.min(calm ? (t >= times.climb ? 1 : 0) : ramp(t, times.climb - 0.3, times.climb), gone || t > V + 0.9 ? 0 : 1) : 0;
    put(red.current, "opacity", shows.toFixed(2));

    /* Everybody, and what is on their head */
    for (const { id } of seats) {
      const p = reel.person(id, t, idle);
      const el = figure.current[id];
      put(el, "display", p.seen > 0 ? "block" : "none");
      put(el, "opacity", p.seen.toFixed(2));
      put(el, "transform", move(p.x, p.y, `${p.turn ? ` rotate(${p.turn.toFixed(1)}deg)` : ""}${p.scale === 1 ? "" : ` scale(${p.scale.toFixed(3)})`}`));
      put(el, "data-walk", p.walk ? "yes" : "no");
      put(gain.current[id], "transform", move(p.x, p.y - size * p.scale * (heads[id] + 0.02)));
    }
    // Too small to read is worse than not there.
    const wide = calm ? (c.k > 0.7 ? 1 : 0) : ramp(c.k, 0.69, 0.76);
    walk.forEach((_, i) => {
      const o = reel.thing(i, t, idle);
      const k = reel.open(i, t);
      const css = move(o.x, o.y, `${o.turn ? ` rotate(${o.turn.toFixed(1)}deg)` : ""}${o.scale === 1 ? "" : ` scale(${o.scale.toFixed(3)})`}`);
      const here = o.seen > 0;
      put(thing.current[i], "display", here && t >= times.on[i] - 0.02 ? "block" : "none");
      put(thing.current[i], "transform", css);
      put(thing.current[i], "opacity", o.seen.toFixed(2));
      put(tag.current[i], "display", here && t >= times.on[i] && wide > 0 ? "block" : "none");
      put(tag.current[i], "transform", css);
      put(tag.current[i], "opacity", Math.min(o.seen, wide).toFixed(2));
      // Off it comes, like a tablecloth from under the plates.
      put(cloth.current[i], "display", here && k < 1 ? "block" : "none");
      if (k < 1) {
        const e = 1 - (1 - k) ** 2;
        put(cloth.current[i], "transform", move(o.x + 210 * e, o.y - 190 * Math.sin(k * 2.2) + 60 * k, ` rotate(${(o.turn + 95 * e).toFixed(1)}deg) scale(${(1 - 0.35 * k).toFixed(3)},${(1 - 0.55 * k).toFixed(3)})`));
        put(cloth.current[i], "opacity", Math.min(o.seen, (1 - k) * 2.2).toFixed(2));
      }
      });

      /* The number */
      const n0 = reel.count(t);
      const text = !n || t < V ? Math.floor(n0) : snapped ? Math.ceil(n0) : Math.round(n0);
      if (digits.current) {
        const s = text.toLocaleString("en-US");
        if (digits.current.textContent !== s) digits.current.textContent = s;
      }
      const drops = calm ? (t >= times.climb - 0.4 ? 1 : 0) : soften(ramp(t, times.climb - 0.6, times.climb - 0.2));
      const lifts = snapped ? (calm ? (t >= V + 1.2 ? 1 : 0) : ramp(t, V + 1.1, V + 1.4)) : calm ? (t >= V + 1.2 ? 1 : 0) : ramp(t, V + 0.95, V + 1.3);
      put(counter.current, "transform", move(0, -140 * (1 - drops)));
      put(board.current, "transform", move(0, -170 * lifts ** 2));
      put(board.current, "opacity", calm ? (1 - lifts).toFixed(2) : "1");

      /* The bottom of the gorge */
      if (snapped && n && deep < h * 1.1) {
        for (const { id } of seats) {
          const spot = reel.water.at[id];
          const el = swims.current[id];
          if (!spot || !el) continue;
          const guilty = blamed.includes(id);
          const from = tied.includes(id) ? times.pay + SHUT.drop + 0.3 : guilty ? landed + 0.12 : 0;
          const up = calm ? (t >= from ? 1 : 0) : from ? easeBack(ramp(t, from, from + 0.35)) : 1;
          const bob = Math.sin(idle * 2.1 + spot.x) * 2.5;
          put(el, "display", up > 0 ? "block" : "none");
          put(names.current[id], "opacity", t >= from + (calm ? 0 : 0.25) ? "1" : "0");
          put(el, "transform", move(spot.x, spot.y * h + reel.water.size * (0.36 + 0.75 * (1 - up)) + bob));
          const s = splash.current[id];
          const k = from && !calm ? ramp(t, from - 0.12, from + 0.42) : 1;
          put(s, "display", k > 0 && k < 1 ? "block" : "none");
          if (k > 0 && k < 1) put(s, "transform", move(spot.x, spot.y * h + 8 + 30 * k, ` scale(${(0.75 + 0.3 * k).toFixed(3)},${(0.95 * Math.sin(Math.min(1, k * 1.25) * Math.PI)).toFixed(3)})`));
        }
        const big = calm ? 1 : ramp(t, landed, landed + 0.7);
        put(plume.current, "display", big > 0 && big < 1 ? "block" : "none");
        if (big > 0 && big < 1) put(plume.current, "transform", move(wet.x, wet.y - 30 + 50 * big, ` scale(${(1.15 + 0.4 * big).toFixed(3)},${(1.5 * Math.sin(Math.min(1, big * 1.25) * Math.PI)).toFixed(3)})`));
        const up = calm ? 1 : easeBack(ramp(t, landed + 0.3, landed + 0.75));
        put(cow.current, "display", up > 0 ? "block" : "none");
        put(cow.current, "transform", move(wet.x, wet.y + 26 + 120 * (1 - up) + Math.sin(idle * 1.7) * 2, isCow(heavy?.id) ? "" : ` rotate(${(-9 + Math.sin(idle * 1.4) * 2).toFixed(2)}deg)`));

        // Down on the umbrella: on to the stone, or together until it shuts.
        const reach = calm ? 1 : soften(ramp(t, landed - 0.55, times.pay - 0.1));
        const y = (saved ? dry.y : 0.5 * h) - (1 - reach) * (h * 0.75);
        const sway = calm || reach >= 1 ? 0 : Math.sin(idle * 2.4) * 4 * (1 - reach);
        const sinks = saved ? 0 : t - times.pay - SHUT.drop;
        const shut = saved ? ramp(t, times.pay - 0.05, times.pay + 0.12) : ramp(t, times.pay + SHUT.fold, times.pay + SHUT.fold + 0.12);
        const falls = sinks > 0 ? (calm ? 2000 : 1300 * sinks * sinks) : 0;
        under.forEach((id, i) => {
          const el = floats.current[id];
          put(el, "display", falls > h * 0.32 ? "none" : "block");
          put(el, "transform", move(dry.x + (i - (under.length - 1) / 2) * bunch, y + falls, ` rotate(${sway.toFixed(2)}deg)`));
        });
        if (under.length) {
          const top = Math.max(...under.map((id) => heads[id]));
          const alone = under.length === 1;
          const high = floatSize * (alone ? top + 0.02 : top + 0.16);
          const off = saved && shut >= 1;
          put(brolly2.current, "display", off || falls > h * 0.32 ? "none" : "block");
          put(brolly2.current, "transform", move(dry.x + (alone ? floatSize * 0.25 : 0), y + falls - high, ` rotate(${sway.toFixed(2)}deg) scale(${(alone ? 0.62 : 0.86).toFixed(2)})`));
          put(canopy2.current, "transform", `scale(${Math.max(0.16, 1 - shut).toFixed(3)},1)`);
        }
        if (saved) put(reward.current, "transform", move(dry.x, dry.y - floatSize * (heads[saved] + 0.02)));
      }
      // Up on the ropes, while everybody else goes down.
      if (snapped && saved) {
        const i = walk.findIndex((w) => w.id === saved);
        const p = reel.person(saved, V + 0.5, 0);
        const opens = calm ? (t >= V + 0.6 ? 1 : 0) : easeBack(ramp(t, V + 0.8, V + 1.05));
        const rises = calm ? 0 : 46 * ramp(t, V + 0.8, V + 2.6);
        const away = opens > 0 && blamed.length < n;
        put(brolly.current, "display", away ? "block" : "none");
        if (away) {
          const y = p.y - rises + Math.sin(idle * 2) * 4;
          put(figure.current[saved], "display", "block");
          put(figure.current[saved], "opacity", "1");
          put(figure.current[saved], "transform", move(p.x, y));
          put(brolly.current, "transform", move(p.x + size * 0.25, y - size * (heads[saved] + 0.02), ` scale(${box.toFixed(3)})`));
          put(canopy.current, "transform", `scale(${Math.max(0.16, opens).toFixed(3)},1)`);
          put(thing.current[i], "display", "block");
          put(thing.current[i], "opacity", "1");
          put(thing.current[i], "transform", move(p.x - size * 0.34, y - size * (isCow(walk[i].what) ? 0 : 0.1), ` scale(${isCow(walk[i].what) ? 0.6 : 0.7})`));
          put(tag.current[i], "display", "none");
        }
      }
    });

  /* ---- faces and hands ---- */
  const climbs = past("climb");
  const paid = past("pay");
  const pose = (id: PlayerId): Pick<ComponentProps<typeof Figure>, "mood" | "l" | "r" | "flip"> => {
    const i = walk.findIndex((w) => w.id === id);
    if (i < 0) return { mood: "happy", l: "hang", r: "hang" };
    const hands = carrying(table.who(id).avatar, isCow(walk[i].what));
    if (past("verdict")) {
      if (!snapped) return { mood: "win", ...(past("down") ? { l: "up", r: "up" } : hands) };
      if (saved === id && past("drop")) return { mood: past("blame") ? "happy" : "shock", ...hang(id) };
      if (blamed.includes(id) && past("blame")) return { mood: "sly", ...hands };
      return { mood: "shock", ...(past("drop") && !blamed.includes(id) ? { l: "up", r: "up" } : hands) };
    }
    if (climbs) return { mood: i === n - 1 ? "happy" : "think", ...hands };
    const lastOn = past(`on:${n - 1}`);
    if (n > 1 && i === n - 1) return { mood: lastOn ? "happy" : "idle", ...hands };
    // Dead still, looking left.
    if (past("hush") && !lastOn) return { mood: "sly", flip: true, ...hands };
    const jolted = walk.some((_, j) => j > i && past(`heavy:${j}`) && !past(`easy:${j}`));
    return { mood: jolted ? "shock" : "idle", ...hands };
  };
  /** One hand for the umbrella. */
  const hang = (id: PlayerId) => ({ l: { x: 34, y: 150, bend: -16 }, r: { x: 150, y: 222 - (heads[id] + 0.02) * 200, bend: 18 } });
  /** Everybody holds on to the same stick. */
  const grip = (id: PlayerId): Pick<ComponentProps<typeof Figure>, "l" | "r"> => {
    if (under.length < 2) return hang(id);
    const nth = under.indexOf(id) - (under.length - 1) / 2;
    const top = Math.max(...under.map((o) => heads[o]));
    const pole = { x: 100 - (nth * bunch * 200) / floatSize, y: 222 - (top + 0.12) * 200 - ((under.indexOf(id) * 17) % 50) };
    return pole.x > 100 ? { l: "hang", r: { ...pole, bend: 14 } } : { l: { ...pole, bend: -14 }, r: "hang" };
  };

  /* ---- words ---- */
  const on = walk.findLastIndex((_, i) => past(`on:${i}`));
  const come = walk.findLastIndex((_, i) => past(`come:${i}`));
  const lastId = walk.at(-1)?.id;
  const mine = lastId === me.id;
  const words = (() => {
    if (!n) return past("guest") && !past("verdict") ? null : { text: past("verdict") ? verdictLine(view, show) : "Here they go." };
    if (past("deep") && snapped && !paid) return null;
    if (past(snapped ? "snap" : "held") && line) return { text: line, big: snapped && !past("blame") ? 2.1 : 1.7 };
    if (past("wide")) return null;
    if (past("hush") && !past(`come:${n - 1}`)) return mine ? { title: "That leaves you.", text: "Look innocent." } : { title: `That leaves ${who(lastId!)}.`, text: `Look at ${who(lastId!)}.` };
    if (come >= 0 && come > on) return { title: null, text: who(walk[come].id) };
    if (on >= 0) return { title: who(walk[on].id), text: thingLine(view, show, on, who) };
    if (past("guest")) return { title: "Already on the bridge", text: view.passenger!.name };
    return { text: "Here they go." };
  })();
  const passenger = view.passenger;
  const terse = (weight: number) => (luggage ? units(weight, view.limit!.unit) : pounds(weight));
  const got = (id: PlayerId, large: number) => {
    const p = points[id] ?? 0;
    if (!paid || p <= 0) return null;
    if (view.times === 1) return <Gain n={p} size={large} />;
    if (past("sum")) return <Gain key="sum" n={p} size={large * 1.15} />;
    return past("times") ? (
      <b key="times" className="party-gain" style={{ fontSize: `${large}rem` }}>
        x{view.times}
      </b>
    ) : (
      <Gain key="once" n={Math.round(p / view.times)} size={large} />
    );
  };
  const redY = 0.27 * long;

  return (
    <>
      <Layer>
        <Sky h={h} />
      </Layer>
      <Layer moves ref={hills}>
        <Hills />
      </Layer>
      <div ref={world} className="cow-p-world">
        <Prop z={1}>
          <Banks long={long} rise={reel.grass.gap + 6} />
        </Prop>
        <Prop z={2}>
          <Post kind={view.kind} side="back" x3={view.times > 1} />
          <g transform={`translate(${long} 0)`}>
            <Post kind={view.kind} side="back" />
          </g>
        </Prop>
        <div ref={red} className="party-at" style={{ zIndex: 3, opacity: 0 }}>
          <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
            <path d={`M-8 ${redY - 10}Q${long / 2} ${redY + 22} ${long + 8} ${redY - 10}`} fill="none" stroke={INK} strokeWidth="13" strokeLinecap="round" />
            <path d={`M-8 ${redY - 10}Q${long / 2} ${redY + 22} ${long + 8} ${redY - 10}`} fill="none" stroke="#ff5470" strokeWidth="6" strokeLinecap="round" />
          </svg>
        </div>
        {(["back", "front"] as const).map((side) =>
          Array.from({ length: planks }, (_, i) => (
            <Prop key={`${side}:${i}`} z={side === "back" ? 4 : past("ping:0") && snapped ? 5 : 20} ref={(el) => void (planksRef.current[`${side}:${i}`] = el)}>
              <Segment kind={view.kind} side={side} i={i} torn={side === "front" && past("ping:1") ? (i === reel.own - 1 ? 1 : i === planks - reel.own ? -1 : undefined) : undefined} />
            </Prop>
          )),
        )}
        <Prop z={past("ping:0") && snapped ? 6 : 21}>
          <Post kind={view.kind} side="front" />
          <g transform={`translate(${long} 0)`}>
            <Post kind={view.kind} side="front" />
          </g>
        </Prop>

        {passenger && reel.guest !== null && <Guest passenger={passenger} reel={reel} table={table} trip={trip} box={box} weighed={past("already") && !past("come:0")} V={V} />}

        {seats.map((s) => {
          const there = reel.grass.at[s.id];
          const settled = past("down");
          return (
            <Figure key={s.id} ref={(el) => void (figure.current[s.id] = el)} avatar={s.avatar} size={size} z={settled ? (there.back ? 5 : 12) : 10} calm={calm} {...pose(s.id)} />
          );
        })}
        {items.map((item, i) => {
          const settled = past("down");
          const { back: behind } = reel.grass.at[walk[i].id];
          const cowish = isCow(item.id);
          const known = past(`on:${i}`);
          const y = -(item.owner ? 44 : cowish ? 90 : labelAt(item.look)) * box;
          return (
            <div key={walk[i].id} className="contents">
              <div ref={(el) => void (thing.current[i] = el)} className="party-at" style={{ zIndex: settled ? (behind ? 6 : 13) : 8, display: "none" }}>
                <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
                  <g transform={`scale(${box})`}>
                    <Load table={table} item={item} still={calm} />
                  </g>
                </svg>
              </div>
              <div ref={(el) => void (cloth.current[i] = el)} className="party-at" style={{ zIndex: 9, display: "none" }}>
                <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
                  <g transform={`scale(${box})`}>
                    <ClothArt />
                  </g>
                </svg>
              </div>
              {known && !past("over") && !past("drop") && (
                <div ref={(el) => void (tag.current[i] = el)} className="party-at" style={{ zIndex: 14 }}>
                  <div className="cow-hold" style={{ transform: `translate(${cowish ? (-34 * box) / 16 : 0}rem,${y / 16}rem) translate(-50%,-50%)` }}>
                    <Weight text={terse(walk[i].weight)} />
                  </div>
                </div>
              )}
            </div>
          );
        })}
        <Prop z={9} ref={brolly} hidden>
          <UmbrellaArt canopy={canopy} />
        </Prop>
        {/* On the other side */}
        {!snapped &&
          past("over") &&
          seats.map((s) => {
            const spot = reel.grass.at[s.id];
            return (
              <div key={s.id} className="contents">
                <div className="party-at" style={{ zIndex: spot.back ? 7 : 30, transform: move(reel.grass.middle + spot.x, spot.y + 14) }}>
                  {/* What the front row carries would be in the way of the names behind it. */}
                  {(!spot.back || past("down")) && <Name table={table} id={s.id} me={me.id} room={grassRoom} most={1.1} className="cow-fade" />}
                </div>
                <div ref={(el) => void (gain.current[s.id] = el)} className="party-at" style={{ zIndex: 40 }}>
                  <span className="cow-p-gain">{got(s.id, seats.length <= 4 ? 2.2 : 1.7)}</span>
                </div>
              </div>
            );
          })}
      </div>
      <Layer moves ref={trees}>
        <Below />
      </Layer>

      {snapped && n > 0 && (
        <div ref={bottom} className="cow-p-bottom" style={{ display: "none" }}>
          <Layer>
            <RiverPaint h={h} />
          </Layer>
          {heavy && (
            <div ref={cow} className="party-at" style={{ zIndex: 1 }}>
              <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
                <g transform={`scale(${wetSize})`}>
                  {isCow(heavy.id) ? (
                    <CrateArt id={heavy.id} look={heavy.look} passenger still={calm} />
                  ) : (
                    <Load table={table} item={{ ...heavy }} still={calm} />
                  )}
                </g>
              </svg>
            </div>
          )}
          <Prop z={3}>
            <rect y={wet.y} width={WIDE} height={h} fill={WATER} />
            <path d={`M60 ${h * 0.66}h44M230 ${h * 0.65}h36M330 ${h * 0.79}h40M24 ${h * 0.8}h30`} stroke="#4c9a93" strokeWidth="5" strokeLinecap="round" />
            <g transform={`translate(${wet.x} ${wet.y + 2})`}>
              <Ripple size={isCow(heavy?.id) ? 150 : 104} />
            </g>
          </Prop>
          {saved && (
            <Prop z={4}>
              <g transform={`translate(${dry.x} ${dry.y})`}>
                <Stone />
                <path d="M-74 32Q0 48 74 32V44H-74z" fill={WATER} />
                <path d="M-76 31Q0 45 76 31" fill="none" stroke="#dcebcf" strokeWidth="4" strokeLinecap="round" />
              </g>
            </Prop>
          )}
          {under.map((id) => {
            const i = walk.findIndex((w) => w.id === id);
            return (
              <div key={id} className="contents">
                <Figure ref={(el) => void (floats.current[id] = el)} avatar={table.who(id).avatar} size={floatSize} z={saved ? 6 : 26} calm={calm} mood={saved && paid ? "win" : past("fold") ? "shock" : "happy"} {...(saved && paid ? { l: "up", r: "up" } : grip(id))} />
                {saved && paid && (
                  <div className="party-at" style={{ zIndex: 7, transform: move(dry.x + 54, dry.y + 8) }}>
                    <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
                      <g transform="scale(0.34)">
                        <Load table={table} item={items[i]} still={calm} />
                      </g>
                    </svg>
                  </div>
                )}
              </div>
            );
          })}
          <Prop z={saved ? 5 : 25} ref={brolly2} hidden>
            <UmbrellaArt canopy={canopy2} />
          </Prop>
          {seats.map((s) => {
            const spot = reel.water.at[s.id];
            if (!spot) return null;
            const z = spot.back ? 10 : 20;
            const y = spot.y * h;
            return (
              <div key={s.id} className="contents">
                <Figure ref={(el) => void (swims.current[s.id] = el)} avatar={s.avatar} size={reel.water.size} z={z} calm={calm} mood={blamed.includes(s.id) ? "sly" : tied.includes(s.id) ? "shock" : "deadpan"} l="hang" r="hang" hat={<Weed />} />
                <div ref={(el) => void (names.current[s.id] = el)} className="party-at" style={{ zIndex: z + 3, transform: move(spot.x, y + 6) }}>
                  <Name table={table} id={s.id} me={me.id} room={wetRoom} most={1.1} />
                </div>
                <Prop z={z} ref={(el) => void (splash.current[s.id] = el)} hidden>
                  <SplashArt />
                </Prop>
              </div>
            );
          })}
          {/* The water in front of each row, so that nobody has feet. */}
          {[true, false].map((back) => {
            const row = seats.filter((s) => reel.water.at[s.id]?.back === back);
            if (!row.length) return null;
            const y = reel.water.at[row[0].id].y * h;
            return (
              <Prop key={String(back)} z={back ? 11 : 21}>
                <rect x="-4" y={y} width={WIDE + 8} height={h} fill={WATER} />
                {row.map((s) => (
                  <g key={s.id} transform={`translate(${reel.water.at[s.id].x} ${y})`}>
                    <Ripple size={reel.water.size} />
                  </g>
                ))}
              </Prop>
            );
          })}
          <Prop z={2} ref={plume} hidden>
            <SplashArt />
          </Prop>
          {saved && (
            <div className="party-at" style={{ zIndex: 8, transform: move(dry.x, dry.y + (swimmers > 3 ? 7 : 14)) }}>
              <Name table={table} id={saved} me={me.id} room={132} />
            </div>
          )}
          {saved && (
            <div ref={reward} className="party-at" style={{ zIndex: 40 }}>
              <span className="cow-p-gain">{got(saved, 2.3)}</span>
            </div>
          )}
        </div>
      )}

      {view.limit && (
        <Sign ref={board} limit={view.limit}>
          <div ref={counter} className="cow-p-count" data-state={past("verdict") && n ? (snapped ? "snapped" : "held") : undefined}>
            <b ref={digits}>0</b>
          </div>
        </Sign>
      )}
      {words && <Words key={`${words.title ?? ""}${words.text}`} className={cx("cow-p-line", past(snapped ? "blame" : "over") ? "cow-p-high" : climbs && "cow-p-low")} {...words} />}
      <div ref={veil} className="cow-p-veil" />
    </>
  );
}

/** Whoever was there first, at the far end. */
function Guest({ passenger, reel, table, trip, box, weighed, V }: { passenger: NonNullable<View["passenger"]>; reel: Reel; table: TableView; trip: Show["trip"]; box: number; weighed: boolean; V: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const { calm } = table;
  const x = reel.guest!;
  useFrames(table, (t) => {
    const idle = calm ? 0 : drifting();
    const y = reel.deck(x, t, idle);
    const since = trip.snapped && trip.walk.length ? t - V - FALL.hang : -1;
    appear(ref.current, since < (calm ? 0 : 1), false);
    put(ref.current, "transform", move(x, y + (since > 0 && !calm ? 1300 * since * since : 0)));
  });
  return (
    <div ref={ref} className="party-at" style={{ zIndex: 7 }}>
      <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
        <g transform={`scale(${isCow(passenger.id) ? -box : box} ${box})`}>
          <CrateArt id={passenger.id} look={passenger.look} passenger many={passenger.many} still={calm} />
        </g>
      </svg>
      {weighed && (
        <div className="cow-hold" style={{ transform: `translate(0,${(-heightOf(passenger.id, passenger.look) * box - 6) / 16}rem) translate(-50%,-100%)` }}>
          <Weight text={pounds(trip.already)} />
        </div>
      )}
    </div>
  );
}
