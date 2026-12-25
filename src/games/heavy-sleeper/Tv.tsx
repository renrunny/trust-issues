"use client";

import { useMemo, useRef, type ReactNode, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import { Glove, type Mood } from "@/components/cast/Character";
import type { PlayerId, TableView, TvProps } from "@/hub/contract";
import { cx, ems } from "@/hub/kit";
import { bell, easeInOut, easeOut, fx, Gain, lerp, limbColour, Line, NameTag, place, Puppet, ramp, Rounds, SCENE, Scene, shoulder, useDrone, useFrames, type Arm } from "@/party";
import { Cut, FurArm, Toy } from "./Bear";
import { Clearing } from "./Clearing";
import { useHanded, useMoments, useNow, useSteady } from "./clock";
import { GRAB, showTimes, type ShowTimes } from "./engine";
import "./heavy-sleeper.css";
import { Ranger, RANGER_SHOULDER, UNIFORM } from "./Ranger";
import type { View } from "./rules";
import { CHEST, Sleeper, Zeds, type Pose } from "./Sleeper";
import { night } from "./sounds";
import { AWAKE, crew, heaved, hideout, LIFTED, liftOf, onRaft, pegs, RAFT, raised, SULK, type Spot } from "./stage";
import { Strip } from "./Strip";

const rem = (n: number) => `${n / 16}rem`;
/** After this the picture of an announcement is finished for good. */
const DONE = 99;

/* ------------------------------------------------------------------ */
/* Breath                                                              */
/* ------------------------------------------------------------------ */

/** One snore: in, a gap, out, a pause. */
const SNORE = { in: 0.9, out: 1.1, long: 3.4, first: 2.6 } as const;

/** How full his belly is, 0 to 1, `t` seconds into a snore. */
function belly(t: number, out = 1.2): number {
  return t < SNORE.out ? easeInOut(ramp(t, 0, SNORE.in)) : 1 - easeInOut(ramp(t, SNORE.out, SNORE.out + out));
}
const snoring = (t: number): number => belly((((t - SNORE.first) % SNORE.long) + SNORE.long) % SNORE.long);

/** The wobble in the story: the mattress sinks at one corner while they read about it. */
const WOBBLE = { from: 5.4, to: 6.3 } as const;

/* ------------------------------------------------------------------ */
/* One moment after the other                                          */
/* ------------------------------------------------------------------ */

interface Cue {
  id: string;
  at: number;
  /** What it sounds like. */
  run?: () => void;
}

/** Everything that happens in this step, in order. */
function cuesFor(view: View, table: TableView, times: ShowTimes | null, arriving: boolean): Cue[] {
  const { phase, bear, result } = view;
  const list: Cue[] = [];
  if (phase === "grab") {
    view.story.forEach((_, i) => list.push({ id: `story${i}`, at: GRAB.story[i] }));
    for (let k = 0; k < 5; k++) {
      const at = SNORE.first + k * SNORE.long;
      list.push({ id: "in", at, run: () => night.breatheIn(bear.stir) }, { id: "out", at: at + SNORE.out, run: () => night.breatheOut(bear.stir, k === 0) });
    }
    list.push({ id: "wobble", at: WOBBLE.from, run: () => fx.creak(0, 0.5, 0.12) }, { id: "calm", at: WOBBLE.to });
  } else if (phase === "set") {
    if (arriving) list.push({ id: "walk", at: 0.02, run: () => night.shuffle(view.stretch === 4) }, { id: "down", at: 0.92, run: night.setDown });
    if (view.again) list.push({ id: "over", at: 0.72 });
    if (!bear.watching) list.push({ id: "in", at: 1, run: () => night.breatheIn(bear.stir) });
  } else if (phase === "show" && result && times) {
    list.push({ id: "strain", at: 0, run: night.strain });
    const last = result.strip.length - 1;
    result.strip.forEach((s, i) =>
      list.push({
        id: `tick${i}`,
        at: times.ticks[i],
        run: () => {
          if (result.tier === "perfect" && i === last) night.chord(result.strip.length);
          else night.hup(table.who(s.id).index);
        },
      }),
    );
    list.push({ id: "line", at: times.line }, { id: "behind", at: times.line + 0.85 });
    const steps = result.watched || result.awake ? 0 : result.to - result.from;
    list.push({
      id: "bear",
      at: times.bear,
      run: () => {
        if (result.awake || result.watched || steps > 0) return;
        night.breatheOut(result.from, true);
        if (result.record || (view.kind === "silent" && result.tier === "perfect")) bell(76, 0.9, 0.16);
      },
    });
    for (let k = 1; k <= steps; k++) list.push({ id: `stir${k}`, at: times.bear + (k - 1) * 0.25 + 0.01, run: () => night.stir(result.from + k) });
    if (result.awake) {
      const at = (s: number) => times.bear + s;
      list.push({ id: "up", at: at(0.3), run: () => fx.thud(0, 0.35) }, { id: "sees", at: at(AWAKE.sees) }, { id: "stares", at: at(AWAKE.stares) });
      if (bear.wakes === 0) {
        list.push({ id: "leaves", at: at(AWAKE.leaves), run: () => [0, 0.3, 0.6].forEach((s) => fx.thud(s, 0.45)) });
        list.push({ id: "lies", at: at(AWAKE.lies), run: () => fx.thud(0, 0.7) });
      }
    } else list.push({ id: "points", at: times.points, run: () => Object.values(result.points).some((n) => n > 0) && fx.coins(0.05, 3, 0.16) });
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

/** From figure units (200 wide, feet at 222) to the scene. */
function onScene(b: Body, size: number, down: number, p: { x: number; y: number }): { x: number; y: number } {
  const k = size / 200;
  const dx = (p.x - 100) * k;
  const dy = (p.y - 222) * k * b.tall + down;
  const a = (b.lean * Math.PI) / 180;
  return { x: b.x + dx * Math.cos(a) - dy * Math.sin(a), y: b.y + dx * Math.sin(a) + dy * Math.cos(a) };
}

function bendArm(g: SVGGElement | null, from: { x: number; y: number } | null, to: { x: number; y: number }, slack: number, k: number): void {
  if (!g) return;
  const shown = from ? "" : "none";
  if (g.style.display !== shown) g.style.display = shown;
  if (!from) return;
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2 + slack;
  const d = `M${from.x.toFixed(1)} ${from.y.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
  if (g.dataset.d === d) return;
  g.dataset.d = d;
  for (const p of g.querySelectorAll("path[data-arm]")) p.setAttribute("d", d);
  const turn = (Math.atan2(to.y - my, to.x - mx) * 180) / Math.PI + 90;
  g.querySelector("[data-hand]")?.setAttribute("transform", `translate(${to.x.toFixed(1)} ${to.y.toFixed(1)}) rotate(${turn.toFixed(1)}) scale(${k})`);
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

/** The small line below the mattress has to fit between two names, so a long one takes two rows. In rem. */
const hintWidth = (hint: string, anywhere: boolean): number => {
  const text = ems(hint) * 1.42;
  return anywhere || text < 27 ? 60 : text * 0.56 + 2.3;
};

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

  /* Whoever comes or goes in the middle of a heave does so at its end: nothing may move now. */
  const everybody = table.seats.map((s) => s.id).join(" ");
  const scene = phase === "grab" ? `grab:${everybody}` : step;
  const seated = useSteady(scene, everybody);
  const present = useSteady(phase === "grab" ? `grab:${view.here.join(" ")}` : step, view.here.join(" "));
  const weight = useSteady(step, view.heavy.join(" "));
  const near = useSteady(step, bear.near);
  const { ids, spots, hide, away, heavy } = useMemo(() => {
    const all = seated.split(" ");
    const here = present.split(" ");
    const strong = weight ? weight.split(" ") : [];
    const where = crew(all, strong);
    return { ids: all, spots: where, hide: hideout(all, where), away: new Set(all.filter((id) => !here.includes(id))), heavy: strong };
  }, [seated, present, weight]);

  const times = useMemo(() => (showing ? showTimes(result, stretch) : null), [showing, result, stretch]);
  const arriving = phase === "set" && !handed && !view.again && stretch > 1;
  const returning = phase === "set" && !handed && view.again && !bear.watching;

  const cues = useMemo(() => cuesFor(view, table, times, arriving), [view, table, times, arriving]);
  const n = useMoments(
    now,
    cues.map((c) => c.at),
    (i) => cues[i]?.run?.(),
    `${step}:${phase}:${handed}`,
  );
  const past = (id: string): boolean => still || cues.findIndex((c) => c.id === id) >= 0 && cues.findIndex((c) => c.id === id) < n;
  const hung = showing ? result.strip.filter((_, i) => past(`tick${i}`)).length : 0;
  const told = showing && past("line");
  const moved = showing && past("bear");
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
  const side = (id: PlayerId | null | undefined): number => (id && spots[id] ? Math.max(-1, Math.min(1, (spots[id].x - RAFT.x) / 260)) : 0);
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
  const ducking = awake;
  const card = heaving && view.call ? cardFor(view.call.say) : null;
  const holder = card && caller && spots[caller] && !away.has(caller) ? caller : null;
  /** The card hangs a little closer to whoever holds it. */
  const cardShift = (id: PlayerId | null) => (id && spots[id] && card ? Math.max(-1, Math.min(1, (spots[id].x - RAFT.x) / 300)) * Math.min(120, SCENE.w / 2 - card.w / 2 - 24) : 0);

  // With people kneeling along the front there is only room for the hint at the top, so everything moves up a little.
  const crowded = !!view.hint && ids.length > 4;
  const cardY = CARD_Y - (crowded ? 34 : 0);

  const verdict = result?.verdict;
  function looksAt(id: PlayerId): number | null {
    if (heaving) return caller && id !== caller ? spots[caller]?.x : null;
    if (!told || !verdict || awake) return null;
    const [who] = verdict.who;
    if (verdict.kind === "split") {
      const other = verdict.who.includes(id) ? verdict.then : verdict.who;
      return spots[other[0]]?.x ?? null;
    }
    if ((verdict.kind === "late" || verdict.kind === "early" || verdict.kind === "alone" || verdict.kind === "stray") && spots[who] && !moved) return id === who ? (behind ? spots[id].x - spots[id].way * 100 : null) : spots[who].x;
    return null;
  }
  function moodOf(id: PlayerId): Mood {
    if (phase === "grab") return "think";
    if (heaving) return id === hugged ? "deadpan" : id === caller ? "sly" : kind === "silent" ? "think" : "point";
    if (!showing) return "idle";
    if (awake) return pose.as === "sulk" ? "sad" : "shock";
    if (paid) return (result.points[id] ?? 0) > 0 ? "happy" : result.watched || missing.has(id) ? "deadpan" : "sad";
    if (moved) return result.tier === "perfect" ? "happy" : "shock";
    if (told && verdict) {
      if (["late", "early", "alone", "stray"].includes(verdict.kind)) return verdict.who.includes(id) ? "shock" : "sly";
      if (verdict.kind === "perfect") return "shock";
      return "sly";
    }
    if (missing.has(id)) return "idle";
    if (id === hugged) return "deadpan";
    const i = result.strip.findIndex((s) => s.id === id);
    return i >= 0 && i < hung ? "idle" : "think";
  }

  /** Whoever leaves a corner to a ranger steps out of the way: to the middle if nobody is kneeling there, or to the side. */
  const aside = (spot: Spot): number => (spot.row === "front" && ids.length <= 4 ? spot.x + spot.way * 172 : Math.max(62, Math.min(SCENE.w - 62, spot.x - spot.way * 62)));

  const facesLeft = Object.fromEntries(
    ids.map((id) => {
      const at = looksAt(id);
      const { x, way } = spots[id];
      return [id, at === null || at === x ? way < 0 : at < x];
    }),
  );
  /** They stand in for whoever has left, and for whoever wasn't there when it counted. One of them has a lantern. */
  const rangers = ids.filter((id) => away.has(id) || missing.has(id));
  const lantern = rangers.find((id) => spots[id].row !== "knees") ?? null;

  /* ---- movement ---- */
  const raft = useRef<HTMLDivElement>(null);
  /** What lies on top of the people, but moves with him. */
  const over = useRef<Record<string, HTMLDivElement | null>>({});
  const roll = useRef<HTMLDivElement>(null);
  const bellyRef = useRef<SVGSVGElement>(null);
  const chest = useRef<SVGSVGElement>(null);
  const head = useRef<SVGSVGElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const figures = useRef<Record<PlayerId, HTMLDivElement | null>>({});
  const bodies = useRef<Record<PlayerId, HTMLDivElement | null>>({});
  const arms = useRef<Record<string, SVGGElement | null>>({});

  const draw = () => {
    const t = still ? DONE : now();
    const smoothUp = (k: number) => (calm ? easeOut(Math.min(1, Math.max(0, k))) : k);

    /* The mattress */
    let x = 0;
    let lift = 0;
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
      lift = watching ? h.up * 0.55 : h.up;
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
    const at = { x: RAFT.x + x, up: lift, turn };
    const where = `translate(${rem(x + shake)}, ${rem(-lift)}) rotate(${turn + waddle}deg)`;
    if (raft.current) raft.current.style.transform = where;
    for (const el of Object.values(over.current)) if (el) el.style.transform = where;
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
    // The caller holds it up.
    const drop = phase === "set" && !handed && !calm ? (1 - easeOut(ramp(t, 0.34, 0.66))) * 200 : 0;
    if (cardRef.current) {
      cardRef.current.style.transform = `translate(${rem(shift)}, ${rem(drop)})`;
      cardRef.current.style.opacity = phase !== "set" || handed ? "1" : String(calm ? ramp(t, 0.12, 0.42) : ramp(t, 0.3, 0.38));
    }

    /* The people */
    ids.forEach((id, i) => {
      const spot = spots[id];
      const b: Body = { x: spot.x, y: spot.y, lean: 0, tall: 0.97 };
      const gone = away.has(id);
      if (heaving) {
        if (arriving && t < 0.95 && !calm) {
          b.y -= gone ? 0 : Math.abs(Math.sin(t * 15 + i * 1.9)) * 9 * (1 - ramp(t, 0.82, 0.95));
          b.lean = gone ? 0 : Math.sin(t * 15 + i * 1.9) * 4 * (1 - ramp(t, 0.82, 0.95));
        }
        if (returning) {
          const k = calm ? 1 : easeOut(ramp(t, 0, 0.3));
          b.x = lerp(hide[id].x, spot.x, k);
          b.y = lerp(hide[id].y, spot.y, k);
          b.lean = calm ? 0 : -spot.way * 9 * (1 - ramp(t, 0.6, 0.85)) * k;
        }
        const ready = easeInOut(ramp(t, 0.9, 1.3));
        b.tall = lerp(0.97, 0.94, ready);
        if (kind === "silent" && !gone) b.lean += spot.way * 4 * ready;
      } else if (showing && times) {
        const my = liftOf(id, result, times);
        const k = my.ranger || gone ? 0 : smoothUp(raised(t, my));
        const pull = my.ranger || gone ? 0 : easeOut(ramp(t, 0, 0.25));
        b.tall = lerp(lerp(0.94, 0.86, pull), 1, k);
        b.lean = -spot.way * lerp(8 * pull, 1.5, k);
        if (!calm && !gone && !my.ranger && k < 0.5) b.x += Math.sin(t * 58 + i * 2) * 2 * pull;
        if (missing.has(id)) b.x = aside(spot);
        if (result.awake && t > times.bear) {
          const s = t - times.bear;
          const away2 = easeOut(ramp(s, 0.08, 0.34)) * (bear.wakes === 0 ? 1 : 1 - easeInOut(ramp(s, 2.9, 3.4)));
          b.x = lerp(b.x, hide[id].x, away2);
          b.y = lerp(b.y, hide[id].y, away2);
          b.lean *= 1 - away2;
        }
        const s = t - times.points;
        if (!result.awake && s > 0 && !calm && (result.points[id] ?? 0) > 0) {
          if (result.bonus === id) b.lean += spot.way * 24 * Math.sin(ramp(s, 0.1, 1) * Math.PI);
          else b.y -= Math.abs(Math.sin(ramp(s, 0, 0.7) * Math.PI * 2)) * 12;
        }
      }
      const figure = figures.current[id];
      if (figure) figure.style.transform = place(b.x, b.y);
      const down = spot.row === "knees" && !(ducking && showing) ? spot.size * 0.13 : 0;
      const body = bodies.current[id];
      if (body) body.style.transform = `translateY(${rem(down)}) rotate(${b.lean}deg) scale(1, ${b.tall})`;

      /* Their hands stay on the mattress, whatever it does. */
      const ranger = gone || missing.has(id);
      // Whoever has to run round to his head has no hand on anything yet.
      const free = !joined(id) || ducking || id === hugged || (returning && spot.way > 0 && t < 0.8);
      const size = ranger ? spot.size * 0.86 : spot.size;
      const stand: Body = ranger ? { x: spot.x, y: spot.y, lean: 0, tall: 1 } : b;
      const { avatar } = table.who(id);
      const l = ranger ? RANGER_SHOULDER.l : shoulder(avatar, "l");
      const r = ranger ? RANGER_SHOULDER.r : shoulder(avatar, "r");
      const flipped = !ranger && facesLeft[id];
      const nearSide = flipped ? { x: 200 - r.x, y: r.y } : l;
      const farSide = flipped ? { x: 200 - l.x, y: l.y } : r;
      const [g0, g1] = spot.way > 0 || spot.row === "knees" ? spot.grip : [spot.grip[1], spot.grip[0]];
      const hands = { l: onRaft(g0, at), r: onRaft(g1, at) };
      let slackL = 14;
      let slackR = 14;
      if (id === holder && card) {
        // The hand on the side of the bear holds up the card.
        const up2 = spot.way > 0 ? "r" : "l";
        const middle = SCENE.w / 2 + shift;
        const s = onScene(stand, size, down, up2 === "r" ? farSide : nearSide);
        hands[up2] = { x: Math.max(middle - card.w / 2 + 26, Math.min(middle + card.w / 2 - 26, s.x)), y: cardY + drop + card.h + 7 };
        if (up2 === "r") slackR = 0;
        else slackL = 0;
      }
      const k = size / 185;
      bendArm(arms.current[`${id}:l`], free || (id === lantern && spot.way > 0) ? null : onScene(stand, size, down, nearSide), hands.l, slackL, k);
      bendArm(arms.current[`${id}:r`], free || (id === lantern && spot.way < 0) ? null : onScene(stand, size, down, farSide), hands.r, slackR, k);
    });
  };
  useFrames(table, draw);

  /* ---- words ---- */
  const spoken = (line: string) => {
    const one = 70 / ems(line);
    return one >= 1.8 ? Math.min(2.8, one) : Math.min(2.3, 126 / ems(line));
  };
  const said = !showing ? "" : moved && result.bearLine ? result.bearLine : result.line;
  const strip = showing && !moved;
  const lineY = strip && result.strip.length + result.strays.length ? pegs(result).bottom + 38 : 14;
  const story = phase === "grab" ? view.story.filter((_, i) => past(`story${i}`)).length : 0;

  const limbs = (row: "back" | "front") =>
    ids
      .filter((id) => (spots[id].row === "back") === (row === "back"))
      .map((id) => {
        const ranger = away.has(id) || missing.has(id);
        const { avatar } = table.who(id);
        return (["l", "r"] as const).map((hand) => (
          <Limb key={`${id}:${hand}:${ranger}`} colour={ranger ? UNIFORM : limbColour(avatar)} size={spots[id].size} ref={(el) => void (arms.current[`${id}:${hand}`] = el)} />
        ));
      });

  /** How much room there is for a name. */
  const full = (way: number) => ids.filter((id) => spots[id].row === "back" && spots[id].way === way).length > 1;
  const tagFor = (spot: Spot): number => (spot.row === "knees" ? (ids.length > 7 ? 110 : 136) : ids.length > 8 || (spot.row === "back" && full(spot.way)) ? 130 : 188);
  const layer = (id: PlayerId) => (ducking || spots[id].row === "back" ? 10 : 30);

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
            {!crowded && (
              <div className="heavy-top" style={{ top: rem(-12) }}>
                <Rounds n={stretch} of={view.stretches} label={view.place} note={view.times > 1 ? "x2" : undefined} />
              </div>
            )}
            <div className="heavy-top" style={{ top: rem(cardY - 60) }}>
              <Line size={Math.min(view.call ? 2.1 : 2.5, 66 / ems(view.line))} className="max-w-none! whitespace-nowrap!">
                {view.line}
              </Line>
            </div>
            {view.hint && card && (
              <div className="heavy-top" style={{ top: rem(crowded ? cardY + card.h + 6 : 476) }}>
                <div style={{ maxWidth: `${hintWidth(view.hint, crowded)}rem` }}>
                  <Line size={1.42}>{view.hint}</Line>
                </div>
              </div>
            )}
          </>
        )}
      </div>
      {card && view.call && (
        <div ref={cardRef} className="heavy-card" style={{ position: "absolute", zIndex: 51, left: rem((SCENE.w - card.w) / 2), top: rem(cardY), width: rem(card.w), height: rem(card.h), fontSize: `${card.size}rem`, padding: "0 0.4em" }}>
          {view.call.say}
        </div>
      )}
      {strip && <Strip result={result} hung={hung} table={table} times={view.times} />}
      {told && (
        <div className="heavy-top" style={{ top: 0, zIndex: 53, transform: `translateY(${rem(lineY)})`, transition: calm ? undefined : "transform 0.3s ease-out" }}>
          <Line key={said} size={spoken(said)} className={cx("max-w-[74rem]!", !calm && "animate-pop")}>
            {said}
          </Line>
        </div>
      )}

      {/* ---- him ---- */}
      <div ref={raft} className="heavy-origin" style={{ zIndex: 20 }}>
        <Roll pose={pose} rollRef={roll}>
          <Sleeper
            pose={pose}
            calm={calm}
            moving={{ belly: bellyRef, chest, head }}
            paws={target && !hugged ? 1 : 2}
            held={
              hugged && (
                <Puppet
                  index={table.who(hugged).avatar}
                  mood={moodOf(hugged)}
                  l="none"
                  r={{ x: 152, y: 318, bend: 26 }}
                  still={calm || heaving}
                  style={{ fontSize: rem(140), position: "absolute", left: 0, bottom: 0, transform: "translateX(-50%) rotate(-5deg)" }}
                />
              )
            }
          />
        </Roll>
        {pose.as === "lie" && <Zeds left={showing && !moved ? 0 : 5 - stir} calm={calm} />}
      </div>
      {target && !hugged && <Paw spot={spots[target]} place={(k, el) => void (over.current[k] = el)} />}
      {hugged && (
        <>
          <svg className="party-paint" viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} style={{ zIndex: 24 }} aria-hidden>
            <g transform={`translate(${RAFT.x + 176} ${RAFT.y + 22}) rotate(82)`}>
              <Toy />
            </g>
          </svg>
          <div ref={(el) => void (over.current.name = el)} className="heavy-origin" style={{ zIndex: 36 }}>
            <div className="absolute whitespace-nowrap" style={{ left: rem(CHEST.x), top: rem(ids.length > 4 ? -40 : 8), transform: "translateX(-50%)" }}>
              <NameTag table={table} id={hugged} width={180} size={1.5} />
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
        const arm: Arm = idle ? (ducking ? "hang" : result?.strays.includes(id) && !told ? "up" : "hip") : "none";
        return (
          <div key={id} ref={(el) => void (figures.current[id] = el)} className="heavy-figure" style={{ zIndex: !missing.has(id) ? layer(id) : aside(spot) === spot.x + spot.way * 172 ? 29 : 9 }}>
            <div className="heavy-enter" data-in={phase === "grab" ? "" : undefined} data-from={spot.x > RAFT.x ? "right" : "left"} data-calm={calm ? "" : undefined}>
              <div ref={(el) => void (bodies.current[id] = el)} className="heavy-body" style={{ fontSize: rem(spot.size) }}>
                <Puppet index={table.who(id).avatar} mood={moodOf(id)} flip={facesLeft[id]} l={arm} r={arm} legs={spot.row !== "knees" || ducking} still={calm || heaving} />
              </div>
              {!ducking && (
                <div className="heavy-name" style={{ marginLeft: rem(spot.row === "back" ? -spot.way * 12 : 0) }}>
                  <NameTag table={table} id={id} width={tagFor(spot)} size={1.5} />
                </div>
              )}
              {heavy.includes(id) && !ducking && <Brass n={view.times} way={spot.way} size={spot.size} />}
            </div>
          </div>
        );
      })}
      {showing && [...missing].filter((id) => id !== hugged).map((id) => <RangerAt key={`r:${id}`} spot={spots[id]} lantern={id === lantern} z={ducking ? 10 : layer(id)} />)}
      <svg className="party-paint" viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} style={{ zIndex: 22 }} aria-hidden>
        {limbs("back")}
      </svg>
      <svg className="party-paint" viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} style={{ zIndex: 31 }} aria-hidden>
        {limbs("front")}
      </svg>

      {/* ---- what it was worth ---- */}
      {paid &&
        ids
          .filter((id) => (result.points[id] ?? 0) > 0)
          .map((id) => {
            const spot = spots[id];
            const [x, y] = id === hugged ? [RAFT.x + CHEST.x, RAFT.y - 280] : [spot.x, spot.y - spot.size * (spot.row === "knees" ? 0.9 : 1.12)];
            return (
              <div key={id} className="party-at" style={{ transform: place(x, y), zIndex: 60 }}>
                <span className="absolute -translate-x-1/2 -translate-y-full whitespace-nowrap">
                  <Gain n={result.points[id]} size={3} />
                </span>
              </div>
            );
          })}
    </Scene>
  );
}

/** He rolls toward whichever corner is still down. */
function Roll({ pose, rollRef, children }: { pose: Pose; rollRef: Ref<HTMLDivElement>; children: ReactNode }) {
  return (
    <div ref={rollRef} className="heavy-roll" data-pose={pose.as}>
      {children}
    </div>
  );
}

/** One long arm, and a paw on somebody's head. It comes from above, so that nobody's face is behind it. */
function Paw({ spot, place: at }: { spot: Spot; place: (key: string, el: HTMLDivElement | null) => void }) {
  const x = spot.x - RAFT.x;
  const y = spot.y - RAFT.y - spot.size * (spot.row === "knees" ? 0.72 : 0.94);
  // Whoever is at his head he can reach past his ear, everybody else over his belly.
  const near = x < -200;
  const d = near ? `M-170 -120Q${x * 0.75} ${y - 84} ${x + 14} ${y - 8}` : `M-108 -122C${x * 0.2 - 60} -320 ${x * 0.8} ${y - 120} ${x - 6} ${y - 10}`;
  const layer = (key: string, z: number, clip?: string) => (
    <div key={key} ref={(el) => at(key, el)} className="heavy-origin" style={{ zIndex: z }}>
      <Cut x={-330} y={-340} w={660} h={360} style={{ clipPath: clip }}>
        <FurArm d={d} x={near ? x + 6 : x} y={y} turn={near ? 130 : 70} root={near ? undefined : [-108, -122]} />
      </Cut>
    </div>
  );
  // Behind his own head, but in front of whoever stands next to it.
  return near ? [layer("arm", 19), spot.row === "front" && layer("paw", 36, `inset(-40rem ${rem(330 - 280 + 280 * 2)} -40rem -40rem)`)] : layer("arm", 36);
}

/** What the heavy end is worth. */
function Brass({ n, way, size }: { n: number; way: 1 | -1; size: number }) {
  return (
    <svg viewBox="-30 -26 60 56" style={{ position: "absolute", left: rem(-way * size * 0.3 - 24), bottom: rem(size * 0.16), width: rem(48), height: rem(45), overflow: "visible" }} aria-hidden>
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
