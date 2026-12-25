"use client";

/**
 * The field on the TV: one window with a camera behind it. Everything in it is
 * placed once and then only moved with transforms, from one frame loop.
 */

import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TableView } from "@/hub/contract";
import { cx, type Mood } from "@/hub/kit";
import { easeInOut, easeOut, ramp, useFrames } from "@/party";
import { shortName } from "@/party/rules";
import { DogArt, HatArt, KevinArt, SheepArt, type KevinMood } from "./animals";
import { filmed, offset, pan, penShot, sees, takesOf, WIDE, type Shot } from "./camera";
import { COLLARS, VOICES } from "./dogs";
import { COUNT, showTimes, worth } from "./engine";
import { inBox, type Field, type Spot } from "./field";
import { kevinTime, nothingMoves, pauseOf, restOf, throughTent } from "./pace";
import { atGate, FEET, HEADROOM, homeAt, labelsOf, lampSpots, listIn, shouts, standing, type DogSpot, type List, type Shout } from "./places";
import type { View } from "./rules";
import { K, move, put, toView, VIEW, whim, type At } from "./scene";
import { arriving, listens, outOfTent, pathAt, wander } from "./stage";
import { DoubleFlag, FenceBack, FenceFront, Gate, Ground, Lamp, Marquee, PAINTS, Thing, ThingShade, Wall, WayOut } from "./world";
import { lampAt, penOf } from "./yard";

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

/** Something drawn around its own (0, 0) in scene units, and moved by its ref. */
function Prop({ ref, x, y, z, className, style, children }: { ref?: Ref<HTMLDivElement>; x?: number; y?: number; z?: number; className?: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <div ref={ref} className={cx("kevin-no-at", className)} style={{ zIndex: z, transform: x === undefined || y === undefined ? undefined : move(x, y), ...style }}>
      <svg viewBox="0 0 16 16" className="kevin-no-prop" aria-hidden>
        {children}
      </svg>
    </div>
  );
}

/** Things further down in the picture stand in front of those further up. */
const depth = (y: number): number => 100 + Math.max(0, Math.round(y));
const KEVIN_Z = 900;
/** Above the sleeping flock and the dark, below whoever is awake. */
const NIGHT_Z = 690;
const DOG_Z = 720;
/** The lamp on the pen: in front of every dog, or somebody's tail would be on it, and behind their names. */
const GOAL_Z = 870;
const SHEEP_SCALE = 0.56;
const KEVIN_SCALE = 0.8;
/** The seconds a dog needs for one hop: kevin-no-cheers in the style sheet. */
const HOP = 0.46;

const Landscape = memo(function Landscape({ map }: { map: Field }) {
  return (
    <>
      <svg className="kevin-no-paint" viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} aria-hidden>
        <Ground map={map} />
        <FenceBack map={map} />
      </svg>
      {map.walls.map((wall, i) => (
        <svg key={i} className="kevin-no-paint" viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} style={{ zIndex: depth(((wall.y1 + wall.y2) / 2) * K) }} aria-hidden>
          <Wall wall={wall} scene={map.scene} />
        </svg>
      ))}
      {map.things.map((o) => (
        <Prop key={o.kind} {...toView([o.x, o.y])} z={depth(o.y * K + (o.kind === "pond" ? -60 : 8))}>
          <ThingShade kind={o.kind} scene={map.scene} />
          <Thing kind={o.kind} scene={map.scene} />
        </Prop>
      ))}
      <svg className="kevin-no-paint" viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} style={{ zIndex: depth(Math.min(VIEW.h, (map.pen.side === "top" ? map.pen.gate[1] : map.pen.y + map.pen.h) * K)) }} aria-hidden>
        <FenceFront map={map} />
      </svg>
    </>
  );
});

const Fleece = memo(function Fleece({ wears }: { wears: number | null }) {
  return (
    <svg viewBox="0 0 16 16" className="kevin-no-prop" aria-hidden>
      <g transform={`scale(${SHEEP_SCALE})`}>
        <ellipse cx="4" cy="1" rx="34" ry="7" fill={INK} opacity="0.16" />
        <SheepArt wears={wears} />
      </g>
    </svg>
  );
});

const HimSelf = memo(function HimSelf({ mood, veil, blinks }: { mood: KevinMood; veil: boolean; blinks: boolean }) {
  return (
    <svg viewBox="0 0 16 16" className="kevin-no-prop" aria-hidden>
      <g transform={`scale(${KEVIN_SCALE})`}>
        <ellipse cx="0" cy="1" rx="36" ry="7" fill={INK} opacity="0.2" />
        <KevinArt mood={mood} veil={veil} blinks={blinks} />
      </g>
    </svg>
  );
});

/** How loud a voice looks, in rem. */
const LOUD: Record<string, number> = { teacup: 1.7, baritone: 2.6, goose: 2.5, hinge: 1.8, toy: 1.8, library: 1.4, mower: 1.7, wolf: 2, unsure: 1.9, large: 3, polite: 1.6, backwards: 2 };

const Dog = memo(function Dog({ spot, avatar, collar, mood, woof, hops = 0, leaves }: { spot: DogSpot; avatar: number; collar: string; mood: Mood; woof: boolean; /** So many times, for joy. */ hops?: number; /** The show is over: off it goes. */ leaves?: boolean }) {
  const scale = spot.size / 236;
  return (
    <div className="kevin-no-at" style={{ zIndex: DOG_Z + Math.round(spot.y / 4), transform: move(spot.x, spot.y) }}>
      <div className={leaves ? "kevin-no-leaves" : "kevin-no-pop"} data-woof={woof ? "" : undefined} data-cheers={hops ? "" : undefined} style={hops < Infinity ? ({ "--hops": hops } as CSSProperties) : undefined}>
        <svg viewBox="0 0 16 16" className="kevin-no-prop" aria-hidden>
          <g transform={`scale(${spot.flip ? -scale : scale} ${scale})`}>
            <ellipse cx="6" cy="0" rx="92" ry="15" fill={INK} opacity="0.2" />
            <DogArt avatar={avatar} collar={collar} mood={mood} woof={woof} />
          </g>
        </svg>
      </div>
    </div>
  );
});

/** A word in a fat bubble, its tail at the mouth that said it. No tail lies on somebody else's word. */
function Bark({ shout: { text, size, x, y, to } }: { shout: Shout }) {
  const reach = Math.max(0, Math.hypot(to.x, to.y) - 16);
  const a = Math.atan2(to.y, to.x);
  const [px, py] = [Math.cos(a) * reach, Math.sin(a) * reach];
  const [sx, sy] = [-Math.sin(a) * size * 6.5, Math.cos(a) * size * 6.5];
  return (
    <>
      <div className="kevin-no-at" style={{ zIndex: 889, transform: move(x, y) }}>
        <div className="kevin-no-bark animate-pop">
          <svg viewBox="0 0 16 16" className="kevin-no-prop" aria-hidden>
            <path d={`M${sx} ${sy}L${px} ${py}L${-sx} ${-sy}z`} fill="#fff" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          </svg>
        </div>
      </div>
      <div className="kevin-no-at" style={{ zIndex: 890, transform: move(x, y) }}>
        <div className="kevin-no-bark animate-pop" style={{ fontSize: `${size}rem` }}>
          <span>{text}</span>
        </div>
      </div>
    </>
  );
}

/** A name in the color of its dog's collar, black or white on it. */
export function CollarTag({ collar, children, style, className }: { collar: string; children: ReactNode; style?: CSSProperties; className?: string }) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(collar.slice(i, i + 2), 16));
  return (
    <span className={cx("kevin-no-tag", className)} style={{ background: collar, color: r * 0.3 + g * 0.59 + b * 0.11 > 138 ? INK : "#fff", ...style }}>
      {children}
    </span>
  );
}

/** The names of a crowd, one under the other. The camera decides which list of them is to be seen. */
function Listed({ ref, list, hidden, children }: { ref: Ref<HTMLDivElement>; list: List; hidden?: boolean; children: ReactNode }) {
  return (
    <div ref={ref} className="kevin-no-at kevin-no-label" style={{ zIndex: 880, opacity: hidden ? 0 : undefined, transform: move(list.x, list.y) }}>
      <div className="kevin-no-crowd" data-x={list.x0} data-y={list.y0} style={{ gridTemplateRows: `repeat(${list.rows}, auto)` }}>
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Who pulls which face                                                */
/* ------------------------------------------------------------------ */

const FACES: Partial<Record<NonNullable<View["show"]>["did"], KevinMood>> = {
  in: "win",
  clear: "win",
  lastIn: "win",
  guest: "win",
  no: "happy",
  farther: "happy",
  closer: "think",
  beside: "deadpan",
  asleep: "sad",
  lastDeaf: "sad",
  lastNo: "asleep",
};

/** Things that are on their way to a sheep. */
type Refs<T> = React.RefObject<(T | null)[]>;

interface FarmProps {
  view: View;
  table: TableView;
  /** Has this moment of the show been? */
  past: (name: string) => boolean;
  /** Seconds until the flock comes in, or null if it is here already. */
  intro: number | null;
  /** Something that stands on the farm, and grows when the camera comes closer. */
  sign?: ReactNode;
  children?: ReactNode;
}

export function Farm({ view, table, past, intro, sign, children }: FarmProps) {
  const { phase, show, last, sheep, field } = view;
  const { map, scene } = field;
  const { calm, paused } = table;
  const barking = phase === "bark" && !!show;
  const placing = phase === "place" || phase === "lock";
  const frozen = phase === "lock" || (barking && !past("woof"));
  const evening = scene === "evening";
  const paint = PAINTS[scene];
  const key = `${table.step}:${phase}`;

  /* ---- Kevin: does this screen know which one he is? ---- */
  const him = view.kevin;
  const comesIn = barking && show.inAt.some((e) => e.sheep === him);
  // In the evening the TV learns it a moment too early, and keeps it to itself until he is in the gate.
  const undercover = evening && !last && barking && comesIn;
  // And when the field is counted, his hat finds him.
  const hatless = evening && phase === "tally" && him !== null && !view.penned.includes(him);
  const known = him !== null && (undercover ? past("gate") : hatless ? past("hat") : true);
  const he = known ? him : null;

  const runs = view.runs;
  const times = useMemo(() => showTimes(runs), [runs]);
  const pause = useMemo(() => (show ? pauseOf(show, him, last, map) : null), [show, him, last, map]);

  /* ---- who stands where ---- */
  const seats = table.seats;
  const names = seats.map((s) => s.name).join("\n");
  const ids = seats.map((s) => s.id).join(" ");
  const caller = show?.caller ?? null;
  const wasIn = him !== null && view.penned.includes(him);
  const metHim = !!caller && !!show && (last || show.deeds[caller]?.met);
  const nameOf = useMemo(() => {
    const [all, order] = [names.split("\n"), ids.split(" ")];
    const shown = all.length > 4 ? all.map((n) => shortName(n, all)) : all;
    return (id: PlayerId) => shown[order.indexOf(id)] ?? "Someone";
  }, [names, ids]);
  /** What a dog has earned: what it brought in by itself. On the last bark all of it, because then nothing else is counted. */
  const earned = useCallback((id: PlayerId) => (last ? show?.deeds[id]?.points : show?.deeds[id]?.own) ?? 0, [show, last]);
  const stands = useMemo(() => {
    if (!show) return null;
    const label = (id: PlayerId) => (earned(id) ? `${nameOf(id)} +${earned(id)}` : nameOf(id));
    const all = ids.split(" ").length;
    const lamp = last ? lampAt(map) : null;
    if (him === null) return standing(map, show.dogs, all, label, null, lamp);
    const feet = (p: At): At => ({ x: Math.min(VIEW.w - 44, Math.max(44, p.x)), y: Math.max(HEADROOM, p.y + FEET) });
    const end = pathAt(show.path, 99, him);
    end.y += outOfTent(map, end, true);
    const to = feet(end);
    // Nobody makes room for him who isn't supposed to be recognized yet.
    const gate = pause?.where === "gate" && !undercover ? feet(pathAt(show.path, pause.at, him)) : null;
    return standing(map, show.dogs, all, label, { from: feet(toView(sheep[him])), to: wasIn ? homeAt(map, to) : to, gate, wasIn: wasIn || undercover, isIn: wasIn || comesIn, dog: metHim || comesIn ? caller : null }, lamp);
  }, [show, map, last, him, sheep, ids, nameOf, earned, pause, wasIn, undercover, comesIn, metHim, caller]);
  const spots = useMemo(() => stands?.dogs ?? [], [stands]);
  const rest = stands?.kevin ?? null;
  const voices = seats.map((s) => view.voices[s.id] ?? 0).join(" ");
  const entries = useMemo(() => (stands && !last ? atGate(map, stands, wasIn || comesIn) : null), [stands, last, map, wasIn, comesIn]);
  const barks = useMemo(() => {
    const [all, order] = [voices.split(" ").map(Number), ids.split(" ")];
    const him = he === null ? null : toView(sheep[he]);
    return shouts(spots, (id) => {
      const voice = VOICES[all[order.indexOf(id)] ?? 0];
      return { text: voice.says, size: Math.max(1.4, LOUD[voice.id] * (order.length > 6 ? 0.85 : 1)) };
    }, him && { x: him.x, y: Math.max(HEADROOM, him.y + FEET) });
  }, [spots, voices, ids, he, sheep]);
  const callerAt = spots.find((s) => s.id === caller) ?? null;

  const tints = barking && past("names") ? show.by : null;
  const collarOf = (id: PlayerId) => COLLARS[table.who(id).index % COLLARS.length];

  /** At a wedding: when everybody gets to where they stay. That may be in front of the tent. */
  const stops = useMemo(() => (show && map.tent ? sheep.map((_, i) => restOf(show.path, i)) : null), [show, map, sheep]);
  const passes = useMemo(() => (show ? throughTent(map, show.path, show.dressed) : []), [show, map]);
  const dressed = (i: number) => view.dressed.includes(i) || passes.some((p) => p.sheep === i && past(`dress:${i}`));

  /** What somebody brings in, dressed or not. */
  const brings = (i: number) => worth(i, him ?? -1, [...view.dressed, ...(show?.dressed ?? [])]) * field.times;
  const others = (show?.inAt ?? []).reduce((n, e) => (e.sheep !== him && past(`in:${e.sheep}`) ? n + brings(e.sheep) : n), 0);

  /** Somebody the camera can look at while Kevin is hiding. Never him on purpose, never him by rule. */
  const decoys = useMemo(() => {
    const out = sheep.map((_, i) => i).filter((i) => !view.penned.includes(i) && !(show?.inAt ?? []).some((e) => e.sheep === i));
    if (!out.length) return [];
    const first = out[Math.floor(whim(field.no * 10 + view.bark, 5) * out.length)];
    const from = (i: number) => Math.hypot(sheep[i][0] - sheep[first][0], sheep[i][1] - sheep[first][1]);
    // No, over there. As far away as they come.
    return [first, out.reduce((a, b) => (from(b) > from(a) ? b : a))];
  }, [sheep, view.penned, show, field.no, view.bark]);

  const still = useMemo(() => !!show && nothingMoves(show.path) && !listens({ last, show }), [show, last]);
  const sits = he !== null && barking && metHim && !comesIn && past(last ? "out:pen" : "rest");

  /* ---- the camera ---- */
  const { takes, near } = useMemo(() => {
    const takes = calm || !show ? [] : takesOf(view, rest, decoys.map((i) => pathAt(show.path, 99, i)));
    const end = takes.pop();
    if (!end) return { takes, near: null };
    // When it ends up with a crowd, their names come along.
    const crowd = stands && listIn(end.to, stands, map.pen.side);
    return { takes: [...takes, crowd ? { ...end, to: crowd.shot } : end], near: crowd?.list ?? null };
  }, [calm, show, view, rest, decoys, stands, map]);
  const labels = useMemo(() => (stands ? labelsOf(stands) : []), [stands]);

  /* ---- movement ---- */
  const flock: Refs<HTMLDivElement> = useRef([]);
  const kevin = useRef<HTMLDivElement>(null);
  const moon = useRef<HTMLDivElement>(null);
  const cam = useRef<HTMLDivElement>(null);
  const hat = useRef<HTMLDivElement>(null);
  const tent = useRef<HTMLDivElement>(null);
  const written = useRef(new Map<string, HTMLElement | null>());
  /** `clock` runs from the moment the field is up, and stands still in a pause like everybody in it. */
  const spot = useRef<{ at: (At | undefined)[]; left: boolean[]; shot: Shot; from: Shot; sharp: number; key: string; since: number; clock: number; before: number }>({ at: [], left: [], shot: WIDE, from: WIDE, sharp: 1, key: "", since: 0, clock: 0, before: 0 });

  const draw = useCallback(
    (playhead: number) => {
      const s = spot.current;
      const real = performance.now() / 1000;
      const passed = paused || !s.before ? 0 : Math.min(1, real - s.before);
      s.before = real;
      s.clock += passed;
      const now = s.clock;
      const dt = Math.min(0.1, passed);
      if (s.key !== key) {
        // Night falls, and he is somewhere else.
        if (last && phase === "place" && him !== null) s.at[him] = undefined;
        s.key = key;
        s.since = now;
        s.from = s.shot;
      }
      const t = barking ? playhead : 0;
      const run = t - times.woof;
      const entering = intro === null || !placing ? 9 : now - intro;
      const gate = toView(map.pen.gate);
      const pen = penOf(map);
      /** What legs and tents move to: the show has its own time, and a pause stops it. */
      const tick = barking ? t : now;

      for (let i = 0; i < sheep.length; i++) {
        const isHim = i === he;
        const home = toView(sheep[i]);
        home.y += outOfTent(map, home, isHim);
        if (isHim && wasIn) home.y = homeAt(map, { x: home.x, y: home.y + FEET }).y - FEET;
        let goal: At = home;
        let speed = 0;
        let dx = 0;
        let legs = "0";
        let head = "up";
        /** How closely the picture follows: not at all while everybody holds their breath. */
        let rate = 7;
        /** Kevin, from the gate on: among the dogs, not in front of everything. */
        let settles = false;
        if (barking) {
          const own = i === him ? kevinTime(run, pause) : run;
          const p = pathAt(show.path, own, i);
          const end = pathAt(show.path, 99, i);
          const left = Math.hypot(p.x - end.x, p.y - end.y);
          if (stops) p.y += outOfTent(map, toView(sheep[i]), isHim) * (1 - ramp(own, 0, 0.5)) + outOfTent(map, end, isHim) * easeInOut(ramp(own, stops[i] - 0.1, stops[i] + 0.4));
          goal = p;
          speed = p.speed;
          dx = p.dx;
          rate = run <= 0 ? 0 : 6 + Math.min(24, run * 60);
          if (isHim && rest) {
            // His last steps lead to where there is room for him: beside his dog, or among those in the pen.
            const from = comesIn && pause ? pause.at + pause.long + 0.1 : -0.8;
            const k = comesIn || wasIn ? easeInOut(ramp(run, from, from + (comesIn ? 0.6 : 0.5))) : run <= 0 ? 0 : easeInOut(1 - ramp(left, 6, 90));
            settles = wasIn ? k > 0 : comesIn && run >= (pause?.at ?? 0);
            if (settles) rate = Math.max(rate, 9);
            goal = { x: p.x + (rest.x - p.x) * k, y: p.y + (rest.y - FEET - p.y) * k };
          }
        } else if (entering < 2.2) {
          const k = calm ? 1 : arriving(i === he ? 20 : i % 20, entering);
          goal = { x: gate.x + (home.x - gate.x) * k, y: gate.y + (home.y - gate.y) * k };
          speed = k > 0 && k < 0.97 ? 220 : 0;
          dx = home.x - gate.x;
          rate = 60;
        } else if (phase === "tally" && isHim && wasIn) {
          // For the picture he stands in front.
          goal = { x: pen.x + pen.w / 2, y: Math.min(VIEW.h - 14, pen.y + pen.h - 8) - FEET };
        } else if (phase === "lock") rate = 0;
        else if (!last) {
          const w = wander(i, now);
          goal = { x: home.x + w.x, y: home.y + w.y };
          if (w.walks && !calm) legs = Math.floor(now * 5 + i) % 2 ? "1" : "0";
          head = w.grazes ? "graze" : "up";
        }
        const was = s.at[i];
        const at = was && !(calm && !barking) ? { x: was.x + (goal.x - was.x) * (1 - Math.exp(-dt * rate)), y: was.y + (goal.y - was.y) * (1 - Math.exp(-dt * rate)) } : goal;
        s.at[i] = at;
        if (last && !isHim) head = past("home") ? "up" : "asleep";

        /* Which way it looks: where it runs, or at the dog that has just appeared. */
        if (Math.abs(dx) > 12) s.left[i] = dx < 0;
        else if (barking && run < 0 && t > times.dogs + 0.28 + (i % 7) * 0.03 && spots.length && !last) {
          let near = Infinity;
          for (const d of spots) {
            const far = Math.hypot(d.x - at.x, d.y - 30 - at.y);
            if (far < near) {
              near = far;
              s.left[i] = d.x < at.x;
            }
          }
        } else if (s.left[i] === undefined) s.left[i] = whim(i, 3) < 0.5;

        const edge = isHim ? 44 : 27;
        at.x = Math.min(VIEW.w - edge, Math.max(edge, at.x));
        const el = flock.current[i];
        const beat = tick * (5 + speed / 70) + i * 0.37;
        const runsNow = speed > 14;
        if (runsNow) legs = Math.floor(beat) % 2 ? "1" : "2";
        const cheers = last && past("home") && !calm;
        const hop = calm ? 0 : runsNow ? Math.abs(Math.sin(beat * Math.PI)) * (isHim ? 11 : 6) : cheers ? Math.abs(Math.sin(tick * 7 + i)) * 12 : 0;
        // Everybody keeps clear of the frame. At the far edge he comes a little closer: the hat has to be in the picture.
        const feet = isHim ? Math.max(HEADROOM, at.y + FEET) : at.y + FEET;
        if (isHim) {
          // Under the canvas, until he comes out dressed.
          const under = map.tent && run > 0 && inBox(map.tent, at.x / K, at.y / K) && (runsNow || (passes.some((p) => p.sheep === i) && !past(`dress:${i}`)));
          const seated = sits ? "yes" : "no";
          const lean = sits && callerAt ? (callerAt.x > at.x ? 7 : -7) : 0;
          const tilt = calm ? 0 : runsNow ? Math.sin(beat * Math.PI) * 8 + (dx > 0 ? 5 : -5) : 0;
          // The moment he hears it: up he goes, straight up.
          const hears = pause?.where === "field" ? pause.long : 0;
          const start = barking && !calm && caller ? ramp(run, hears + 0.02, hears + 0.34) : 0;
          const jump = start > 0 && start < 1 ? Math.sin(start * Math.PI) * 26 : 0;
          const k = kevin.current;
          put(k, "display", "block");
          put(k, "transform", move(at.x, Math.max(HEADROOM, feet - hop - jump), ` rotate(${(tilt + lean).toFixed(1)}deg)`));
          put(k, "data-legs", jump > 6 ? "1" : legs);
          put(k, "data-sits", seated);
          put(k, "z-index", String(under || entering < 1.4 ? depth(feet) : settles && spots.some((d) => d.y > feet) ? DOG_Z + Math.round(feet / 4) - 1 : KEVIN_Z));
          put(el, "display", "none");
          put(moon.current, "transform", move(at.x, feet));
          continue;
        }
        put(el, "display", entering < 0 && !calm ? "none" : "block");
        put(el, "z-index", String(depth(feet)));
        const wide = calm || !runsNow ? 1 : 1 + Math.min(0.16, speed / 2600);
        put(el, "transform", move(at.x, feet - hop, `scale(${(s.left[i] ? wide : -wide).toFixed(2)},${(2 - wide).toFixed(2)})`));
        put(el, "data-legs", legs);
        put(el, "data-head", head);
      }
      if (he === null) put(kevin.current, "display", "none");
      else if (entering < 0 && !calm) put(kevin.current, "display", "none");

      /* ---- the marquee ---- */
      if (tent.current) {
        let bulge = 0;
        for (const p of passes) if (!calm && run > p.from - 0.05 && run < p.to + 0.2) bulge = Math.max(bulge, Math.sin(ramp(run, p.from - 0.05, p.to + 0.2) * Math.PI));
        put(tent.current, "transform", move((map.tent!.x + map.tent!.w / 2) * K, (map.tent!.y + map.tent!.h) * K, ` scale(${(1 + bulge * 0.05 * (1 + Math.sin(tick * 30) * 0.5)).toFixed(3)},${(1 + bulge * 0.07).toFixed(3)})`));
      }

      /* ---- the camera ---- */
      const since = now - s.since;
      const cut = barking ? takes.reduce((n, take) => (take.at + 0.15 <= t ? n + 1 : n), 0) : 0;
      let shot = WIDE;
      if (calm) shot = WIDE;
      else if (barking) shot = filmed(takes, t);
      else shot = pan(s.from, phase === "tally" && !evening ? penShot(map) : WIDE, easeInOut(ramp(since, 0, 0.6)));
      const target = cut ? takes[cut - 1].to : WIDE;
      // Whoever comes back into the picture gets their name when it has stopped.
      const before = !cut || t >= takes[cut - 1].at + takes[cut - 1].long - 0.1 ? target : cut > 1 ? takes[cut - 2].to : WIDE;
      const holds = (label: (typeof labels)[number], s: Shot) => s.k === 1 || label.boxes(s.k ** -0.55).every((b) => sees(s, b));
      const arrived = !!near && cut === takes.length;
      put(written.current.get("near"), "opacity", arrived ? "1" : "0");
      for (const label of labels) put(written.current.get(label.id), "opacity", holds(label, target) && holds(label, before) && !(arrived && label.id === "crowd") ? "1" : "0");
      const moved = Math.abs(shot.k - s.shot.k) + Math.abs(shot.x - s.shot.x) + Math.abs(shot.y - s.shot.y) > 0.001;
      s.shot = shot;
      const o = offset(shot);
      // Whatever has a layer of its own keeps the size it was painted in, and Kevin would be a blur in his own closeup. So everybody
      // gives up their layer for one frame when the camera stops, and once or twice on a long way.
      const paints = moved ? Math.abs(Math.log(shot.k / s.sharp)) > 0.4 : shot.k !== s.sharp;
      if (paints) s.sharp = shot.k;
      put(cam.current, "data-paints", paints ? "yes" : "no");
      put(cam.current, "will-change", moved && !paints ? "transform" : "auto");
      put(cam.current, "transform", move(o.x, o.y, ` scale(${shot.k.toFixed(4)})`));
      put(cam.current, "--back", (1 / shot.k ** 0.55).toFixed(3));

      /* ---- his hat, out of the dark ---- */
      if (hat.current && him !== null) {
        const to = s.at[him] ?? toView(sheep[him]);
        const k = ramp(playhead, COUNT.count, COUNT.count + 0.62);
        const y = to.y + FEET - 68;
        put(hat.current, "transform", move(to.x + (1 - k) * 420, y - (1 - easeOut(k)) * 260 - Math.sin(k * Math.PI) * 60, ` rotate(${((1 - k) * 500).toFixed(0)}deg)`));
      }
    },
    [key, last, phase, him, he, barking, placing, paused, times, intro, map, sheep, show, pause, callerAt, comesIn, wasIn, rest, calm, past, spots, sits, caller, passes, stops, evening, takes, near, labels],
  );
  useFrames(table, draw);

  /* ---- faces ---- */
  let mood: KevinMood = he !== null && view.penned.includes(he) ? "happy" : "stare";
  if (barking) {
    if (past("line")) mood = FACES[show.did] ?? "sly";
    else if (still) mood = past("waits") ? "deadpan" : past("wonders") ? "think" : "stare";
    else if (last) mood = past("home") ? "win" : past("out:pen") ? (show.visits.length ? "asleep" : "sad") : past("circle") ? "think" : past("gate") || past("listens") ? "stare" : past("woof") && show.visits.length ? "joy" : "stare";
    else if (past("home")) mood = "win";
    else if (past("gate")) mood = "stare";
    else if (caller && past("called")) mood = past("rest") ? "happy" : "joy";
    // The dogs in the pen have asked him nicely. He is considering it.
    else if (pause?.where === "field" && past("woof")) mood = "think";
  } else if (phase === "verdict") mood = view.home ? "win" : "happy";
  if (phase === "lock") mood = "stare";
  const visits = useMemo(() => show?.visits ?? [], [show]);
  const lamps = useMemo(() => {
    const gate = show && him !== null && pause?.where === "gate" ? pathAt(show.path, pause.at, him) : null;
    return lampSpots(visits.map((v) => v.id), spots, [...(rest ? [rest] : []), ...(gate ? [{ x: gate.x, y: gate.y + FEET }] : [])], lampAt(map));
  }, [visits, spots, rest, show, him, pause, map]);
  const fromHim = (at?: Spot) => (at && him !== null ? Math.hypot(at[0] - sheep[him][0], at[1] - sheep[him][1]) : Infinity);
  // Only he hears the one in the pen better than somebody closer by.
  const echoes = !calm && !last && !undercover && comesIn && past("woof") && !past("hush") && show.dogs.some((d) => d.id !== caller && fromHim(d.at) < fromHim(show.dogs.find((e) => e.id === caller)?.at));

  // When the show is over the dogs shrink away while the camera pulls back.
  const [leaving, setLeaving] = useState<DogSpot[]>([]);
  if (barking && leaving !== spots) setLeaving(spots);
  useEffect(() => {
    if (barking || !leaving.length) return;
    const timer = setTimeout(() => setLeaving([]), 250);
    return () => clearTimeout(timer);
  }, [barking, leaving]);

  /** Kevin is in, on this bark, and everybody knows it. They cheer until there is something to read. */
  const inNow = comesIn && known && past("home");
  const hops = !inNow || calm ? 0 : last ? Infinity : Math.floor((times.names - times.woof - pause!.at - pause!.long) / HOP);

  const moodOf = (id: PlayerId): Mood => {
    if (last) return past("home") ? "win" : past("out:pen") ? "sad" : visits.some((v, i) => v.id === id && past(`met:${i}`)) ? "happy" : "deadpan";
    if (past("shock") && !past("pay")) return "shock";
    if (past("names")) return earned(id) ? "win" : id === caller || inNow ? "happy" : "idle";
    if (inNow) return "win";
    return past("hush") && id === caller && past("rest") ? "happy" : "deadpan";
  };
  /** In calm mode he looks out of a corner instead of a closeup: the one where he hides fewer of them. */
  const inCorner = (left: boolean) => [...spots, ...(rest ? [rest] : [])].filter((p) => p.y > VIEW.h - 230 && (left ? p.x < 290 : p.x > VIEW.w - 290)).length;
  const nameTag = (id: PlayerId) => (
    <CollarTag key={id} collar={collarOf(id)}>
      {nameOf(id)}
      {earned(id) > 0 && past("names") && <b className="animate-pop"> +{earned(id)}</b>}
    </CollarTag>
  );

  return (
    <div className="kevin-no-window" style={{ "--wool": paint.wool } as CSSProperties}>
      <div ref={cam} className="kevin-no-cam">
        <Landscape map={map} />
        <svg className="kevin-no-paint" viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} data-shut={past("shut") || (phase === "place" && intro !== null && !past("open")) || (past("home") && past("line")) ? "" : undefined} aria-hidden>
          <Gate map={map} />
        </svg>
        {map.tent && (
          <Prop ref={tent} z={depth((map.tent.y + map.tent.h) * K)}>
            <g transform={`translate(${(-map.tent.w * K) / 2} ${-map.tent.h * K})`}>
              <Marquee w={map.tent.w * K} h={map.tent.h * K} />
              <DoubleFlag x={map.tent.w * K * 0.72} y={-16} />
            </g>
          </Prop>
        )}
        {sign}

        {sheep.map((_, i) => (
          <div
            key={i}
            ref={(el) => void (flock.current[i] = el)}
            className="kevin-no-at kevin-no-moves"
            data-legs="0"
            data-head="up"
            style={{ display: "none", ...(tints?.[i] ? ({ "--wool": collarOf(tints[i]!) } as CSSProperties) : {}) }}
          >
            <Fleece wears={dressed(i) ? i % 3 : null} />
          </div>
        ))}

        {last && (
          <>
            {/* Night, with a hole in it where the moon has found Kevin. */}
            <Prop ref={moon} z={NIGHT_Z}>
              <path className="kevin-no-dark" data-home={barking && past("home") ? "" : undefined} d="M-960 -700H960V700H-960zM-92 -10a92 46 0 1 0 184 0a92 46 0 1 0 -184 0z" fillRule="evenodd" fill="#11173f" />
            </Prop>
            <svg className="kevin-no-paint" viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} style={{ zIndex: NIGHT_Z + 2 }} aria-hidden>
              {view.gotOut && <WayOut map={map} to={toView(sheep[him!])} />}
              {him !== null && <Circle at={toView(sheep[him])} r={view.reach * K} on={placing || (barking && !past("plan"))} />}
              {barking && past("circle") && <Circle at={pathAt(show.path, 99, him!)} r={view.reach * K} on draws />}
              {barking && visits.map((v, i) => <Track key={v.id} show={show} sheep={him!} from={i ? visits[i - 1].t : 0} to={v.t} on={past(`met:${i}`)} />)}
            </svg>
            <Prop {...lampAt(map)} z={GOAL_Z}>
              <g transform="scale(1.25)">
                <Lamp lit={!past("out:pen") && (phase !== "verdict" || !!view.home)} />
              </g>
            </Prop>
          </>
        )}

        {barking && past("dogs")
          ? spots.map((d) => {
              const woof = past(`bark:${d.id}`) && !past("hush");
              return <Dog key={d.id} spot={d} avatar={table.who(d.id).avatar} collar={collarOf(d.id)} mood={moodOf(d.id)} woof={woof} hops={hops} />;
            })
          : !calm && leaving.map((d) => <Dog key={d.id} spot={d} avatar={table.who(d.id).avatar} collar={collarOf(d.id)} mood="idle" woof={false} leaves />)}
        {barking &&
          past("dogs") &&
          spots.map(
            (d) =>
              d.tag && (
                <div key={d.id} ref={(el) => void written.current.set(d.id, el)} className="kevin-no-at kevin-no-label" style={{ zIndex: d.id === caller && past("rest") ? KEVIN_Z + 5 : 880, transform: move(d.tag.x, d.tag.y) }}>
                  <div className="kevin-no-under">{nameTag(d.id)}</div>
                </div>
              ),
          )}
        {barking && past("dogs") && stands?.crowd && (
          <>
            <Listed ref={(el) => void written.current.set("crowd", el)} list={stands.crowd}>
              {stands.crowd.ids.map(nameTag)}
            </Listed>
            {near && (
              <Listed ref={(el) => void written.current.set("near", el)} list={near} hidden>
                {stands.crowd.ids.map(nameTag)}
              </Listed>
            )}
          </>
        )}
        {barking && !past("hush") && barks.map((b) => past(`bark:${b.id}`) && <Bark key={b.id} shout={b} />)}
        {last &&
          barking &&
          visits.map((v, i) => {
            const at = lamps.get(v.id);
            if (!at || !past(`met:${i}`)) return null;
            return (
              <Prop key={v.id} {...at} z={KEVIN_Z - 1}>
                <g className={calm ? "animate-fade" : "kevin-no-lit"}>
                  <Lamp n={i + 1} lit={!past(`out:${i}`)} />
                </g>
              </Prop>
            );
          })}

        {/* On the last bark the family's number says it. Nothing may stand between Kevin and the applause. */}
        {barking && entries && others > 0 && <Entry at={entries.others} n={others} calm={calm} gone={past("counted") || past("line")} />}
        {barking && entries && comesIn && past("home") && <Entry at={entries.his} n={brings(him!)} calm={calm} his gone={past("line")} />}

        {/* An echo: with many dogs about, one in the pen sounds closer than it is. */}
        {barking && echoes && (
          <Prop x={(map.pen.x + map.pen.w / 2) * K} y={(map.pen.y + map.pen.h / 2) * K} z={700}>
            <circle className="kevin-no-ring" r="60" />
            <circle className="kevin-no-ring" r="60" style={{ animationDelay: "0.25s" }} />
          </Prop>
        )}

        <div ref={kevin} className="kevin-no-at kevin-no-moves kevin-no-him" data-legs="0" data-sits="no" data-looks={past("right") && !past("circle") ? "right" : past("left") && !past("right") ? "left" : undefined} data-waves={last && placing ? "" : undefined} style={{ display: "none" }}>
          <HimSelf mood={mood} veil={he !== null && dressed(he)} blinks={!calm && !frozen && mood !== "asleep"} />
        </div>
        {hatless && !past("hat") && !calm && (
          <Prop ref={hat} z={950}>
            <g transform={`scale(${KEVIN_SCALE})`}>
              <HatArt />
            </g>
          </Prop>
        )}
      </div>
      {calm && barking && past("line") && he !== null && (
        <div className="kevin-no-inset animate-fade" data-left={inCorner(true) < inCorner(false) ? "" : undefined}>
          <svg viewBox="-60 -74 120 120" aria-hidden>
            <KevinPortrait mood={mood} veil={dressed(he)} />
          </svg>
        </div>
      )}
      {children}
    </div>
  );
}

function KevinPortrait({ mood, veil }: { mood: KevinMood; veil: boolean }) {
  return (
    <g transform="translate(0 56) scale(0.92)">
      <KevinArt mood={mood} veil={veil} />
    </g>
  );
}

/** What somebody is worth, at the gate. `at` is the middle of it. The one for the flock counts along as they walk in. */
function Entry({ at, n, his, calm, gone }: { at: At; n: number; his?: boolean; calm: boolean; gone: boolean }) {
  return (
    <div className="kevin-no-at" style={{ zIndex: his ? 960 : 930, transform: move(at.x, at.y) }}>
      <div className="kevin-no-under">
        <span className="kevin-no-entry" data-his={his ? "" : undefined} data-gone={gone ? "" : undefined}>
          <b key={n} className={calm ? undefined : "kevin-no-bump"}>
            +{n}
          </b>
        </span>
      </div>
    </div>
  );
}

/** The way he took from one dog to the next, as a line of light. */
function Track({ show, sheep, from, to, on }: { show: NonNullable<View["show"]>; sheep: number; from: number; to: number; on: boolean }) {
  const d = useMemo(() => {
    const at = show.path.slice(Math.floor(from * 10), Math.ceil(to * 10) + 1).map((p) => toView([p[2 * sheep], p[2 * sheep + 1]]));
    return at.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${(p.y + FEET).toFixed(1)}`).join("");
  }, [show, sheep, from, to]);
  return <path d={d} className="kevin-no-track" data-on={on ? "" : undefined} />;
}

/** How far he can hear on the last bark, in dots. `draws` puts them down one after the other. */
function Circle({ at, r, on, draws }: { at: At; r: number; on: boolean; draws?: boolean }) {
  const n = Math.round((r * 2 * Math.PI) / 19);
  return (
    <g className="kevin-no-circle" data-on={on ? "" : undefined} data-draws={draws ? "" : undefined} fill="#ffe9a8">
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * 2 * Math.PI - Math.PI / 2;
        return <circle key={i} cx={(at.x + Math.cos(a) * r).toFixed(1)} cy={(at.y + Math.sin(a) * r).toFixed(1)} r="3.4" style={draws ? { animationDelay: `${((i / n) * 0.55).toFixed(2)}s` } : undefined} />;
      })}
    </g>
  );
}
