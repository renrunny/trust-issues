"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TableView, TvProps } from "@/hub/contract";
import { cue, cx, memberOf } from "@/hub/kit";
import { At, Board, crown, easeBack, easeOut, ems, fx, Gain, hiss, limbColour, Line, Puppet, ramp, Rounds, Say, SCENE, Scene, shoulder, useDrone, useFrames, useMusic, type Song } from "@/party";
import { shortName } from "@/party/rules";
import { ABOARD, isBoat, loopOf, ride, WAVE_HALF, winners, type Hold } from "./engine";
import "./hang-on.css";
import type { View } from "./rules";
import { FADE_HALF, move, put, useMoments, useScene, type Moment } from "./scene";
import { boatPlace, buildOf, direct, FLIGHT, onScene, waveX, type BoatId, type Cue, type Place, type Pose, type Stage } from "./stage";
import { armLine, callLine, hands, leftLine, rideLine, type Tale } from "./told";
import { Boat, Pier, Ramp, SignBoard, Slab, Wave, type DuckMood } from "./world";

/* ------------------------------------------------------------------ */
/* The show, moment by moment                                          */
/* ------------------------------------------------------------------ */

/** Everything that happens in a ride, in order: what is heard, what is said and who pulls which face hangs on these. */
function momentsOf(stage: Stage, tale: Tale, calm: boolean): Moment[] {
  const { times } = stage;
  if (!times) return [];
  const { result, holds, name } = tale;
  const { go, cut } = times;
  const last = times.arms.at(-1) ?? 0.7;
  const list: Moment[] = [];
  const add = (at: number, what: string, say?: string | null) => list.push({ at, name: what, say });

  result.order.forEach((id, i) => {
    add(times.arms[i], `arm:${i}`);
    // A line for every arm, as long as there is time to read it.
    add(times.arms[i] + 0.24, `slap:${i}`, result.order.length <= 6 ? armLine(id, holds[id], name) : undefined);
    add(times.arms[i] + 0.7, `calm:${i}`);
  });
  add(times.hush, "hush");
  // Everybody is delighted. So far.
  add(last + 0.3, "pleased");
  add(last + 0.5, "look");
  add(last + 1, "front");
  add(last + 1.1, "rev");
  add(go, "go", null);
  add(go + 0.6, "faces");
  if (!stage.riding.length) {
    add(go + 1.6, "trombone");
    if (result.left.length) add(go + 1.8, "glance");
    add(times.news, "news", leftLine(tale));
    add(go + 2.6, "flat");
    add(go + 2.8, "hello");
    add(times.points, "points", rideLine(tale));
  } else if (cut !== null) {
    if (result.left.length) {
      add(times.news, "news", leftLine(tale));
      add(times.news, "flat");
    }
    add(times.wave!, "wave");
    const hits = Object.entries(stage.hits);
    const lands = Object.entries(stage.lands);
    // Whatever is on the water ahead gets its moment first. Then the line about it.
    const done = Math.max(...[...hits, ...lands].map(([, at]) => at));
    const over = times.sign === null ? null : hits.length ? done + 0.4 : lands.length ? done + 0.15 : times.sign + 1.6;
    add(cut, "cut", over === null ? rideLine(tale) : tale.sign === "bridge" ? "Low bridge." : null);
    if (times.sign !== null) add(times.sign + 0.3, "enter");
    if (calm) for (const [id] of hits) add(stage.cuts.at(-1)!, `hit:${id}`);
    else {
      for (const [id, at] of hits) add(at, `hit:${id}`);
      for (const [id, at] of hits) add(at + 0.55, `fell:${id}`);
      for (const [id, at] of lands) add(at - FLIGHT, `up:${id}`);
      for (const [id, at] of lands) add(at, `down:${id}`);
    }
    if (over !== null) add(calm ? stage.cuts.at(-1)! : over, "over", rideLine(tale));
    if (times.whip !== null) add(times.whip, "whip");
    add(times.points, "points");
  }
  if (calm) stage.cuts.forEach((at, i) => add(at - FADE_HALF, `fade:${i}`));
  return list.sort((a, b) => a.at - b.at);
}

/** The last picture: whoever won stands in the boat, the others hang on behind in the order of their places. */
function lastPicture(ids: readonly PlayerId[], scores: Readonly<Record<PlayerId, number>>): { cue: Cue; aboard: PlayerId[] } {
  const aboard = winners(scores);
  if (!aboard.length) return { cue: { holds: {}, result: { ...ride({}, null), order: [] }, sign: null }, aboard };
  const rest = ids.filter((id) => !aboard.includes(id)).sort((a, b) => scores[b] - scores[a]);
  const holds = Object.fromEntries(rest.map((id, i): [PlayerId, Hold] => [id, i ? rest[i - 1] : "boat"]));
  return { cue: { holds, result: { ...ride(holds, null), order: rest }, sign: null }, aboard };
}

interface Tag {
  text: string;
  /** How much further from its owner than usual, because the neighbours have long names too. */
  drop: number;
}
/** Height of a name tag and the air below it, in scene units. */
const TAG = 31;

const tagWidth = (text: string, more = 0): number => (ems(text) + 1 + more) * 1.4 * 16;

/**
 * Gives everybody in a row a name tag so that no two cover each other. A long
 * name hangs one line lower than the others. If that isn't enough, or in a
 * crowd (`flat`), the first half of it has to do. `more` is room for something
 * after the name, in ems.
 */
function hangTags(row: readonly { id: PlayerId; at: Place }[], nameOf: (id: PlayerId) => string, shortOf: (id: PlayerId) => string, { flat = false, more = 0 } = {}): Record<PlayerId, Tag> {
  const boxes: { l: number; r: number; y: number }[] = [];
  const out: Record<PlayerId, Tag> = {};
  for (const { id, at } of row) {
    if (flat) {
      out[id] = { text: tagWidth(nameOf(id)) <= at.room - 10 ? nameOf(id) : shortOf(id), drop: 0 };
      continue;
    }
    const place = (text: string) => {
      const half = tagWidth(text, more) / 2;
      let y = at.y;
      for (;;) {
        const taken = boxes.filter((b) => at.x - half < b.r && at.x + half > b.l && Math.abs(y - b.y) < TAG);
        if (!taken.length) break;
        y = Math.max(...taken.map((b) => b.y)) + TAG;
      }
      return { text, drop: y - at.y, box: { l: at.x - half, r: at.x + half, y } };
    };
    const full = place(nameOf(id));
    const short = place(shortOf(id));
    const { box, ...tag } = full.drop > 1.5 * TAG && short.drop < full.drop ? short : full;
    boxes.push(box);
    out[id] = tag;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Drawing                                                             */
/* ------------------------------------------------------------------ */

function Ski() {
  return (
    <g fill="none" strokeLinecap="round">
      <path d="M34 226H168q16 0 22 -14" stroke={INK} strokeWidth="17" />
      <path d="M34 226H168q16 0 22 -14" stroke="#ffcc3d" strokeWidth="8" />
    </g>
  );
}

/** For whoever didn't grab anything: they brought their own. The near half of a rubber ring, clear of the face and of the water. */
function Ring({ y }: { y: number }) {
  const d = `M22 ${y}a78 17 0 0 0 156 0`;
  return (
    <g fill="none">
      <path d={d} stroke={INK} strokeWidth="32" strokeLinecap="round" />
      <path d={d} stroke="#ff7b8f" strokeWidth="22" strokeLinecap="round" />
      <path d={d} stroke="#fff1d6" strokeWidth="22" strokeDasharray="20 27" strokeDashoffset="-12" />
    </g>
  );
}

function Spray() {
  return (
    <svg viewBox="0 0 120 70" className="hang-spray" aria-hidden>
      <path d="M118 66C90 62 74 40 40 34 30 22 14 24 12 36 0 40 2 58 16 62c20 6 70 6 102 4z" fill="#e9fbff" opacity="0.92" />
    </svg>
  );
}

/** Something that isn't a person, moved by its ref, drawn around its own (0, 0). */
function Prop({ ref, z, children }: { ref: (el: HTMLDivElement | null) => void; z: number; children: React.ReactNode }) {
  return (
    <div ref={ref} className="party-at" style={{ zIndex: z, display: "none" }}>
      <svg viewBox="0 0 16 16" className="hang-prop" aria-hidden>
        {children}
      </svg>
    </div>
  );
}

type Refs<T> = React.RefObject<Record<string, T | null>>;
const useRefs = <T,>(): Refs<T> => useRef<Record<string, T | null>>({});

/* ------------------------------------------------------------------ */
/* The TV                                                              */
/* ------------------------------------------------------------------ */

export function Tv(props: TvProps<View>) {
  const { view, table, scene, changing } = useScene(props.view, props.table);
  const next = props.view.phase === "over" ? props.view.rides + 1 : props.view.ride;
  const [first] = useState(next);
  const { phase, boats } = view;
  const { calm } = table;
  const over = phase === "over";
  // A crowd gets a list instead of a last picture. So does a win for more than the boat can take: nobody who came first may hang on behind.
  const listed = over && (table.seats.length > 6 || winners(view.scores).length > ABOARD);

  return (
    <>
      {listed ? (
        <div className="flex h-full w-full items-center justify-center">
          <Board table={table} scores={view.scores} />
        </div>
      ) : (
        <Water key={`${scene}:${boats}`} view={view} table={table} early={scene === first && !changing} />
      )}
      {next !== first && !calm && <Wave key={next} half={changing ? "in" : "out"} />}
    </>
  );
}

/** One ride, from the first head out of the water to the points. Or the lap of honour. */
function Water({ view, table, early }: { view: View; table: TableView; early: boolean }) {
  const { phase, show, sign, boats, scores } = view;
  const { calm, paused } = table;
  const showing = phase === "show" && !!show;
  const over = phase === "over";
  const ids = table.seats.map((s) => s.id).join(" ");
  const names = table.seats.map((s) => s.name).join("\n");
  const here = table.seats.filter((s) => !s.gone).map((s) => s.id).join(" ");

  const seats = useMemo(() => ids.split(" "), [ids]);
  const nameOf = useMemo(() => {
    const all = names.split("\n");
    return (id: PlayerId) => all[seats.indexOf(id)] ?? "Someone";
  }, [seats, names]);
  const shortOf = useMemo(() => (id: PlayerId) => shortName(nameOf(id), names.split("\n")), [names, nameOf]);
  const final = useMemo(() => (over ? lastPicture(seats, scores) : null), [over, seats, scores]);
  const holds = useMemo<Readonly<Record<PlayerId, Hold>>>(() => final?.cue.holds ?? show?.holds ?? {}, [final, show]);
  const faces = table.seats.map((s) => s.avatar).join(" ");
  const builds = useMemo(() => {
    const all = faces.split(" ").map((a) => buildOf(memberOf(Number(a)).face));
    return Object.fromEntries(seats.map((id, i) => [id, all[i]]));
  }, [seats, faces]);
  const stage = useMemo(() => direct(seats, boats, final ? final.cue : show ? { ...show, sign } : null, final?.aboard, builds), [seats, boats, final, show, sign, builds]);
  const aboard = useMemo(() => final?.aboard ?? [], [final]);
  const { home, slot, riding, times, tail, obstacles } = stage;
  const result = final?.cue.result ?? show?.result;
  const moments = useMemo(
    () => (showing && show ? momentsOf(stage, { holds: show.holds, result: show.result, sign, here: here.split(" "), name: nameOf }, calm) : []),
    [showing, show, sign, stage, here, nameOf, calm],
  );

  /* ---- what the room hears ---- */
  const cast = useRef<HTMLDivElement>(null);
  const fade = useCallback(() => void cast.current?.animate?.([{ opacity: 1 }, { opacity: 0 }, { opacity: 1 }], { duration: FADE_HALF * 2000 }), []);
  const { past, line } = useMoments(table, moments, `${view.ride}:${phase}`, (what) => {
    const [name, of] = what.split(":");
    if (name === "arm") {
      const on = holds[result!.order[Number(of)]];
      fx.whoosh(0, 0.2, 0.12);
      if (isBoat(on)) fx.knock(0.2, 0.5);
      else fx.slap(0.2, 0.5);
    } else if (name === "go") {
      fx.splash(0.1, 0.5);
      fx.whoosh(0, 0.9, 0.3);
    } else if (name === "trombone") fx.trombone(0, 0.16);
    else if (name === "flat") cue("crickets");
    else if (name === "wave" && !calm) hiss({ len: 0.6, f: 420, to: 1900, gain: 0.22, q: 0.6, attack: 0.2 });
    else if (name === "hit") {
      // The still pictures of calm mode show them all at once.
      if (calm && of !== result!.bonked[0]) return;
      fx.thud(0, 0.7);
      fx.slap(0.02, 0.45);
    } else if (name === "fell" || name === "down") fx.splash(0, 0.45);
    else if (name === "up") fx.rise(0, 0.6, 0.2);
    else if (name === "whip") fx.whoosh(0, 1.3, 0.3);
    else if (name === "points" && riding.some((id) => result!.points[id] > 0)) fx.coins(0, Math.min(4, riding.length + 1));
    else if (name === "fade") fade();
  });
  const gone = showing && past("go");
  const under = over || past("cut");
  const paid = showing && past("points");
  /** The boat has left and there is somebody to look at. Or nobody but them. */
  const quiet = showing && (!riding.length || (result?.left.length ?? 0) > 0);

  // The guitars hold their breath while the arms go out, stop before the last one, and come back with the boat.
  const song: Song | null = showing && past("hush") && !under && !(gone && !quiet) ? null : "lake";
  useMusic(table, song, phase === "lock" || (showing && !gone) ? "tense" : "easy");

  // The engine revs up, tears off, and is out of earshot while the picture stays with whoever is left.
  const running = showing && past("rev");
  const gas = paid || (gone && quiet && !under) ? 0 : gone ? 2 : 1;
  const engine = useDrone(table, running, "engine", 80, 0.1);
  useEffect(() => {
    if (running && !paused) engine.current?.set([150, 130, 190][gas], gas ? 0.16 : 0, 0.4);
  }, [engine, running, paused, gas]);

  const nobody = phase === "call" && !!view.counted && view.counted.boat + view.counted.boat2 === 0;
  useEffect(() => {
    if (phase !== "call") return;
    if (nobody) cue("alarm");
    else fx.ding();
  }, [phase, nobody]);

  /* Everybody pops up as the ride begins. The very first time the box is still in front of them. */
  const people = seats.length;
  const [upAt] = useState(() => performance.now() / 1000 + (early ? 2.1 : 0.2));
  const pops = !calm && phase === "grab";
  const popped = useRef(false);
  useEffect(() => {
    if (!pops || popped.current) return;
    popped.current = true;
    for (let i = 0; i < people; i++) fx.pop(Math.max(0, upAt - performance.now() / 1000) + i * 0.07, 0.16);
  }, [pops, people, upAt]);
  useEffect(() => {
    if (calm) cast.current?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_HALF * 1000 });
  }, [calm]);

  /* ---- movement ---- */
  const figure = useRefs<HTMLDivElement>();
  const body = useRefs<HTMLDivElement>();
  const tank = useRefs<HTMLDivElement>();
  const tag = useRefs<HTMLSpanElement>();
  const gain = useRefs<HTMLDivElement>();
  const hose = useRefs<SVGGElement>();
  const glove = useRefs<SVGGElement>();
  const boat = useRefs<HTMLDivElement>();
  const rope = useRefs<SVGGElement>();
  const thing = useRefs<HTMLDivElement>();
  const wash = useRef<HTMLDivElement>(null);
  const wave = useRef<HTMLDivElement>(null);

  const crowd = people > 6;
  /** In a crowd there is no room for points as well as names. They go where the name was. */
  const swap = paid && crowd;
  const tags = useMemo(() => {
    const row = (list: readonly PlayerId[], where: Readonly<Record<PlayerId, Place>>) => [...list].sort((a, b) => where[b].x - where[a].x).map((id) => ({ id, at: where[id] }));
    // Behind the far boat they go over people's heads, because under them are the faces of the front row. Those stack upwards, so they are worked out upside down.
    const line = () => row(riding, slot).map((r) => (result!.boat[r.id] === "boat2" ? { ...r, at: { ...r.at, y: -r.at.y } } : r));
    const out = under ? hangTags(line(), nameOf, shortOf, { more: over ? 1.4 : 0 }) : hangTags(row(seats, home), nameOf, shortOf, { flat: crowd });
    for (const id of final?.aboard ?? []) out[id] = { text: nameOf(id), drop: 0 };
    if (swap) for (const id of riding) out[id].drop = 0;
    return out;
  }, [under, over, riding, slot, home, crowd, swap, seats, nameOf, shortOf, final, result]);
  /** The same for whoever has met the bridge. */
  const wetTags = useMemo(() => hangTags(Object.entries(stage.washed).map(([id, at]) => ({ id, at })), nameOf, shortOf), [stage, nameOf, shortOf]);

  const draw = useCallback(
    (playhead: number) => {
      const local = performance.now() / 1000;
      const t = over ? (times?.cut ?? times?.go ?? 0) + (calm ? 60 : 60 + local) : !showing || !times ? 0 : calm ? stage.still(playhead) : playhead;
      const at = times ?? { arms: [], go: Infinity, cut: null };
      const riders = at.cut !== null && t >= at.cut;

      const poses: Record<PlayerId, Pose> = {};
      seats.forEach((id, i) => {
        const p = (poses[id] = stage.pose(id, t, local, calm));
        const up = calm || showing || over ? 1 : ramp(local, upAt + i * 0.07, upAt + i * 0.07 + 0.36);
        if (up < 1) p.sink += 150 * (1 - easeBack(up));
        const el = figure.current[id];
        put(el, "display", p.out ? "none" : "block");
        // No name while its owner is flat against the bridge, or flies through the names of a crowd.
        const flung = !!stage.washed[id] && t >= stage.hits[id] && !p.wet;
        put(tag.current[id], "display", p.out || flung || (p.wet && p.turn > 1) || (boats === 2 && p.lift > 30) ? "none" : "block");
        if (p.out) return;
        put(el, "font-size", `${p.size / 16}rem`);
        put(el, "transform", move(p.x, p.y, p.k === 1 ? "" : ` scale(${p.k.toFixed(3)})`));
        put(el, "data-air", p.lift > 30 ? "yes" : "no");
        const down = p.sink / 200 - p.lift / (p.size * p.k);
        const flip = p.flip ? ` translateY(-0.555em) rotate(${p.flip.toFixed(1)}deg) translateY(0.555em)` : "";
        const squash = p.wide !== 1 || p.tall !== 1 ? ` scale(${p.wide.toFixed(3)},${p.tall.toFixed(3)})` : "";
        put(body.current[id], "transform", `translateY(${down.toFixed(4)}em) rotate(${p.turn.toFixed(2)}deg)${flip}${squash}`);
        put(tank.current[id], "data-wet", p.wet ? "yes" : "no");
        // Names and points keep still while their owners swing about. Unless they come right down on them.
        const s = slot[id];
        const level = s && riders && !p.wet ? Math.max(s.y, p.k > 1 ? p.y : 0) : p.y - (aboard.includes(id) ? 8 : 0);
        const drop = (p.wet && riders ? wetTags : tags)[id]?.drop ?? 0;
        const above = riders && !p.wet && result!.boat[id] === "boat2";
        put(tag.current[id], "transform", `${move(p.x, above ? level - 1.15 * p.size - TAG - drop : level + 10 + drop)} translateX(-50%)`);
        put(gain.current[id], "transform", move(p.x, level - p.size * (p.wet ? 0.86 : 1.18)));
      });

      /* Boats and their ropes. A rope lies in the water until somebody at the front of the line pulls it tight. */
      const ends: Partial<Record<BoatId, { x: number; y: number }>> = {};
      for (const which of boats === 2 ? (["boat2", "boat"] as const) : (["boat"] as const)) {
        const b = stage.boat(which, t, calm);
        put(boat.current[which], "display", b ? "block" : "none");
        put(rope.current[which], "display", b ? "block" : "none");
        if (!b) continue;
        put(boat.current[which], "transform", `${move(b.x, b.y)} rotate(${b.turn.toFixed(2)}deg)`);
        const front = riders ? riding.filter((id) => result!.boat[id] === which && result!.depth[id] === 1).sort((x, y) => slot[y].x - slot[x].x)[0] : undefined;
        const end = { x: b.x - 66 * b.k, y: b.y - 6 * b.k };
        if (front) {
          const s = onScene(poses[front], shoulder(table.who(front).avatar, "r"));
          end.x = s.x + poses[front].size * 0.26;
          end.y = s.y + 4;
        }
        ends[which] = end;
        const stern = { x: b.x + 4 * b.k, y: b.y - 44 * b.k };
        const sag = front || t > at.go ? 2 : 26;
        const line = rope.current[which];
        const d = `M${stern.x.toFixed(1)} ${stern.y.toFixed(1)}Q${((stern.x + end.x) / 2).toFixed(1)} ${((stern.y + end.y) / 2 + sag).toFixed(1)} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
        put(line?.children[0] as SVGElement, "d", d);
        put(line?.children[1] as SVGElement, "d", d);
        put(line?.children[2] as SVGElement, "at", `translate(${end.x.toFixed(1)} ${end.y.toFixed(1)})`);
      }

      /* Arms. */
      const order = result?.order ?? [];
      const on: Record<string, number> = {};
      order.forEach((id, i) => {
        const what = holds[id];
        /** How many hands are there already. */
        const nth = (on[what] = (on[what] ?? -1) + 1);
        const me = poses[id];
        const theirs = isBoat(what) ? null : poses[what];
        const reach = over ? 1 : !showing ? 0 : calm ? (t >= at.arms[i] ? 1 : 0) : easeOut(ramp(t, at.arms[i], at.arms[i] + 0.26));
        const off = stage.hits[id] !== undefined && t >= stage.hits[id];
        const seen = reach > 0 && !off && !me.out && (theirs ? !theirs.out : !!ends[what as BoatId]);
        put(hose.current[id], "display", seen ? "block" : "none");
        put(glove.current[id], "display", seen ? "block" : "none");
        if (!seen) return;
        const u = (me.size * me.k) / 200;
        const right = riders || isBoat(what) || home[what].x >= home[id].x;
        const from = onScene(me, shoulder(table.who(id).avatar, right ? "r" : "l"));
        // Nobody sees an arm under water.
        if (me.wet) from.y = Math.min(from.y, me.y);
        let goal: { x: number; y: number };
        let d: string;
        let turn: number;
        if (riders) {
          // One hand on the shoulder of the person in front, or on the rope.
          const s = theirs ? shoulder(table.who(what).avatar, "l") : null;
          goal = theirs ? onScene(theirs, { x: s!.x - 2, y: s!.y + 4 + nth * 20 }) : { x: ends[what as BoatId]!.x + nth * 17, y: ends[what as BoatId]!.y - nth * 1.5 };
          const mid = { x: (from.x + goal.x) / 2, y: (from.y + goal.y) / 2 + 12 * u };
          d = `M${from.x.toFixed(1)} ${from.y.toFixed(1)}Q${mid.x.toFixed(1)} ${mid.y.toFixed(1)} ${goal.x.toFixed(1)} ${goal.y.toFixed(1)}`;
          turn = (Math.atan2(goal.y - mid.y, goal.x - mid.x) * 180) / Math.PI + 90;
        } else {
          // Up, over everybody's heads, and down on somebody's.
          const c = theirs ? crown(table.who(what).avatar) : null;
          const target = theirs ? onScene(theirs, { x: c!.x + (nth ? (nth % 2 ? 24 : -24) : 0), y: c!.y + 6 }) : { x: ends[what as BoatId]!.x + nth * 18, y: ends[what as BoatId]!.y - 4 };
          goal = { x: from.x + (target.x - from.x) * reach, y: from.y + (target.y - from.y) * reach };
          const back = theirs !== null && holds[what] === id && order.indexOf(what) < i;
          const high = (theirs ? Math.min(150, 46 + Math.abs(target.x - from.x) * 0.2) + (back ? 74 : 0) : 190) * Math.max(0.62, u / 0.95);
          const taut = t > at.go && riding.includes(id) ? 1 - 0.85 * ramp(t - at.go, 0, 0.45) : 1;
          const top = Math.min(from.y, goal.y) - high * reach * taut;
          d = `M${from.x.toFixed(1)} ${from.y.toFixed(1)}C${from.x.toFixed(1)} ${top.toFixed(1)} ${goal.x.toFixed(1)} ${top.toFixed(1)} ${goal.x.toFixed(1)} ${goal.y.toFixed(1)}`;
          turn = 180;
        }
        put(hose.current[id]?.children[0] as SVGElement, "d", d);
        put(hose.current[id]?.children[1] as SVGElement, "d", d);
        put(glove.current[id], "at", `translate(${goal.x.toFixed(1)} ${goal.y.toFixed(1)}) rotate(${turn.toFixed(1)}) scale(${(u * 1.05).toFixed(3)})`);
      });

      const x = stage.obstacleX(t, calm);
      for (const o of obstacles)
        for (const part of ["back", "front"]) {
          put(thing.current[`${part}:${o.boat}`], "display", x < 1600 && x > -260 ? "block" : "none");
          put(thing.current[`${part}:${o.boat}`], "transform", move(x, o.y));
        }
      // Nobody rode: the wash comes back for them.
      const w = !calm && showing && !riding.length ? ramp(t, at.go + 0.8, at.go + 1.75) : 0;
      put(wash.current, "display", w > 0 && w < 1 ? "block" : "none");
      put(wash.current, "transform", move(1330 - w * 1560, 436));
      // By the same clock as the cut, so that it is there when the picture changes, however slow the laptop. A pause shows what is behind it.
      const since = t - (times?.wave ?? Infinity);
      const breaks = since > 0 && since < 2 * WAVE_HALF && !paused;
      put(wave.current, "display", breaks ? "block" : "none");
      if (breaks) put(wave.current, "transform", move(waveX(since), 0));
    },
    [over, showing, times, stage, seats, home, slot, riding, aboard, result, holds, boats, obstacles, calm, paused, table, tags, wetTags, upAt, figure, body, tank, tag, gain, hose, glove, boat, rope, thing],
  );
  useFrames(table, draw);

  /* ---- faces ---- */
  const slappedNow = (id: PlayerId) => !!result?.order.some((o, i) => holds[o] === id && past(`slap:${i}`) && !past(`calm:${i}`));
  const moodOf = (id: PlayerId) => {
    const adrift = holds[id] === undefined;
    if (over) return aboard.includes(id) ? "win" : adrift ? "asleep" : "happy";
    if (!showing) return nobody ? "shock" : view.in.includes(id) ? "sly" : "idle";
    if (under) {
      if (past(`hit:${id}`)) return calm || past(`fell:${id}`) ? "deadpan" : "shock";
      if (sign === "bridge" && result!.depth[id] >= 3 && past("enter")) return "shock";
      return id === tail && past("whip") && !paid ? "win" : "happy";
    }
    if (slappedNow(id)) return "shock";
    if (adrift) return "asleep";
    if (past("faces") && !slot[id]) return past("flat") ? "deadpan" : past("glance") ? "sly" : "shock";
    return past("pleased") ? "happy" : "sly";
  };
  const duck: DuckMood = nobody ? "alone" : phase === "call" || view.counting ? "count" : showing && past("look") && !past("front") ? "back" : "steady";

  const text =
    phase === "grab"
      ? sign === "bridge"
        ? "Low bridge. Third in line or further back gets knocked off."
        : sign === "ramp"
          ? "A ramp. Second in line gets 3 extra."
          : view.ride === 1
            ? "Grab the boat, or grab somebody."
            : view.ride === view.rides
              ? "Last ride. Grab something good."
              : "Grab something."
      : phase === "call"
        ? callLine(view.counted!, boats, sign)
        : phase === "lock"
          ? view.counting
            ? "The captain is counting hands."
            : "Hands off your phones."
          : line;

  const captain = boatPlace("boat", boats, people);
  const caller = showing && !riding.length && result!.left.length ? (loopOf(holds, result!.left[0])[0] ?? result!.left[0]) : null;
  const knocked = Object.keys(stage.hits).length;

  return (
    <Scene>
      <div ref={cast} className="absolute inset-0">
        {/* Ropes, and arms once everybody is skiing: behind the people. */}
        <svg className="party-paint absolute inset-0" style={{ zIndex: 7 }} viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
          {(boats === 2 ? ["boat2", "boat"] : ["boat"]).map((which) => (
            <g key={which} ref={(el) => void (rope.current[which] = el)}>
              <path fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />
              <path fill="none" stroke="#fff1d6" strokeWidth="4" strokeLinecap="round" />
              <g>
                <path d="M0 -15V15" stroke={INK} strokeWidth="15" strokeLinecap="round" />
                <path d="M0 -15V15" stroke="#ffcc3d" strokeWidth="7" strokeLinecap="round" />
              </g>
            </g>
          ))}
        </svg>
        <svg className="party-paint absolute inset-0" style={{ zIndex: under ? 8 : 40 }} viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
          {result?.order.map((id) => (
            <g key={id} ref={(el) => void (hose.current[id] = el)} style={{ display: "none" }} fill="none" strokeLinecap="round">
              <path stroke={INK} strokeWidth="14" />
              <path stroke={limbColour(table.who(id).avatar)} strokeWidth="7" />
            </g>
          ))}
        </svg>
        <svg className="party-paint absolute inset-0" style={{ zIndex: 41 }} viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
          {result?.order.map((id) => (
            <g key={id} ref={(el) => void (glove.current[id] = el)} style={{ display: "none" }}>
              <path d="M-14 5c-8 -2 -10 -12 -4 -16 4 -2 8 0 9 3 0 -12 4 -19 10 -18 4 1 4 5 4 8 5 -5 11 -1 11 5 6 4 5 16 0 21 -8 8 -23 8 -30 -3z" fill="#fff" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
            </g>
          ))}
        </svg>

        {(boats === 2 ? (["boat2", "boat"] as const) : (["boat"] as const)).map((which) => (
          <Prop key={which} z={which === "boat" && boats === 2 ? 19 : 9} ref={(el) => void (boat.current[which] = el)}>
            <g transform={`scale(${boatPlace(which, boats, people).k})`}>
              <Boat which={which} duck={duck} />
            </g>
          </Prop>
        ))}
        {obstacles.map((o) => (
          <Prop key={`back:${o.boat}`} z={6} ref={(el) => void (thing.current[`back:${o.boat}`] = el)}>
            {sign === "ramp" ? <Ramp size={o.size} /> : <Pier size={o.size} />}
          </Prop>
        ))}
        {sign === "bridge" &&
          obstacles.map((o) => (
            <Prop key={`front:${o.boat}`} z={o.boat === "boat2" ? 18 : 35} ref={(el) => void (thing.current[`front:${o.boat}`] = el)}>
              <Slab size={o.size} />
            </Prop>
          ))}
        <Prop z={39} ref={(el) => void (wash.current = el)}>
          <path d="M0 6q34 -46 86 -40q-16 6 -16 18q46 -14 92 4q50 18 118 18z" fill="#e4f7fa" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        </Prop>

        {seats.map((id, i) => {
          const s = table.who(id);
          const ready = !showing && !over && view.in.includes(id);
          const rides = slot[id] !== undefined;
          const won = aboard.includes(id);
          const adrift = !!result && holds[id] === undefined && !won;
          // The arm that has hold of somebody is drawn by the scene.
          const turnOf = result?.order.indexOf(id) ?? -1;
          const used = turnOf >= 0 && (over || past(`arm:${turnOf}`)) ? (under || isBoat(holds[id]) || home[holds[id]].x >= home[id].x ? "r" : "l") : null;
          const looksLeft = past("glance") && !past("flat") && !adrift && home[holds[id] as PlayerId]?.x < home[id].x;
          const z = under && rides ? (result!.boat[id] === "boat2" ? 10 : 22) + (id === tail && past("whip") && !paid ? 12 : -Math.min(9, slot[id].depth)) + (boats === 2 ? 0 : 3) : won ? 8 : gone && rides ? 32 : 10 + i;
          const n = result?.points[id] ?? 0;
          // Names are in front of everybody, except those of the far boat: the front row flies past them.
          const tagZ = crowd && (!under || swap) ? 42 : under && rides && result!.boat[id] === "boat2" ? 20 : 38;
          return (
            <div key={id} className="contents">
              <div ref={(el) => void (figure.current[id] = el)} className="party-at" style={{ zIndex: z }}>
                {!won && (
                  <svg viewBox="0 0 124 26" className="hang-ripple" aria-hidden>
                    <ellipse cx="62" cy="13" rx="60" ry="11" fill="#d9f7fb" opacity="0.5" />
                    <ellipse cx="62" cy="13" rx="42" ry="7" fill="#0f4a69" opacity="0.55" />
                  </svg>
                )}
                <div ref={(el) => void (tank.current[id] = el)} className="hang-tank">
                  {!calm && rides && (gone || over) && !past(`hit:${id}`) && <Spray />}
                  <div ref={(el) => void (body.current[id] = el)} className="hang-body" style={{ willChange: calm ? undefined : "transform" }}>
                    <Puppet index={s.avatar} mood={moodOf(id)} flip={looksLeft} l={won ? "up" : used === "l" ? "none" : under && rides && !past(`hit:${id}`) ? "out" : adrift ? "hip" : "hang"} r={won ? "up" : used === "r" ? "none" : ready ? "up" : adrift ? "hip" : "hang"} still={calm}>
                      {under && rides && <Ski />}
                      {adrift && <Ring y={builds[id].ring} />}
                    </Puppet>
                  </div>
                </div>
              </div>
              {tags[id] && !(knocked > 3 && past(`hit:${id}`)) && (
                <span ref={(el) => void (tag.current[id] = el)} className="hang-tag" style={{ zIndex: tagZ, display: "none", maxWidth: under || !crowd ? undefined : `${(home[id].room - 4) / 16}rem`, ...(swap ? { color: n > 0 ? "var(--color-gold)" : "var(--color-mute)", fontSize: "1.8rem" } : {}) }}>
                  {swap ? (n > 0 ? `+${n}` : "0") : (past(`hit:${id}`) && wetTags[id] ? wetTags : tags)[id].text}
                  {over && <b>{scores[id] ?? 0}</b>}
                </span>
              )}
              {paid && !crowd && rides && (
                <div ref={(el) => void (gain.current[id] = el)} className="party-at" style={{ zIndex: 55 }}>
                  <span className="absolute -translate-x-1/2 -translate-y-full whitespace-nowrap">
                    <Gain n={n} size={n > 0 ? 3 : 1.9} />
                  </span>
                </div>
              )}
            </div>
          );
        })}

        {phase === "call" && boats === 1 && (
          <At x={captain.x + 118 * captain.k} y={captain.y - 172 * captain.k} z={50}>
            <Say size={1.6}>{nobody ? "Nobody. NOBODY is holding my boat." : `${hands(view.counted!.boat)} on my rope.`}</Say>
          </At>
        )}
        {caller && past("hello") && !paid && (
          <At x={home[caller].x} y={home[caller].y - home[caller].size * 0.78} z={50}>
            <Say size={1.6}>…Hello?</Say>
          </At>
        )}
        {sign && !showing && !over && (
          <At x={crowd ? 72 : 92} y={crowd ? 178 : 196} from="middle" z={50}>
            <SignBoard sign={sign} className={cx("animate-pop", crowd ? "w-[5.2rem]" : "w-[7rem]")} />
          </At>
        )}
      </div>

      {!over && (
        <div className="absolute inset-x-0 top-0 z-60 flex flex-col items-center gap-2">
          <Rounds label="Ride" n={view.ride} of={view.rides} note={view.times > 1 ? "Double points" : undefined} />
          {text && (
            <Line key={text} className={nobody ? "text-coral!" : undefined}>
              {text}
            </Line>
          )}
        </div>
      )}
      {showing && !calm && <Wave ref={wave} />}
    </Scene>
  );
}
