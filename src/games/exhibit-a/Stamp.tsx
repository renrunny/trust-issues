"use client";

/** A stamp the size of a fridge. It settles every order, and at the end of a round it makes somebody Exhibit A. */

import { useCallback, useMemo, useRef, type CSSProperties } from "react";
import type { PlayerId, TableView } from "@/hub/contract";
import { Avatar, type Mood } from "@/hub/kit";
import { At, Gain, SCENE, useFrames } from "@/party";
import { easeInOut, lerp, ramp } from "@/party/time";
import { at } from "./Board";
import { stampTimes, type Case, type Verdict } from "./engine";
import type { View } from "./rules";
import { FADE, move, put, useFadeIn, useRefs } from "./scene";
import { cardBox, caseNow, decoyOf, duckAt, faceAt, faceSpots, gainAt, seatAt, shadowAt, sheetOf, stampAt, stampFalls, verdictFalls, type Box, type Desk, type Fall } from "./stage";
import { GiantStamp } from "./world";

function Dust({ box }: { box: Box }) {
  return (
    <svg className="exhibit-a-dust" style={at(box)} viewBox={`0 0 ${box.w} ${box.h}`} aria-hidden>
      {[
        [-14, -10, -34],
        [18, 8, -14],
        [box.w - 18, 8, 14],
        [box.w + 14, -12, 34],
      ].map(([x, y, dx]) => (
        <g key={x} style={{ "--dx": `${dx}px` } as CSSProperties}>
          <path d={`M${x - 24} ${box.h + y}q-4 -17 13 -19q8 -13 22 -3q17 1 13 22q-24 8 -48 0z`} fill="#e9dcc0" />
        </g>
      ))}
    </svg>
  );
}

/** First its shadow, then the thing itself. `landed(i)` says for how long there is dust. */
function BigStamp({ table, falls, landed }: { table: TableView; falls: readonly Fall[]; landed: (i: number) => boolean }) {
  const giant = useRef<HTMLDivElement>(null);
  const shadow = useRef<HTMLDivElement>(null);
  useFrames(table, (t) => {
    const s = falls.map((f) => stampAt(t, f)).findLast((x) => x !== null);
    put(giant.current, "display", s ? "block" : "none");
    if (s) put(giant.current, "transform", move(s.x, s.y, ` scale(${s.k.toFixed(3)})`));
    const next = falls.find((f) => t < f.hit);
    const d = next && shadowAt(t, next);
    put(shadow.current, "display", d ? "block" : "none");
    if (!d) return;
    put(shadow.current, "transform", move(d.x, d.y, ` scale(${(d.w / 288).toFixed(3)},${(d.h / 128).toFixed(3)})`));
    put(shadow.current, "opacity", d.o.toFixed(3));
  });
  return (
    <div className="exhibit-a-fill" style={{ zIndex: 60 }}>
      <div ref={shadow} className="party-at" style={{ display: "none" }}>
        <div className="exhibit-a-shadow" />
      </div>
      <div ref={giant} className="party-at" style={{ display: "none" }}>
        <svg viewBox={`0 0 ${SCENE.h} ${SCENE.h}`} className="exhibit-a-giant" aria-hidden>
          <GiantStamp />
        </svg>
      </div>
      {falls.map((f, i) => (landed(i) ? <Dust key={i} box={f.box} /> : null))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* An order                                                            */
/* ------------------------------------------------------------------ */

/** What it leaves behind. */
function Mark({ box, letter, calm }: { box: Box; letter: string; calm: boolean }) {
  const ref = useFadeIn<HTMLDivElement>(calm);
  return (
    <div ref={ref} style={{ position: "absolute", ...at(box) }}>
      <span className="exhibit-a-mark">{letter}</span>
    </div>
  );
}

/** Who picked what. Up from their seats onto the cards, and there they stay. */
export function StampShow({ view, table, past }: { view: View; table: TableView; past: (name: string) => boolean }) {
  const { stamp, phase, board, times } = view;
  const { calm } = table;
  const ids = table.seats.map((s) => s.id).join(" ");
  const boardKey = board.map((o) => o.id).join(" ");
  // The stamp and the board come new with every message, but what is in them doesn't change while it is shown.
  const stampKey = JSON.stringify(stamp?.cases ?? []);
  const pairs = board.some((o) => o.about);
  const show = useMemo(() => {
    const cases = JSON.parse(stampKey) as Case[];
    const seats = ids.split(" ");
    const order = boardKey.split(" ");
    return {
      jury: seats.filter((s) => cases.some((c) => c.picks[s] !== undefined)),
      seat: Object.fromEntries(seats.map((s, i) => [s, seatAt(i, seats.length)])),
      spots: cases.map((c) => faceSpots(c, order, pairs, seats)),
      boxes: cases.map((c) => cardBox(Math.max(0, order.indexOf(c.order)), pairs)),
      picks: stampTimes(cases.length).cases.map((c) => c.picks),
      falls: stampFalls(cases, order, pairs),
      decoys: cases.map((c) => decoyOf(c, order)),
      cases,
    };
  }, [stampKey, ids, boardKey, pairs]);
  const face = useRefs<HTMLDivElement>();
  const here = useRef<Record<PlayerId, { x: number; y: number }>>({});
  /** Where the faces were when the case on the board changed, and when that was. */
  const left = useRef({ focus: -1, at: 0, from: {} as Record<PlayerId, { x: number; y: number }> });
  /** The case everybody is looking at. */
  const now = caseNow(view, past);
  /** While somebody explains only their own case is up. */
  const focus = phase === "defend" ? now : null;

  const draw = useCallback(
    (t: number) => {
      const clock = performance.now();
      if (focus !== null && left.current.focus !== focus) left.current = { focus, at: clock, from: { ...here.current } };
      const over = calm ? 1 : easeInOut(ramp(clock, left.current.at, left.current.at + 380));
      /** The shadow is over a card, and whoever sits on it can see that. */
      const next = show.falls.findIndex((f) => t < f.hit);
      const duck = calm || focus !== null || next < 0 ? 0 : duckAt(t, show.falls[next]);
      show.jury.forEach((id, i) => {
        const el = face.current[id];
        if (focus !== null) {
          const goal = show.spots[focus]?.[id];
          put(el, "display", goal ? "block" : "none");
          if (!goal) return;
          const from = left.current.from[id] ?? goal;
          const to = { x: lerp(from.x, goal.x, over), y: lerp(from.y, goal.y, over) };
          here.current[id] = to;
          put(el, "transform", move(to.x, to.y));
          put(el, "opacity", "1");
          return;
        }
        // Whoever had nothing to say about this one doesn't stay on the card they picked for the one before.
        const on = show.picks.findLastIndex((p) => t >= p);
        const stop = show.spots[on]?.[id];
        const p = !stop ? null : calm ? { ...stop, k: 1 } : faceAt(i, t, show.seat[id], show.spots.map((s) => s[id]), show.picks);
        put(el, "display", p ? "block" : "none");
        if (!p) return;
        here.current[id] = p;
        const flat = duck > 0 && show.cases[next].picks[id] === show.decoys[next] ? duck : 0;
        put(el, "transform", move(p.x, p.y + 7 * flat, flat ? ` scale(${(1 + 0.12 * flat).toFixed(3)},${(1 - 0.34 * flat).toFixed(3)})` : p.k < 1 ? ` scale(${p.k.toFixed(2)})` : ""));
        put(el, "opacity", calm ? ramp(t, show.picks[on], show.picks[on] + FADE / 1000).toFixed(2) : "1");
      });
    },
    [show, focus, calm, face],
  );
  useFrames(table, draw, !!stamp);
  if (!stamp) return null;

  const c = stamp.cases[now];
  const told = focus !== null || past(`react:${now}`);
  const ducking = !calm && focus === null && past(`aim:${now}`) && !past(`slide:${now}`) ? show.decoys[now] : null;
  const moodOf = (id: PlayerId): Mood => (!c ? "idle" : told ? (c.right.includes(id) ? "happy" : "sad") : ducking && c.picks[id] === ducking ? "shock" : "idle");
  /** The case whose jurors have just been paid. */
  const paid = phase === "stamp" ? stamp.cases.findIndex((x, i) => x.right.length > 0 && past(`points:${i}`) && !past(`hop:${i + 1}:0`)) : -1;
  return (
    <>
      <div className="exhibit-a-fill" style={{ zIndex: 14 }}>
        {show.jury.map((id) => (
          <div key={id} ref={(el) => void (face.current[id] = el)} className="party-at" style={{ display: "none", zIndex: c?.right.includes(id) && told ? 2 : 1 }}>
            <Avatar index={table.who(id).avatar} mood={moodOf(id)} ring="#22143f" className="exhibit-a-juror" />
          </div>
        ))}
      </div>
      <div className="exhibit-a-fill" style={{ zIndex: 15 }}>
        {stamp.cases.map((x, i) =>
          phase === "defend" || past(`stamp:${i}`) ? (
            <Mark key={x.id} box={show.boxes[i]} letter={view.exhibits.find((e) => e.id === x.id)?.letter ?? ""} calm={calm && phase === "stamp"} />
          ) : null,
        )}
        {/* One for all of them, behind the last one: over their heads it would sit on the words. */}
        {paid >= 0 && (
          <At key={paid} {...gainAt(stamp.cases[paid].right.map((id) => show.spots[paid][id]))} z={9}>
            <Gain n={times} size={2} />
          </At>
        )}
      </div>
      {!calm && phase === "stamp" && <BigStamp table={table} falls={show.falls} landed={(i) => past(`stamp:${i}`) && !past(`points:${i}`)} />}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Exhibit A                                                           */
/* ------------------------------------------------------------------ */

function BigA({ desk, calm }: { desk: Desk; calm: boolean }) {
  const ref = useFadeIn<HTMLSpanElement>(calm);
  return (
    <span ref={ref} className="exhibit-a-big-a" data-small={desk.small ? "" : undefined} style={{ left: `${desk.x / 16}rem`, top: `${desk.top / 16}rem` }}>
      A
    </span>
  );
}

/** What everybody came for, right across the order. */
export function VerdictStamp({ verdict, desk, table, past }: { verdict: Verdict; desk: Readonly<Record<PlayerId, Desk>>; table: TableView; past: (name: string) => boolean }) {
  // Neither changes while it is shown.
  const key = JSON.stringify([verdict, desk]);
  const falls = useMemo(() => {
    const [v, desks] = JSON.parse(key) as [Verdict, Record<PlayerId, Desk>];
    return verdictFalls(v, Object.fromEntries(Object.entries(desks).map(([id, d]) => [id, sheetOf(d)])));
  }, [key]);
  return (
    <>
      <div className="exhibit-a-fill" style={{ zIndex: 33 }}>
        {verdict.winners.map((id, i) => desk[id] && past(`stamp:${table.calm ? 0 : i}`) && <BigA key={id} desk={desk[id]} calm={table.calm} />)}
      </div>
      {!table.calm && <BigStamp table={table} falls={falls} landed={(i) => past(`stamp:${i}`) && !past("lift")} />}
    </>
  );
}
