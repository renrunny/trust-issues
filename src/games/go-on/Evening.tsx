"use client";

/** The end of the evening: everything that was said hangs up to dry, and somebody finally drinks the water. */

import { useEffect, useState } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TvProps } from "@/hub/contract";
import { Avatar, ems, memberOf } from "@/hub/kit";
import { At, fx, SCENE, useMusic } from "@/party";
import { AT_COUCH, AT_TALKER, Beside, holding, onLap, Person, Tag, type Pose } from "./people";
import type { View } from "./rules";
import { couch, fit, isCrowd, over, PAPER, speaker } from "./stage";
import { Glass, GLASS, Lectern, SHEET, Sofa } from "./world";

type Talk = View["log"][number];

const W = 62;
/** The line sags a little. */
const rope = (x: number) => 40 - 22 * ((x - 608) / 608) ** 2;
/** The shortest paper that a face and a number fit on. */
const STAMP = 58;
/** What is left of the water. */
const LEFT = 0.12;
/** From here on somebody has really talked, and the longest paper of the evening doesn't fit the stage. */
const LONG_FROM = 15;

/** All of them, or the four longest and the two shortest. In the order of the evening. */
function pegged(log: readonly Talk[]): Talk[] {
  if (log.length <= 8) return [...log];
  const by = [...log].sort((a, b) => b.seconds - a.seconds);
  const keep = [...by.slice(0, 4), ...by.slice(-2)];
  return log.filter((l) => keep.includes(l));
}

interface Hanging extends Talk {
  x: number;
  longest: boolean;
  shortest: boolean;
}

/** Free of paper: the winner stands here, and drinks here. */
const FREE = { from: 150, to: 344 } as const;
/** Between the winner and the sofa is room to come all the way down. */
const DOWN = 424;

/** One place to the left of the winner, the others over the sofa. */
function slots(n: number): number[] {
  const left = n > 3 ? [82] : [];
  const rest = n - left.length;
  const from = FREE.to + W / 2 + 6;
  return [...left, ...Array.from({ length: rest }, (_, i) => (rest === 1 ? DOWN : from + (i * (1142 - from)) / (rest - 1)))];
}

/** The longest one hangs where it can reach the floor, the shortest one over whoever is proud of it. */
function hang(log: readonly Talk[], where: (id: PlayerId) => number | null): Hanging[] {
  const all = pegged(log);
  const said = all.filter((l) => l.seconds > 0);
  const longest = said.reduce<Talk | null>((a, b) => (!a || b.seconds > a.seconds ? b : a), null);
  const rest = said.filter((l) => l !== longest);
  const shortest = rest.reduce<Talk | null>((a, b) => (!a || b.seconds <= a.seconds ? b : a), null);
  const free = slots(all.length);
  const take = (x: number) => free.splice(free.reduce((best, s, i) => (Math.abs(s - x) < Math.abs(free[best] - x) ? i : best), 0), 1)[0];
  const spot = new Map<Talk, number>();
  if (longest) spot.set(longest, take(DOWN));
  if (shortest) spot.set(shortest, take(where(shortest.talker) ?? 82));
  for (const l of all) if (!spot.has(l)) spot.set(l, free.shift()!);
  return all.map((l) => ({ ...l, x: spot.get(l)!, longest: l === longest && l.seconds >= LONG_FROM, shortest: l === shortest }));
}

/** Seconds between two papers going up. */
const PEG = 0.14;

/** A peg for every paper, and then the one that doesn't want to stop. */
function useHanging(n: number, long: boolean): void {
  useEffect(() => {
    const ids = Array.from({ length: n }, (_, i) =>
      setTimeout(
        () => {
          fx.tick(0, 0.3);
          if (long && i === n - 1) {
            fx.whoosh(0.35, 0.3, 0.5);
            fx.slap(0.66, 0.3);
          }
        },
        ((i + (long && i === n - 1 ? 1 : 0)) * PEG + 0.3) * 1000,
      ),
    );
    return () => ids.forEach(clearTimeout);
  }, [n, long]);
}

/** Arms up, then the glass that has been standing there all evening. It is back on the lectern when they say "Ahh." */
const SIP = [3000, 900, 2300, 2600] as const;

function useSip(): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n >= SIP.length) return;
    if (n === 2) [0.25, 0.75, 1.25].forEach((t) => fx.pop(t, 0.12));
    const id = setTimeout(() => setN(n + 1), SIP[n]);
    return () => clearTimeout(id);
  }, [n]);
  return n;
}

export function Evening({ view, table }: TvProps<View>) {
  useMusic(table, "walk", "easy");
  const sip = useSip();
  const places = table.results?.places ?? [];
  const winners = places.filter((p) => p.place === 1 && (p.score ?? 0) > 0).map((p) => p.id);
  const first = winners[0] ?? null;
  const row = table.seats.filter((s) => s.id !== first);
  const sofa = couch(row.length);
  const papers = hang(view.log, (id) => sofa.spots[row.findIndex((s) => s.id === id)]?.x ?? null);
  const stamp = papers.find((p) => p.shortest);
  const last = papers.findIndex((p) => p.longest);
  const after = (i: number) => (i === last ? papers.length : last >= 0 && i > last ? i - 1 : i) * PEG + 0.3;
  useHanging(papers.length, last >= 0);
  const winner = first ? table.who(first) : null;
  // As long as they were, but nobody's face is behind a paper.
  const heads = Math.min(...row.map((s, i) => over(sofa.spots[i], s.avatar)));
  const second = Math.max(1, ...papers.filter((p) => !p.longest).map((p) => p.seconds));
  const stretch = Math.min(3.4, (heads - 62 - STAMP) / second);

  const drink = (avatar: number): Pose => {
    const { face, arms } = memberOf(avatar);
    const hold = holding(avatar);
    const glass = (x: number, y: number, turn: number, level: number) => (
      <g transform={`translate(${x} ${y}) rotate(${turn}) translate(0 16)`}>
        <Glass level={level} />
      </g>
    );
    if (sip === 0) return { mood: "win", l: "up", r: "up", move: table.calm ? undefined : "hop" };
    if (sip === 1) return { mood: "happy", l: hold.l, r: { x: 176, y: arms.y - 14, bend: 18 }, prop: glass(180, arms.y - 26, 4, 1) };
    if (sip === 2) return { mood: "win", l: hold.l, r: { x: face.x + 46, y: face.y + 20 * face.s, bend: 34 }, prop: glass(face.x + 34, face.y + 14 * face.s, -66, LEFT) };
    return { mood: "happy", gaze: AT_COUCH, ...hold };
  };

  return (
    <div className="party-scene" data-testid="stage" data-phase="over">
      <div className="goon-house">
        <div className="goon-stage party-scene">
          <svg className="party-paint" style={{ zIndex: 2 }} viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
            <path d={`M-30 ${rope(-30)}Q608 ${2 * rope(608) - rope(-30)} 1246 ${rope(1246)}`} fill="none" stroke={INK} strokeWidth="9" />
            <path d={`M-30 ${rope(-30)}Q608 ${2 * rope(608) - rope(-30)} 1246 ${rope(1246)}`} fill="none" stroke="#e8d3a6" strokeWidth="3.5" />
          </svg>
          {papers.map((p, i) => (
            <Dry key={i} talk={p} avatar={table.who(p.talker).avatar} name={table.who(p.talker).name} after={after(i)} long={STAMP + p.seconds * stretch} />
          ))}

          {sofa.rows.map((r, i) => (
            <svg key={i} className="party-paint" style={{ zIndex: 10 + i * 2 }} viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
              <Sofa {...r} />
            </svg>
          ))}
          {row.map((s, i) => {
            const p = sofa.spots[i];
            const proud = stamp?.talker === s.id;
            const pose: Pose = winners.includes(s.id)
              ? { mood: "win", l: "up", r: "up" }
              : proud
                ? { mood: "happy", gaze: [0, -6], l: "hang", r: { x: memberOf(s.avatar).face.x + 58, y: memberOf(s.avatar).face.y + 42, bend: 24 }, prop: "lens" }
                : { mood: "happy", gaze: AT_TALKER, ...onLap(s.avatar) };
            return (
              <div key={s.id}>
                <Person seat={s} table={table} spot={p} z={11 + p.row * 2} up={false} pose={pose} />
                <Tag table={table} id={s.id} spot={p} up={false} hide={isCrowd(row.length)} />
              </div>
            );
          })}
          {winner && (
            <>
              <Person seat={winner} table={table} spot={speaker(winner.avatar)} z={20} up pose={drink(winner.avatar)} />
              <Tag table={table} id={winner.id} spot={{ ...speaker(winner.avatar), row: 0, room: 178, drop: null }} up hide={false} />
            </>
          )}
          <svg className="party-paint" style={{ zIndex: 30 }} viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
            <Lectern />
            {(!winner || sip === 0 || sip === 3) && (
              <g transform={`translate(${GLASS.x} ${GLASS.y})`}>
                <Glass level={winner && sip === 3 ? LEFT : 1} />
              </g>
            )}
          </svg>
        </div>
      </div>
      {winner && sip === 3 && (
        <Beside avatar={winner.avatar} className="animate-pop">
          Ahh.
        </Beside>
      )}
    </div>
  );
}

const rem = (units: number) => `${units / 16}rem`;

/** One speech on the line, `long` units long. It is hung up `after` seconds. Only the longest one still says what it was about. */
function Dry({ talk, avatar, name, after, long }: { talk: Hanging; avatar: number; name: string; after: number; long: number }) {
  const { x, seconds, longest, text } = talk;
  const top = rope(x) + 6;
  const wait = (more = 0) => ({ animationDelay: `${after + more}s` });
  const words = `${name}: ${text}`;
  const right = 1194 - x - W / 2 - 8;
  // On one line if it can be read from the couch, on two if not.
  const one = fit(ems(words), right / 16, 1, 1.7, 0);
  const two = one < 1.45;
  const y = two ? PAPER.y - 6 : PAPER.y - 2;
  const h = two ? 60 : PAPER.h + 4;
  return (
    <>
      {seconds > 0 && !longest && (
        <div className="goon-dry goon-unroll" style={{ left: rem(x - W / 2), top: rem(top), width: rem(W), height: rem(long), ...wait(0.12) }}>
          <span className="goon-dry-seconds">{seconds}</span>
        </div>
      )}
      {longest && (
        <>
          <div className="goon-long goon-long-down" style={{ left: rem(x - W / 2), top: rem(top), width: rem(W), height: rem(y + 5 - top), ...wait(0.12) }}>
            <p className="goon-dry-seconds pt-[1.4rem]">{seconds}</p>
          </div>
          <div className="goon-long goon-long-on" style={{ left: rem(x - W / 2), top: rem(y), width: rem(1300 - x), height: rem(h), ...wait(0.64) }} />
          {/* Where it turns the corner */}
          <div className="absolute animate-fade" style={{ zIndex: 33, left: rem(x - W / 2 + 5), top: rem(y - 2), width: rem(W - 10), height: rem(8), background: SHEET, ...wait(0.7) }} />
          <p className="goon-dry-floor animate-fade" style={{ left: rem(x + W / 2 + 8), top: rem(y), width: rem(right), height: rem(h), fontSize: `${two ? 1.38 : one}rem`, ...wait(1.3) }}>
            {words}
          </p>
        </>
      )}
      <At x={x} y={top + 2} from="middle" z={longest ? 34 : 4}>
        <span className="block animate-pop" style={wait()}>
          <span className="goon-peg" />
          <Avatar index={avatar} mood={longest ? "happy" : seconds > 0 ? "idle" : "sad"} style={{ fontSize: "1.45rem", boxShadow: `0 0 0 0.22rem ${INK}` }} />
        </span>
      </At>
    </>
  );
}
