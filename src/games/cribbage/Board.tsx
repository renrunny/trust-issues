"use client";

/** The cribbage board: real wood, a lane for each player, two pegs each, the skunk line and the last hole. */

import { useEffect, useId, useState, type CSSProperties } from "react";
import { FaceArt, memberOf, type Mood } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TableView } from "@/hub/contract";
import { useCalm } from "@/hub/kit";
import { Skunk } from "./Skunk";
import { boardOf, groove, holeAt, leans, lineAt, run, type Board as Plan, type Spot } from "./holes";

/** One colour each, by seat: their lane, their pegs and the ring round their face. */
export const LANES = ["#ff5a3c", "#35a7ff", "#fffaf0", "#37d67a"] as const;

export interface Runner {
  id: PlayerId;
  /** The front peg. */
  at: number;
  /** The back peg: where they were before their last points. */
  back: number;
  /** Written beside the front peg for as long as it is there: "+4". */
  plus?: number;
  mood?: Mood;
}

const HOP_MS = 105;

/** For gradients and clips. What React makes up has characters in it that don't work everywhere. */
const useSafeId = (): string => `cb${useId().replace(/\W/g, "")}`;

/** Everybody goes from hole to hole instead of jumping. A phone that has only just come back starts where the pegs are now. */
function useWalks(to: readonly number[], calm: boolean): readonly number[] {
  const [at, setAt] = useState(to);
  const goal = to.join();
  const here = at.join();
  useEffect(() => {
    if (goal === here) return;
    const goals = goal.split(",").map(Number);
    const step = (from: number | undefined, end: number) => (calm || from === undefined || end < from ? end : Math.min(end, from + 1));
    const timer = setTimeout(() => setAt((was) => goals.map((end, i) => step(was[i], end))), HOP_MS);
    return () => clearTimeout(timer);
  }, [goal, here, calm]);
  return at;
}

const place = (p: Spot): CSSProperties => ({ transform: `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)` });

function BackPeg({ spot, colour }: { spot: Spot; colour: string }) {
  return (
    <g className="cb-back" style={place(spot)}>
      <ellipse cx="2" cy="1" rx="5" ry="2.5" fill="#00000055" />
      <path d="M-2 0-3-9H3L2 0Z" fill={colour} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
      <circle cy="-10" r="4.6" fill={colour} stroke={INK} strokeWidth="1.5" />
      <circle cx="-1.4" cy="-11.6" r="1.2" fill="#fff" opacity="0.85" />
    </g>
  );
}

/** With somebody's face on it, so that nobody has to ask whose it is. */
function FrontPeg({ spot, colour, avatar, mood = "idle", me, odd, lean }: { spot: Spot; colour: string; avatar: number; mood?: Mood; me: boolean; /** Every other hole: starts the next hop. */ odd: boolean; /** To the right, out of the way of the face beside it. */ lean: number }) {
  const id = useSafeId();
  const m = memberOf(avatar);
  const w = m.crop.w * 1.04;
  return (
    <g className="cb-peg" style={place(spot)}>
      <ellipse cx="3" cy="1" rx="8" ry="3.2" fill="#00000060" />
      <g className="cb-hop" data-odd={odd ? "" : undefined}>
        <path d={`M-2.5 1 ${lean - 3.5}-9H${lean + 3.5}L2.5 1Z`} fill={colour} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
        <g className="cb-face" style={{ transform: `translateX(${lean}px)` }}>
          <clipPath id={id}>
            <circle cy="-13" r="9.5" />
          </clipPath>
          <circle cy="-13" r={me ? 13.2 : 12} fill={INK} />
          <circle cy="-13" r={me ? 12 : 10.8} fill={colour} />
          <circle cy="-13" r="9.5" fill={m.color} />
          <g clipPath={`url(#${id})`}>
            <svg x="-9.5" y="-22.5" width="19" height="19" viewBox={`${m.crop.x - w / 2} ${m.crop.y - w / 2} ${w} ${w}`}>
              {m.body}
              <FaceArt member={m} mood={mood} lively={false} />
              {m.over}
            </svg>
          </g>
        </g>
      </g>
    </g>
  );
}

/** What somebody has just got, beside the face on the peg. */
function Plus({ spot, points, left }: { spot: Spot; points: number; left: boolean }) {
  return (
    <g className="cb-peg" style={place(spot)}>
      <g transform={`translate(${left ? -33 : 33} -14)`}>
        <g key={points} className="cb-plus">
          <rect x="-18" y="-12" width="36" height="24" rx="12" fill="#ffcc3d" stroke={INK} strokeWidth="2" />
          <text y="5.8" textAnchor="middle" fontSize="16.5" fontWeight="800" fontFamily="var(--ff-display), system-ui, sans-serif" fill="#2e2000">
            +{points}
          </text>
        </g>
      </g>
    </g>
  );
}

function Wood({ board, id }: { board: Plan; id: string }) {
  const { w, h } = board;
  const r = h / 2;
  const shape = `M14 0H${w - r}A${r} ${r} 0 0 1 ${w - r} ${h}H14Q0 ${h} 0 ${h - 14}V14Q0 0 14 0Z`;
  return (
    <>
      <linearGradient id={`${id}w`} x1="0" y1="0" x2="0.25" y2="1">
        <stop offset="0" stopColor="#edb56c" />
        <stop offset="0.55" stopColor="#d99749" />
        <stop offset="1" stopColor="#c07c34" />
      </linearGradient>
      <path d={shape} transform="translate(0 6)" fill="#6f3f17" stroke={INK} strokeWidth="3" />
      <path d={shape} fill={`url(#${id}w)`} stroke={INK} strokeWidth="3" />
      {/* The grain. */}
      <g fill="none" stroke="#8d541d" strokeWidth="1.2" opacity="0.38" strokeLinecap="round">
        <path d={`M10 ${h * 0.13}Q${w * 0.3} ${h * 0.05} ${w * 0.55} ${h * 0.12}T${w - r} ${h * 0.08}`} />
        <path d={`M8 ${h * 0.9}Q${w * 0.35} ${h * 0.99} ${w * 0.6} ${h * 0.92}T${w - r} ${h * 0.94}`} />
        <path d={`M44 ${r - 4}Q${w * 0.32} ${r - 10} ${w * 0.5} ${r - 2}T${w - r - 26} ${r - 5}`} />
        <path d={`M44 ${r + 6}Q${w * 0.3} ${r + 1} ${w * 0.52} ${r + 7}T${w - r - 30} ${r + 4}`} />
      </g>
      <path d={`M14 3H${w - r}A${r - 3} ${r - 3} 0 0 1 ${w - 5} ${r - 8}`} fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.35" />
    </>
  );
}

export function Board({ runners, target, skunkLine, table, me }: { runners: readonly Runner[]; target: number; skunkLine: number; table: Pick<TableView, "who" | "calm">; me: PlayerId }) {
  const soft = useCalm();
  const id = useSafeId();
  const board = boardOf(target, runners.length);
  const here = useWalks(runners.map((r) => r.at), soft || table.calm);
  const small = target > 61;
  const [from, to] = lineAt(board, skunkLine);
  const bent = skunkLine === (target + 1) / 2;
  const line = `M${from.x} ${from.y}L${to.x} ${to.y}`;
  const spots = runners.map((r, lane) => holeAt(board, lane, here[lane] ?? r.at));
  const lean = leans(spots);
  const faces = spots.map((p, lane) => ({ x: p.x + lean[lane], y: p.y }));
  // Where they are going, not where they are: what stands beside a face must not change sides on the way.
  const goals = runners.map((r, lane) => holeAt(board, lane, r.at));
  const leanThere = leans(goals);
  const there = goals.map((p, lane) => ({ x: p.x + leanThere[lane], y: p.y }));
  const taken = (lane: number, dx: number) => there[lane].x + dx < 14 || there.some((f, i) => i !== lane && Math.abs(f.x - there[lane].x - dx) < 28 && Math.abs(f.y - there[lane].y) < 22);
  // Mine is drawn last, so that nobody stands in front of it.
  const lanes = runners.map((r, lane) => ({ r, lane, colour: LANES[lane], at: here[lane] ?? r.at })).sort((a, b) => Number(a.r.id === me) - Number(b.r.id === me));
  return (
    <svg className="cb-board" viewBox={`0 0 ${board.w} ${board.h + 7}`} role="img" aria-label={`The board, to ${target}: ${runners.map((r) => `${table.who(r.id).name} ${r.at}`).join(", ")}`}>
      <Wood board={board} id={id} />
      {lanes.map(({ r, lane, colour, at }) => {
        const { done, all } = run(board, lane, at);
        return (
          <g key={r.id} fill="none" strokeLinecap="round">
            <path d={groove(board, lane)} stroke="#7a4516" strokeWidth="9" opacity="0.5" />
            <path d={groove(board, lane)} className="cb-run" stroke={colour} strokeWidth="6" style={{ strokeDasharray: `${all.toFixed(1)} ${(all + 20).toFixed(1)}`, strokeDashoffset: (all - done).toFixed(1) }} />
          </g>
        );
      })}
      <g stroke={INK} strokeWidth="5" strokeLinecap="round">
        <path d={line} />
        <path d={line} stroke="#fff" strokeWidth="2.2" strokeDasharray="4 5" />
      </g>
      <Skunk x={bent ? from.x - 24 : from.x} y={bent ? board.bend.y - 1 : from.y - 12} />
      <g fill="#33190a">
        {lanes.map(({ lane }) =>
          Array.from({ length: target + 1 }, (_, n) => {
            const p = holeAt(board, lane, n - 1);
            return <circle key={`${lane}.${n}`} cx={p.x.toFixed(1)} cy={p.y.toFixed(1)} r={small ? 1.4 : 2.3} />;
          }),
        )}
      </g>
      <g transform={`translate(${board.finish.x} ${board.finish.y})`}>
        <circle r="14" fill="#ffcc3d" stroke={INK} strokeWidth="2.5" />
        {!here.some((at) => at >= target) && (
          <text y={small ? 4.5 : 5.5} textAnchor="middle" fontSize={small ? 12.5 : 15.5} fontWeight="800" fontFamily="var(--ff-display), system-ui, sans-serif" fill="#2e2000">
            {target}
          </text>
        )}
      </g>
      {lanes.map(({ r, lane, colour }) => (
        <BackPeg key={r.id} colour={colour} spot={holeAt(board, lane, r.back === r.at ? r.back - 1 : r.back)} />
      ))}
      {lanes.map(({ r, lane, colour, at }) => {
        const spot = holeAt(board, lane, at);
        return <FrontPeg key={r.id} spot={spot} colour={colour} avatar={table.who(r.id).avatar} mood={r.mood} me={r.id === me} odd={at % 2 === 1} lean={lean[lane]} />;
      })}
      {/* On top of everything, where it hides nobody if there is such a place. */}
      {runners.map((r, lane) => r.plus !== undefined && <Plus key={r.id} spot={faces[lane]} points={r.plus} left={there[lane].x > board.w - 70 || (taken(lane, 33) && !taken(lane, -33))} />)}
    </svg>
  );
}
