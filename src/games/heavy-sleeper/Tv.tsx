"use client";

import { useMemo, useRef } from "react";
import { INK } from "@/components/cast/ink";
import { Glove, type Mood } from "@/components/cast/Character";
import type { PlayerId, TableView, TvProps } from "@/hub/contract";
import { cx, ems } from "@/hub/kit";
import { bell, crown, easeInOut, easeOut, fx, Gain, lerp, limbColour, Line, NameTag, place, Puppet, ramp, Rounds, SCENE, Scene, shoulder, useDrone, useFrames, type Arm } from "@/party";
import { Cut, FurArm, rem, Toy } from "./Bear";
import { Clearing } from "./Clearing";
import { useCrew, useHanded, useLanded, useMoments, useNow, useSteady } from "./clock";
import { AWAKE, GRAB, showTimes, STIR_SECONDS, type ShowTimes } from "./engine";
import "./heavy-sleeper.css";
import { Ranger, RANGER_SHOULDER, UNIFORM } from "./Ranger";
import type { View } from "./rules";
import { CHEST, Sleeper, Zeds, type Pose } from "./Sleeper";
import { night } from "./sounds";
import { acrossBelly, floating, heaved, hideout, leftover, LIFTED, liftOf, onHead, onRaft, pawOn, RAFT, raised, SULK, tagsFor, type Spot } from "./stage";
import { Strip } from "./Strip";

/** After this the picture of an announcement is finished for good. */
const DONE = 99;

/* ------------------------------------------------------------------ */
/* Breath                                                              */
/* ------------------------------------------------------------------ */

/** One snore: in, a gap, out, a pause. The first one answers "He is asleep." */
const SNORE = { in: 0.9, out: 1.1, long: 3.4, first: 4.8 } as const;

/** How full his belly is, 0 to 1, `t` seconds into a snore. */
function belly(t: number, out = 1.2): number {
  return t < SNORE.out ? easeInOut(ramp(t, 0, SNORE.in)) : 1 - easeInOut(ramp(t, SNORE.out, SNORE.out + out));
}
const snoring = (t: number): number => belly((((t - SNORE.first) % SNORE.long) + SNORE.long) % SNORE.long);

/** The wobble in the story: the mattress sinks at one corner while they read about it. */
const WOBBLE = { from: 7.4, to: 8.3 } as const;

/** Whoever has to change places runs round behind him while the others carry him on. */
const RUN = { from: 0.02, to: 1.08 } as const;
/** How long they need to run in at the very beginning, see .heavy-enter. */
const ENTER = 0.6;

/* ------------------------------------------------------------------ */
/* One moment after the other                                          */
/* ------------------------------------------------------------------ */

interface Cue {
  id: string;
  at: number;
  /** What it sounds like. */
  run?: () => void;
  /** Still worth hearing this many seconds late. */
  grace?: number;
}

/** Everything that happens in this step, in order. */
function cuesFor(view: View, table: TableView, times: ShowTimes | null, arriving: boolean): Cue[] {
  const list: Cue[] = [];
  const add = (at: number, id: string, run?: () => void, grace?: number) => void list.push({ at, id, run, grace });
  const { phase, bear, result } = view;
  if (phase === "grab") {
    view.story.forEach((_, i) => add(GRAB.story[i], `story${i}`));
    for (let k = 0; k < 4; k++) {
      const at = SNORE.first + k * SNORE.long;
      add(at, "in", () => night.breatheIn(bear.stir));
      add(at + SNORE.out, "out", () => night.breatheOut(bear.stir, k === 0));
    }
    add(WOBBLE.from, "wobble", () => fx.creak(0, 0.5, 0.12));
    add(WOBBLE.to, "calm");
  } else if (phase === "set") {
    if (arriving) {
      add(0.02, "walk", () => night.shuffle(view.stretch === 4));
      add(0.92, "down", night.setDown);
    }
    if (view.again) add(0.72, "over");
    add(RUN.to, "ran");
    if (!bear.watching) add(1, "in", () => night.breatheIn(bear.stir));
  } else if (phase === "show" && result && times) {
    const { ticks } = times;
    const last = ticks.length - 1;
    // Some of them have their eyes closed and are waiting for this, also on slow Wi-Fi. It has to come before the first corner goes up.
    add(0, "strain", night.strain, times.strain - 0.1);
    result.strip.forEach((s, i) => {
      add(ticks[i], `tick${i}`, () => (result.tier === "perfect" && i === last ? night.chord(result.strip.length) : night.hup(table.who(s.id).index)));
      // From the second one on, everybody who is up looks at whoever isn't, one after the other.
      if (last > 1 && i < last) add(Math.max(ticks[1], ticks[i]) + 0.12 + i * 0.15, `turn${i}`);
    });
    if (result.gap !== null && result.gap > 0.4) for (let at = ticks[0] + 0.2; at < ticks[last] - 0.2; at += 0.22) add(at, "groan", () => night.groan((at - ticks[0]) / (ticks[last] - ticks[0])));
    add(times.line, "line", ["late", "early", "split"].includes(result.verdict.kind) ? night.verdict : undefined);
    add(times.line + 0.85, "behind");
    const steps = result.watched || result.awake ? 0 : result.to - result.from;
    add(times.bear, "bear", () => {
      if (result.awake || result.watched || steps > 0) return;
      night.breatheOut(result.from, true);
      if (result.record || (view.kind === "silent" && result.tier === "perfect")) bell(76, 0.9, 0.16);
    });
    add(times.bear + 0.7, "relief");
    for (let k = 1; k <= steps; k++) add(times.bear + (k - 1) * STIR_SECONDS + 0.01, `stir${k}`, () => night.stir(result.from + k));
    add(times.says, "says");
    if (result.awake) {
      add(times.bear + 0.3, "up", () => fx.thud(0, 0.35));
      add(times.bear + AWAKE.sees, "sees");
      add(times.bear + AWAKE.stares, "stares");
      if (bear.wakes === 0) {
        add(times.bear + AWAKE.leaves, "leaves", () => [0, 0.3, 0.6].forEach((s) => fx.thud(s, 0.45)));
        add(times.bear + AWAKE.lies, "lies", () => fx.thud(0, 0.7));
      }
    } else add(times.points, "points", () => Object.values(result.points).some((n) => n > 0) && fx.coins(0.05, 3, 0.16));
  }
  return list.sort((a, b) => a.at - b.at);
}

/* ------------------------------------------------------------------ */
/* Arms                                                                */
/* ------------------------------------------------------------------ */

interface Body {
  x: number;
  y: number;
  /** Degrees. */
  lean: number;
  tall: number;
}

/** Whoever is being hugged: where, how big, and how crooked. */
const HELD = { x: RAFT.x + CHEST.x, y: RAFT.y + CHEST.y, size: 140, lean: -5 } as const;

/** Whoever is on their knees is that much lower. */
const kneeling = (spot: Spot): number => (spot.row === "knees" ? spot.size * 0.13 : 0);

/** From figure units (200 wide, feet at 222) to the scene. */
function onScene(b: Body, size: number, down: number, p: { x: number; y: number }): { x: number; y: number } {
  const k = size / 200;
  const dx = (p.x - 100) * k;
  const dy = (p.y - 222) * k * b.tall + down;
  const a = (b.lean * Math.PI) / 180;
  return { x: b.x + dx * Math.cos(a) - dy * Math.sin(a), y: b.y + dx * Math.sin(a) + dy * Math.cos(a) };
}

/** Writes an arm into the page, the players' or his: its path, and the hand at the end of it. `el` is whatever is around it. */
function putArm(el: SVGElement | HTMLElement, d: string, hand: string): void {
  if (el.dataset.d === d) return;
  el.dataset.d = d;
  for (const p of el.querySelectorAll("path[data-arm]")) p.setAttribute("d", d);
  el.querySelector("[data-hand]")?.setAttribute("transform", hand);
}

function bendArm(g: SVGGElement | null, from: { x: number; y: number } | null, to: { x: number; y: number }, slack: number, k: number): void {
  if (!g) return;
  const shown = from ? "" : "none";
  if (g.style.display !== shown) g.style.display = shown;
  if (!from) return;
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2 + slack;
  const d = `M${from.x.toFixed(1)} ${from.y.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
  const turn = (Math.atan2(to.y - my, to.x - mx) * 180) / Math.PI + 90;
  putArm(g, d, `translate(${to.x.toFixed(1)} ${to.y.toFixed(1)}) rotate(${turn.toFixed(1)}) scale(${k})`);
}

function Limb({ colour, size, ref }: { colour: string; size: number; ref: (el: SVGGElement | null) => void }) {
  return (
    <g ref={ref} style={{ display: "none" }}>
      <path data-arm="" fill="none" stroke={INK} strokeWidth={size * 0.076} strokeLinecap="round" />
      <path data-arm="" fill="none" stroke={colour} strokeWidth={size * 0.037} strokeLinecap="round" />
      <g data-hand="">
        <Glove x={0} y={0} />
      </g>
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* The card                                                            */
/* ------------------------------------------------------------------ */

/** How big a call is written, and the card it is on, in scene units. Always one line: people read it from the couch while somebody is already breathing in. */
function cardFor(say: string): { size: number; w: number; h: number } {
  const wide = ems(say) * 0.97;
  const size = Math.min(3.4, 68 / wide);
  return { size, w: (wide * size + 3) * 16, h: (size * 1.04 + 1.5) * 16 };
}
const CARD_Y = 86;

/** How long somebody's name is on its tag, in scene units: exactly what <NameTag> needs for it. In full, up to twelve letters or so. */
const nameSize = (people: number): number => (people > 5 ? 1.4 : 1.5);
const nameWidth = (name: string, people: number): number => Math.min(204, (ems(name) * 1.08 + 0.95) * nameSize(people) * 16);

/** Whatever is said after a heave: on one line if that can be read from the couch, otherwise on two. */
function spoken(line: string): number {
  const one = 70 / ems(line);
  return one >= 1.75 ? Math.min(2.8, one) : Math.min(2.05, 126 / ems(line));
}

/* ------------------------------------------------------------------ */
/* On the way                                                          */
/* ------------------------------------------------------------------ */

function Carry({ view, table }: TvProps<View>) {
  const { phase, bear, result, kind, stretch } = view;
  const calm = table.calm;
  const { step } = table;
  const now = useNow(view, table);
  const { handed, from: handedBy } = useHanded(view, table);
  const showing = phase === "show" && result !== null;
  const still = phase === "lift";
  const heaving = phase === "set" || still;
  const arriving = phase === "set" && !handed && !view.again && stretch > 1;
  const returning = phase === "set" && !handed && view.again && !bear.watching;

  /* Whoever comes or goes in the middle of a heave does so at its end: nothing may move now. */
  const everybody = table.seats.map((s) => s.id).join(" ");
  const scene = phase === "grab" ? `grab:${everybody}` : step;
  const seated = useSteady(scene, everybody);
  const present = useSteady(phase === "grab" ? `grab:${view.here.join(" ")}` : step, view.here.join(" "));
  const weight = useSteady(step, view.heavy.join(" "));
  const near = useSteady(step, bear.near);
  const { spots, before } = useCrew(scene, seated, weight);
  const { ids, hide, gone, away, heavy, tags, origin } = useMemo(() => {
    const all = seated.split(" ");
    const here = present.split(" ");
    const left = new Set(all.filter((id) => !here.includes(id)));
    const hidden = hideout(all, spots);
    /** Where these come running from. */
    const from: Record<PlayerId, { x: number; y: number; size: number }> = {};
    const was = returning ? leftover(all, hideout(all, before ?? spots)) : null;
    for (const id of all) {
      if (left.has(id)) continue;
      if (was) from[id] = { ...was[id], size: spots[id].size };
      else if (arriving && before?.[id] && (before[id].x !== spots[id].x || before[id].y !== spots[id].y)) from[id] = before[id];
    }
    return {
      ids: all,
      hide: hidden,
      gone: leftover(all, hidden),
      away: left,
      heavy: weight ? weight.split(" ") : [],
      tags: tagsFor(all, spots, Object.fromEntries(all.map((id) => [id, nameWidth(table.who(id).name, all.length)]))),
      origin: from,
    };
  }, [seated, present, weight, spots, before, arriving, returning, table]);

  const times = useMemo(() => (showing ? showTimes(result, stretch) : null), [showing, result, stretch]);
  const cues = useMemo(() => cuesFor(view, table, times, arriving), [view, table, times, arriving]);
  const n = useMoments(
    now,
    cues.map((c) => c.at),
    (i) => cues[i]?.run?.(),
    `${step}:${phase}:${handed}`,
    (i) => cues[i]?.grace,
  );
  const past = (id: string): boolean => still || (cues.findIndex((c) => c.id === id) >= 0 && cues.findIndex((c) => c.id === id) < n);
  const hung = showing ? result.strip.filter((_, i) => past(`tick${i}`)).length : 0;
  const told = showing && past("line");
  const moved = showing && past("bear");
  const says = showing && past("says");
  const paid = showing && past("points");
  const behind = showing && past("behind");
  const awake = showing && result.awake && moved;
  const up = awake && past("up");

  useDrone(table, !awake || past("stares"), "wind", 480, 0.05);

  /* ---- him ---- */
  const stirred = showing && !result.awake && !result.watched ? Array.from({ length: 5 }, (_, i) => past(`stir${i + 1}`)).filter(Boolean).length : 0;
  const hidden = showing && result.watched;
  const watching = bear.watching || hidden;
  const stir = watching ? 0 : (showing ? result.from : bear.stir) + stirred;
  const poked = stir >= 4 && !awake ? (showing && stirred > 0 ? result.near : near) : null;
  const target = poked && ids.includes(poked) && !away.has(poked) ? poked : stir >= 4 && !awake ? (ids.find((id) => !away.has(id)) ?? null) : null;
  const hugged = stir === 5 ? target : null;
  const caller = heaving || showing ? (view.call?.who ?? null) : null;
  /** The middle of whoever this is, also when he has them. */
  const xOf = (id: PlayerId): number => (id === hugged ? RAFT.x + CHEST.x : (spots[id]?.x ?? RAFT.x));
  const side = (id: PlayerId | null | undefined): number => (id && spots[id] ? Math.max(-1, Math.min(1, (xOf(id) - RAFT.x) / 260)) : 0);
  const pose: Pose = watching
    ? { as: "sit", stir: 0, size: moved ? "speaks" : undefined, at: told && !moved && result?.near ? [side(result.near), 0.2] : heaving && caller ? [side(caller), 0.3] : [0, 0] }
    : up
      ? past("lies")
        ? { as: "sulk", stir: 0 }
        : past("leaves")
          ? { as: "stand", stir: 0, at: [-1, 0] }
          : { as: "sit", stir: 0, size: "looms", at: past("sees") && !past("stares") ? [side(result?.near), 0.3] : [0, 0] }
      : phase === "set" && view.again && !handed && !past("over")
        ? { as: "sulk", stir: 0 }
        : { as: "lie", stir, twitch: phase === "grab" && past("wobble") && !past("calm") };

  /* ---- everybody else ---- */
  const missing = useMemo(() => new Set(showing ? [...result.missing, ...result.strays] : []), [showing, result]);
  const joined = (id: PlayerId): boolean => phase !== "grab" || view.grabbed.includes(id);
  // Nobody has a hand on anything before they are there.
  const landed = useLanded(phase === "grab" ? view.grabbed : [], ENTER, () => fx.pop(0, 0.16));
  const running = (id: PlayerId): boolean => phase === "set" && id in origin && !past("ran");
  const empty = (id: PlayerId): boolean => !joined(id) || (phase === "grab" && !landed.has(id)) || running(id);
  /** His paw is on this one. While they change places he has to do without. */
  const reached = target && !hugged && !running(target) ? target : null;
  const reach = reached && {
    to: onHead({ ...spots[reached], y: spots[reached].y + kneeling(spots[reached]) }, crown(table.who(reached).avatar).y),
    front: spots[reached].row === "front",
  };
  /** Then there is only this one long arm: the other one and the toy would stick out from behind it. */
  const across = reach && acrossBelly(reach.to);
  const ducking = awake;
  /** He has taken his mattress to the other end of the room. */
  const left = awake && bear.wakes === 0 && past("leaves");
  const card = heaving && view.call ? cardFor(view.call.say) : null;
  const holder = card && caller && spots[caller] && !away.has(caller) ? caller : null;
  /** The card hangs a little closer to whoever holds it. */
  const cardShift = (id: PlayerId | null) => (id && spots[id] && card ? Math.max(-1, Math.min(1, (xOf(id) - RAFT.x) / 300)) * Math.min(120, SCENE.w / 2 - card.w / 2 - 24) : 0);

  const verdict = result?.verdict;
  /** Whom this is all about. */
  const culprit = verdict && (verdict.kind === "late" || verdict.kind === "early") ? verdict.who[0] : null;
  /** They are up and have turned to whoever isn't. */
  const waitingFor = (id: PlayerId): PlayerId | null => {
    if (!showing || told) return null;
    const i = result.strip.findIndex((s) => s.id === id);
    if (i < 0 || !past(`turn${i}`)) return null;
    const down = result.strip.slice(hung).map((s) => s.id);
    if (!down.length) return result.tier === "perfect" ? null : result.strip[result.strip.length - 1].id;
    return down.reduce((a, b) => (Math.abs(xOf(b) - xOf(id)) < Math.abs(xOf(a) - xOf(id)) ? b : a));
  };
  function looksAt(id: PlayerId): number | null {
    if (heaving) return caller && id !== caller ? xOf(caller) : null;
    const slow = waitingFor(id);
    if (slow) return xOf(slow);
    if (!told || !verdict || awake) return null;
    const [who] = verdict.who;
    if (verdict.kind === "split") {
      const other = verdict.who.includes(id) ? verdict.then : verdict.who;
      return spots[other[0]] ? xOf(other[0]) : null;
    }
    if ((culprit || verdict.kind === "alone" || verdict.kind === "stray") && spots[who] && !moved) return id === who ? (behind ? spots[id].x - spots[id].way * 100 : null) : xOf(who);
    return null;
  }
  function moodOf(id: PlayerId): Mood {
    if (phase === "grab") return "think";
    if (heaving) return id === caller ? "sly" : id === hugged ? "deadpan" : kind === "silent" ? "think" : "point";
    if (!showing) return "idle";
    if (awake) return pose.as === "sulk" ? "sad" : "shock";
    if (paid) return (result.points[id] ?? 0) > 0 ? "happy" : result.watched || missing.has(id) ? "deadpan" : "sad";
    if (moved && !result.watched && result.to > result.from) return "shock";
    if (told && verdict) {
      // They hold their breath until he lets out his.
      if (verdict.kind === "perfect") return past("relief") ? "happy" : "think";
      if (["late", "early", "alone", "stray"].includes(verdict.kind)) return verdict.who.includes(id) ? "shock" : moved ? "deadpan" : "sly";
      return moved ? "deadpan" : "sly";
    }
    if (missing.has(id)) return "idle";
    if (id === hugged) return "deadpan";
    if (waitingFor(id)) return "sly";
    const i = result.strip.findIndex((s) => s.id === id);
    return i >= 0 && i < hung ? "idle" : "think";
  }

  /** Whoever leaves a corner to a ranger steps out of the way: in front of the mattress if nobody is kneeling there, or back to the side. */
  const inFront = (spot: Spot): boolean => spot.row === "front" && ids.length <= 4;
  const aside = (spot: Spot): number => (inFront(spot) ? spot.x + spot.way * 172 : Math.max(62, Math.min(SCENE.w - 62, spot.x - spot.way * 62)));

  const facesLeft = Object.fromEntries(
    ids.map((id) => {
      if (left) return [id, true];
      if (running(id)) return [id, spots[id].x < origin[id].x];
      const at = looksAt(id);
      const { x, way } = spots[id];
      return [id, at === null || at === x ? way < 0 : at < x];
    }),
  );
  /** They stand in for whoever has left, and for whoever wasn't there when it counted. One of them has a lantern. */
  const rangers = ids.filter((id) => away.has(id) || missing.has(id));
  const lantern = rangers.find((id) => spots[id].row === "front") ?? null;

  /* ---- movement ---- */
  const raft = useRef<HTMLDivElement>(null);
  /** What lies on top of the people, but moves with him. */
  const over = useRef<Record<string, HTMLDivElement | null>>({});
  /** He rolls toward whichever corner is still down. */
  const roll = useRef<HTMLDivElement>(null);
  const bellyRef = useRef<SVGSVGElement>(null);
  const chest = useRef<SVGSVGElement>(null);
  const head = useRef<SVGSVGElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const figures = useRef<Record<PlayerId, HTMLDivElement | null>>({});
  const bodies = useRef<Record<PlayerId, HTMLDivElement | null>>({});
  const arms = useRef<Record<string, SVGGElement | null>>({});

  const tagRefs = useRef<Record<PlayerId, HTMLDivElement | null>>({});
  const brassRefs = useRef<Record<PlayerId, HTMLDivElement | null>>({});
  const shadow = useRef<HTMLDivElement>(null);

  const draw = () => {
    const t = still ? DONE : now();
    const smoothUp = (k: number) => (calm ? easeOut(Math.min(1, Math.max(0, k))) : k);

    /* The mattress */
    let x = 0;
    let lift = 0;
    /** How far he is above their hands. */
    let afloat = 0;
    let turn = 0;
    let shake = 0;
    let breath = 0;
    if (phase === "grab") {
      breath = snoring(t);
      const k = ramp(t, WOBBLE.from, WOBBLE.to);
      turn = calm ? 0 : Math.sin(k * Math.PI * 3) * 2.6 * (1 - k);
    } else if (heaving) {
      breath = watching ? 0 : easeInOut(ramp(t, 1, 1.9));
      if (arriving && !calm) {
        const walk = t < 0.86 ? Math.abs(Math.sin(t * 11)) * 5 : 0;
        lift = (LIFTED + walk) * (1 - easeInOut(ramp(t, 0.8, 0.96)));
        turn = t < 0.86 ? Math.sin(t * 11) * 0.8 : 0;
      }
      if (returning) {
        x = SULK * (1 - easeInOut(ramp(t, 0.05, 0.82)));
        shake = !calm && t < 0.8 ? Math.sin(t * 40) * 1.5 : 0;
      }
    } else if (showing && times) {
      const h = heaved(t, ids, spots, result, times);
      const low = watching ? 0.55 : 1;
      lift = h.up * low;
      afloat = (h.up - h.hands) * low;
      turn = calm ? h.turn * 0.6 : h.turn;
      breath = watching ? 0 : 1;
      shake = !calm && t < (times.ticks[0] ?? times.strain) ? Math.sin(t * 61) * 1.3 : 0;
      const b = t - times.bear;
      if (b > 0 && !result.watched) {
        breath = result.to > result.from ? 1 - easeOut(ramp(b, 0, 0.4)) : 1 - easeInOut(ramp(b, 0, 1.6));
        if (result.awake) {
          lift *= 1 - easeOut(ramp(b, 0, 0.22));
          turn *= 1 - ramp(b, 0, 0.22);
          if (bear.wakes === 0) x = calm ? (b > AWAKE.leaves ? SULK : 0) : SULK * easeInOut(ramp(b, AWAKE.leaves + 0.1, AWAKE.lies));
        }
      }
    }
    const waddle = pose.as === "stand" && !calm ? Math.sin(t * 13) * 3.5 : 0;
    const at = { x: RAFT.x + x, up: lift - afloat, turn };
    const where = `translate(${rem(x + shake)}, ${rem(-lift)}) rotate(${turn + waddle}deg)`;
    if (raft.current) raft.current.style.transform = where;
    for (const el of Object.values(over.current)) if (el) el.style.transform = where;
    if (reach) {
      const paw = pawOn(reach.to, { ...at, up: lift });
      for (const el of [over.current.arm, over.current.paw]) if (el) putArm(el, paw.d, `translate(${paw.x.toFixed(1)} ${paw.y.toFixed(1)}) rotate(${paw.turn})`);
    }
    // It stays on the ground: that is how high he is.
    if (shadow.current) shadow.current.style.transform = `translate(${rem(x)}, 0) scale(${pose.as === "stand" ? 0.5 : 1 - lift * 0.0012})`;
    if (roll.current) roll.current.style.transform = `translate(${rem(turn * 2.2)}, 0) rotate(${turn * 0.35}deg)`;
    const jelly = shake * 0.004;
    if (bellyRef.current) bellyRef.current.style.transform = `scale(${1 + breath * 0.012 - jelly}, ${1 + breath * 0.055 + jelly})`;
    if (chest.current) chest.current.style.transform = `translateY(${rem(-breath * 6)})`;
    if (head.current && times && result?.watched) {
      // His opinion: a nod, or his head going slowly from side to side.
      const b = t - times.bear;
      const k = b > 0 && b < 1.3 ? Math.sin(b * 9.7) * (1 - ramp(b, 1, 1.3)) : 0;
      const yes = result.tier === "perfect" || result.tier === "nobody";
      head.current.style.transform = calm ? "" : yes ? `translateY(${rem(Math.abs(k) * 9)})` : `translateX(${rem(k * 10)}) rotate(${k * 3}deg)`;
    }

    /* The words */
    if (top.current) top.current.style.opacity = phase === "set" && !handed ? String(ramp(t, 0.12, 0.42)) : "1";
    const shift = lerp(handed ? cardShift(handedBy) : cardShift(caller), cardShift(caller), calm || still ? 1 : easeOut(ramp(t, 0.05, 0.55)));
    // The caller holds it up, once they are there.
    const ready = holder && origin[holder] ? RUN.to - 0.04 : 0.34;
    const drop = phase === "set" && !handed && !calm ? (1 - easeOut(ramp(t, ready, ready + 0.32))) * 200 : 0;
    if (cardRef.current) {
      cardRef.current.style.transform = `translate(${rem(shift)}, ${rem(drop)})`;
      cardRef.current.style.opacity = phase !== "set" || handed ? "1" : String(calm ? ramp(t, 0.12, 0.42) : ramp(t, ready - 0.04, ready + 0.04));
    }

    /* The people */
    ids.forEach((id, i) => {
      const spot = spots[id];
      const b: Body = { x: spot.x, y: spot.y, lean: 0, tall: 0.97 };
      const absent = away.has(id);
      const from = phase === "set" ? origin[id] : undefined;
      let grown = 1;
      let seen = 1;
      if (heaving) {
        const stride = Math.sin(t * 15 + i * 1.9);
        if (arriving && !absent && !calm) {
          const k = 1 - ramp(t, 0.82, 0.95);
          b.y -= Math.abs(stride) * 9 * k;
          b.lean = stride * 4 * k;
        }
        const settled = easeInOut(ramp(t, 0.9, 1.3));
        b.tall = lerp(0.97, 0.94, settled);
        if (kind === "silent" && !absent) b.lean += spot.way * 4 * settled;
        if (from && calm) {
          if (t < 0.4) Object.assign(b, { x: from.x, y: from.y });
          seen = t < 0.4 ? 1 - ramp(t, 0.02, 0.36) : ramp(t, 0.42, 0.8);
        } else if (from && t < RUN.to) {
          // Round behind him, small steps, and into the gap.
          const k = easeInOut(ramp(t, RUN.from, RUN.to));
          const y = lerp(from.y, spot.y, k);
          b.x = lerp(from.x, spot.x, k);
          b.y = y - Math.sin(k * Math.PI) * Math.max(0, y - 416) - Math.abs(stride) * 9 * (1 - ramp(t, 0.9, RUN.to));
          b.lean = Math.sign(spot.x - from.x) * 8 * Math.sin(k * Math.PI);
          grown = lerp(from.size / spot.size, 1, k);
        }
      } else if (showing && times) {
        const my = liftOf(id, result, times);
        const k = my.ranger || absent ? 0 : smoothUp(raised(t, my));
        const pull = my.ranger || absent ? 0 : easeOut(ramp(t, 0, 0.25));
        b.tall = lerp(lerp(0.94, 0.86, pull), 1, k) + 0.04 * floating(t, result, times);
        b.lean = -spot.way * lerp(8 * pull, 1.5, k);
        if (!calm && !absent && !my.ranger && k < 0.5) b.x += Math.sin(t * 58 + i * 2) * 2 * pull;
        if (missing.has(id)) b.x = aside(spot);
        if (id === culprit && !calm) grown = 1 + 0.2 * easeOut(ramp(t, times.line, times.line + 0.16)) * (1 - easeInOut(ramp(t, times.line + 1.2, times.line + 1.42)));
        if (result.awake && t > times.bear) {
          const s2 = t - times.bear;
          const hid = easeOut(ramp(s2, 0.08, 0.34)) * (bear.wakes === 0 ? 1 : 1 - easeInOut(ramp(s2, 3.4, 3.9)));
          b.x = lerp(b.x, hide[id].x, hid);
          b.y = lerp(b.y, hide[id].y, hid);
          b.lean *= 1 - hid;
          if (bear.wakes === 0) {
            // He goes off to the left. Whoever was hiding there had better not be.
            const s3 = s2 - AWAKE.leaves;
            const k3 = calm ? (s3 > 0.4 ? 1 : 0) : easeInOut(ramp(s3, i * 0.03, 0.6 + i * 0.03));
            b.x = lerp(b.x, gone[id].x, k3);
            b.y = lerp(b.y, gone[id].y, k3) - (calm || hide[id].x > RAFT.x ? 0 : Math.sin(k3 * Math.PI) * 74);
            if (calm && s3 > 0) seen = s3 < 0.4 ? 1 - ramp(s3, 0, 0.36) : ramp(s3, 0.42, 0.8);
          }
        }
        const s4 = t - times.points;
        if (!result.awake && s4 > 0 && !calm && (result.points[id] ?? 0) > 0) {
          if (result.bonus === id) b.lean += spot.way * 24 * Math.sin(ramp(s4, 0.1, 1) * Math.PI);
          else b.y -= Math.abs(Math.sin(ramp(s4, 0, 0.7) * Math.PI * 2)) * 12;
        }
      }
      const figure = figures.current[id];
      if (figure) {
        figure.style.transform = place(b.x, b.y);
        figure.style.opacity = String(seen);
      }
      const down = (ducking && showing) || (from && t < RUN.to) ? 0 : kneeling(spot);
      const body = bodies.current[id];
      if (body) body.style.transform = `translateY(${rem(down)}) rotate(${b.lean}deg) scale(${grown}, ${grown * b.tall})`;
      const tag = tagRefs.current[id];
      if (tag) tag.style.transform = place(tags[id].x + b.x - spot.x, tags[id].y);
      const plate = brassRefs.current[id];
      if (plate) plate.style.transform = place(b.x - spot.way * (spot.size * 0.27 + 12), b.y - spot.size * 0.47 - 24);

      /* Their hands stay on the mattress, whatever it does. Unless it floats: then they stay where they are, open. */
      const inHug = id === hugged;
      const ranger = absent || missing.has(id);
      const free = empty(id) || ducking || (inHug && id !== holder);
      const size = inHug ? HELD.size : ranger ? spot.size * 0.86 : spot.size * grown;
      const stand: Body = inHug ? { x: HELD.x, y: HELD.y - lift, lean: HELD.lean, tall: 1 } : ranger ? { x: spot.x, y: spot.y, lean: 0, tall: 1 } : b;
      const { avatar } = table.who(id);
      const l = ranger ? RANGER_SHOULDER.l : shoulder(avatar, "l");
      const r = ranger ? RANGER_SHOULDER.r : shoulder(avatar, "r");
      const flipped = !ranger && !inHug && facesLeft[id];
      const nearSide = flipped ? { x: 200 - r.x, y: r.y } : l;
      const farSide = flipped ? { x: 200 - l.x, y: l.y } : r;
      const [g0, g1] = spot.way > 0 || spot.row === "knees" ? spot.grip : [spot.grip[1], spot.grip[0]];
      const hands = { l: onRaft(g0, at), r: onRaft(g1, at) };
      let slackL = 14;
      let slackR = 14;
      if (id === holder && card) {
        // The hand on the side of the bear holds up the card. Out of a hug it is the one he has left them.
        const up2 = inHug || spot.way > 0 ? "r" : "l";
        const middle = SCENE.w / 2 + shift;
        const s = onScene(stand, size, down, up2 === "r" ? farSide : nearSide);
        hands[up2] = { x: Math.max(middle - card.w / 2 + 26, Math.min(middle + card.w / 2 - 26, s.x + (inHug ? 34 : 0))), y: CARD_Y + drop + card.h + 7 };
        if (up2 === "r") slackR = 0;
        else slackL = 0;
      }
      const k = size / 185;
      const bent = inHug ? 0 : down;
      bendArm(arms.current[`${id}:l`], free || inHug || (id === lantern && spot.way > 0) ? null : onScene(stand, size, bent, nearSide), hands.l, slackL, k);
      bendArm(arms.current[`${id}:r`], free || (id === lantern && spot.way < 0) ? null : onScene(stand, size, bent, farSide), hands.r, slackR, k);
    });
  };
  useFrames(table, draw);

  /* ---- words ---- */
  // Never what he does before he has done it.
  const said = !told ? "" : moved && result.bearLine ? (says ? result.bearLine : "") : result.line;
  const story = phase === "grab" ? view.story.filter((_, i) => past(`story${i}`)).length : 0;

  const limbs = (row: "back" | "front") =>
    ids
      .filter((id) => (spots[id].row === "back") === (row === "back"))
      .map((id) => {
        const ranger = away.has(id) || missing.has(id);
        const { avatar } = table.who(id);
        return (["l", "r"] as const).map((hand) => (
          <Limb key={`${id}:${hand}:${ranger}`} colour={ranger ? UNIFORM : limbColour(avatar)} size={id === hugged ? HELD.size : spots[id].size} ref={(el) => void (arms.current[`${id}:${hand}`] = el)} />
        ));
      });

  const layer = (id: PlayerId) => (running(id) ? 9 : ducking || spots[id].row === "back" ? 10 : 30);
  /** The heavy end pays on top of something, so it goes when there is nothing. */
  const plated = (id: PlayerId): boolean => heavy.includes(id) && !(paid && !(result.points[id] > 0));

  return (
    <Scene className={cx(heaving && "heavy-still")}>
      {/* ---- what is said ---- */}
      <div ref={top} className="absolute inset-0" style={{ zIndex: 52 }}>
        {phase === "grab" && story > 0 && (
          <div className="heavy-top" style={{ top: rem(20) }}>
            <Line key={story} size={2.6} className="animate-rise">
              {view.story[story - 1]}
            </Line>
          </div>
        )}
        {heaving && (
          <>
            <div className="heavy-top" style={{ top: rem(-12) }}>
              <Rounds n={stretch} of={view.stretches} label={`${view.place},`} note={view.times > 1 ? "x2" : undefined} />
            </div>
            <div className="heavy-top" style={{ top: rem(CARD_Y - 60) }}>
              <Line size={Math.min(view.call ? 2.1 : 2.5, 66 / ems(view.line))} className="max-w-none! whitespace-nowrap!">
                {view.line}
              </Line>
            </div>
          </>
        )}
        {said && (
          <div className="heavy-top" style={{ top: 0 }}>
            <Line key={said} size={spoken(said)} className={cx("max-w-[74rem]!", !calm && "animate-pop")}>
              {said}
            </Line>
          </div>
        )}
      </div>
      {card && view.call && (
        <div ref={cardRef} className="heavy-card" style={{ position: "absolute", zIndex: 51, left: rem((SCENE.w - card.w) / 2), top: rem(CARD_Y), width: rem(card.w), height: rem(card.h), fontSize: `${card.size}rem`, padding: "0 0.4em" }}>
          {view.call.say}
        </div>
      )}
      {showing && result.strip.length + result.strays.length > 0 && <Strip result={result} hung={hung} table={table} leaving={moved || (told && result.tier === "perfect")} />}

      {/* ---- him ---- */}
      <div ref={shadow} className="heavy-origin" style={{ zIndex: 8 }}>
        <Cut x={-330} y={-26} w={660} h={48}>
          <ellipse cx="0" cy="-1" rx="318" ry="17" fill="#0c1128" />
        </Cut>
      </div>
      <div ref={raft} className="heavy-origin" style={{ zIndex: 20 }}>
        <div ref={roll} className="heavy-roll">
          <Sleeper
            pose={pose}
            calm={calm}
            moving={{ belly: bellyRef, chest, head }}
            paws={!reach ? 2 : across ? 0 : 1}
            toy={across ? false : undefined}
            held={
              hugged && (
                <Puppet
                  index={table.who(hugged).avatar}
                  mood={moodOf(hugged)}
                  l="none"
                  r={hugged === holder ? "none" : { x: 152, y: 318, bend: 26 }}
                  still={calm || heaving}
                  style={{ fontSize: rem(HELD.size), position: "absolute", left: 0, bottom: 0, transform: `translateX(-50%) rotate(${HELD.lean}deg)` }}
                />
              )
            }
          />
        </div>
        {pose.as === "lie" && <Zeds left={showing && !past(result.tier === "perfect" ? "relief" : "bear") ? 0 : 5 - stir} calm={calm} />}
      </div>
      {reach && <Paw {...reach} place={(k, el) => void (over.current[k] = el)} />}
      {hugged && (
        <>
          <svg className="party-paint" viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} style={{ zIndex: 24 }} aria-hidden>
            <g transform={`translate(${RAFT.x + 176} ${RAFT.y + 22}) rotate(82)`}>
              <Toy />
            </g>
          </svg>
          <div ref={(el) => void (over.current.name = el)} className="heavy-origin" style={{ zIndex: 36 }}>
            <div className="absolute whitespace-nowrap" style={{ left: rem(CHEST.x), top: rem(ids.length > 4 ? -112 : 8), transform: "translateX(-50%)" }}>
              <NameTag table={table} id={hugged} width={210} size={nameSize(ids.length)} />
            </div>
          </div>
        </>
      )}

      {/* ---- everybody else ---- */}
      {ids.map((id) => {
        if (id === hugged || (away.has(id) && !showing && phase === "grab")) return null;
        const spot = spots[id];
        if (away.has(id)) return <RangerAt key={id} spot={spot} lantern={id === lantern} figure={(el) => void (figures.current[id] = el)} body={(el) => void (bodies.current[id] = el)} z={layer(id)} />;
        if (!joined(id)) return null;
        const idle = missing.has(id) || ducking;
        const arm: Arm = idle ? (ducking ? "hang" : result?.strays.includes(id) && !told ? "up" : "hip") : empty(id) ? "hang" : "none";
        return (
          <div key={id} ref={(el) => void (figures.current[id] = el)} className="heavy-figure" style={{ zIndex: !missing.has(id) || ducking ? layer(id) : inFront(spot) ? 29 : 9 }}>
            <div className="heavy-enter" data-in={phase === "grab" ? "" : undefined} data-from={spot.x > RAFT.x ? "right" : "left"} data-calm={calm ? "" : undefined}>
              <div ref={(el) => void (bodies.current[id] = el)} className="heavy-body" style={{ fontSize: rem(spot.size) }}>
                <Puppet index={table.who(id).avatar} mood={moodOf(id)} flip={facesLeft[id]} l={arm} r={arm} legs={spot.row !== "knees" || ducking || running(id)} still={calm || heaving} />
              </div>
            </div>
          </div>
        );
      })}
      {/* When he wakes up, they were never there. */}
      {showing && !ducking && [...missing].filter((id) => id !== hugged).map((id) => <RangerAt key={`r:${id}`} spot={spots[id]} lantern={id === lantern} z={layer(id)} />)}
      <svg className="party-paint" viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} style={{ zIndex: 22 }} aria-hidden>
        {limbs("back")}
      </svg>
      <svg className="party-paint" viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} style={{ zIndex: 31 }} aria-hidden>
        {limbs("front")}
      </svg>
      {ids.map((id) => {
        if (id === hugged || away.has(id) || ducking || !joined(id) || (empty(id) && !missing.has(id))) return null;
        return [
          <div key={id} ref={(el) => void (tagRefs.current[id] = el)} className="heavy-tag">
            <div>
              <div className={cx(id in origin && "animate-rise")}>
                <NameTag table={table} id={id} width={nameWidth(table.who(id).name, ids.length) + 1} size={nameSize(ids.length)} />
              </div>
            </div>
          </div>,
          plated(id) && !missing.has(id) && (past("ran") || !arriving) && (
            <div key={`${id}:brass`} ref={(el) => void (brassRefs.current[id] = el)} className="heavy-tag">
              <div>
                <div className={cx(heaving && !calm && "animate-pop")}>
                  <Brass n={view.times} />
                </div>
              </div>
            </div>
          ),
        ];
      })}

      {/* ---- what it was worth ---- */}
      {paid &&
        ids
          .filter((id) => (result.points[id] ?? 0) > 0)
          .map((id) => {
            const spot = spots[id];
            const [x, y] = id === hugged ? [HELD.x, RAFT.y - 280] : [spot.x, spot.y - spot.size * (spot.row === "knees" ? 0.9 : 1.12)];
            return (
              <div key={id} className="party-at" style={{ transform: place(x, y), zIndex: 60 }}>
                <span className="heavy-gain absolute -translate-x-1/2 -translate-y-full whitespace-nowrap">
                  <Gain n={result.points[id]} size={3} />
                </span>
              </div>
            );
          })}
    </Scene>
  );
}

/** One long arm, and a paw on somebody's head. */
function Paw({ to, front, place: at }: { to: { x: number; y: number }; /** They stand in front of him. */ front: boolean; place: (key: string, el: HTMLDivElement | null) => void }) {
  const near = !acrossBelly(to);
  const layer = (key: string, z: number, clip?: string) => (
    <div key={key} ref={(el) => at(key, el)} className="heavy-origin" style={{ zIndex: z }}>
      <Cut x={-330} y={-340} w={660} h={360} style={{ clipPath: clip }}>
        <FurArm {...pawOn(to, { x: RAFT.x, up: 0, turn: 0 })} root={near ? undefined : [-108, -122]} />
      </Cut>
    </div>
  );
  // Behind his own head, but in front of whoever stands next to it.
  return near ? [layer("arm", 19), front && layer("paw", 36, `inset(-40rem ${rem(610)} -40rem -40rem)`)] : layer("arm", 36);
}

/** What the heavy end is worth. */
function Brass({ n }: { n: number }) {
  return (
    <svg viewBox="-30 -26 60 56" style={{ display: "block", width: rem(48), height: rem(45), overflow: "visible" }} aria-hidden>
      <path d="M-20 -16H20L26 0 20 20H-20L-26 0z" fill="#d9a63a" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
      <text y="12" textAnchor="middle" fontSize="27" fontWeight="800" fill={INK} fontFamily="var(--ff-display), sans-serif">
        +{n}
      </text>
    </svg>
  );
}

/** They are simply there. */
function RangerAt({ spot, lantern, figure, body, z }: { spot: Spot; lantern: boolean; figure?: (el: HTMLDivElement | null) => void; body?: (el: HTMLDivElement | null) => void; z: number }) {
  return (
    <div ref={figure} className="heavy-figure" style={{ zIndex: z, transform: place(spot.x, spot.y) }}>
      <div ref={body} className="heavy-body" style={{ fontSize: rem(spot.size * 0.86) }}>
        <div style={{ transform: spot.way > 0 ? "scaleX(-1)" : undefined }}>
          <Ranger lantern={lantern} size="1em" />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function Tv({ view, table }: TvProps<View>) {
  return view.phase === "signs" || view.phase === "over" ? <Clearing view={view} table={table} /> : <Carry view={view} table={table} />;
}
