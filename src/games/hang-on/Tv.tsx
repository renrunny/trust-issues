"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TableView, TvProps } from "@/hub/contract";
import { cue, listNames } from "@/hub/kit";
import { At, Board, crown, drone, easeInOut, easeOut, fx, Gain, limbColour, Line, place, Puppet, ramp, Rounds, Say, SCENE, Scene, shoulder, useBeats, useFrames, useMusic } from "@/party";
import { isBoat, loopOf, showTimes, type Hold } from "./engine";
import "./hang-on.css";
import type { View } from "./rules";
import { Boat, Bridge, Ramp, SignBoard } from "./world";

/* ------------------------------------------------------------------ */
/* Where everybody is                                                  */
/* ------------------------------------------------------------------ */

/** How deep they stand, in figure units. */
const SINK = 84;
/** The bridge or the ramp comes in from the right at this speed, this long after the start. */
const OBSTACLE = { from: 1560, speed: 640, after: 1.3 };

interface Pose {
  /** Feet, or the waterline while they stand in it. In scene units. */
  x: number;
  y: number;
  /** Width of the figure. */
  size: number;
  turn: number;
  wet: boolean;
}

interface Place {
  x: number;
  y: number;
  size: number;
}

/** Waiting in the water: one row, or two when it gets crowded. */
function waitingPlaces(n: number): Place[] {
  const row = (count: number, y: number, size: number, shift: number): Place[] => {
    const gap = Math.min(size * 1.16, 700 / Math.max(1, count - 1));
    return Array.from({ length: count }, (_, i) => ({ x: 430 + shift + (i - (count - 1) / 2) * gap, y, size }));
  };
  if (n <= 6) return row(n, 404, n <= 4 ? 150 : 128, 0);
  const back = Math.ceil(n / 2);
  return [...row(back, 316, 104, 0), ...row(n - back, 438, 122, 20)];
}

const BOATS = {
  one: { boat: { x: 868, y: 396, k: 1 } },
  two: { boat: { x: 880, y: 440, k: 0.95 }, boat2: { x: 905, y: 300, k: 0.78 } },
} as const;

function boatPlace(view: View, which: "boat" | "boat2"): { x: number; y: number; k: number } {
  return view.boats === 2 ? BOATS.two[which] : BOATS.one.boat;
}

function useStage(view: View, table: TableView) {
  const ids = table.seats.map((s) => s.id).join(" ");
  const { show, sign } = view;
  const crowd = view.boats === 2;
  return useMemo(() => {
    const seats = ids.split(" ");
    const rest = waitingPlaces(seats.length);
    const home = Object.fromEntries(seats.map((id, i) => [id, rest[i]]));
    const result = show?.result;
    const holds = show?.holds ?? {};
    const times = showTimes(result?.order.length ?? 0);
    const riding = result ? Object.keys(result.depth) : [];

    /** Their place behind the boat once it is under way. */
    const slot: Record<PlayerId, Place & { depth: number }> = {};
    for (const which of ["boat", "boat2"]) {
      const lane = crowd ? (which === "boat" ? { y: 446, size: 112 } : { y: 306, size: 92 }) : { y: 414, size: 138 };
      const behind = riding.filter((id) => result!.boat[id] === which).sort((a, b) => result!.depth[a] - result!.depth[b]);
      // One step back for whoever holds the person in front, most of a step for the next one on the same person.
      let at = 0;
      const steps = behind.map((id, i) => (at += i > 0 && result!.depth[behind[i - 1]] === result!.depth[id] ? 0.72 : 1));
      const gap = Math.min(158, 650 / Math.max(1, at));
      behind.forEach((id, i) => {
        const depth = result!.depth[id];
        const beside = i - behind.findIndex((o) => result!.depth[o] === depth);
        slot[id] = { x: 815 - steps[i] * gap, y: lane.y - (beside % 2) * 26, size: lane.size, depth };
      });
    }
    const passes = (x: number) => times.go + OBSTACLE.after + (OBSTACLE.from - x) / OBSTACLE.speed;

    const pose = (id: PlayerId, t: number, calm: boolean): Pose => {
      const h = home[id];
      const i = seats.indexOf(id);
      const bob = calm ? 0 : Math.sin(t * 2.1 + i * 1.7) * 4;
      const standing: Pose = { x: h.x, y: h.y + bob, size: h.size, turn: 0, wet: true };
      const since = t - times.go;
      if (!result || since <= 0) return standing;
      const s = slot[id];
      if (!s) {
        // Nobody rode: the lake stays where it is. Otherwise they are left behind, and get smaller.
        if (!riding.length) return standing;
        const wave = calm ? 0 : Math.max(0, Math.sin(ramp(since, 0.5, 1.5) * Math.PI)) * 26;
        const k = easeInOut(ramp(since, 0.35, 3.4));
        const far = { x: 90 + h.x * 0.34, y: 268 + (h.y - 300) * 0.12, size: h.size * 0.5 };
        return { x: h.x + (far.x - h.x) * k, y: h.y + (far.y - h.y) * k + bob * (1 - k * 0.5) + wave, size: h.size + (far.size - h.size) * k, turn: calm ? 0 : Math.sin(t * 1.6 + i) * 3, wet: true };
      }
      const start = 0.12 * s.depth;
      const k = easeOut(ramp(since, start, start + 0.85));
      const swing = calm ? 0 : Math.sin(since * 3.1 - s.depth * 0.85);
      const high = sign === "bridge" && s.depth >= 3 ? 96 : (s.depth - 1) * 13;
      const lift = k * (high + swing * (4 + s.depth * 6));
      const p: Pose = { x: h.x + (s.x - h.x) * k, y: h.y + (s.y - h.y) * k - lift, size: h.size + (s.size - h.size) * k, turn: k * (-7 - swing * (2 + s.depth * 1.6)), wet: k < 0.22 };
      const met = t - passes(s.x);
      if (met > 0 && result.bonked.includes(id)) {
        const fall = ramp(met, 0, 0.55);
        const away = easeOut(ramp(met, 0, 2.6));
        return { x: p.x - 60 * fall - away * (s.x * 0.62), y: s.y - lift * (1 - fall) - Math.sin(fall * Math.PI) * 60 - away * 120, size: s.size * (1 - away * 0.45), turn: calm ? 0 : -300 * fall * (1 - ramp(met, 0.5, 0.56)), wet: fall >= 1 };
      }
      if (met > 0 && result.flew.includes(id)) {
        const k2 = ramp(met, 0, 1.25);
        return { ...p, y: p.y - Math.sin(k2 * Math.PI) * 185, turn: p.turn - (calm ? 0 : 360 * easeInOut(k2)) };
      }
      return p;
    };
    return { seats, home, holds, result, times, slot, riding, pose, passes };
  }, [ids, show, sign, crowd]);
}

/** Where a spot on a figure (in figure units) is in the scene. */
function onScene(p: Pose, spot: { x: number; y: number }): { x: number; y: number } {
  const k = p.size / 200;
  const dx = (spot.x - 100) * k;
  const dy = (spot.y - 222 + (p.wet ? SINK : 0)) * k;
  const a = (p.turn * Math.PI) / 180;
  return { x: p.x + dx * Math.cos(a) - dy * Math.sin(a), y: p.y + dx * Math.sin(a) + dy * Math.cos(a) };
}

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

function told(view: View, table: TableView, holds: Readonly<Record<PlayerId, Hold>>): string {
  const r = view.show?.result;
  if (!r) return "";
  const name = (id: PlayerId) => table.who(id).name;
  const riding = Object.keys(r.depth);
  if (!r.order.length) return "Nobody held on to anything. The captain is confused.";
  for (const id of r.left) {
    const loop = loopOf(holds, id);
    if (loop.length === 2) return `${name(loop[0])} and ${name(loop[1])} were holding on to each other.`;
    if (loop.length > 2) return `${listNames(loop.map(name))} were holding on in a circle.`;
  }
  if (!riding.length) return "The boat left. It was lovely and quiet.";
  if (r.bonked.length) return `${listNames(r.bonked.map(name))} met the bridge.`;
  if (r.left.length) {
    const id = r.left[0];
    const on = holds[id];
    return isBoat(on) ? "" : `${name(id)} held on to ${name(on)}. ${name(on)} held on to nothing.`;
  }
  const last = Math.max(...Object.values(r.depth));
  const tail = riding.filter((id) => r.depth[id] === last);
  if (last === 1) return riding.length === 1 ? `${name(riding[0])} got the boat. Nobody got ${name(riding[0])}.` : "Everybody had the same sensible idea.";
  return tail.length === 1 ? `${name(tail[0])} is at the very end of that.` : "Everybody made it.";
}

const hands = (n: number) => (n === 1 ? "One pair of hands" : `${["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"][n] ?? n} pairs of hands`);

/* ------------------------------------------------------------------ */
/* Drawing                                                             */
/* ------------------------------------------------------------------ */

function Ski() {
  return (
    <g>
      <path d="M34 226H168q16 0 22 -14" fill="none" stroke={INK} strokeWidth="17" strokeLinecap="round" />
      <path d="M34 226H168q16 0 22 -14" fill="none" stroke="#ffcc3d" strokeWidth="8" strokeLinecap="round" />
    </g>
  );
}

/** For whoever didn't grab anything: they brought their own. */
function Ring() {
  return (
    <g>
      <path d="M18 140a82 24 0 0 1 164 0" fill="none" stroke={INK} strokeWidth="34" />
      <path d="M18 140a82 24 0 0 0 164 0" fill="none" stroke={INK} strokeWidth="38" strokeLinecap="round" />
      <path d="M18 140a82 24 0 0 0 164 0" fill="none" stroke="#ff7b8f" strokeWidth="27" strokeLinecap="round" />
      <path d="M18 140a82 24 0 0 0 164 0" fill="none" stroke="#fff1d6" strokeWidth="27" strokeDasharray="22 30" />
    </g>
  );
}

function Spray() {
  return (
    <svg viewBox="0 0 120 70" className="hang-spray" style={{ position: "absolute", right: "0.1em", bottom: "-0.08em", width: "0.75em", overflow: "visible" }} aria-hidden>
      <path d="M118 66C90 62 74 40 40 34 30 22 14 24 12 36 0 40 2 58 16 62c20 6 70 6 102 4z" fill="#e9fbff" opacity="0.92" />
    </svg>
  );
}

export function Tv({ view, table }: TvProps<View>) {
  const { phase, show } = view;
  const stage = useStage(view, table);
  const { seats, holds, result, times, slot, riding, pose, passes } = stage;
  const showing = phase === "show";
  const calm = table.calm;

  const figure = useRef<Record<PlayerId, HTMLDivElement | null>>({});
  const body = useRef<Record<PlayerId, HTMLDivElement | null>>({});
  const tank = useRef<Record<PlayerId, HTMLDivElement | null>>({});
  const gain = useRef<Record<PlayerId, HTMLDivElement | null>>({});
  const arm = useRef<Record<PlayerId, SVGGElement | null>>({});
  const rope = useRef<Record<string, SVGGElement | null>>({});
  const boat = useRef<Record<string, SVGGElement | null>>({});
  const obstacle = useRef<SVGGElement | null>(null);

  /* What the room hears and sees happen, one moment at a time. */
  const moments = useMemo(() => {
    if (!showing) return [];
    const list = [...times.arms, times.go];
    return [...list, times.points];
  }, [showing, times]);
  const armsN = times.arms.length;
  const beat = useBeats(
    table,
    moments,
    (i) => {
      if (i < armsN) {
        const on = holds[result!.order[i]];
        if (isBoat(on)) fx.knock(0.2, 0.5);
        else fx.slap(0.2, 0.5);
        fx.whoosh(0, 0.2, 0.12);
      } else if (i === armsN) {
        fx.splash(0.1, 0.5);
        fx.whoosh(0, 0.8, 0.3);
        if (!riding.length) fx.trombone(1.6, 0.16);
        else if (result!.left.length) fx.splash(0.7, 0.45);
        for (const id of result!.bonked) fx.thud(passes(slot[id].x) - times.go, 0.7);
        for (const id of result!.flew) fx.rise(passes(slot[id].x) - times.go, 0.7, 0.2);
      } else if (Object.values(result!.points).some((n) => n > 0)) fx.coins(0.1, Math.min(4, riding.length + 1));
      else cue("crickets");
    },
    `${view.ride}:${phase}`,
  );
  const under = showing && beat > armsN;
  // The guitars hold their breath while the arms go out, and come back when the boat does.
  useMusic(table, "lake", phase === "lock" || (showing && !under) ? "tense" : "easy");
  const paid = showing && beat > armsN + 1;
  const drawn = showing ? Math.min(beat, armsN) : 0;

  useEffect(() => {
    if (!under || paid) return;
    const engine = drone("engine", 90, 0.12);
    engine.set(190, 0.16, 0.7);
    return () => engine.stop(0.4);
  }, [under, paid]);

  const nobody = phase === "call" && !!view.counted && view.counted.boat + view.counted.boat2 === 0;
  useEffect(() => {
    if (phase !== "call") return;
    if (nobody) cue("alarm");
    else fx.ding();
  }, [phase, nobody, view.ride]);

  /* ---- movement ---- */
  const draw = useCallback(
    (now: number) => {
      const t = showing ? now : 0;
      const rested = showing ? now : performance.now() / 1000;
      const poses: Record<PlayerId, Pose> = {};
      for (const id of seats) {
        const p = showing ? pose(id, t, calm) : { ...pose(id, 0, true), y: pose(id, 0, true).y + (calm ? 0 : Math.sin(rested * 2.1 + seats.indexOf(id) * 1.7) * 4) };
        poses[id] = p;
        const el = figure.current[id];
        if (el) {
          el.style.transform = place(p.x, p.y);
          el.style.fontSize = `${p.size / 16}rem`;
        }
        const inner = body.current[id];
        if (inner) inner.style.transform = `translateY(${p.wet ? SINK / 200 : 0}em) rotate(${p.turn}deg)`;
        tank.current[id]?.toggleAttribute("data-wet", p.wet);
        const g = gain.current[id];
        if (g) g.style.transform = place(p.x, p.y - p.size * (p.wet ? 0.92 : 1.28));
      }

      const since = t - times.go;
      const gone = showing && since > 0;
      for (const which of view.boats === 2 ? (["boat2", "boat"] as const) : (["boat"] as const)) {
        const b = boatPlace(view, which);
        const holders = riding.filter((id) => result?.depth[id] === 1 && result.boat[id] === which);
        // A boat with nobody on its rope just leaves.
        const alone = gone && !holders.length ? easeInOut(ramp(since, 0, 1.7)) * 900 : 0;
        const jolt = gone && holders.length && !calm ? Math.sin(since * 9) * 3 : 0;
        const x = b.x + alone;
        const y = b.y + jolt;
        boat.current[which]?.setAttribute("transform", `translate(${x} ${y}) rotate(${gone && since < 2 ? -7 * Math.sin(ramp(since, 0, 1.2) * Math.PI) : 0}) scale(${b.k})`);
        // The end of the rope: floating behind the boat, or in the hands of whoever has it.
        const first = holders[0] ? poses[holders[0]] : null;
        const idle = { x: x - 66 * b.k, y: b.y - 6 };
        const k = gone && first ? ramp(since, 0, 0.5) : 0;
        const grip = first ? { x: first.x + first.size * 0.52, y: first.y - first.size * 0.62 } : idle;
        const end = { x: idle.x + (grip.x - idle.x) * k, y: idle.y + (grip.y - idle.y) * k };
        const stern = { x: x + 4 * b.k, y: y - 44 * b.k };
        const line = rope.current[which];
        if (line) {
          const sag = 26 * (1 - k);
          for (const p of line.querySelectorAll("path")) p.setAttribute("d", `M${stern.x} ${stern.y}Q${(stern.x + end.x) / 2} ${(stern.y + end.y) / 2 + sag} ${end.x} ${end.y}`);
          line.querySelector("[data-handle]")?.setAttribute("transform", `translate(${end.x} ${end.y})`);
          ends[which] = end;
        }
      }

      for (const id of seats) {
        const g = arm.current[id];
        if (!g) continue;
        const i = result?.order.indexOf(id) ?? -1;
        const on = holds[id];
        const reach = !showing || i < 0 || on === undefined ? 0 : easeOut(ramp(t, times.arms[i], times.arms[i] + 0.26));
        const me = poses[id];
        const right = isBoat(on) || (poses[on as PlayerId]?.x ?? 0) >= me.x;
        const bonked = gone && !!result?.bonked.includes(id) && t > passes(slot[id].x);
        const lostBoat = gone && isBoat(on) && result?.depth[id] === undefined;
        g.style.display = reach <= 0 || bonked || lostBoat ? "none" : "";
        if (reach <= 0 || bonked) continue;
        const from = onScene(me, shoulder(table.who(id).avatar, right ? "r" : "l"));
        const theirs = isBoat(on) ? null : poses[on as PlayerId];
        const skiing = gone && result?.depth[id] !== undefined;
        const goal = theirs
          ? onScene(theirs, skiing ? { x: shoulder(table.who(on as PlayerId).avatar, "l").x + 6, y: shoulder(table.who(on as PlayerId).avatar, "l").y + 26 } : crown(table.who(on as PlayerId).avatar))
          : ends[on as "boat" | "boat2"];
        const to = { x: from.x + (goal.x - from.x) * reach, y: from.y + (goal.y - from.y) * reach };
        const arch = skiing ? 10 : Math.min(130, 34 + Math.abs(to.x - from.x) * 0.26);
        const d = `M${from.x} ${from.y}Q${(from.x + to.x) / 2} ${Math.min(from.y, to.y) - arch} ${to.x} ${to.y}`;
        for (const p of g.querySelectorAll("path[data-arm]")) p.setAttribute("d", d);
        const angle = (Math.atan2(to.y - (Math.min(from.y, to.y) - arch), to.x - (from.x + to.x) / 2) * 180) / Math.PI + 90;
        g.querySelector("[data-hand]")?.setAttribute("transform", `translate(${to.x} ${to.y}) rotate(${angle}) scale(${(me.size / 200) * 1.05})`);
      }

      const o = obstacle.current;
      if (o) {
        const x = OBSTACLE.from - (since - OBSTACLE.after) * OBSTACLE.speed;
        o.setAttribute("transform", `translate(${gone ? x : 3000} ${view.boats === 2 ? 470 : 424}) scale(1.35)`);
      }
    },
    [showing, seats, pose, calm, times, view, riding, result, holds, slot, passes, table],
  );
  useFrames(table, draw);

  const deepest = (id: PlayerId) => (result ? (result.depth[id] ?? 0) : 0);
  const sign = view.sign;
  const single = view.times > 1 ? "Double points" : undefined;

  if (phase === "over") {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-6">
        <Line size={2.4}>{table.results?.headline}</Line>
        <Board table={table} scores={view.scores} />
      </div>
    );
  }

  return (
    <Scene>
      <At x={SCENE.w / 2} y={2} from="top" z={60} style={{ width: 0 }}>
        <div className="flex w-[72rem] flex-col items-center gap-2" style={{ transform: "translateX(-50%)", marginLeft: "50%" }}>
          <Rounds label="Ride" n={view.ride} of={view.rides} note={single} />
          {phase === "grab" && <Line key="grab">{sign === "bridge" ? "Low bridge. Third in line or further back gets knocked off." : sign === "ramp" ? "A ramp. Second in line gets 3 extra." : view.ride === 1 ? "Grab the boat, or grab somebody." : "Grab something."}</Line>}
          {phase === "call" && <Line key="call" tone={nobody ? "coral" : undefined}>{nobody ? "Nobody is holding the boat. Five seconds." : "Stay where you are, or switch?"}</Line>}
          {phase === "lock" && <Line key="lock">Hands off your phones.</Line>}
          {under && <Line key="told">{told(view, table, holds)}</Line>}
        </div>
      </At>

      {/* Boats, ropes and whatever is coming */}
      <svg className="party-paint" viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
        {(view.boats === 2 ? (["boat2", "boat"] as const) : (["boat"] as const)).map((which) => (
          <g key={which}>
            <g ref={(el) => void (rope.current[which] = el)}>
              <path fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />
              <path fill="none" stroke="#fff1d6" strokeWidth="4" strokeLinecap="round" />
              <g data-handle="">
                <path d="M0 -15V15" stroke={INK} strokeWidth="15" strokeLinecap="round" />
                <path d="M0 -15V15" stroke="#ffcc3d" strokeWidth="7" strokeLinecap="round" />
              </g>
            </g>
            <Boat which={which} duck={nobody || (under && !riding.length) ? "alone" : phase === "call" ? "count" : "steady"} ref={(el) => void (boat.current[which] = el)} />
          </g>
        ))}
        {sign && <g ref={obstacle}>{sign === "bridge" ? <Bridge /> : <Ramp />}</g>}
      </svg>

      {seats.map((id, i) => {
        const s = table.who(id);
        const ready = view.in.includes(id);
        const rode = deepest(id) > 0;
        const adrift = showing && holds[id] === undefined;
        const lost = under && !rode;
        const mood = under ? (rode ? (result!.bonked.includes(id) && paid ? "sad" : "happy") : adrift ? "asleep" : paid ? "deadpan" : "shock") : nobody ? "shock" : showing ? (drawn > (result?.order.indexOf(id) ?? 0) ? "think" : "sly") : ready ? "sly" : "idle";
        return (
          <div key={id} ref={(el) => void (figure.current[id] = el)} className="party-at" style={{ zIndex: 10 + i + (under && rode ? 12 : 0) }}>
            <svg viewBox="0 0 124 26" className="hang-ripple" aria-hidden>
              <ellipse cx="62" cy="13" rx="60" ry="11" fill="#d9f7fb" opacity="0.5" />
              <ellipse cx="62" cy="13" rx="42" ry="7" fill="#0f4a69" opacity="0.55" />
            </svg>
            <div ref={(el) => void (tank.current[id] = el)} className="hang-tank" data-wet="">
              {under && rode && !calm && !result!.bonked.includes(id) && <Spray />}
              <div ref={(el) => void (body.current[id] = el)} className="hang-body">
                <Puppet index={s.avatar} mood={mood} l={under && rode ? "out" : lost && !adrift ? "up" : "hang"} r={showing && !adrift ? "none" : ready ? "up" : "hang"} still={calm}>
                  {under && rode && <Ski />}
                  {adrift && <Ring />}
                </Puppet>
              </div>
            </div>
            <span className="hang-name">{s.name}</span>
          </div>
        );
      })}

      {/* Arms go over everybody */}
      <svg className="party-paint" style={{ zIndex: 40 }} viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
        {show &&
          seats.map((id) => (
            <g key={id} ref={(el) => void (arm.current[id] = el)} style={{ display: "none" }}>
              <path data-arm="" fill="none" stroke={INK} strokeWidth="13" strokeLinecap="round" />
              <path data-arm="" fill="none" stroke={limbColour(table.who(id).avatar)} strokeWidth="6.5" strokeLinecap="round" />
              <g data-hand="">
                <path d="M-14 5c-8 -2 -10 -12 -4 -16 4 -2 8 0 9 3 0 -12 4 -19 10 -18 4 1 4 5 4 8 5 -5 11 -1 11 5 6 4 5 16 0 21 -8 8 -23 8 -30 -3z" fill="#fff" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
              </g>
            </g>
          ))}
      </svg>

      {phase === "call" && (
        <At x={boatPlace(view, "boat").x + 118} y={view.boats === 2 ? 232 : 224} z={50}>
          <Say size={1.6}>
            {nobody
              ? "Nobody. NOBODY is holding my boat."
              : view.boats === 2
                ? `Red boat: ${hands(view.counted!.boat).toLowerCase()}. Blue boat: ${hands(view.counted!.boat2).toLowerCase()}.`
                : `${hands(view.counted!.boat)} on my rope.`}
          </Say>
        </At>
      )}
      {under && !riding.length && (
        <At x={SCENE.w - 150} y={250} z={50}>
          <Say size={1.6}>…Hello?</Say>
        </At>
      )}
      {sign && phase !== "show" && (
        <At x={92} y={196} from="middle" z={50}>
          <SignBoard sign={sign} className="animate-pop w-[7rem]" />
        </At>
      )}
      {paid &&
        seats.map((id) => (
          <div key={id} ref={(el) => void (gain.current[id] = el)} className="party-at" style={{ zIndex: 55 }}>
            <span className="absolute -translate-x-1/2 -translate-y-full whitespace-nowrap">
              <Gain n={result!.points[id] ?? 0} size={(result!.points[id] ?? 0) > 0 ? 3 : 1.9} />
            </span>
          </div>
        ))}
    </Scene>
  );
}

/** Where each rope ends right now; written and read within one frame. */
const ends: Record<"boat" | "boat2", { x: number; y: number }> = { boat: { x: 0, y: 0 }, boat2: { x: 0, y: 0 } };
