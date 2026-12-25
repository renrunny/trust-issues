"use client";

/**
 * The replay: a washing line across the TV, right under the words. Every
 * portrait is pegged where its hand went up (see pegs() in stage.ts). The good
 * stretch in the middle of the line is only painted once the last one hangs
 * there, so that nobody knows before the end how it went.
 */

import { useMemo, type ReactNode } from "react";
import type { Mood } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import type { TableView } from "@/hub/contract";
import { Avatar } from "@/hub/kit";
import { SCENE } from "@/party";
import { ZONES, type Heave } from "./engine";
import { pegs, ropeAt } from "./stage";
import { gapText } from "./words";

const MIDDLE = SCENE.w / 2;
const rem = (n: number) => `${n / 16}rem`;

/** A piece of the line, a little past the edges of the scene if need be. */
function piece(from: number, to: number): string {
  const n = Math.max(2, Math.ceil((to - from) / 90));
  return Array.from({ length: n + 1 }, (_, i) => {
    const x = from + ((to - from) * i) / n;
    return `${i ? "L" : "M"}${x.toFixed(1)} ${ropeAt(x).toFixed(1)}`;
  }).join("");
}

/** Part of the line in another color: this near to the middle is worth something. */
function Good({ from, to, colour, width }: { from: number; to: number; colour: string; width: number }) {
  return (
    <>
      <path d={piece(from, to)} stroke={INK} strokeWidth={width + 7} />
      <path d={piece(from, to)} stroke={colour} strokeWidth={width} />
    </>
  );
}

export function Strip({ result, hung, table, leaving }: { result: Heave; /** How many of them are up. */ hung: number; table: TableView; /** Everything has been said: make room for the bear. */ leaving: boolean }) {
  const { size, at, scale } = useMemo(() => pegs(result), [result]);
  const all = hung >= at.length && at.length > 1;
  const calm = table.calm ? "" : undefined;
  const pays = all && result.tier !== "few";
  const last = at.at(-1);
  const gold = ZONES.gold.within * scale;
  const near = ZONES.near.within * scale;
  return (
    <div className="heavy-strip" data-leaving={leaving ? "" : undefined} data-calm={calm}>
      <svg className="heavy-cover" viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} style={{ zIndex: 1 }} aria-hidden>
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d={piece(-60, SCENE.w + 60)} stroke={INK} strokeWidth="9" />
          <path d={piece(-60, SCENE.w + 60)} stroke="#8d87b8" strokeWidth="3.5" />
          {pays && (
            <g className="heavy-good" data-calm={calm}>
              {/* Everybody is paid the same for a perfect one, so the gold reaches all of them. */}
              {result.tier === "perfect" ? (
                <Good from={Math.min(MIDDLE - gold, at[0].x - 16)} to={Math.max(MIDDLE + gold, last!.x + 16)} colour="#ffcc3d" width={10} />
              ) : (
                <>
                  <Good from={MIDDLE - near} to={MIDDLE + near} colour="#fff1cf" width={5} />
                  <Good from={MIDDLE - gold} to={MIDDLE + gold} colour="#ffcc3d" width={10} />
                </>
              )}
            </g>
          )}
        </g>
      </svg>
      {at.slice(0, hung).map((p) => (
        <Hung key={p.id} index={table.who(p.id).avatar} x={p.x} to={p.to} drop={p.drop} size={size} calm={table.calm} />
      ))}
      {all && result.gap !== null && result.gap >= 0.1 && (
        <p className="heavy-gap" style={{ transform: `translate(${rem(last!.to + size / 2 + 12)}, ${rem(ropeAt(last!.to) + last!.drop + size / 2)}) translateY(-50%)` }}>
          {gapText(result.gap)}
        </p>
      )}
      {result.strays.map((id, i) => (
        <div key={id} style={{ position: "absolute", zIndex: 2, transform: `translate(${rem(54 + i * 74)}, 0) rotate(${10 - i * 4}deg)`, transformOrigin: `0 ${rem(ropeAt(54))}` }}>
          <Hung index={table.who(id).avatar} x={0} to={0} drop={26} size={58} calm={table.calm} mood="shock" y={ropeAt(54 + i * 74)} />
        </div>
      ))}
    </div>
  );
}

/** A clothespin at the moment itself, a string, and whoever it was. The faces hang in front of everybody's strings. */
function Hung({ index, x, to, drop, size, calm, mood, y = ropeAt(x) }: { index: number; x: number; to: number; drop: number; size: number; calm: boolean; mood?: Mood; y?: number }) {
  const part = (z: number, children: ReactNode) => (
    <div className="heavy-peg" data-calm={calm ? "" : undefined} style={{ zIndex: z, transform: `translate(${rem(x)}, ${rem(y)})` }}>
      <div>{children}</div>
    </div>
  );
  return (
    <>
      {part(
        2,
        <svg viewBox="-10 -10 20 20" style={{ position: "absolute", left: rem(-10), top: rem(-10), width: rem(20), height: rem(20), overflow: "visible" }} aria-hidden>
          <path d={`M0 0L${to - x} ${drop + 8}`} stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
          <rect x="-5" y="-9" width="10" height="18" rx="3" fill="#e0a060" stroke={INK} strokeWidth="3" />
        </svg>,
      )}
      {part(3, <Avatar index={index} mood={mood} style={{ position: "absolute", left: rem(to - x - size / 2), top: rem(drop), fontSize: rem(size / 1.8), boxShadow: `0 0 0 0.18rem ${INK}` }} />)}
    </>
  );
}
