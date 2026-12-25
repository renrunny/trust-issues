"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { PlayerId, TableView, TvProps } from "@/hub/contract";
import { cue, cx, ems, memberOf, type Mood } from "@/hub/kit";
import { At, bell, easeBack, easeInOut, fx, Gain, hiss, Line, marimba, ramp, Scene, tone, tuba, useDrone, useFrames, useMusic, usePlayhead } from "@/party";
import { Figure, hipOf, type Arms } from "./actor";
import { decides, shoutTimes, UNROLL, VERDICT_AT, type ShoutTimes } from "./engine";
import { Finale } from "./Finale";
import "./one-each.css";
import type { View } from "./rules";
import { appear, makeRoom, move, pick, put, sceneOf, shortName, useMoments, useScene, type Moment } from "./scene";
import { dropSign, signAt, signRooms, signsOf } from "./signs";
import { direct, floorPlan, heap, heapShifts, legsOf, noiseSpot, poseIn, settled, standing, stillAt, waits, type Body, type Cast, type Floor, type Pose, type Script, type Spot } from "./stage";
import { fitTitle, Title, Where } from "./Title";
import { LINES } from "./words";
import { Beam, Card, CHAIRS, Cobweb, Curtain, Lamp, Lodger, Marks, Mouth, Prop, RAIL, type Light } from "./world";

type Show = NonNullable<View["show"]>;

/** From this set on, something small has moved into the empty chairs. */
const LODGERS_FROM = 4;

/* ------------------------------------------------------------------ */
/* What happens when                                                   */
/* ------------------------------------------------------------------ */

const timesOf = (view: View): ShoutTimes => shoutTimes(view.phase === "warmup" ? "warmup" : view.n === 1 ? "first" : view.n === view.of ? "last" : "set");
/** Between two glances in the quiet. */
const GLANCE = 1.2;
/** When the gold sign comes down in the quiet. For the last set the stamp comes first. */
const dropAt = (view: View): number => (view.card?.encore ? 1.55 : 0.75);

/** The quiet, the drums, the shout and the light. */
function shoutMoments(view: View): Moment[] {
  const { drums, shout, light } = timesOf(view);
  const drop = dropAt(view);
  const list: Moment[] = [{ at: drop, name: "drop" }, { at: drop + 0.45, name: "read" }];
  if (view.card?.encore) list.push({ at: 0.9, name: "stamp" });
  for (let k = 0; 0.7 + k * GLANCE < drums[0] - 0.2; k++) list.push({ at: 0.7 + k * GLANCE, name: `look:${k}` });
  drums.forEach((at, i) => list.push({ at, name: `drum:${i}` }));
  list.push({ at: shout, name: "shout" }, { at: light - 0.25, name: "shut" }, { at: light - 0.13, name: "hush" });
  list.push({ at: light, name: "light", ...(view.phase === "warmup" ? { say: LINES.warmupDone } : {}) });
  return list.sort((a, b) => a.at - b.at);
}

/** A sentence nobody has time to read is left out: with ten people sitting down one after the other, the signs say enough. */
const READABLE = 0.75;

function showMoments(show: Show, script: Script): Moment[] {
  const list: Moment[] = [];
  show.beats.forEach((b, i) => {
    const turn = script.turns[i];
    const next = script.turns[i + 1]?.say ?? script.end;
    list.push({ at: turn.at, name: `go:${i}` }, { at: turn.hit, name: `hit:${i}` }, { at: turn.hit + 0.4, name: `calm:${i}` });
    list.push({ at: turn.say, name: `say:${i}`, ...(next - turn.say >= READABLE || b.gold ? { say: b.line } : {}) });
    const before = script.turns[i - 1]?.say ?? 0;
    // While people run into each other there is nothing to read about anybody else.
    const hush = Math.max(turn.at, before + 0.9);
    if (b.kind === "crash" && hush < turn.say - 0.2) list.push({ at: hush, name: "still", say: "" });
    if (b.kind === "empty") {
      // In the dark there are no words, for the room has to find them. The last ones may be read to the end.
      list.push({ at: Math.max(turn.at, Math.min(turn.at + 0.8, before + 1.8)), name: "still", say: "" });
      list.push({ at: turn.at + 0.4, name: "lamp" }, { at: turn.say + 0.8, name: "cricket" });
      b.labels.forEach((_, k) => list.push({ at: turn.hit + k * UNROLL, name: `name:${k}` }));
    }
    if (turn.down) {
      list.push({ at: turn.down, name: `landed:${i}` });
      // So it was you.
      if (turn.end - turn.down > 0.8) list.push({ at: turn.down + 0.6, name: `glare:${i}` });
    }
    const act = script.acts[b.who[0]];
    if (act?.kind === "sit" && decides(show.beats, i)) list.push({ at: act.go, name: "walk", say: "" }, { at: act.stop, name: "stop" }, { at: act.stop + 0.18, name: "turn" });
  });
  for (const [id, act] of Object.entries(script.acts)) {
    if (act.kind === "crash") {
      if (act.order >= 2) list.push({ at: act.hit, name: `bang:${id}` });
      list.push({ at: act.down, name: `down:${id}` });
    }
  }
  list.push({ at: script.points, name: "points" });
  return list.sort((a, b) => a.at - b.at);
}

/* ------------------------------------------------------------------ */
/* The TV                                                              */
/* ------------------------------------------------------------------ */

export function Tv(props: TvProps<View>) {
  const { view, table, scene } = useScene(props.view, props.table);
  const next = sceneOf(props.view);
  const [first] = useState(next);
  const { calm, paused } = props.table;
  const heard = useRef(next);
  useEffect(() => {
    if (heard.current === next) return;
    heard.current = next;
    // Two metres of old velvet on a rail.
    if (!paused) hiss({ len: 0.75, f: 900, to: 2200, gain: 0.07, q: 0.5, attack: 0.3 });
  }, [next, paused]);
  return (
    <>
      {view.phase === "over" ? <Finale key="over" view={view} table={table} /> : <OneSet key={scene} view={view} table={table} opening={next === first} />}
      {next !== first && !calm && <Curtain key={`curtain ${next}`} />}
    </>
  );
}

/** One set, from the title to the points and whatever the room thinks of them. Or the warm-up. */
function OneSet({ view, table, opening }: { view: View; table: TableView; /** The first picture on this screen: it is there, and doesn't have to appear. */ opening: boolean }) {
  const { phase, card, show, n } = view;
  const { calm, paused } = table;
  const warm = phase === "warmup";
  const shouting = warm || phase === "shout";
  const encore = !!card?.encore;

  const shown = useMemo(() => new Set(show ? [...show.beats.flatMap((b) => (b.kind === "full" ? [] : b.who)), ...show.silent] : []), [show]);
  const people = useMemo(() => table.seats.filter((s) => !s.gone || shown.has(s.id)), [table.seats, shown]);
  const ids = people.map((s) => s.id).join(" ");
  const faces = people.map((s) => s.avatar).join(" ");
  const chairs = show?.chairs ?? view.chairs;

  const stage = useMemo(() => {
    const list = ids.split(" ");
    const floor = floorPlan(chairs, list.length);
    const bodies = faces.split(" ").map((a): Body => {
      const m = memberOf(Number(a));
      return { hip: hipOf(m), crown: m.crown.y };
    });
    const at = (id: PlayerId) => Math.max(0, list.indexOf(id));
    const shifts = show ? heapShifts(show.beats, floor) : {};
    const cast: Cast = { shift: (beat) => shifts[beat] ?? 0, floor, seat: (i) => CHAIRS[i % CHAIRS.length].seat, home: (id) => floor.homes[at(id)], body: (id) => bodies[at(id)] };
    return { floor, cast, script: show ? direct(show.beats, (id) => cast.home(id).x) : null };
  }, [ids, faces, chairs, show]);
  const { floor, cast, script } = stage;

  /* ---- moments, and what is heard ---- */
  const moments = useMemo<Moment[]>(() => {
    if (phase === "warmup" || phase === "shout") return shoutMoments(view);
    if (phase === "show" && show && script) return showMoments(show, script);
    if (phase === "verdict") return [{ at: 0.45, name: "pull" }, { at: VERDICT_AT, name: "bump" }, { at: 1.2, name: "after" }];
    // The clock in the frame ticks loud enough.
    if (phase === "room") return [];
    // While they tap: who said what, and who is not going to say.
    return [{ at: 0.7, name: "breathe" }, ...Array.from({ length: 9 }, (_, k) => ({ at: 1.4 + k * GLANCE, name: `look:${k}` }))];
  }, [phase, show, script, view]);
  const seatedBefore = (i: number) => show!.beats.slice(0, i).filter((b) => b.kind === "sit").length;
  const { past, count, line: said, until } = useMoments(table, moments, `${n}:${phase}:${view.settling}`, (what) => {
    const [name, of] = what.split(":");
    const i = Number(of);
    if (name === "drum") {
      // For triple the drum is a bigger one.
      if (encore) {
        tone({ f: 96, len: 0.42, type: "sine", gain: 0.75, to: 34, attack: 0.002 });
        hiss({ len: 0.06, f: 380, gain: 0.3 });
      } else fx.drum(0, 0.75);
    } else if (name === "drop" && card?.given) fx.creak(0, 0.3, 0.07);
    else if (name === "stamp") fx.thud(0, 0.5);
    else if (name === "light") bell(warm ? 72 : 60, 0.05, 0.16);
    else if (name === "go" && show) {
      const b = show.beats[i];
      if (b.kind === "crash") fx.whoosh(0, 0.45, 0.2);
      else if (b.kind === "empty") fx.knock(0, 0.35);
      else if (b.rare) hiss({ at: 0.1, len: 0.3, f: 2600, to: 900, gain: 0.12, q: 0.7 });
    } else if (name === "hit" && show) {
      const b = show.beats[i];
      if (b.kind === "sit") {
        fx.thud(0, 0.16);
        if (b.gold) [79, 84].forEach((note, k) => bell(note, k * 0.14, 0.32));
        else marimba([60, 62, 64, 67, 69, 72, 74, 76, 79, 81][seatedBefore(i) % 10], 0, 0.4);
      } else if (b.kind === "noise") {
        tuba(43, 0, 0.32);
        tuba(42, 0.24, 0.32);
      } else if (b.kind === "crash") {
        fx.thud(0, 0.7);
        fx.crash(0.04, 0.34);
        // Somewhere a plate is still spinning.
        for (let k = 0; k < 11; k++) tone({ f: 1180 + (k % 2) * 160, at: 0.62 + 0.62 * (1 - 0.8 ** k), len: 0.05, type: "triangle", gain: 0.1 * 0.9 ** k, attack: 0.002 });
      } else if (b.kind === "full") {
        fx.fanfare(0, 0.2);
        for (let k = 0; k < show.chairs; k++) fx.pop(0.1 + k * 0.09, 0.14);
      }
    } else if (name === "bang") {
      fx.thud(0, 0.5);
      fx.slap(0.02, 0.3);
    } else if (name === "landed") {
      // First all of them, and then the sign.
      fx.thud(0, 0.6);
      fx.knock(0.2, 0.35);
    } else if (name === "name") bell([72, 69, 65][i] ?? 65, 0, 0.34);
    else if (name === "lamp") fx.knock(0, 0.22);
    else if (name === "cricket") cue("crickets");
    else if (name === "points" && show && Object.values(show.points).some((p) => p > 0)) fx.coins(0, 3, 0.18);
    else if (name === "pull" && view.trial?.kept === false) fx.whoosh(0, 0.35, 0.3);
    else if (name === "bump") {
      if (view.trial?.kept) marimba(67, 0, 0.4);
      else {
        fx.thud(0, 0.7);
        fx.crash(0.03, 0.26);
      }
    }
  });

  // A creak for every shout that is reported, and for people whose phone is asleep there is a cricket.
  const reported = view.in.length;
  const heard = useRef(reported);
  useEffect(() => {
    if (reported > heard.current) fx.creak(0, 0.18, 0.08);
    heard.current = reported;
  }, [reported]);
  useEffect(() => {
    if (phase === "fill") cue("crickets");
  }, [phase]);

  const drums = count("drum:");
  const lit = past("light");
  // A pause lifts the dark: people have to find the button that ends it.
  const black = shouting && past("shout") && !lit && !paused;
  const quiet = shouting && !past("shout");
  /** In the first sets a line at the edge of the stage tells how it is done. It takes the place of the names. */
  const hint = quiet && !drums && phase === "shout" ? (view.line ?? null) : null;
  const emptyAt = show?.beats.findIndex((b) => b.kind === "empty") ?? -1;
  const gloom = phase === "show" && emptyAt >= 0 && past(`go:${emptyAt}`);
  const paid = phase === "show" && past("points");
  /** The one who decides everything, from the moment the stage holds its breath until they sit. */
  const holdAt = show?.beats.findIndex((_, i) => decides(show.beats, i)) ?? -1;
  const held = phase === "show" && holdAt >= 0 && past(`go:${holdAt}`) && !past(`go:${holdAt + 1}`) && !paid;
  const hold = held && !past(`hit:${holdAt}`) ? show!.beats[holdAt].who[0] : null;
  const full = !!show?.full && phase === "show" && past(`hit:${show.beats.length - 1}`);
  const crashed = phase === "show" && show!.beats.some((b, i) => b.kind === "crash" && past(`hit:${i}`));

  // One low note under the quiet, gone at the first drum. The band only plays when nobody has to be heard, and the first crash is the end of it.
  useDrone(table, quiet && !drums && !warm, "cello", encore ? 49 : 65.4, 0.045);
  const band = phase === "show" ? !crashed && !gloom && !full && !held : phase === "report" || phase === "fill" || phase === "lock";
  useMusic(table, band ? "oompah" : null, phase === "show" ? "easy" : "soft");

  /* ---- who takes which chair for what ---- */
  const goldAt = useMemo(() => {
    if (!card?.given && !show) return null;
    const i = show?.beats.findIndex((b) => b.gold) ?? -1;
    const middle = Math.floor((floor.chairs.length - 1) / 2);
    // Nobody needed it: it goes up into the dark as soon as somebody wants the chair below it.
    const taken = show?.beats.findIndex((b) => b.chairs.includes(middle)) ?? -1;
    return { beat: i, chair: i < 0 ? middle : show!.beats[i].chairs[0], middle, leaves: i < 0 && taken >= 0 ? script!.turns[taken].at : Infinity };
  }, [card, show, script, floor]);
  const goldName = card?.given?.name;
  const trial = view.trial;
  const accused = trial && show ? show.beats.findIndex((b) => b.kind === "sit" && b.who[0] === trial.who) : -1;
  const judged = useMemo(() => (trial && show && (phase === "room" || phase === "verdict") && accused >= 0 ? { ...trial, beat: accused, chair: show.beats[accused].chairs[0] } : null), [trial, show, phase, accused]);
  const fallen = phase === "verdict" && trial?.kept === false;
  /** The side of the chair where the doubter finds room to stand: 1 is right, -1 is left. */
  const side = useMemo(() => {
    if (!judged || !script) return 1;
    const { x } = floor.chairs[judged.chair];
    const others = Object.keys(script.acts).filter((id) => id !== judged.by && id !== judged.who);
    const inTheWay = (to: number) => {
      const wall = x + to * floor.size * 1.3 < 0 || x + to * floor.size * 1.3 > 1216 ? 100 : 0;
      return wall + others.filter((id) => Math.abs(poseIn(script, id, 1e6, 0, cast).x - (x + to * floor.size * 0.86)) < floor.size * 0.7).length;
    };
    return inTheWay(-1) < inTheWay(1) ? -1 : 1;
  }, [judged, script, floor, cast]);

  /* ---- movement ---- */
  const figure = useRefs<HTMLDivElement>();
  const body = useRefs<HTMLDivElement>();
  const tag = useRefs<HTMLDivElement>();
  const gain = useRefs<HTMLDivElement>();
  const sign = useRefs<HTMLDivElement>();
  const goldSign = useRef<HTMLDivElement>(null);
  const bigSign = useRef<HTMLDivElement>(null);
  const lamp = useRefs<HTMLDivElement>();
  const seat = useRefs<HTMLDivElement>();
  const title = useRef<HTMLDivElement>(null);
  const near = useRef<Record<PlayerId, number>>({});
  const named = useRef<Record<PlayerId, number>>({});

  const signs = useMemo(() => (show && script ? signsOf(show.beats, script, goldName) : []), [show, script, goldName]);
  const rooms = useMemo(() => signRooms(show?.beats ?? [], floor), [show, floor]);
  const tags = useMemo(() => tagPlan(people, floor), [people, floor]);
  const blaming = card?.kind === "people";

  const draw = useCallback(
    (playhead: number) => {
      const idle = calm ? 0 : performance.now() / 1000;
      const { size } = floor;
      const list = ids.split(" ");
      const showing = !!script;
      // Never far ahead of the faces, which React changes a frame or two later.
      const t = phase === "show" ? Math.min(playhead, until + 0.1) : showing ? 1e6 : 0;
      const beat = timesOf(view);
      /** Whoever a set is about. */
      const grown = floor.crowd ? 1.2 : 1.12;

      const poses: Record<PlayerId, Pose> = {};
      const under: Record<PlayerId, Spot> = {};
      /** Changes when somebody is somewhere else. */
      const where: Record<PlayerId, string> = {};
      /** The names on the floor, one row or two, that have to make room for each other. */
      const rows: Record<string, { id: PlayerId; x: number; y: number; wide: number; near?: number }[]> = {};
      for (const id of list) {
        const home = cast.home(id);
        const b = cast.body(id);
        let p: Pose;
        if (script) {
          p = poseIn(script, id, calm ? stillAt(script.acts[id], t) : t, idle, cast);
        } else if (warm && playhead >= beat.light) {
          const chair = floor.chairs[list.indexOf(id) % floor.chairs.length];
          const fake: Script = { acts: { [id]: { kind: "sit", beat: 0, chair: list.indexOf(id) % floor.chairs.length, go: 0, stop: 0, land: beat.light + 0.05, gold: false } }, turns: [], points: 0, end: 0 };
          p = poseIn(fake, id, Math.max(playhead, beat.light + 0.05), idle, cast);
          under[id] = chair;
        } else {
          const center = shouting && card?.about === id && playhead < beat.shout;
          // Whoever has said comes a step closer.
          const want = view.in.includes(id) && !shouting ? 1 : 0;
          const was = near.current[id] ?? want;
          const now = (near.current[id] = calm ? want : was + (want - was) * 0.12);
          p = standing(center ? { x: 608, y: floor.crowd ? 400 : 490 } : { x: home.x, y: home.y + now * 10 }, b, center ? size * grown : size, idle);
          // In front of the dark, behind whoever stands along the edge.
          if (center) p.z = 445;
          if (shouting && !calm) {
            // Three deep breaths, and one great shout.
            const held = ramp(playhead, beat.drums[0], beat.drums[0] + 0.2) + ramp(playhead, beat.drums[1], beat.drums[1] + 0.2) + ramp(playhead, beat.drums[2], beat.drums[2] + 0.2);
            const after = playhead - beat.light;
            const breath = after < 0 ? held * 0.045 : Math.sin(after * 26) * Math.exp(-after * 9) * 0.14;
            p.tall += breath;
            p.wide -= breath * 0.7;
          }
        }

        /* The room decides: whoever doubted goes and stands beside the chair. */
        if (judged && script) {
          const c = floor.chairs[judged.chair];
          if (id === judged.by) {
            const spot = { x: c.x + side * size * 0.86, y: c.y + 14 };
            const from = { x: p.x, y: Math.max(p.y + legsOf(b) * size, c.y) };
            const k = phase === "room" && !view.settling && !calm ? easeInOut(ramp(playhead, 0, 0.55)) : 1;
            p = standing({ x: from.x + (spot.x - from.x) * k, y: from.y + (spot.y - from.y) * k }, b, size, idle);
            p.walking = k > 0 && k < 1;
          } else if (id === judged.who && fallen) {
            // The chair goes, they stay, for a moment.
            const f = calm ? (playhead >= VERDICT_AT ? 1 : 0) : ramp(playhead, 0.62, VERDICT_AT) ** 2;
            const floorAt = c.y + 6;
            p = { ...p, y: p.y + (floorAt - p.y) * f, legs: f > 0.9 ? "floor" : "sit", tall: p.tall - (f === 1 ? Math.max(0, 0.22 * Math.exp(-(playhead - VERDICT_AT) * 7)) : 0), turn: f * 5 };
          } else if (id === judged.who && phase === "verdict" && playhead > VERDICT_AT) p = { ...p, turn: -7 };
        }
        poses[id] = p;

        const hop = script && full && !calm ? wave(t - script.turns.at(-1)!.at - 0.1, floor.chairs, id, script) * size * 0.22 : 0;
        const low = p.legs === "stand" ? legsOf(b) : 0;
        put(figure.current[id], "transform", move(p.x, p.y - hop));
        put(figure.current[id], "z-index", String(p.z + (judged && (id === judged.who || id === judged.by) ? 200 : 0)));
        put(figure.current[id], "data-legs", p.legs);
        // Nobody marches on the spot for the length of a pause.
        put(figure.current[id], "data-walk", p.walking && !paused ? "yes" : "no");
        const grow = shouting && card?.about === id && playhead < beat.shout ? grown : 1;
        put(body.current[id], "transform", `translateY(${low.toFixed(3)}em) rotate(${p.turn.toFixed(2)}deg) scale(${(p.wide * grow).toFixed(3)},${(p.tall * grow).toFixed(3)}) translateY(${(-low).toFixed(3)}em)`);

        const act = script?.acts[id];
        const seated = under[id] ?? (act && "chair" in act && p.legs !== "stand" ? floor.chairs[act.chair] : null);
        const row = seated ?? (judged && id === judged.by ? floor.chairs[judged.chair] : null);
        const tried = !!judged && (id === judged.who || id === judged.by);
        where[id] = `${p.legs}${row ? Math.round(row.x) : ""}${act?.kind === "noise" && t >= act.land && t < act.back ? "front" : ""}`;
        // In a crowd some still wait in front of the chairs, and nobody can read a name behind them.
        const behind = !!script && floor.crowd && !!seated && list.some((o) => o !== id && waits(script.acts[o], t) && Math.abs(cast.home(o).x - seated.x) < size * 1.15);
        // Two people are on trial. The others are only the public. And nobody can read a name that is running.
        const tagged = judged ? tried && !p.walking : settled(act, t) && !behind && !(hint && !floor.crowd);
        put(tag.current[id], "data-shown", tagged ? "yes" : "no");
        // In calm mode nothing travels: whoever is somewhere else now fades in there.
        if (put(figure.current[id], "data-place", where[id]) && calm) {
          appear(figure.current[id]);
          if (tagged) appear(tag.current[id]);
        }
        put(tag.current[id], "z-index", tried ? "720" : "560");
        const lower = floor.stagger && (seated && act && "chair" in act ? (act.kind === "crash" ? act.order : act.kind === "lap" ? act.chair + 1 : act.chair) : list.indexOf(id)) % 2 ? 28 : 0;
        const y = floor.crowd ? (row ? row.y + 6 : home.y + 5) + lower : floor.names;
        const heaped = (act?.kind === "crash" || act?.kind === "lap") && t >= act.hit;
        (rows[y] ??= []).push({ id, x: seated && !heaped ? seated.x : p.x + Math.sin((p.turn * Math.PI) / 180) * size * 0.45, y, wide: tagged ? tags.wide[id] : 0, near: heaped ? size * 0.38 : undefined });

        const lost = fallen && id === judged?.who;
        // On the belly of whoever sits, and over the head of whoever has just lost their chair.
        const head = p.y - ((b.hip - b.crown) / 200) * size * p.tall;
        put(gain.current[id], "transform", lost ? move(p.x, head - 6) : move(p.x, p.y + size * 0.04));
      }
      for (const row of Object.values(rows)) {
        makeRoom(row);
        for (const r of row) {
          const was = named.current[r.id] ?? r.x;
          // A name that can't be seen is already where it will be needed.
          const x = (named.current[r.id] = calm || !r.wide || Math.abs(was - r.x) < 0.3 ? r.x : was + (r.x - was) * 0.25);
          put(tag.current[r.id], "transform", `${move(x, r.y)} translateX(-50%)`);
        }
      }

      /* Lamps. They swing when somebody makes a mess below. */
      floor.chairs.forEach((c, i) => {
        let swing = 0;
        if (!calm) {
          swing = Math.sin(idle * 0.9 + i * 1.7) * 0.7;
          show?.beats.forEach((b, k) => {
            const since = t - script!.turns[k].hit;
            if (b.kind !== "crash" || since < 0 || since > 4) return;
            const far = Math.abs(floor.chairs[b.chairs[0]].x - c.x) / 200;
            swing += Math.sin(since * 7 + i) * Math.exp(-since * 1.1) * (9 / (1 + far * 1.6));
          });
        }
        put(lamp.current[i], "transform", `${move(c.x, RAIL)} rotate(${swing.toFixed(2)}deg)`);
        // The chair is pulled away from under somebody.
        const gone = fallen && judged?.chair === i ? (calm ? (playhead > 0.5 ? 1 : 0) : ramp(playhead, 0.45, 0.8)) : 0;
        put(seat.current[i], "transform", `${move(c.x + (c.x > 608 ? 1 : -1) * gone * gone * 900, c.y)} rotate(${((c.x > 608 ? 1 : -1) * gone * 24).toFixed(1)}deg)`);
      });

      /* Signs. */
      for (const s of signs) {
        const at = signAt(s, t, { poses, cast, script: script!, calm, idle });
        let place = at;
        if (judged && s.beat === judged.beat && s.kind !== "carried") {
          // Hugged tight. It is all they have.
          const p = poses[judged.who];
          const drop = fallen ? (calm ? Number(playhead >= VERDICT_AT) : ramp(playhead, 0.7, 1.7)) : 0;
          place = { x: p.x + Math.sin(drop * 9) * 34 * drop, y: p.y - size * 0.18 + drop * size * 0.12, turn: drop * 14, k: 0.8, open: 1 };
        }
        const el = sign.current[s.key];
        if (s.kind === "blank") put(el, "z-index", String(poses[s.who!].z + 1));
        const shows = put(el, "visibility", place ? "visible" : "hidden");
        // Whoever holds one fades together with it.
        const moved = s.kind === "blank" && put(el, "data-place", where[s.who!]);
        if ((shows || moved) && place && calm) appear(el);
        if (place) put(el, "transform", `${move(place.x, place.y)} translate(-50%,-50%) rotate(${place.turn.toFixed(2)}deg) scale(${place.k.toFixed(3)},${(place.k * place.open).toFixed(3)})`);
      }

      /* The gold one, when it hangs with the others. */
      if (goldAt && goldName) {
        const c = floor.chairs[goldAt.chair];
        const m = floor.chairs[goldAt.middle];
        const j = showing ? (calm ? (t > 0.2 ? 1 : 0) : easeInOut(ramp(t, 0.05, 0.45))) : 0;
        const sway = calm ? 0 : Math.sin(idle * 1.4) * 1.6;
        const up = calm ? (t >= goldAt.leaves ? 1 : 0) : ramp(t, goldAt.leaves, goldAt.leaves + 0.35);
        const from = { x: m.x, y: floor.hook(goldAt.middle) };
        const to = { x: c.x, y: floor.hook(goldAt.chair) };
        let at: Spot & { turn: number } = { x: from.x + (to.x - from.x) * j, y: from.y + (to.y - from.y) * j - up * 420, turn: sway };
        const b = goldAt.beat >= 0 ? show?.beats[goldAt.beat] : undefined;
        if (b?.kind === "crash" && t >= script!.turns[goldAt.beat].hit) at = dropSign(at, goldAt.beat, !!b.denies, cast, script!, t, calm);
        if (judged && judged.beat === goldAt.beat) {
          const p = poses[judged.who];
          const drop = fallen ? (calm ? Number(playhead >= VERDICT_AT) : ramp(playhead, 0.7, 1.7)) : 0;
          at = { x: p.x + Math.sin(drop * 9) * 34 * drop, y: p.y - size * 0.18 + drop * size * 0.12, turn: drop * 14 };
        }
        if (put(goldSign.current, "data-place", `${calm && b && t >= script!.turns[goldAt.beat].hit}${j === 1}`) && calm) appear(goldSign.current);
        // Behind the valance.
        put(goldSign.current, "visibility", at.y < 0 ? "hidden" : "visible");
        put(goldSign.current, "transform", `${move(at.x, at.y)} translate(-50%,-50%) rotate(${at.turn.toFixed(2)}deg)`);
      }

      /* The big one in the quiet: it drops in on two strings, a moment after the title. */
      const since = playhead - dropAt(view);
      const down = calm ? (since > 0 ? 1 : 0) : easeBack(ramp(since, 0, 0.4));
      const swing = calm ? 0 : Math.sin((since - 0.15) * 5) * Math.exp(-Math.max(0, since - 0.15) * 1.3) * 7 + Math.sin(idle * 1.1) * 1.1;
      if (put(bigSign.current, "visibility", down > 0 ? "visible" : "hidden") && calm) appear(bigSign.current);
      put(bigSign.current, "transform", `${move(608, -300 + 300 * down)} rotate(${swing.toFixed(2)}deg)`);
    },
    [phase, view, until, card, show, full, script, signs, tags, goldAt, goldName, hint, judged, side, fallen, shouting, warm, calm, paused, cast, floor, ids, figure, body, tag, gain, sign, lamp, seat],
  );
  useFrames(table, draw);
  // Everybody is in place before the first picture is shown.
  const playhead = usePlayhead(table);
  useLayoutEffect(() => draw(playhead()), [draw, playhead]);
  useLayoutEffect(() => {
    if (!calm || opening) return;
    for (const el of [...Object.values(figure.current), ...Object.values(tag.current).filter((x) => x?.dataset.shown === "yes"), title.current]) appear(el);
    // Once, when the set begins.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---- faces ---- */
  const list = ids.split(" ");
  const looks = lookAround(count("look:") - 1, n, list, floor, !!card?.given);
  /** What everybody is looking at, as a place across the stage. */
  const focus = !show ? 608 : gloom ? floor.chairs[show.beats[emptyAt].chairs[0]].x : hold && !past("walk") ? cast.home(hold).x : (() => {
    const i = show.beats.findLastIndex((_, k) => past(`go:${k}`));
    const c = i >= 0 ? show.beats[i].chairs[0] : undefined;
    return c === undefined ? 608 : floor.chairs[c].x;
  })();
  const actor = (id: PlayerId, i: number): { mood: Mood; arms: Arms; left?: boolean; talking?: boolean; crossed?: boolean } => {
    const home = floor.homes[i];
    const toFocus = focus < home.x;
    if (warm) return lit ? { mood: "happy", arms: "lap" } : drums ? { mood: "shock", arms: "easy" } : past("look:0") ? { mood: "idle", arms: "hip", left: i % 2 === 0 } : { mood: "happy", arms: "hip" };
    if (phase === "shout") {
      if (lit) return { mood: "shock", arms: "flail" };
      if (drums) return { mood: drums > 2 ? "shock" : "deadpan", arms: "easy" };
      if (card?.about === id) return { mood: "deadpan", arms: "folded" };
      if (blaming && past("drop")) {
        const left = i === 0 ? false : i === list.length - 1 ? true : pick(2, n, i, count("look:") > 3 ? 1 : 0) === 0;
        return { mood: "point", arms: left ? "pointLeft" : "pointRight", left };
      }
      return looks[id] ?? { mood: i % 3 === 1 ? "deadpan" : "idle", arms: i % 2 ? "hip" : "easy", left: home.x > 608 };
    }
    if (phase === "report" || phase === "fill" || phase === "lock") {
      const neighbour = i % 2 === 0;
      if (phase === "report" && !past("breathe") && !view.settling && !view.in.length) return pick(list.length, n, "guilt") % 2 === i % 2 ? { mood: "sly", arms: "scheme", left: neighbour } : { mood: "shock", arms: "cheeks" };
      if (view.settling) return { mood: i % 3 === 2 ? "think" : "sly", arms: view.in.includes(id) ? "folded" : "easy", left: !neighbour };
      const glance = phase === "lock" ? undefined : looks[id];
      if (view.in.includes(id)) return { mood: glance ? "sly" : "deadpan", arms: "folded", left: glance?.left ?? !neighbour };
      // Nobody at all: then it is the TV's turn to wonder, and they look at us.
      if (phase !== "report") return view.in.length ? { mood: "asleep", arms: "easy" } : { mood: i % 2 ? "deadpan" : "idle", arms: "hip" };
      return glance ?? { mood: "idle", arms: "hip", left: home.x > 608, talking: neighbour };
    }
    /* The show, and what the room makes of it. */
    const act = script?.acts[id];
    const last = show!.points[id] ?? 0;
    if (judged) {
      if (id === judged.who) return fallen ? (past("bump") ? { mood: "sad", arms: "easy" } : past("pull") ? { mood: "shock", arms: "flail" } : { mood: "deadpan", arms: "hold" }) : phase === "verdict" && past("bump") ? { mood: "win", arms: "hold", crossed: true } : { mood: "deadpan", arms: "hold" };
      if (id === judged.by) return phase === "verdict" && !fallen && past("bump") ? { mood: "think", arms: "easy" } : { mood: "sly", arms: "folded", left: floor.chairs[judged.chair].x <= 900 };
      const x = act && "chair" in act ? floor.chairs[act.chair].x : home.x;
      return { mood: judged.in.includes(id) ? "deadpan" : "think", arms: act?.kind === "stay" || act?.kind === "noise" ? "easy" : "lap", left: floor.chairs[judged.chair].x < x };
    }
    if (!act || act.kind === "stay") return { mood: "asleep", arms: "easy" };
    if (full) return { mood: "win", arms: "up" };
    const mine = act.beat;
    const x = "chair" in act ? floor.chairs[act.chair].x : home.x;
    // The last one decides. Everybody has noticed.
    if (hold && id !== hold) return { mood: past(`hit:${mine}`) || i % 2 ? "sly" : "think", arms: act.kind === "sit" ? "lap" : "easy", left: focus < (past(`go:${mine}`) ? x : home.x) };
    if (!past(`go:${mine}`)) return { mood: gloom ? "think" : "idle", arms: "easy", left: toFocus };
    if (gloom && !paid) {
      const known = past(`hit:${emptyAt}`);
      const hurt = act.kind === "crash" || act.kind === "lap" || act.kind === "denies";
      if (known && !past("cricket")) return { mood: "shock", arms: hurt ? "easy" : "cheeks", left: focus < x };
      return { mood: known ? (hurt ? "sad" : "deadpan") : "think", arms: act.kind === "noise" ? "hold" : hurt ? "easy" : "lap", left: focus < x };
    }
    if (paid) return last > 0 ? { mood: "happy", arms: "lap" } : { mood: act.kind === "denies" ? "deadpan" : "sad", arms: act.kind === "noise" ? "hold" : "easy" };
    if (act.kind === "noise") return { mood: past(`hit:${mine}`) ? "sad" : "idle", arms: "hold" };
    if (act.kind === "sit") {
      if (hold === id) {
        if (past("stop")) return { mood: "sly", arms: "scheme", left: !past("turn") };
        return { mood: past("walk") ? "sly" : "deadpan", arms: "easy", left: floor.chairs[act.chair].x < home.x };
      }
      if (!past(`hit:${mine}`)) return { mood: "happy", arms: card?.kind === "open" ? "easy" : "up" };
      if (held && mine === holdAt) return { mood: "win", arms: "up" };
      return { mood: act.gold ? "win" : "happy", arms: past(`calm:${mine}`) ? "lap" : "hip", crossed: act.gold };
    }
    if (act.kind === "denies") return past(`calm:${mine}`) ? { mood: "deadpan", arms: "folded", crossed: true } : past(`hit:${mine}`) ? { mood: "shock", arms: "folded", crossed: true } : { mood: "think", arms: "folded", crossed: true };
    if (act.kind === "lap") return past(`calm:${mine}`) ? { mood: "sly", arms: "folded", left: true } : past(`hit:${mine}`) ? { mood: "shock", arms: "flail" } : { mood: "happy", arms: "easy" };
    // A crash.
    const meets = act.order < 2 ? past(`hit:${mine}`) : past(`bang:${id}`);
    if (!meets) return { mood: "happy", arms: act.order >= 2 && card?.kind === "open" ? "hip" : "up" };
    if (!past(`calm:${mine}`) || !past(`down:${id}`)) return { mood: "shock", arms: "flail" };
    // And then they look at one another.
    if (past(`glare:${mine}`)) return { mood: "sly", arms: act.order % 2 ? "easy" : "cheeks", left: act.of > 2 ? heap(act.of)[act.order].dx > 0 : act.order === 1 };
    return { mood: act.order % 3 === 1 ? "deadpan" : "sad", arms: act.order % 2 ? "easy" : "cheeks" };
  };

  /* ---- light ---- */
  const lightOf = (i: number): Light => {
    if (warm) return lit ? "lit" : i % 3 < drums ? "lit" : "off";
    if (judged) return judged.chair === i ? "lit" : "off";
    if (phase === "shout") return lit ? "lit" : "off";
    if (!show) return phase === "fill" ? "off" : "low";
    if (full) return "mint";
    const mine = show.beats.findIndex((b) => b.chairs.includes(i));
    const b = show.beats[mine];
    // Whoever is paid is lit, and nobody else.
    if (paid) return b?.kind === "sit" ? (b.gold ? "gold" : "lit") : "low";
    if (gloom) return show.beats[emptyAt].chairs.includes(i) ? (past("lamp") ? (show.beats[emptyAt].gold && goldAt?.chair === i && past(`hit:${emptyAt}`) ? "gold" : "lit") : "off") : "off";
    if (!b || !past(`go:${mine}`)) return "low";
    if (b.kind === "crash" && past(`hit:${mine}`) && !past(`calm:${mine}`)) return "coral";
    // This one is gold while it is still empty.
    if (b.gold && b.kind === "sit") return "gold";
    return past(`go:${mine + 1}`) ? "low" : "lit";
  };
  const dark = paused ? 0 : judged ? 0.6 : gloom && !paid ? 0.62 : 0;
  const spotlight = (i: number) => (gloom && !paid && show!.beats[emptyAt].chairs.includes(i)) || judged?.chair === i;
  const dim = shouting && !lit && drums && !paused ? 0.28 + drums * 0.13 : 0;

  // What the room heard is first seen, and then read.
  const text = phase === "verdict" && !past("bump") ? null : said ?? (phase === "show" ? LINES.lock : phase === "shout" ? null : view.line);
  /** A light of their own: people whose phones are missed, and whoever steps forward with nothing to show. */
  const beams = phase === "fill" && !view.settling && view.in.length ? list.filter((id) => table.who(id).waiting) : [];
  const noiseAt = show?.beats.findIndex((b) => b.kind === "noise") ?? -1;
  const noisy = phase === "show" && noiseAt >= 0 && past(`go:${noiseAt}`) && !past(`go:${noiseAt + 1}`) && !paid ? show!.beats[noiseAt].who : [];

  return (
    <Scene className={calm ? "one-calm" : undefined}>
      <div className="absolute inset-0">
        {/* Light on the wall and the floor. */}
        {floor.chairs.map((c, i) => (
          <At key={i} x={c.x} y={floor.lamp} from="top" z={spotlight(i) ? 592 : 100}>
            <Beam light={lightOf(i)} drop={c.y - floor.lamp} k={floor.k} />
          </At>
        ))}
        {[...beams, ...noisy].map((id) => {
          const home = floor.homes[list.indexOf(id)];
          const spot = noisy.includes(id) ? noiseSpot(floor, home) : home;
          return (
            <At key={id} x={spot.x} y={RAIL} from="top" z={101}>
              <Beam light="lit" drop={spot.y - RAIL} k={floor.k * 0.9} />
            </At>
          );
        })}
        {card?.about && quiet && (
          <At x={608} y={RAIL} from="top" z={101}>
            <Beam light="lit" drop={(floor.crowd ? 400 : 490) - RAIL} k={1.15} />
          </At>
        )}

        {/* Two kinds of dark: behind the people for the drums, over everything but one chair for the end. */}
        <div className="one-dark" style={{ zIndex: 440, opacity: dim }} />
        <div className="one-dark" data-slow="" style={{ zIndex: 590, opacity: dark }} />

        {(warm || !quiet) &&
          floor.chairs.map((c, i) => (
            <div key={i} ref={(el) => void (lamp.current[i] = el)} className="party-at" style={{ zIndex: spotlight(i) ? 594 : 110 }}>
              <Lamp light={lightOf(i)} k={floor.k * (floor.crowd ? 0.92 : 1)} drop={floor.lamp - RAIL} />
            </div>
          ))}
        {floor.chairs.map((c, i) => {
          const lodger = gloom && past("lamp") && n >= LODGERS_FROM && show!.beats[emptyAt].chairs[0] === i;
          return (
            <div key={i} ref={(el) => void (seat.current[i] = el)} data-testid={`chair-${i}`} className="party-at" style={{ zIndex: spotlight(i) ? 596 : quiet ? 300 : c.y - 4 }}>
              <Prop>
                <g transform={`scale(${floor.k})`}>
                  {CHAIRS[i % CHAIRS.length].art}
                  {encore && quiet && i === card?.cobweb && <Cobweb seat={CHAIRS[i % CHAIRS.length].seat} />}
                  {lodger && (
                    <g transform={`translate(0 ${-CHAIRS[i % CHAIRS.length].seat})`}>
                      <Lodger which={(n - LODGERS_FROM) % 3} />
                    </g>
                  )}
                </g>
              </Prop>
            </div>
          );
        })}

        {people.map((s, i) => (
          <div key={s.id} className="contents">
            <Figure size={floor.size} ref={(el) => void (figure.current[s.id] = el)} body={(el) => void (body.current[s.id] = el)} index={s.avatar} still={calm} {...actor(s.id, i)} />
            <div ref={(el) => void (tag.current[s.id] = el)} className="party-at one-tag">
              {!(warm && lit) && (
                <span className="party-tag" style={{ fontSize: `${tags.size}rem` }}>
                  {tags.text[s.id]}
                </span>
              )}
            </div>
            {(fallen ? past("bump") && s.id === judged?.who : paid && show!.points[s.id] > 0) && (
              <div ref={(el) => void (gain.current[s.id] = el)} className="party-at" style={{ zIndex: 730 }}>
                <span className={cx("one-gain", fallen && "one-lost")}>
                  <Gain n={fallen ? 0 : show!.points[s.id]} size={floor.crowd ? 2.7 : 3.6} />
                </span>
              </div>
            )}
          </div>
        ))}

        {signs.map((s) => (
          <div key={s.key} ref={(el) => void (sign.current[s.key] = el)} className="party-at" style={{ zIndex: s.kind === "empty" && !judged ? 598 : judged?.beat === s.beat ? 715 : full ? 115 : 586, visibility: "hidden" }}>
            {s.kind === "blank" ? <Blank /> : <Card label={s.label} face={s.face ? table.who(s.face).avatar : undefined} room={s.kind === "dropped" ? 230 : rooms[s.chair]} lines={floor.lines} strings={s.kind === "empty" || (s.kind === "sat" && past(`hit:${s.beat}`)) ? 24 : undefined} />}
          </div>
        ))}
        {goldName && goldAt && !quiet && !black && (
          <div ref={goldSign} className="party-at" style={{ zIndex: (gloom && show?.beats[emptyAt].gold) || judged?.beat === goldAt.beat ? 714 : full ? 116 : 587 }}>
            <Card gold label={goldName} room={floor.sign} lines={floor.lines} strings={show && goldAt.beat >= 0 && (show.beats[goldAt.beat].kind === "crash" || judged) && past(`hit:${goldAt.beat}`) ? undefined : 24} />
          </div>
        )}
      </div>

      {warm && lit && people.map((s, i) => (
        <At key={s.id} x={floor.chairs[i % floor.chairs.length].x} y={floor.hook(i)} from="middle" z={560}>
          <Card label={table.who(s.id).name} room={floor.sign} strings={24} />
        </At>
      ))}

      {quiet && card && (
        <div ref={title}>
          <Title card={card} view={view} drums={drums} hint={floor.crowd ? hint : null} read={past("read")} stamped={past("stamp")} big={bigSign} />
        </div>
      )}
      {hint && !floor.crowd && (
        <div className="one-hint">
          <Line size={1.8}>{hint}</Line>
        </div>
      )}
      {quiet && drums > 0 && (
        <At x={608} y={card?.kind === "open" ? (fitTitle(card).lines > 1 ? 224 : 200) : floor.crowd ? 306 : 340} scale={card?.kind === "open" ? 0.82 : 1} from="middle" z={720}>
          <Marks n={drums} />
        </At>
      )}
      {!quiet && !black && (
        <div className="one-top">
          {card && <Where view={view} card={card} />}
          {text && (
            <span data-testid="line" className="contents">
              <Line key={text} size={text.length > 58 ? 1.9 : 2.2}>
                {text}
              </Line>
            </span>
          )}
        </div>
      )}
      {warm && quiet && (
        <div className="one-top">
          <Line size={2.4}>{view.line}</Line>
        </div>
      )}
      {(black || (calm && shouting && lit)) && (
        <div className="one-black" data-gone={black ? undefined : ""}>
          {!past("hush") && (
            <svg viewBox="-136 -136 272 272" data-shut={past("shut") ? "" : undefined}>
              <Mouth />
            </svg>
          )}
        </div>
      )}
    </Scene>
  );
}

type Refs<T> = RefObject<Record<string, T | null>>;
const useRefs = <T,>(): Refs<T> => useRef<Record<string, T | null>>({});

/* ------------------------------------------------------------------ */
/* Glances                                                             */
/* ------------------------------------------------------------------ */

/** In the quiet, one person at a time looks at somebody else, or at the gold sign, and somebody looks back. */
function lookAround(k: number, n: number, ids: readonly PlayerId[], floor: Floor, given: boolean): Record<PlayerId, { mood: Mood; arms: Arms; left: boolean }> {
  if (k < 0 || ids.length < 2) return {};
  const a = (pick(ids.length, n, "from") + k) % ids.length;
  const b = (a + 1 + pick(ids.length - 1, n, k, "to")) % ids.length;
  const xa = floor.homes[a].x;
  const xb = floor.homes[b].x;
  if (given && k % 3 === 1) return { [ids[a]]: { mood: "think", arms: "chin", left: xa > 608 } };
  const how = (["sly", "think", "idle"] as const)[pick(3, n, k)];
  return {
    [ids[a]]: { mood: how === "think" ? "sly" : how, arms: how === "sly" ? "scheme" : "chin", left: xb < xa },
    ...(k % 2 ? { [ids[b]]: { mood: "sly" as const, arms: "folded" as const, left: xa < xb } } : {}),
  };
}

/** The sign of somebody who had nothing to say. */
function Blank() {
  return (
    <div className="one-card one-blank">
      <span />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Names                                                               */
/* ------------------------------------------------------------------ */

interface Tags {
  size: number;
  text: Record<PlayerId, string>;
  /** In scene units. */
  wide: Record<PlayerId, number>;
}

/** Everybody's whole name if they fit side by side, or as much of it as it takes to know who is meant. */
function tagPlan(people: readonly { id: PlayerId; name: string }[], floor: Floor): Tags {
  const size = floor.crowd ? 1.4 : 1.6;
  const wide = (text: string) => (ems(text) * 1.08 + 0.95) * size * 16;
  const whole = floor.stagger || people.reduce((sum, p) => sum + wide(p.name) + 6, 0) <= 1220;
  // Where they take turns, high and low, each has the room of two.
  const room = floor.stagger ? (2 * 1140) / people.length - 8 : whole ? 400 : 1220 / people.length - 6;
  const names = people.map((p) => p.name);
  const text = Object.fromEntries(people.map((p) => [p.id, wide(p.name) <= room ? p.name : shortName(p.name, names)]));
  return { size, text, wide: Object.fromEntries(people.map((p) => [p.id, wide(text[p.id])])) };
}

/** Every chair taken: they jump, one after the other, from left to right. Twice. */
function wave(since: number, chairs: readonly Spot[], id: PlayerId, script: Script): number {
  const act = script.acts[id];
  if (!act || !("chair" in act)) return 0;
  const late = (act.chair / chairs.length) * 0.55;
  return [0, 0.85].reduce((sum, at) => sum + Math.sin(ramp(since, at + late, at + late + 0.32) * Math.PI), 0);
}
