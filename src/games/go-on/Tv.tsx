"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PlayerId, TableView, TvProps } from "@/hub/contract";
import { Avatar, cx, ems, memberOf } from "@/hub/kit";
import { At, bounce, CountUp, easeInOut, easeOut, fx, Gain, hiss, lerp, Line, marimba, NameTag, place, ramp, ranked, Say, SCENE, tuba, useBeats, useFrames, useMusic } from "@/party";
import { BREAK, HOOK_LEAD, revealTimes, type Outcome } from "./engine";
import { Evening } from "./Evening";
import "./go-on.css";
import { useSpoken, useWhen } from "./live";
import { AT_COUCH, AT_TALKER, folded, gesture, holding, onLap, onPhone, Person, type Pose } from "./people";
import type { View } from "./rules";
import { at, CARD, couch, creep, fit, flagSize, GLANCE, HOOK_WAY, isCrowd, LECTERN, LINE, over, PAPER, plant, SOFA, speaker, type Spot } from "./stage";
import { Coin, Crook, Flag, Hung, Lectern, Roll, Scissors, Sign, Slot, Sofa, Strip, Torn } from "./world";

const LONG = 60 * PAPER.second;
const rem = (units: number) => `${units / 16}rem`;

/* ------------------------------------------------------------------ */
/* What is on the stage                                                */
/* ------------------------------------------------------------------ */

/** Who sits where, and how high up. */
function useSeats(table: TableView, up: PlayerId | null) {
  const ids = table.seats.map((s) => `${s.id}:${s.avatar}`).join(" ");
  return useMemo(() => {
    const seats = ids.split(" ").map((s) => ({ id: s.split(":")[0], avatar: Number(s.split(":")[1]) }));
    const row = seats.filter((s) => s.id !== up);
    const sofa = couch(row.length);
    const spot: Record<PlayerId, Spot & { z: number; room: number }> = {};
    row.forEach((s, i) => (spot[s.id] = { ...sofa.spots[i], z: 11 + sofa.spots[i].row * 2 }));
    const talker = seats.find((s) => s.id === up);
    if (talker) spot[talker.id] = { ...speaker(talker.avatar), z: 20, room: 118 };
    return { rows: sofa.rows, row: row.map((s) => s.id), spot };
  }, [ids, up]);
}

/** Paper, coins and people that are pushed around frame by frame. */
type Els<K extends string | number> = Record<K, HTMLElement | null>;
const show = (el: HTMLElement | null | undefined, on: boolean) => {
  if (el) el.style.visibility = on ? "" : "hidden";
};

export function Tv({ view, table }: TvProps<View>) {
  return view.phase === "over" ? <Evening view={view} table={table} /> : <Stage view={view} table={table} />;
}

function Stage({ view, table }: TvProps<View>) {
  const { phase, talker, subject, result, turn, hook } = view;
  const { calm } = table;
  const speaking = phase === "talk";
  const revealing = phase === "reveal" && result !== null;
  const { rows, row, spot } = useSeats(table, phase === "break" ? null : talker);
  const crowd = isCrowd(row.length);
  const avatar = table.who(talker).avatar;
  const spoken = useSpoken(table, view);

  /* ---- the reveal, one moment at a time ---- */
  const times = useMemo(() => (result ? revealTimes(result) : null), [result]);
  // Nobody who said nothing gets any flags.
  const flags = useMemo(() => (result && result.end !== "silent" ? plant(result.bets) : []), [result]);
  const F = flags.length;
  const moments = useMemo(() => {
    if (phase === "break") return [BREAK.board, BREAK.line];
    if (!times) return [];
    const { points } = times;
    return [times.stop, ...times.flags, times.verdict, ...(points === null ? [] : [points, points + 0.55, points + 1.2])];
  }, [times, phase]);
  const beat = useBeats(table, moments, (i) => (revealing ? play(i, result, F) : i === 0 && fx.thud(0.35, 0.3)), `${turn}:${phase}`);
  const ended = revealing && beat > 0;
  const landed = revealing ? Math.max(0, Math.min(F, beat - 1)) : 0;
  const judged = revealing && beat > F + 1;
  const paid = revealing && beat > F + 2;
  const timePaid = revealing && beat > F + 3;
  const allPaid = revealing && beat > F + 4;

  /* ---- sound: a small band, and nothing at all while somebody talks ---- */
  const hush = useHush(phase === "bet" ? turn : null);
  useMusic(table, phase === "stage" || speaking || hush || (revealing && !paid) ? null : "walk", phase === "bet" ? "tense" : "easy");
  useAnswerPops(phase === "pick" || phase === "bet" ? view.in.length : 0);

  /* ---- the running clock ---- */
  const was = useRef<{ seconds: number; length: number; way: number; struck: boolean; from: number; turn: number; ms: number }>({ seconds: 0, length: 0, way: 0, struck: false, from: -1, turn: -1, ms: 0 });
  const cap = hook ?? 60;
  const seconds = useWhen(() => {
    if (speaking) return (was.current.seconds = Math.min(cap, Math.floor(spoken())));
    if (result) return spoken() < revealTimes(result).stop && was.current.turn === turn ? was.current.seconds : result.seconds;
    return 0;
  }, result?.seconds ?? 0);
  const hot = speaking && hook !== null && seconds >= hook - 5;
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

  /* ---- movement ---- */
  const windowEl = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const roll = useRef<HTMLDivElement>(null);
  const spin = useRef<SVGGElement>(null);
  const torn = useRef<HTMLDivElement>(null);
  const litter = useRef<HTMLDivElement>(null);
  const sneaking = useRef<HTMLDivElement>(null);
  const behind = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const scissors = useRef<HTMLDivElement>(null);
  const blade = useRef<SVGGElement>(null);
  const flagEls = useRef<Els<number>>({});
  const coinEls = useRef<Els<number>>({});
  const on = phase === "stage" || speaking || revealing;

  const draw = useCallback(
    (t: number) => {
      const old = was.current;
      const ms = performance.now();
      const dt = Math.min(0.1, (ms - old.ms) / 1000);
      old.ms = ms;

      /* The paper, which is as long as the talk. */
      if (!speaking && !times) Object.assign(old, { seconds: 0, length: 0, way: 0, struck: false, from: -1, turn });
      let end = 0;
      let away = 0;
      if (speaking) {
        old.turn = turn;
        const goal = Math.min(cap, spoken()) * PAPER.second;
        // News of the thumb takes half a second to get here. Then the paper hurries after it.
        old.length = calm ? goal : goal - (goal - old.length) * Math.exp(-dt * 11);
        end = old.length;
      } else if (result && times) {
        const goal = result.seconds * PAPER.second;
        if (old.from < 0) old.from = old.turn === turn ? old.length : goal;
        end = lerp(old.from, goal, easeOut(ramp(t, times.stop, times.stop + (result.end === "silent" ? 0.9 : 0.2))));
        away = calm ? (t >= times.stop ? 2000 : 0) : ramp(t, times.stop + 0.06, times.stop + 1) ** 2 * 1250;
      }
      const silent = result?.end === "silent";
      if (windowEl.current) windowEl.current.style.transform = `translateX(${rem(end - LONG)})`;
      if (strip.current) strip.current.style.transform = `translateX(${rem(LONG - end)})`;
      show(windowEl.current, end > 0.5);
      if (roll.current) roll.current.style.transform = place(PAPER.from + end + (silent ? 0 : away), PAPER.y + PAPER.h + 5);
      if (spin.current) spin.current.style.transform = `rotate(${calm ? 0 : (end + away) * 3.6}deg)`;
      show(roll.current, !(silent && end < 2));
      show(torn.current, !!times && !silent && t >= times.stop);
      if (torn.current) torn.current.style.transform = place(PAPER.from + end, PAPER.y);
      if (litter.current) litter.current.style.opacity = times ? `${1 - ramp(t, times.end - 0.4, times.end - 0.1)}` : "1";

      /* The hook, and whoever it has. */
      let grip = old.struck;
      let x = 0;
      let me = "";
      let cut = "";
      let solid = 1;
      if (speaking && hook !== null) {
        const s = spoken();
        old.way = creep(s, hook);
        grip = old.struck = s >= hook;
        x = (old.way - 1) * HOOK_WAY;
        if (calm) {
          x = 0;
          solid = Math.ceil(ramp(s, hook - HOOK_LEAD, hook - 1) * 4) / 4;
        } else if (grip) x = -16 * Math.exp(-7 * (s - hook)) * Math.cos(24 * (s - hook));
      } else if (result && times) {
        const { stop } = times;
        const gone = ramp(t, stop, stop + 0.4) ** 2.2;
        if (result.end === "hook") {
          grip = true;
          const tight = calm ? 0 : Math.sin(ramp(t, 0, stop) * Math.PI) * 14;
          const back = ramp(t, stop + 1.05, stop + 1.85);
          x = tight - gone * 560;
          if (calm) {
            x = 0;
            solid = 1 - ramp(t, stop, stop + 0.4);
          }
          if (body.current) body.current.style.opacity = calm ? `${t < stop + 0.6 ? solid : back}` : "1";
          me = calm ? "" : back > 0 ? `translate(${rem(-420 * (1 - back))}, ${rem(-Math.abs(Math.sin(back * Math.PI * 4)) * 12)}) rotate(${Math.sin(back * Math.PI * 4) * 6}deg)` : `translate(${rem(x)}, ${rem(-46 * Math.sin(ramp(gone, 0, 0.7) * Math.PI))}) rotate(${-62 * gone}deg)`;
          if (gone >= 1) grip = false;
        } else if (old.struck) {
          // The thumb went up in time after all: it closes on air, because somebody has just ducked.
          const duck = calm ? 0 : easeOut(ramp(t, 0.02, 0.16)) - easeInOut(ramp(t, stop + 0.75, stop + 1));
          me = `translateY(${rem(96 * duck)})`;
          // Nobody's legs come out under the lectern.
          if (duck > 0) cut = `inset(-30rem -30rem ${rem(spot[talker].y + 96 * duck - LECTERN.foot)} -30rem)`;
          x = -gone * 560;
          if (gone >= 1) grip = false;
          if (calm) solid = 1 - gone;
        } else {
          x = (lerp(old.way, 0, easeInOut(ramp(t, stop, stop + 0.8))) - 1) * HOOK_WAY;
          if (calm) solid = 0;
        }
      }
      const visible = old.way > 0.01 || grip;
      const nearly = visible && !old.struck && !(result?.end === "hook");
      for (const el of [sneaking.current, behind.current, front.current]) {
        if (!el) continue;
        el.style.transform = place(LECTERN.x + x, 300);
        el.style.opacity = `${solid}`;
      }
      show(sneaking.current, nearly);
      show(behind.current, grip);
      show(front.current, grip);
      if (body.current) {
        body.current.style.transform = me;
        body.current.style.clipPath = cut;
      }

      if (!result || !times) return;

      /* Scissors, when somebody else has ended it. */
      if (scissors.current) {
        const down = easeOut(ramp(t, 0, times.stop)) - easeInOut(ramp(t, times.stop + 0.45, times.stop + 0.85));
        scissors.current.style.transform = place(PAPER.from + result.seconds * PAPER.second, PAPER.y + PAPER.h / 2 - (1 - down) * 560);
        const snip = calm ? 3 : 15 * (1 - ramp(t, times.stop - 0.05, times.stop + 0.05)) + 3;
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
        let fx_ = f.x;
        let y = PAPER.y + 20 - (1 - fall * fall) * 520;
        let turned = f.lean + (since > 0 && !calm ? 11 * Math.exp(-5 * since) * Math.sin(25 * since) : 0);
        let size = 1;
        let see = 1;
        if (f.how === "void") turned -= f.way * 81 * (calm ? (since > 0.3 ? 1 : 0) : bounce(ramp(t, times.verdict, times.verdict + 0.6)));
        if (f.how === "miss" && result.fooled > 0 && times.points !== null) {
          const k = ramp(t, times.points + 0.55 + flown * 0.06, times.points + 1.1 + flown * 0.06);
          flown++;
          if (calm) see = 1 - k;
          else if (k > 0) {
            fx_ = lerp(f.x, LECTERN.x, easeInOut(k));
            y = lerp(y, 350, easeInOut(k)) - Math.sin(k * Math.PI) * 120;
            turned = -200 * k;
            size = 1 - 0.6 * k;
            see = k < 1 ? 1 : 0;
          }
        }
        show(el, (calm ? since >= 0 : t > lands - 0.17) && see > 0);
        el.style.opacity = `${see}`;
        el.style.transform = place(fx_, y, `rotate(${turned}deg) scale(${size})`);
      });

      /* A coin for every ten seconds. If the hook came, they leave the same way. */
      for (let i = 0; i < 6; i++) {
        const el = coinEls.current[i];
        if (!el || times.points === null) continue;
        const from = at(10 * (i + 1));
        const starts = times.points + i * 0.07;
        const k = ramp(t, starts, starts + (result.end === "hook" ? 1.15 : 0.5));
        show(el, k > 0 && k < 1 && !calm);
        if (result.end === "hook") el.style.transform = place(lerp(from, -60, k * k), PAPER.y + 24 - Math.abs(Math.sin(k * 9)) * 26 * (1 - k), `rotate(${-900 * k * k}deg)`);
        else el.style.transform = place(lerp(from, LECTERN.x, easeInOut(k)), lerp(PAPER.y + 10, 352, k) - Math.sin(k * Math.PI) * 130);
      }
    },
    [turn, speaking, cap, hook, spoken, calm, result, times, flags, spot, talker],
  );
  useFrames(table, draw, on);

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
      if (result.end === "hook" && ended && landed === 0) return { mood: "shock", gaze: [-5, 0], ...onLap(a) };
      if (!mine) return { mood: "idle", ...onLap(a) };
      if (landed <= n) return { mood: "deadpan", gaze: [-3, 5], ...onLap(a) };
      if (judged && result.best.includes(id)) return mine.how === "miss" ? { mood: "sly", l: "hang", r: "up" } : { mood: "win", l: "up", r: "up", move: calm ? undefined : "hop" };
      if (mine.how === "close") return { mood: "win", ...onLap(a) };
      if (mine.how === "near") return { mood: "happy", ...onLap(a) };
      return mine.how === "miss" ? { mood: "sad", ...onLap(a) } : { mood: "deadpan", ...folded(a) };
    }
    // Between the rounds.
    if (free) return { mood: "happy", prop: "cushion", feetUp: true, ...onLap(a) };
    return { mood: view.encore.includes(id) ? "happy" : "idle", ...onLap(a) };
  };

  /** Pulled off the stage, and back again on foot. */
  const back = useWhen(() => result?.end === "hook" && times !== null && revealing && spoken() > times.stop + 0.9, false);
  const everybody = row.filter((id) => !table.who(id).gone).every((id) => view.in.includes(id));
  const talkerPose = (): Pose => {
    const hold = holding(avatar);
    const face = memberOf(avatar).face;
    if (phase === "pick") return view.locked || (everybody && view.in.length > 0) ? { mood: "shock", gaze: AT_COUCH, ...hold } : { mood: "idle", gaze: AT_COUCH, ...hold };
    if (phase === "bet") return { mood: "think", l: hold.l, r: { x: face.x + 14, y: face.y + 42 * face.s, bend: 26 } };
    if (phase === "stage") return { mood: "idle", gaze: AT_COUCH, ...hold };
    if (speaking) return { mood: lost ? "think" : "happy", gaze: glancing ? [-5, 0] : AT_COUCH, talking: !lost && !table.paused, move: calm ? undefined : "nod", ...gesture(avatar, hands) };
    if (!revealing) return { mood: "idle" };
    if (result.end === "hook" && landed === 0) return back ? { mood: "deadpan", gaze: AT_COUCH, l: "hang", r: "hang" } : { mood: "shock", l: "up", r: "up" };
    if (paid) return allPaid && (result.points[talker] ?? 0) > 0 ? { mood: "happy", gaze: AT_COUCH, ...hold } : { mood: result.end === "hook" || (allPaid && F > 0) ? "sad" : "idle", gaze: result.end === "hook" ? [-5, 4] : AT_COUCH, ...hold };
    if (landed > 0 && !judged) {
      const f = flags[landed - 1];
      return { mood: f.how === "miss" ? "shock" : f.how === "void" ? "deadpan" : "happy", gaze: AT_COUCH, ...hold };
    }
    if (result.end === "silent") return { mood: "sad", l: "hang", r: "hang" };
    if (result.end === "lift" && !judged) return { mood: "win", l: hold.l, r: "up" };
    return { mood: result.end === "lift" ? "happy" : "deadpan", gaze: AT_COUCH, ...hold };
  };

  const line = view.line;
  const total = result?.points[talker] ?? 0;
  const snipped = revealing && (result.end === "couch" || result.end === "line" || result.end === "skip");
  const best = result && judged && result.best.length ? flags.find((f) => f.id === result.best[0]) : undefined;
  const coins = result ? Math.min(6, Math.floor(result.seconds / 10)) : 0;

  return (
    <div className="party-scene" data-testid="stage" data-phase={phase}>
      <div className="goon-house">
        <div className="goon-stage party-scene">
          {rows.map((r, i) => (
            <svg key={rows.length > 1 && i === 0 ? "back" : "front"} className="party-paint" style={{ zIndex: 10 + i * 2 }} viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
              <Sofa y={r.y} k={r.k} />
            </svg>
          ))}

          <div ref={sneaking} className="party-at" style={{ zIndex: 15, visibility: "hidden" }}>
            <Carried>
              <Crook part="sneaking" />
            </Carried>
          </div>
          <div ref={behind} className="party-at" style={{ zIndex: 15, visibility: "hidden" }}>
            <Carried>
              <Crook part="behind" />
            </Carried>
          </div>

          {table.seats.map((s) => {
            const up = s.id === talker && phase !== "break";
            const p = spot[s.id];
            return <Person key={s.id} seat={s} table={table} spot={p} z={p.z} up={up} pose={up ? talkerPose() : couchPose(s.id, row.indexOf(s.id))} enter={up && turn === 0 && phase === "pick" ? 1.75 : undefined} gag={up ? body : undefined} />;
          })}

          <div ref={front} className="party-at" style={{ zIndex: 22, visibility: "hidden" }}>
            <Carried>
              <Crook part="front" />
            </Carried>
          </div>

          <svg className="party-paint" style={{ zIndex: 30 }} viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
            <Lectern x2={view.last && phase !== "break"} />
            {on && <Slot out={phase !== "stage" && result?.end !== "silent"} />}
          </svg>
          {phase !== "break" && (
            <At key={talker} x={LECTERN.x - 4} y={371} from="top" z={31}>
              <NameTag table={table} id={talker} width={150} size={1.7} className="goon-plate" />
            </At>
          )}
          {/* In a crowd they would only hide the faces. The hub has everybody's name right underneath. */}
          {!crowd &&
            row.map((id) => (
              <At key={id} x={spot[id].x} y={spot[id].y + 9} from="top" z={14}>
                <NameTag table={table} id={id} width={Math.min(170, spot[id].room - 8)} size={row.length > 4 ? 1.35 : 1.5} />
              </At>
            ))}

          {/* Along the front of the stage */}
          {(speaking || revealing) && (
            <div ref={litter} style={{ position: "absolute", inset: 0, zIndex: 40 }}>
              {best && best.how !== "miss" && <Window seconds={result!.seconds} />}
              <div ref={windowEl} className="goon-window" style={{ left: rem(PAPER.from), top: rem(PAPER.y), width: rem(LONG), height: rem(PAPER.h), transform: `translateX(${rem(-LONG)})` }}>
                <div ref={strip}>
                  <Strip />
                </div>
              </div>
              <div ref={torn} className="party-at" style={{ visibility: "hidden" }}>
                <Torn />
              </div>
              <div ref={roll} className="party-at">
                <Roll spin={spin} />
              </div>
              {flags.map((f, i) => (
                <div key={f.id} ref={(el) => void (flagEls.current[i] = el)} className="party-at" style={{ visibility: "hidden", zIndex: 5 + i }}>
                  <Flag flag={f} avatar={table.who(f.id).avatar} size={flagSize(F)} />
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
            <At key={view.taps} x={LECTERN.x + 70} y={430} z={45}>
              <div className="goon-scrap goon-paper" style={{ width: "1.9rem", height: "1.5rem", borderWidth: "0.2rem" }} />
            </At>
          )}

          {/* Everything that hangs */}
          <Sign down={phase === "stage" || speaking} later={view.later} />
          {subject && phase !== "reveal" && <Subject key={turn} view={view} table={table} down={phase === "bet"} />}
          {(speaking || revealing) && !lost && result?.end !== "silent" && (
            <p className="goon-seconds" data-testid="seconds" data-hot={hot ? "" : undefined} style={{ zIndex: 6 }}>
              <span key={ended ? "true" : "running"} className={cx("inline-block", ended && result.end !== "hook" && "animate-pop")}>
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
          <One key={line} text={line} width={phase === "bet" ? 54 : 70} late={phase === "bet" && !view.locked} />
        </At>
      )}
      {phase === "stage" && (
        <At x={300} y={LINE} from="top" z={60}>
          <div className="w-[34rem] text-center">
            <Line key={line} size={fit(ems(line), 31, 3, 2.1, 1.7)} className="animate-fade goon-next">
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
        <At key={turn} x={LECTERN.x + 104} y={over(spot[talker], avatar) + 40} z={50}>
          <div className="goon-ahem">
            <Say size={1.5}>Ahem.</Say>
          </div>
        </At>
      )}
      {speaking &&
        view.stopped?.who.map((id) =>
          spot[id] ? (
            <At key={id} x={spot[id].x} y={over(spot[id], table.who(id).avatar) - 10} z={50}>
              <Say size={1.4}>Finished?</Say>
            </At>
          ) : null,
        )}
      {paid &&
        row
          .filter((id) => result!.points[id] !== undefined)
          .map((id) => (
            <At key={id} x={spot[id].x} y={over(spot[id], table.who(id).avatar) - (result!.best.includes(id) ? 26 : 8)} z={55}>
              <Gain n={result!.points[id]} size={result!.points[id] > 0 ? (crowd ? 2.3 : 3) : 1.8} />
            </At>
          ))}
      {timePaid && !allPaid && result!.time > 0 && (
        <At key="time" x={LECTERN.x} y={over(spot[talker], avatar) - 14} z={55}>
          <Gain n={result!.time} size={3} />
        </At>
      )}
      {allPaid && (
        <At key="all" x={LECTERN.x} y={over(spot[talker], avatar) - 14} z={55}>
          <Gain n={total} size={total > 0 ? 3.4 : 1.8} />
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
  const most = isCrowd(table.seats.length - 1) ? 2.4 : 2.9;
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

/** What would have been a good bet: seven seconds on either side of the end, and three. */
function Window({ seconds }: { seconds: number }) {
  return (
    <>
      {[7, 3].map((n) => {
        const from = at(Math.max(0, seconds - n));
        return <div key={n} className={cx("goon-lit", n === 3 && "goon-lit-close")} style={{ left: rem(from), width: rem(at(seconds + n) - from), top: rem(PAPER.y - 12), height: rem(PAPER.h + 24) }} />;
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
            <span className="text-[1.15em]">
              <CountUp to={s.points} after={0.5} calm={table.calm} />
            </span>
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

const STEPS = [60, 62, 64, 65, 67, 69, 71, 72, 74];

/** Beat `i` of the reveal, with `n` flags. */
function play(i: number, o: Outcome, n: number): void {
  if (i === 0) {
    if (o.end === "hook") {
      fx.whoosh(0, 0.4, 0.4);
      fx.boing(0.05, 0.35);
      fx.thud(0.62, 0.4);
      [1.2, 1.4, 1.6, 1.8].forEach((t) => fx.knock(t, 0.12));
    } else if (o.end === "lift") {
      hiss({ len: 0.24, f: 2600, to: 5200, gain: 0.34, q: 0.7 });
      fx.slap(0.2, 0.35);
    } else if (o.end === "silent") {
      fx.fall(0, 0.8, 0.12);
    } else {
      hiss({ len: 0.07, f: 5200, gain: 0.35, q: 1.6 });
      fx.tick(0.05, 0.2);
      fx.trombone(0.3, 0.13);
    }
  } else if (i <= n) {
    fx.knock(0, 0.5);
    marimba(STEPS[(i - 1) % STEPS.length], 0.02, 0.3);
  } else if (i === n + 1) {
    const best = o.bets.find((b) => o.best.includes(b.id));
    if (best && best.how !== "miss") fx.ding(0, 0.32);
    else if (o.end !== "couch") {
      tuba(43, 0, 0.35);
      tuba(38, 0.3, 0.35);
    }
  } else if (i === n + 2) {
    if (o.end === "hook") for (let c = 0; c < Math.floor(o.seconds / 10); c++) fx.coins(0.12 * c, 1, 0.07);
    if (o.best.length) fx.coins(0, 3, 0.16);
  } else if (i === n + 3) {
    if (o.time > 0) fx.coins(0, Math.min(4, o.time), 0.2);
  } else if (o.fooled > 0) {
    fx.slap(0, 0.25);
    fx.coins(0.05, 3, 0.2);
  }
}
