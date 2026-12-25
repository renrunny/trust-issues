"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { PlayerId, TableView, TvProps } from "@/hub/contract";
import { Avatar, cx, ems, memberOf } from "@/hub/kit";
import { At, bounce, easeInOut, easeOut, fx, Gain, lerp, Line, place, ramp, ranked, Say, SCENE, useBeats, useFrames, useMusic } from "@/party";
import { BREAK, CLOSE, HOOK_LEAD, HOOKED, IDLE_FROM, NEAR, revealTimes } from "./engine";
import { Evening } from "./Evening";
import "./go-on.css";
import { useSpoken, useWhen } from "./live";
import { AT_COUCH, AT_TALKER, Beside, folded, gesture, holding, onLap, onPhone, Person, Tag, type Pose } from "./people";
import type { View } from "./rules";
import { play, script, type Moment } from "./show";
import { at, CARD, couch, creep, creepCalm, fit, flagSize, GLANCE, HOOK, isCrowd, LECTERN, LINE, LONG, over, PAPER, plant, rem, SOFA, speaker, takenOff, UNDER, type Seated } from "./stage";
import { idleLine } from "./words";
import { Coin, Crook, Flag, girth, Glass, GLASS, Hung, Lectern, Roll, Scissors, Sign, Slide, Sofa, Strip, Tip, TIP, Torn } from "./world";

/* ------------------------------------------------------------------ */
/* What is on the stage                                                */
/* ------------------------------------------------------------------ */

/** Who sits where, and how high up. Between the rounds the talker (`up` is null) finds room on the sofa that is already there. */
function useSeats(table: TableView, up: PlayerId | null) {
  const ids = table.seats.map((s) => `${s.id}:${s.avatar}`).join(" ");
  return useMemo(() => {
    const seats = ids.split(" ").map((s) => ({ id: s.split(":")[0], avatar: Number(s.split(":")[1]) }));
    const row = seats.filter((s) => s.id !== up);
    const sofa = couch(row.length, up === null ? row.length - 1 : row.length);
    const spot: Record<PlayerId, Seated & { z: number }> = {};
    row.forEach((s, i) => (spot[s.id] = { ...sofa.spots[i], z: 11 + sofa.spots[i].row * 2 }));
    const talker = seats.find((s) => s.id === up);
    if (talker) spot[talker.id] = { ...speaker(talker.avatar), z: 20, row: 0, room: 178, drop: null };
    return { rows: sofa.rows, row: row.map((s) => s.id), spot };
  }, [ids, up]);
}

/** Paper, coins and people that are pushed around frame by frame. */
type Els<K extends string | number> = Record<K, HTMLElement | null>;
const show = (el: HTMLElement | null | undefined, on: boolean) => {
  if (el) el.style.visibility = on ? "" : "hidden";
};

/** What this screen remembers of a talk when it is over: where the number, the paper and the hook had got to. */
const FRESH = { seconds: 0, length: 0, end: 0, from: -1, hook: -HOOK.way as number, struck: false, seen: false };

export function Tv({ view, table }: TvProps<View>) {
  return view.phase === "over" ? <Evening view={view} table={table} /> : <Stage view={view} table={table} />;
}

function Stage({ view, table }: TvProps<View>) {
  const { phase, talker, subject, result, turn, hook } = view;
  const { calm } = table;
  const speaking = phase === "talk";
  const revealing = phase === "reveal" && result !== null;
  const silent = result?.end === "silent";
  const { rows, row, spot } = useSeats(table, phase === "break" ? null : talker);
  const crowd = isCrowd(row.length);
  const avatar = table.who(talker).avatar;
  const spoken = useSpoken(table, view);
  const was = useRef({ ...FRESH, turn, ms: 0 });

  /* ---- the reveal, one moment at a time ---- */
  const times = useMemo(() => (result ? revealTimes(result) : null), [result]);
  // Nobody who said nothing gets any flags.
  const flags = useMemo(() => (result && result.end !== "silent" ? plant(result.bets) : []), [result]);
  const F = flags.length;
  const acts = useMemo(() => (result ? script(result) : []), [result]);
  const moments = useMemo(() => (phase === "break" ? [BREAK.board, BREAK.line] : acts.map((a) => a.at)), [acts, phase]);
  const beat = useBeats(
    table,
    moments,
    (i) => {
      if (!revealing) return i === 0 && fx.thud(0.35, 0.3);
      const mine = was.current.turn === turn && was.current.seen;
      const { what } = acts[i];
      play(what, result, { n: acts.slice(0, i).filter((a) => a.what === what).length, ran: mine ? was.current.seconds - result.seconds : 0, escaped: mine && was.current.struck && result.end === "lift" });
    },
    `${turn}:${phase}`,
  );
  /** How many moments of this kind there have been. */
  const had = (what: Moment) => (revealing ? acts.slice(0, beat).filter((a) => a.what === what).length : 0);
  const torn = had("tear") > 0;
  const landed = had("flag");
  const judged = had("verdict") > 0;
  const paid = had("points") > 0;
  const missed = result?.bets.filter((b) => b.how === "miss").length ?? 0;
  const allPaid = had("time") > 0 && had("miss") === missed;
  /** One flag is still missing, and by now everybody knows whose. */
  const awaited = revealing && F > 1 && landed === F - 1 ? flags[F - 1].id : null;

  /* ---- sound: a small band, and nothing at all while somebody talks ---- */
  const hush = useHush(phase === "bet" ? turn : null);
  useMusic(table, phase === "stage" || speaking || hush || (revealing && !paid) ? null : "walk", phase === "bet" ? "tense" : "easy");
  useAnswerPops(phase === "pick" || phase === "bet" ? view.in.length : 0);

  /* ---- the running clock ---- */
  const cap = hook ?? 60;
  const seconds = useWhen(() => {
    const old = was.current;
    if (speaking) return (old.seconds = Math.min(cap, Math.floor(spoken())));
    if (!result || !times) return 0;
    // It may have run on for a second or two before the news of the thumb came. Then it goes back like a tape measure.
    const ran = old.turn === turn && old.seen ? Math.max(0, old.seconds - result.seconds) : 0;
    return result.seconds + Math.ceil(ran * (1 - ramp(spoken(), times.stop, calm ? times.stop : times.tear)));
  }, result?.seconds ?? 0);
  /** A ten is printed once the paper is that long, and the roll no longer on top of it. */
  const tens = useWhen(() => Math.floor(was.current.end / PAPER.second / 10 - (times && spoken() >= times.tear ? -0.001 : 0.07)) * 10, 0);
  const lost = speaking && view.line !== "";
  const hands = useWhen(() => (speaking && !calm ? Math.floor(spoken() / 2.7) % 4 : 0), 0);
  const glancing = useWhen(() => {
    if (!speaking || hook === null) return false;
    const t = spoken() - (hook - HOOK_LEAD);
    return t > GLANCE.from && t < GLANCE.to;
  }, false);
  /** Who on the sofa is looking at the hook: one after the other, later on all of them. -1 is nobody, 99 everybody, -2 everybody at the ceiling. */
  const seen = useWhen(() => {
    if (!speaking || hook === null) return -1;
    const t = spoken() - (hook - HOOK_LEAD);
    if (t >= HOOK_LEAD) return 99;
    if (t > GLANCE.from - 0.1 && t < GLANCE.to + 0.3) return -2;
    if (t > 11.6 && t < 12.6) return 99;
    const n = Math.floor((t - 1.1) / 0.5);
    return n >= 0 && n < row.length ? n : -1;
  }, -1);
  /** After the hook: dragged off, nowhere to be seen, and back on foot. */
  const pulled = useWhen(() => (revealing && result.end === "hook" ? (spoken() < HOOKED.gone ? "off" : spoken() < HOOKED.back ? "gone" : "back") : null), null);
  /** After a thumb that went up just in time: whether the hook has left. */
  const escaped = useWhen(() => (revealing && result.end === "lift" && was.current.struck ? (spoken() < 0.8 ? "just" : "safe") : null), null);
  /** The talker is up and no thumb is down. Whoever has tapped already gets a line of their own. */
  const idle = useWhen(() => phase === "stage" && view.taps === 0 && (view.locked || spoken() > IDLE_FROM), false);
  /** The number stays hot until the first flag gives them something else to think about. */
  const hooked = revealing && result.end === "hook" && landed === 0 && !judged;
  const hot = hooked || (speaking && hook !== null && seconds >= hook - 5);

  /* ---- movement ---- */
  const windowEl = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const roll = useRef<HTMLDivElement>(null);
  const spin = useRef<SVGGElement>(null);
  const tornEl = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const litter = useRef<HTMLDivElement>(null);
  const sneaking = useRef<HTMLDivElement>(null);
  const behind = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const glass = useRef<HTMLDivElement>(null);
  const scissors = useRef<HTMLDivElement>(null);
  const blade = useRef<SVGGElement>(null);
  const flagEls = useRef<Els<number>>({});
  const coinEls = useRef<Els<number>>({});
  const on = phase === "stage" || speaking || revealing;
  const feet = spot[talker].y;

  const draw = useCallback(
    (t: number) => {
      const old = was.current;
      const ms = performance.now();
      const dt = Math.min(0.1, (ms - old.ms) / 1000);
      old.ms = ms;
      if (old.turn !== turn || (!speaking && !times)) Object.assign(old, FRESH, { turn });

      /* The paper, which is as long as the talk. */
      let away = 0;
      if (speaking) {
        old.seen = true;
        const goal = Math.min(cap, spoken()) * PAPER.second;
        // News of the thumb takes half a second to get here. Then the paper hurries after it.
        old.end = old.length = calm ? goal : goal - (goal - old.length) * Math.exp(-dt * 11);
      } else if (result && times) {
        const goal = result.seconds * PAPER.second;
        // A TV that was switched on just now has nothing to spring back from.
        if (old.from < 0) old.from = old.seen ? old.length : goal;
        old.end = lerp(old.from, goal, easeOut(ramp(t, times.stop, calm ? times.stop : times.tear)));
        away = calm ? (t >= times.tear ? 2000 : 0) : ramp(t, times.tear + 0.06, times.tear + 1) ** 2 * 1250;
      }
      const { end } = old;
      if (windowEl.current) windowEl.current.style.transform = `translateX(${rem(end - LONG)})`;
      if (strip.current) strip.current.style.transform = `translateX(${rem(LONG - end)})`;
      show(windowEl.current, end > 0.5);
      if (roll.current) roll.current.style.transform = place(PAPER.from + end + away, PAPER.y + PAPER.h + 5);
      if (spin.current) spin.current.style.transform = `rotate(${calm ? 0 : (end + away) * 3.6}deg)`;
      show(roll.current, result?.end !== "silent");
      show(tornEl.current, !!times && result?.end !== "silent" && t >= times.tear);
      if (tornEl.current) tornEl.current.style.transform = place(PAPER.from + end, PAPER.y);
      if (litter.current) litter.current.style.opacity = times ? `${1 - ramp(t, times.end - 0.4, times.end - 0.1)}` : "1";
      if (tip.current && times) tip.current.style.transform = `translateY(${rem(-TIP * (0.45 * easeOut(ramp(t, times.stop, times.stop + 0.16)) + 0.55 * easeOut(ramp(t, times.tear, times.tear + 0.16))))})`;

      /* The hook, and whoever it has. */
      let x = -HOOK.way as number;
      let y = 0;
      let see = 1;
      let grip = false;
      let walks = false;
      let me = "";
      let cut = "";
      let there = 1;
      let rock = 0;
      if (speaking && hook !== null) {
        const s = spoken();
        grip = old.struck = s >= hook;
        if (grip) {
          x = calm ? 0 : -16 * Math.exp(-7 * (s - hook)) * Math.cos(24 * (s - hook));
          if (calm) see = ramp(s, hook, hook + 0.3);
        } else if (calm) ({ x, see } = creepCalm(s, hook));
        else x = (creep(s, hook) - 1) * HOOK.way;
        old.hook = x;
      } else if (result && times) {
        if (result.end === "hook") {
          const off = takenOff(t);
          if (calm) {
            x = 0;
            see = 1 - ramp(t, HOOKED.pull, HOOKED.pull + 0.4);
            grip = see > 0;
            there = t < HOOKED.back ? see : ramp(t, HOOKED.back, HOOKED.back + 0.4);
          } else {
            ({ x, y, walks } = off);
            grip = off.held;
            // Held by the neck they swing around the neck. On foot they waddle.
            const neck = rem(grip ? feet - HOOK.y - 18 : 0);
            me = `translate(${rem(x)}, ${rem(y)}) translateY(calc(${neck} * -1)) rotate(${off.turn}deg) translateY(${neck})`;
            const k = ramp(t, HOOKED.gone - 0.4, HOOKED.back - 0.1);
            rock = 6 * (1 - k) * Math.sin(k * Math.PI * 6);
          }
        } else if (old.struck) {
          // The thumb went up in time after all: it closes on air, because somebody has just ducked.
          const duck = calm ? 0 : easeOut(ramp(t, 0.02, 0.16)) - easeInOut(ramp(t, 1, 1.25));
          const down = 100 * duck;
          me = `translateY(${rem(down)})`;
          if (duck > 0) {
            // Nothing of them comes out beside the lectern or under it.
            const [edge, floor, half] = [LECTERN.top + 6 - feet - down, LECTERN.foot - feet - down, LECTERN.half - 22].map(rem);
            cut = `polygon(-30rem -30rem, 30rem -30rem, 30rem ${edge}, ${half} ${edge}, ${half} ${floor}, -${half} ${floor}, -${half} ${edge}, -30rem ${edge})`;
          }
          const leaves = ramp(t, times.stop + 0.12, times.stop + 0.5) ** 1.6;
          grip = leaves < 1;
          x = calm ? 0 : -24 * ramp(t, times.stop - 0.06, times.stop) - 540 * leaves;
          if (calm) see = 1 - leaves;
        } else {
          x = calm ? old.hook : lerp(old.hook, -HOOK.way, easeInOut(ramp(t, times.stop, times.stop + 0.8)));
          if (calm) see = 1 - ramp(t, times.stop, times.stop + 0.4);
        }
      }
      for (const el of [sneaking.current, behind.current, front.current]) {
        if (!el) continue;
        el.style.transform = place(LECTERN.x + x, HOOK.y + y);
        el.style.opacity = `${see}`;
      }
      show(sneaking.current, !grip && result?.end !== "hook" && x > -HOOK.way + 1);
      show(behind.current, grip);
      show(front.current, grip);
      if (body.current) {
        body.current.style.transform = me;
        body.current.style.clipPath = cut;
        body.current.style.opacity = `${there}`;
        body.current.toggleAttribute("data-walks", walks);
      }
      if (glass.current) glass.current.style.transform = place(GLASS.x, GLASS.y, `rotate(${rock}deg)`);

      if (!result || !times) return;

      /* Scissors, when somebody else has ended it. */
      if (scissors.current) {
        const down = easeOut(ramp(t, 0.1, times.tear - 0.1)) - easeInOut(ramp(t, times.tear + 0.45, times.tear + 0.85));
        scissors.current.style.transform = place(PAPER.from + result.seconds * PAPER.second, PAPER.y + PAPER.h / 2 - (1 - down) * 560);
        const snip = calm ? 3 : 15 * (1 - ramp(t, times.tear - 0.05, times.tear + 0.05)) + 3;
        if (blade.current) blade.current.style.transform = `rotate(${snip}deg)`;
        scissors.current.style.setProperty("--snip", `${-snip}deg`);
      }

      /* The flags come down one by one. Later the wrong ones go to whoever they were wrong about. */
      let flown = 0;
      flags.forEach((f, i) => {
        const el = flagEls.current[i];
        if (!el) return;
        const lands = times.flags[i];
        const since = t - lands;
        const fall = calm ? 1 : ramp(t, lands - 0.17, lands);
        let x = f.x;
        let y = PAPER.y + 20 - (1 - fall * fall) * 520;
        let turned = f.lean + (since > 0 && !calm ? 11 * Math.exp(-5 * since) * Math.sin(25 * since) : 0);
        let size = 1;
        let see = 1;
        if (f.how === "void") turned -= f.way * 81 * (calm ? (since > 0.3 ? 1 : 0) : bounce(ramp(t, times.verdict, times.verdict + 0.6)));
        if (f.how === "miss") {
          const arrives = times.misses[flown++];
          const k = ramp(t, arrives - 0.45, arrives);
          if (calm) see = 1 - k;
          else if (k > 0) {
            x = lerp(f.x, LECTERN.x, easeInOut(k));
            y = lerp(y, 350, easeInOut(k)) - Math.sin(k * Math.PI) * 120;
            turned = -200 * k;
            size = 1 - 0.6 * k;
            see = k < 1 ? 1 : 0;
          }
        }
        show(el, (calm ? since >= 0 : t > lands - 0.17) && see > 0);
        el.style.opacity = `${see}`;
        el.style.transform = place(x, y, `rotate(${turned}deg) scale(${size})`);
      });

      /* A coin for every ten seconds. If the hook came, they leave the same way. */
      for (let i = 0; i < 6; i++) {
        const el = coinEls.current[i];
        if (!el || times.points === null) continue;
        const from = at(10 * (i + 1));
        const starts = times.points + i * 0.05;
        const k = ramp(t, starts, starts + (result.end === "hook" ? 1.15 : 0.5));
        show(el, k > 0 && k < 1 && !calm);
        if (result.end === "hook") el.style.transform = place(lerp(from, -60, k * k), PAPER.y + 24 - Math.abs(Math.sin(k * 9)) * 26 * (1 - k), `rotate(${-900 * k * k}deg)`);
        else el.style.transform = place(lerp(from, LECTERN.x, easeInOut(k)), lerp(PAPER.y + 10, 352, k) - Math.sin(k * Math.PI) * 130);
      }
    },
    [turn, speaking, cap, hook, spoken, calm, result, times, flags, feet],
  );
  useFrames(table, draw, on);

  // Skip can come at any moment. Nobody sits on the sofa at the angle at which the hook had them, and no hook waits for the next one.
  useLayoutEffect(() => {
    const me = body.current;
    const water = glass.current;
    const crooks = [sneaking.current, behind.current, front.current];
    return () => {
      for (const el of crooks) show(el, false);
      me?.removeAttribute("style");
      me?.removeAttribute("data-walks");
      if (water) water.style.transform = place(GLASS.x, GLASS.y);
    };
  }, [turn, talker, on]);

  /* ---- how everybody takes it ---- */
  const couchPose = (id: PlayerId, i: number): Pose => {
    const a = table.who(id).avatar;
    const has = view.in.includes(id);
    const free = view.excused.includes(id);
    if (table.who(id).gone) return { mood: "asleep" };
    if (phase === "pick") return has || view.locked ? (free ? { mood: "happy", prop: "cushion", feetUp: true, ...onLap(a) } : { mood: "sly", gaze: AT_TALKER, ...onLap(a) }) : { mood: "idle", gaze: [0, 6], prop: "phone", feetUp: free, ...onPhone(a) };
    if (phase === "bet") {
      if (has || view.locked) return { mood: subject?.about === id ? "shock" : "deadpan", gaze: AT_TALKER, ...folded(a) };
      return { mood: subject?.about === id ? "shock" : "idle", gaze: [0, 6], prop: "phone", ...onPhone(a) };
    }
    if (phase === "stage") return { mood: "happy", gaze: AT_TALKER, move: "lean", ...onLap(a) };
    if (speaking) {
      const arms = view.stopped?.who.includes(id) ? folded(a) : onLap(a);
      if (seen === 99 || seen === i) return { mood: "shock", gaze: [-5, 2], ...arms };
      if (seen === -2) return { mood: "deadpan", gaze: [4, -6], ...arms };
      return { mood: "deadpan", gaze: AT_TALKER, ...arms };
    }
    if (revealing) {
      const n = flags.findIndex((f) => f.id === id);
      const mine = flags[n];
      // Shocked until they come back in on foot. Then somebody is allowed to laugh.
      if (hooked) return { mood: pulled === "back" ? "happy" : "shock", gaze: [-5, 0], ...onLap(a) };
      if (silent) return { mood: "deadpan", gaze: AT_TALKER, ...onLap(a) };
      // Nobody has to say whose flag is missing.
      const gaze = awaited && awaited !== id ? ([spot[awaited].x > spot[id].x ? 5 : -5, 0] as const) : undefined;
      if (escaped && (!mine || landed <= n) && !awaited) return { mood: escaped === "just" ? "shock" : "happy", gaze: AT_TALKER, ...onLap(a) };
      if (!mine) return { mood: "idle", gaze, ...onLap(a) };
      if (landed <= n) return { mood: "deadpan", gaze: awaited === id ? [0, 0] : [-3, 5], ...onLap(a) };
      if (judged && result.best.includes(id)) return mine.how === "miss" ? { mood: "sly", l: "hang", r: "up" } : { mood: "win", l: "up", r: "up", move: calm ? undefined : "hop" };
      if (mine.how === "close") return { mood: "win", gaze, ...onLap(a) };
      if (mine.how === "near") return { mood: "happy", gaze, ...onLap(a) };
      return mine.how === "miss" ? { mood: "sad", gaze, ...onLap(a) } : { mood: "deadpan", gaze, ...folded(a) };
    }
    // Between the rounds.
    if (free) return { mood: "happy", prop: "cushion", feetUp: true, ...onLap(a) };
    return { mood: view.encore.includes(id) ? "happy" : "idle", ...onLap(a) };
  };

  const everybody = row.filter((id) => !table.who(id).gone).every((id) => view.in.includes(id));
  const talkerPose = (): Pose => {
    const hold = holding(avatar);
    const face = memberOf(avatar).face;
    if (phase === "pick") return view.locked || (everybody && view.in.length > 0) ? { mood: "shock", gaze: AT_COUCH, ...hold } : { mood: "idle", gaze: AT_COUCH, ...hold };
    if (phase === "bet") return { mood: "think", l: hold.l, r: { x: face.x + 14, y: face.y + 42 * face.s, bend: 26 } };
    if (phase === "stage") return { mood: "idle", gaze: AT_COUCH, ...hold };
    if (speaking) return { mood: lost ? "think" : "happy", gaze: glancing ? [-5, 0] : AT_COUCH, talking: !lost && !table.paused, move: calm ? undefined : "nod", ...gesture(avatar, hands) };
    if (!revealing) return { mood: "idle" };
    if (hooked) return pulled === "gone" || pulled === "back" ? { mood: "deadpan", gaze: AT_COUCH, l: "hang", r: "hang" } : { mood: "shock", l: "up", r: "up" };
    if (silent) return { mood: "sad", l: "hang", r: "hang" };
    if (paid) return allPaid && (result.points[talker] ?? 0) > 0 ? { mood: "happy", gaze: AT_COUCH, ...hold } : { mood: result.end === "hook" || (allPaid && F > 0) ? "sad" : "idle", gaze: result.end === "hook" ? [-5, 4] : AT_COUCH, ...hold };
    if (awaited) return { mood: "sly", gaze: AT_COUCH, move: "lean", ...hold };
    if (landed > 0 && !judged) {
      const f = flags[landed - 1];
      return { mood: f.how === "miss" ? "shock" : f.how === "void" ? "deadpan" : "happy", gaze: AT_COUCH, ...hold };
    }
    if (escaped === "just") return { mood: "shock", gaze: AT_COUCH, l: "hang", r: "hang" };
    if (result.end === "lift" && !judged) return { mood: "win", l: hold.l, r: torn ? "up" : hold.r };
    return { mood: result.end === "lift" ? "happy" : "deadpan", gaze: AT_COUCH, ...hold };
  };

  const line = idle ? idleLine(table.seats, talker) : view.line;
  const earned = result ? (had("time") ? result.time : 0) + (missed ? (result.fooled * had("miss")) / missed : 0) : 0;
  const snipped = revealing && (result.end === "couch" || result.end === "line" || result.end === "skip");
  const best = result && judged && result.best.length ? flags.find((f) => f.id === result.best[0]) : undefined;
  const coins = result ? Math.min(6, Math.floor(result.seconds / 10)) : 0;
  const here = row.filter((id) => !table.who(id).gone);
  const cougher = silent && had("ahem") && !judged ? here[Math.floor(here.length / 2)] : undefined;
  const finished = speaking ? (view.stopped?.who.filter((id) => spot[id]) ?? []) : [];

  return (
    <div className="party-scene" data-testid="stage" data-phase={phase}>
      <div className="goon-house">
        <div className="goon-stage party-scene">
          {rows.map((r, i) => (
            <svg key={rows.length > 1 && i === 0 ? "back" : "front"} className="party-paint" style={{ zIndex: 10 + i * 2 }} viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
              <Sofa {...r} />
            </svg>
          ))}

          <div ref={sneaking} className="party-at" style={{ zIndex: 15, visibility: "hidden" }}>
            <Carried>
              <Crook part="sneaking" />
            </Carried>
          </div>
          <div ref={behind} className="party-at" style={{ zIndex: 15, visibility: "hidden" }}>
            <Carried>
              <Crook part="behind" reach={girth(avatar)} />
            </Carried>
          </div>

          {table.seats.map((s) => {
            const up = s.id === talker && phase !== "break";
            const p = spot[s.id];
            const enter = up && turn === 0 && phase === "pick" ? 1.75 : undefined;
            return (
              <div key={s.id}>
                <Person seat={s} table={table} spot={p} z={p.z} up={up} pose={up ? talkerPose() : couchPose(s.id, row.indexOf(s.id))} enter={enter} gag={up ? body : undefined} />
                {/* In a crowd they would only hide the faces. The hub has everybody's name right underneath. */}
                <Tag table={table} id={s.id} spot={p} up={up} enter={enter} hide={phase === "break" || (crowd && !up)} />
              </div>
            );
          })}

          <div ref={front} className="party-at" style={{ zIndex: 22, visibility: "hidden" }}>
            <Carried>
              <Crook part="front" reach={girth(avatar)} />
            </Carried>
          </div>

          <svg className="party-paint" style={{ zIndex: 30 }} viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
            <Lectern x2={view.last && phase !== "break"} slot={phase === "stage" || silent} />
            {(speaking || (revealing && !silent)) && <Slide />}
          </svg>
          {(phase === "stage" || silent) && <Tip key={`tip${turn}`} paper={tip} />}
          <div ref={glass} className="party-at" style={{ zIndex: 32, transform: place(GLASS.x, GLASS.y) }}>
            <Carried>
              <Glass />
            </Carried>
          </div>

          {/* Along the front of the stage */}
          {(speaking || revealing) && (
            <div ref={litter} style={{ position: "absolute", inset: 0, zIndex: 40 }}>
              {best && best.how !== "miss" && <Window seconds={result!.seconds} />}
              <div ref={windowEl} className="goon-window" style={{ left: rem(PAPER.from), top: rem(PAPER.y), width: rem(LONG), height: rem(PAPER.h), transform: `translateX(${rem(-LONG)})` }}>
                <div ref={strip}>
                  <Strip tens={tens} />
                </div>
              </div>
              <div ref={tornEl} className="party-at" style={{ visibility: "hidden" }}>
                <Torn />
              </div>
              <div ref={roll} className="party-at">
                <Roll spin={spin} />
              </div>
              {flags.map((f, i) => (
                <div key={f.id} ref={(el) => void (flagEls.current[i] = el)} className="party-at" style={{ visibility: "hidden", zIndex: 5 + f.level }}>
                  <Flag flag={f} avatar={table.who(f.id).avatar} size={flagSize(F)} small={isCrowd(F)} />
                </div>
              ))}
              {revealing &&
                Array.from({ length: coins }, (_, i) => (
                  <div key={i} ref={(el) => void (coinEls.current[i] = el)} className="party-at" style={{ visibility: "hidden", zIndex: 20 }}>
                    <Coin />
                  </div>
                ))}
            </div>
          )}
          {snipped && !calm && (
            <div ref={scissors} className="party-at" style={{ zIndex: 45 }}>
              <Scissors blade={blade} />
            </div>
          )}
          {phase === "stage" && view.taps > 0 && (
            <At key={`scrap${view.taps}`} x={LECTERN.x + 70} y={430} z={45}>
              <div className="goon-scrap goon-paper" style={{ width: "1.9rem", height: "1.5rem", borderWidth: "0.2rem" }} />
            </At>
          )}

          {/* Everything that hangs */}
          <Sign down={phase === "stage" || speaking} later={view.later} />
          {subject && phase !== "reveal" && <Subject key={`card${turn}`} view={view} table={table} down={phase === "bet"} />}
          {(speaking || revealing) && !lost && !silent && (
            <p className="goon-seconds" data-testid="seconds" data-hot={hot ? "" : undefined} style={{ zIndex: 6 }}>
              <span key={torn ? "true" : "running"} className={cx("inline-block", torn && result?.end !== "hook" && "goon-true")}>
                {seconds}
              </span>
            </p>
          )}
          {phase === "break" && <Standings view={view} table={table} down={beat > 0} />}
        </div>
      </div>

      {/* The one line of text */}
      {(phase === "pick" || phase === "bet") && line && (
        <At x={phase === "bet" ? CARD.x : SCENE.w / 2} y={LINE} from="top" z={60}>
          <One key={line} text={line} width={phase === "bet" ? 54 : 70} late={!view.locked} />
        </At>
      )}
      {phase === "stage" && (
        <At x={300} y={LINE} from="top" z={60}>
          <div className="w-[34rem] text-center">
            <Line key={line} size={fit(ems(line), 31, 2, 2.2, 1.7)} className="animate-fade goon-next">
              {line}
            </Line>
          </div>
        </At>
      )}
      {lost && (
        <At x={434} y={56} from="top" z={60}>
          <div className="w-[19rem] text-center">
            <Line size={2}>{line}</Line>
          </div>
        </At>
      )}
      {judged && line && (
        <At x={SCENE.w / 2} y={LINE} from="top" z={60}>
          <One text={line} width={70} />
        </At>
      )}
      {phase === "break" && beat > 1 && line && (
        <At x={(SOFA.from + SOFA.to) / 2} y={LINE + 26} from="top" z={60}>
          <div className="w-[38rem] text-center">
            <Line size={fit(ems(line), 35, 2, 2.2, 1.7)} className="animate-fade">
              {line}
            </Line>
          </div>
        </At>
      )}

      {/* What people say, and what they get */}
      {phase === "stage" && view.taps === 0 && (
        <Beside key={`beside${turn}`} avatar={avatar} className="goon-ahem">
          Ahem.
        </Beside>
      )}
      {cougher && (
        <At x={spot[cougher].x} y={over(spot[cougher], table.who(cougher).avatar) - 12} z={50}>
          <Say size={1.6}>Ahem.</Say>
        </At>
      )}
      {!crowd &&
        finished.map((id) => (
          <At key={id} x={spot[id].x} y={over(spot[id], table.who(id).avatar) - 10} z={50}>
            <Say size={1.4}>Finished?</Say>
          </At>
        ))}
      {/* Five of those would hide the back row, so there it is a line under the clock. */}
      {crowd && finished.length > 0 && (
        <At x={460} y={272} z={50}>
          <p className="goon-count">
            {Math.min(finished.length, view.stopped!.need)} of {view.stopped!.need} say it&apos;s over
          </p>
        </At>
      )}
      {paid &&
        row
          .filter((id) => result!.points[id] !== undefined && (!crowd || result!.points[id] > 0))
          .map((id) => {
            const p = spot[id];
            // The front row wears its points, or they would seem to belong to somebody in the back.
            const y = crowd && p.row > 0 ? p.y + 4 : over(p, table.who(id).avatar) - (result!.best.includes(id) ? 26 : 8);
            return (
              <At key={id} x={p.x} y={y} z={55}>
                <Gain n={result!.points[id]} size={result!.points[id] > 0 ? (crowd ? 2.3 : 3) : 1.8} />
              </At>
            );
          })}
      {had("time") > 0 && (earned > 0 || (allPaid && !crowd)) && (
        <At x={LECTERN.x} y={Math.max(UNDER, over(spot[talker], avatar) - 14)} z={55}>
          <Tally n={earned} calm={calm} />
        </At>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

/** An SVG that hangs on a moving point, in scene units. */
function Carried({ children }: { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 16 16" style={{ position: "absolute", width: "1rem", height: "1rem", overflow: "visible" }} aria-hidden>
      {children}
    </svg>
  );
}

/** A line that stays on one line. `late`: once whatever comes down has gone past. */
function One({ text, width, late }: { text: string; width: number; late?: boolean }) {
  return (
    <div className="whitespace-nowrap">
      <Line size={fit(ems(text) + 1.6, width, 1, 2.2, 1.45)} className={cx("animate-fade", late && "goon-next")}>
        {text}
      </Line>
    </div>
  );
}

/** The talker's points: one number, and it goes up with everything that arrives. */
function Tally({ n, calm }: { n: number; calm: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  const last = useRef(n);
  useEffect(() => {
    if (n > last.current && !calm) el.current?.animate([{ transform: "scale(1.3)" }, { transform: "scale(1)" }], { duration: 220, easing: "ease-out" });
    last.current = n;
  }, [n, calm]);
  return (
    <div ref={el} className="origin-bottom">
      <Gain n={n} size={n > 0 ? 3.4 : 1.8} />
    </div>
  );
}

/** What the couch has done to the talker, in large letters, and who is to blame. */
function Subject({ view, table, down }: { view: View; table: TableView; down: boolean }) {
  const { text, by } = view.subject!;
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setSeen(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const wide = ems(text);
  const width = Math.min(CARD.most, Math.max(CARD.least, wide * 2.9 + 4.2));
  const most = isCrowd(table.seats.length - 1) ? 2.4 : 2.7;
  return (
    <Hung down={down && seen} z={9} x={CARD.x - width * 8} width={width * 16} className="goon-paper goon-card" style={{ fontSize: `${wide * most * 1.04 < width - 4 ? most : fit(wide, width - 4, 2, most, 2)}rem` }}>
      {text}
      {by.length > 0 && (
        <span className="goon-blame" style={{ left: rem(CARD.blame - CARD.x + width * 8) }}>
          <span className="flex">
            {by.slice(0, 3).map((id, i) => (
              <Avatar key={id} index={table.who(id).avatar} mood="sly" className={i ? "-ml-2" : undefined} style={{ fontSize: "1.3rem" }} />
            ))}
          </span>
          {by.length === 1 ? `Blame ${table.who(by[0]).name}.` : "Blame them."}
        </span>
      )}
    </Hung>
  );
}

/** What would have been a good bet, on either side of the end, and what a very good one. */
function Window({ seconds }: { seconds: number }) {
  return (
    <>
      {[NEAR, CLOSE].map((n) => {
        const from = at(Math.max(0, seconds - n));
        return <div key={n} className={cx("goon-lit", n === CLOSE && "goon-lit-close")} style={{ left: rem(from), width: rem(at(seconds + n) - from), top: rem(PAPER.y - 12), height: rem(PAPER.h + 24) }} />;
      })}
    </>
  );
}

/** Between the rounds: a list, on paper like everything here. */
function Standings({ view, table, down }: { view: View; table: TableView; down: boolean }) {
  const list = ranked(table, view.scores);
  const size = list.length <= 4 ? 1.9 : list.length === 5 ? 1.75 : 1.5;
  return (
    <Hung down={down} z={35} x={36} width={500} className="goon-paper goon-list" style={{ fontSize: `${size}rem` }}>
      <ol>
        {list.map((s) => (
          <li key={s.id}>
            <span className="w-[1.3em]">{s.place}</span>
            <Avatar index={s.avatar} mood={s.place === 1 && s.points > 0 ? "happy" : "idle"} style={{ fontSize: "0.95em" }} />
            <span className="flex-1 truncate text-left" style={{ fontSize: `${Math.min(1, 9.4 / ems(s.name))}em` }}>
              {s.name}
            </span>
            <span className="tabular text-[1.15em]">{s.points}</span>
          </li>
        ))}
      </ol>
    </Hung>
  );
}

/* ------------------------------------------------------------------ */
/* Sound                                                               */
/* ------------------------------------------------------------------ */

/** A pop for everybody who has answered. */
function useAnswerPops(n: number): void {
  const last = useRef(n);
  useEffect(() => {
    if (n > last.current) fx.pop(0, 0.22);
    last.current = n;
  }, [n]);
}

/** The subject lands with a thud, and for a moment the band is as surprised as the talker. */
function useHush(key: number | null): boolean {
  const [over, setOver] = useState<number | null>(null);
  useEffect(() => {
    if (key === null) return;
    const land = setTimeout(() => fx.thud(0, 0.55), 380);
    const back = setTimeout(() => setOver(key), 1000);
    return () => {
      clearTimeout(land);
      clearTimeout(back);
    };
  }, [key]);
  return key !== null && over !== key;
}
