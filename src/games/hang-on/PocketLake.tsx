"use client";

/** The first shot: everybody in the lake, below the boat. The question is asked here, the arms go out here, and the boat leaves with whoever hangs on it. */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TableView } from "@/hub/contract";
import { cx, ems, type Mood } from "@/hub/kit";
import { crown, easeBack, easeInOut, easeOut, ramp, shoulder, useFrames } from "@/party";
import { isBoat, loopOf, type Hold } from "./engine";
import { Figure, Hoses, labelFor, shapeFor, strike, Tag, useRefs } from "./pocket-figure";
import { dockOf, nameAt, washOf, WIDE, type PocketStage } from "./pocket-stage";
import { Stern, Wash, type SternMood } from "./pocket-world";
import type { View } from "./rules";
import { move, put } from "./scene";
import { onScene, type BoatId, type Pose } from "./stage";
import { hands } from "./told";
import { SignBoard } from "./world";

/** What a thumb can do here. Only while something is asked. */
export interface Grabbing {
  /** What I hold, for as long as it may be seen: a moment after the tap, or while a thumb is on the button. */
  seen: Hold | undefined;
  /** Can't be grabbed this time, and why, in two or three words. */
  not: { on: Hold; why: string } | null;
  pick: (on: Hold) => void;
  /** A tap on what can't be grabbed gets an answer too. */
  refuse: () => void;
}

const [ONE, BOTH] = [["boat"], ["boat", "boat2"]] as const;

/** So long an arm takes to get anywhere, and back under water. */
const REACH = 0.26;
const BACK = 0.3;

export function PocketLake({ view, table, me, stage, cast, past, grabbing, early }: { view: View; table: TableView; me: PlayerId; stage: PocketStage; cast: readonly PlayerId[]; past: (name: string) => boolean; grabbing: Grabbing | null; /** The first picture on this phone. No wave is in front of it. */ early: boolean }) {
  const { phase, show, boats, scores, sign } = view;
  const { calm } = table;
  const { ask, home, shore, times } = stage;
  const showing = phase === "show" && !!show;
  const holds = useMemo<Readonly<Record<PlayerId, Hold>>>(() => show?.holds ?? {}, [show]);
  const result = show?.result;
  const order = useMemo(() => result?.order ?? [], [result]);
  const crowd = cast.length > 6;
  const docks = boats === 2 ? BOTH : ONE;
  /** By value: the seats are new with every answer from the server, and nothing on them is. */
  const names = table.seats.map((s) => `${s.id} ${s.name}`).join("\n");
  const scored = Object.values(scores).some((n) => n > 0);

  const [barred, reason] = [grabbing?.not?.on ?? null, grabbing?.not?.why ?? ""];
  const labels = useMemo(() => {
    const seats = names.split("\n").map((line) => ({ id: line.slice(0, line.indexOf(" ")), name: line.slice(line.indexOf(" ") + 1) }));
    const all = seats.map((s) => s.name);
    return Object.fromEntries(
      cast.map((id) => {
        const points = scored && !crowd ? `${scores[id] ?? 0}`.length * 0.6 + 0.35 : 0;
        const label = labelFor(id === me ? "You" : (seats.find((s) => s.id === id)?.name ?? "Someone"), all, home[id].room, points, crowd ? 14 : 15);
        // The reason is written below the name, in letters of 13.
        return [id, barred === id ? { ...label, half: Math.max(label.half, (ems(reason) * 13 + 14) / 2) } : label];
      }),
    );
  }, [cast, scored, crowd, scores, me, names, home, barred, reason]);

  /* ---- what is on the page ---- */
  const figure = useRefs<HTMLDivElement>();
  const tag = useRefs<HTMLSpanElement>();
  const hose = useRefs<SVGGElement>();
  const glove = useRefs<SVGGElement>();
  const boat = useRefs<HTMLDivElement>();
  const rope = useRefs<SVGGElement>();
  const wash = useRef<HTMLDivElement>(null);
  const whole = useRef<HTMLDivElement>(null);

  /** My own arm, while I am asked. */
  const mine = useRef<{ on: Hold | null; at: number; out: boolean }>({ on: null, at: 0, out: false });
  const seen = grabbing?.seen;
  useEffect(() => {
    const now = performance.now() / 1000;
    const arm = mine.current;
    if (seen !== undefined) {
      if (!arm.out || arm.on !== seen) mine.current = { on: seen, at: now, out: true };
    } else if (arm.out) mine.current = { ...arm, at: now, out: false };
  }, [seen]);

  /** Heads come out of the water one after the other, along the row. */
  const [upAt] = useState(() => (calm || showing ? -1 : performance.now() / 1000 + (early ? 0.5 : 0.22)));

  const draw = useCallback(
    (playhead: number) => {
      const local = performance.now() / 1000;
      const t = !showing || !times ? null : calm ? stage.still(playhead) : playhead;
      const gone = times?.cut != null && t !== null && t >= times.cut;
      put(whole.current, "display", gone ? "none" : "block");
      if (gone) return;

      const poses: Record<PlayerId, Pose> = {};
      for (const [i, id] of cast.entries()) {
        const p = (poses[id] = stage.lake(id, t, local, calm));
        const up = upAt < 0 ? 1 : ramp(local, upAt + i * 0.06, upAt + i * 0.06 + 0.36);
        if (up < 1) p.sink += 150 * (1 - easeBack(up));
        strike(figure.current[id], p);
        put(tag.current[id], "display", p.out || (p.wet && Math.abs(p.turn) > 1) ? "none" : "block");
        put(tag.current[id], "transform", `${move(nameAt(p.x, labels[id].half), p.y + 4)} translateX(-50%)`);
      }

      /* Boats. A rope lies in the water until the boat pulls it tight. */
      const ends: Partial<Record<BoatId, { x: number; y: number; k: number }>> = {};
      for (const which of docks) {
        const b = stage.boat(which, t, calm);
        put(boat.current[which], "display", b ? "block" : "none");
        put(rope.current[which], "display", b ? "block" : "none");
        if (!b) continue;
        put(boat.current[which], "transform", move(b.x, b.y, ` scale(${b.k.toFixed(4)})`));
        const f = b.k / dockOf(which, boats, shore).k;
        const end = { x: b.x, y: b.y + 24 * f, k: f };
        ends[which] = end;
        const line = rope.current[which];
        const bend = t !== null && times && t > times.go ? 0 : 9;
        const d = `M${b.x.toFixed(1)} ${(b.y - 2 * f).toFixed(1)}Q${(b.x + bend).toFixed(1)} ${(b.y + 11 * f).toFixed(1)} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
        put(line?.children[0] as SVGElement, "d", d);
        put(line?.children[1] as SVGElement, "d", d);
        put(line?.children[2] as SVGElement, "at", `translate(${end.x.toFixed(1)} ${end.y.toFixed(1)}) scale(${f.toFixed(3)})`);
      }

      /* Arms. */
      const arm = (id: PlayerId, what: Hold, reach: number, nth: number, back: boolean, taut: number, light: number) => {
        const [h, g] = [hose.current[id], glove.current[id]];
        const from = poses[id];
        const theirs = isBoat(what) ? null : poses[what];
        const end = isBoat(what) ? ends[what] : undefined;
        const there = reach > 0.02 && !from.out && (theirs ? !theirs.out : !!end);
        put(h, "display", there ? "block" : "none");
        put(g, "display", there ? "block" : "none");
        if (!there) return;
        // Their width doesn't change, so far away they would be all there is to see.
        const seen = (light * ramp(from.k, 0.16, 0.42)).toFixed(2);
        put(h, "opacity", seen);
        put(g, "opacity", seen);
        const u = (from.size * from.k) / 200;
        const right = isBoat(what) ? end!.x >= from.x : poses[what].x >= from.x;
        const s = shoulder(table.who(id).avatar, right ? "r" : "l");
        // A little out from the body, so that it doesn't go up in front of its owner's face.
        const a = onScene(from, { x: s.x + (right ? 8 : -8), y: s.y });
        // Nobody sees an arm under water.
        a.y = Math.min(a.y, from.y);
        const target = theirs
          ? (() => {
              const c = crown(table.who(what).avatar);
              return onScene(theirs, { x: c.x + (nth ? (nth % 2 ? 26 : -26) : 0), y: c.y + 8 });
            })()
          : { x: end!.x + (nth ? (nth % 2 ? 1 : -1) * Math.ceil(nth / 2) * 9 * end!.k : 0), y: end!.y };
        const goal = { x: a.x + (target.x - a.x) * reach, y: a.y + (target.y - a.y) * reach };
        let d: string;
        let turn: number;
        if (theirs) {
          // Up, over everybody's heads, and down on somebody's.
          const top = Math.min(a.y, goal.y) - (Math.min(62, 20 + Math.abs(target.x - a.x) * 0.16) + (back ? 26 : 0)) * reach * taut * Math.max(0.5, from.k);
          d = `M${a.x.toFixed(1)} ${a.y.toFixed(1)}C${a.x.toFixed(1)} ${top.toFixed(1)} ${goal.x.toFixed(1)} ${top.toFixed(1)} ${goal.x.toFixed(1)} ${goal.y.toFixed(1)}`;
          turn = 180;
        } else {
          // Straight up, and to the rope from below.
          const rise = (a.y - goal.y) * taut;
          d = `M${a.x.toFixed(1)} ${a.y.toFixed(1)}C${a.x.toFixed(1)} ${(a.y - rise * 0.62).toFixed(1)} ${goal.x.toFixed(1)} ${(goal.y + rise * 0.6).toFixed(1)} ${goal.x.toFixed(1)} ${goal.y.toFixed(1)}`;
          turn = 0;
        }
        put(h?.children[0] as SVGElement, "d", d);
        put(h?.children[1] as SVGElement, "d", d);
        put(g, "at", `translate(${goal.x.toFixed(1)} ${goal.y.toFixed(1)}) rotate(${turn}) scale(${(u * 1.05).toFixed(3)})`);
      };
      if (t !== null && times) {
        const last = order.length - 1;
        const on: Record<string, number> = {};
        order.forEach((id, i) => {
          const what = holds[id];
          const nth = (on[what] = (on[what] ?? -1) + 1);
          const at = times.arms[i];
          const reach = calm ? (t >= at ? 1 : 0) : easeOut(ramp(t, at, at + REACH));
          const taut = stage.slot[id] ? 1 - 0.85 * ramp(t - times.go, 0, 0.35) : 1;
          // With many arms in the air, the one that is new is the one to look at. Before the boat leaves they are all there again.
          const light = last < 4 || i === last || calm ? 1 : 1 - 0.68 * ramp(t, times.arms[i + 1] - 0.1, times.arms[i + 1] + 0.15) * (1 - ramp(t, times.arms[last] + 0.35, times.arms[last] + 0.7));
          arm(id, what, reach, nth, !isBoat(what) && holds[what] === id && order.indexOf(what) < i, taut, light);
        });
      } else {
        const { on, at, out } = mine.current;
        const reach = on === null || !(isBoat(on) || poses[on]) ? 0 : calm ? (out ? 1 : 0) : out ? easeOut(ramp(local, at, at + REACH)) : 1 - easeInOut(ramp(local, at, at + BACK));
        for (const id of cast) {
          if (id === me && on !== null && reach > 0) arm(id, on, reach, 0, false, 1, 1);
          else {
            put(hose.current[id], "display", "none");
            put(glove.current[id], "display", "none");
          }
        }
      }

      const w = !calm && times && t !== null && !stage.riding.length ? washOf(t, times.go) : 0;
      put(wash.current, "display", w > 0 && w < 1 ? "block" : "none");
      put(wash.current, "transform", move(WIDE / 2, shore.horizon + w * (shore.tall - shore.horizon + 40), ` scale(${(0.35 + 0.75 * w).toFixed(3)})`));
    },
    [upAt, showing, times, calm, stage, cast, labels, docks, boats, shore, order, holds, me, table, figure, tag, hose, glove, boat, rope],
  );
  useFrames(table, draw);

  /* ---- faces ---- */
  const nobody = phase === "call" && !!view.counted && view.counted.boat + view.counted.boat2 === 0;
  const slapped = (id: PlayerId) => order.some((o, i) => holds[o] === id && past(`slap:${i}`) && !past(`calm:${i}`));
  const moodOf = (id: PlayerId): Mood => {
    const adrift = holds[id] === undefined;
    if (!showing) return seen === id ? "shock" : nobody ? "shock" : view.in.includes(id) ? "sly" : "think";
    if (slapped(id)) return "shock";
    if (adrift) return "asleep";
    if (past("faces") && !stage.slot[id]) return past("flat") ? "deadpan" : past("glance") ? "sly" : "shock";
    return past("pleased") ? "happy" : "sly";
  };
  const captain: SternMood = nobody ? "alone" : phase === "call" || view.counting ? "count" : showing ? (past("front") ? "drive" : past("look") ? "look" : "wait") : "wait";
  const caller = showing && !stage.riding.length && result!.left.length ? (loopOf(holds, result!.left[0])[0] ?? result!.left[0]) : null;
  const plate = (which: BoatId): readonly [string, string] => (boats === 1 ? ["Ride", `${view.ride} of ${view.rides}`] : which === "boat" ? ["Ride", `${view.ride}`] : ["of", `${view.rides}`]);
  const count = phase === "call" ? view.counted : null;

  return (
    <div ref={whole} className="absolute inset-0">
      {sign && !showing && (
        <div className="hang-post" style={{ left: `${(boats === 1 ? 54 : WIDE / 2) / 16}rem`, top: `${(shore.dock + 4) / 16}rem` }}>
          <SignBoard sign={sign} />
        </div>
      )}
      <svg className="hang-layer" style={{ zIndex: 8 }} aria-hidden>
        {docks.map((which) => (
          <g key={which} ref={(el) => void (rope.current[which] = el)}>
            <path fill="none" stroke={INK} strokeWidth="8" strokeLinecap="round" />
            <path fill="none" stroke="#fff1d6" strokeWidth="3.5" strokeLinecap="round" />
            <g>
              <path d="M-17 0H17" stroke={INK} strokeWidth="13" strokeLinecap="round" />
              <path d="M-17 0H17" stroke="#ffcc3d" strokeWidth="6" strokeLinecap="round" />
            </g>
          </g>
        ))}
      </svg>
      {docks.map((which) => (
        <div key={which} ref={(el) => void (boat.current[which] = el)} className={cx("party-at", barred === which && "hang-dim")} style={{ zIndex: 7 }}>
          <svg viewBox="0 0 16 16" className="hang-prop" aria-hidden>
            <ellipse cy="4" rx="124" ry="13" fill="#d9f7fb" opacity="0.4" />
            <Stern which={which} mood={captain} plate={plate(which)} />
          </svg>
        </div>
      ))}

      {cast.map((id) => {
        const s = table.who(id);
        const adrift = showing && holds[id] === undefined;
        const turn = order.indexOf(id);
        const what = holds[id];
        const arm = !showing ? (seen !== undefined && id === me ? seen : undefined) : turn >= 0 && past(`arm:${turn}`) ? what : undefined;
        /** The arm that has hold of somebody is drawn by the scene. */
        const at = arm === undefined ? null : isBoat(arm) ? dockOf(arm, boats, shore) : home[arm];
        const used = !at ? null : at.x >= home[id].x ? "r" : "l";
        // Hands in the air until they have found something. Then they are under water, where nobody can see them.
        const free = !showing && !view.in.includes(id) && !(id === me && seen !== undefined) ? "up" : adrift ? "hip" : "hang";
        return <Figure key={id} ref={(el) => void (figure.current[id] = el)} avatar={s.avatar} size={home[id].size} mood={moodOf(id)} l={used === "l" ? "none" : free} r={used === "r" ? "none" : free} ring={adrift} calm={calm} dim={barred === id} z={10 + Math.round(home[id].y / 40)} wet />;
      })}
      {isBoat(barred ?? undefined) && (
        <span className="hang-name" style={{ left: `${dockOf(barred as BoatId, boats, shore).x / 16}rem`, top: `${(shore.dock - 40 * shore.boat) / 16}rem`, zIndex: 40, fontSize: "0.875rem", transform: "translateX(-50%)" }}>{reason}</span>
      )}
      {cast.map((id) => {
        const why = barred === id ? reason : null;
        const points = scored ? (scores[id] ?? 0) : null;
        return (
          <Tag key={id} ref={(el) => void (tag.current[id] = el)} label={labels[id]} me={id === me} style={why ? { maxWidth: "none" } : crowd ? { whiteSpace: "normal" } : undefined}>
            {why ? <small>{why}</small> : points !== null && <b className={cx(crowd && "block")}>{points}</b>}
          </Tag>
        );
      })}
      <Hoses of={showing ? order : cast} hose={hose} glove={glove} table={table} size={(id) => home[id].size} />
      <div ref={wash} className="party-at" style={{ zIndex: 34, display: "none" }}>
        <svg viewBox="0 0 16 16" className="hang-prop" aria-hidden>
          <Wash />
        </svg>
      </div>

      {count &&
        (boats === 1 ? (
          <Bubble x={WIDE / 2 + 34 * shore.boat} y={shore.dock - 98 * shore.boat} side="right">
            {nobody ? "Nobody. NOBODY is holding my boat." : `${hands(count.boat)} on my rope.`}
          </Bubble>
        ) : (
          docks.map((which) => (
            <Bubble key={which} x={dockOf(which, boats, shore).x + (which === "boat" ? 34 : -34) * shore.boat * 0.86} y={shore.dock - 98 * shore.boat * 0.86} side={which === "boat" ? "right" : "left"} large>
              {count[which]}
            </Bubble>
          ))
        ))}
      {caller && past("hello") && !past("points") && (
        <Bubble x={home[caller].x + (home[caller].x > WIDE / 2 ? -1 : 1) * home[caller].size * 0.2} y={home[caller].y - home[caller].size * 0.6} side={home[caller].x > WIDE / 2 ? "left" : "right"}>
          …Hello?
        </Bubble>
      )}

      {grabbing && (
        <>
          {docks.map((which) => {
            const b = dockOf(which, boats, shore);
            const wide = 216 * b.k;
            return <Hit key={which} testid={`grab-${which}`} label={boats === 1 ? "The boat's rope" : which === "boat" ? "The red boat" : "The blue boat"} on={which} x={b.x} top={b.y - 128 * b.k} high={128 * b.k + 36} wide={wide} grabbing={grabbing} />;
          })}
          {cast
            .filter((id) => id !== me && !table.who(id).gone)
            .map((id) => {
              const p = ask[id];
              const up = (shapeFor(table.who(id).avatar).top - 0.42) * p.size + 4;
              return <Hit key={id} testid={`pick-${id}`} label={table.who(id).name} on={id} x={p.x} top={p.y - Math.max(50, up)} high={Math.max(50, up) + 28} wide={Math.min(p.room, p.size * 0.98)} grabbing={grabbing} />;
            })}
        </>
      )}
    </div>
  );
}

/** A place on the lake that a thumb can grab. The picture under it is the button. */
function Hit({ testid, label, on, x, top, high, wide, grabbing }: { testid: string; label: string; on: Hold; x: number; top: number; high: number; wide: number; grabbing: Grabbing }) {
  const barred = grabbing.not?.on === on;
  return (
    <button
      type="button"
      data-testid={testid}
      aria-label={barred ? `${label}: ${grabbing.not!.why}` : label}
      aria-pressed={grabbing.seen === on}
      aria-disabled={barred}
      className="hang-hit"
      style={{ left: `${(x - wide / 2) / 16}rem`, top: `${top / 16}rem`, width: `${wide / 16}rem`, height: `${high / 16}rem` }}
      onClick={() => (barred ? grabbing.refuse() : grabbing.pick(on))}
    />
  );
}

/** What somebody says. (x, y) is their mouth. */
function Bubble({ x, y, side, large, children }: { x: number; y: number; side: "left" | "right"; large?: boolean; children: ReactNode }) {
  return (
    <div className="hang-bubble animate-pop" data-side={side} data-large={large ? "" : undefined} style={{ top: `${y / 16}rem`, ...(side === "right" ? { left: `${(x + 12) / 16}rem` } : { right: `${(WIDE - x + 12) / 16}rem` }) }}>
      {children}
    </div>
  );
}
