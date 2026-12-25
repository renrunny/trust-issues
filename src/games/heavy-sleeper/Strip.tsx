"use client";

/**
 * The replay: a washing line across the top of the TV. Every portrait is pegged
 * where its hand went up (see pegs() in stage.ts). What it was worth is only
 * painted once the last one hangs there, so that nobody knows before the end
 * how it went.
 */

import { useMemo } from "react";
import type { Mood } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import type { TableView } from "@/hub/contract";
import { Avatar } from "@/hub/kit";
import { SCENE } from "@/party";
import { ZONES, type Heave } from "./engine";
import { pegs, ROPE, STRING } from "./stage";
import { gapText } from "./words";

const MIDDLE = SCENE.w / 2;
const rem = (n: number) => `${n / 16}rem`;

export function Strip({ result, hung, table, times }: { result: Heave; /** How many of them are up. */ hung: number; table: TableView; times: 1 | 2 }) {
  const { size, at, scale, bottom } = useMemo(() => pegs(result), [result]);
  const all = hung >= at.length && at.length > 0;
  const calm = table.calm ? "" : undefined;
  const wide = all && result.gap !== null && result.gap > 0.1;
  const pays = all && result.gap !== null && result.tier !== "few" && result.tier !== "nobody";
  const first = at[0]?.x ?? MIDDLE;
  const last = at[at.length - 1]?.x ?? MIDDLE;
  const { gold, near } = ZONES;
  const zone = (within: number, n: number, z: number, edge = within * scale) => (
    <div key={n} className="heavy-zone" data-calm={calm} style={{ left: rem(MIDDLE - edge), top: rem(ROPE), width: rem(edge * 2), height: rem(bottom - ROPE + 34), background: n === gold.points ? "#ffcc3d" : "#d9cfe8", zIndex: z }}>
      {(z === 1 ? ["left", "right"] : ["left"]).map((side) => (
        <span key={side} style={{ [side]: 0, width: z === 1 ? rem((near.within - gold.within) * scale) : "100%" }}>
          +{n * times}
        </span>
      ))}
    </div>
  );
  return (
    <div className="absolute inset-0" style={{ zIndex: 50 }}>
      <svg className="party-paint absolute inset-0 size-full" viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} style={{ overflow: "visible", zIndex: 3 }} aria-hidden>
        <path d={`M-40 ${ROPE - 5}Q${MIDDLE} ${ROPE + 5} ${SCENE.w + 40} ${ROPE - 5}`} fill="none" stroke={INK} strokeWidth="9" />
        <path d={`M-40 ${ROPE - 5}Q${MIDDLE} ${ROPE + 5} ${SCENE.w + 40} ${ROPE - 5}`} fill="none" stroke="#f3e6c8" strokeWidth="4" />
        {wide && <path d={`M${first} ${ROPE - 6}V${ROPE - 15}H${last}V${ROPE - 6}`} fill="none" stroke="#fff6dd" strokeWidth="4" strokeLinejoin="round" />}
      </svg>
      {wide && (
        <p className="font-display absolute text-center text-[1.6rem] leading-none font-extrabold" style={{ left: rem((first + last) / 2 - 120), width: rem(240), top: rem(-8) }}>
          {gapText(result.gap)}
        </p>
      )}
      {/* Everybody is paid the same for a perfect one, so it is one color around all of them. */}
      {pays && result.tier === "perfect" && zone(gold.within, gold.points, 2, Math.max(gold.within * scale, ...at.map((p) => Math.abs(p.to - MIDDLE) + size / 2 + 16)))}
      {pays && result.tier !== "perfect" && zone(near.within, near.points, 1)}
      {pays && result.tier !== "perfect" && zone(gold.within, gold.points, 2)}
      {at.slice(0, hung).map((p) => {
        const top = STRING + p.row * (size + 3);
        return [
          <div key={`${p.id}:peg`} className="heavy-peg" data-calm={calm} style={{ transform: `translate(${rem(p.x)}, ${rem(ROPE)})`, zIndex: 4 }}>
            <Peg x={p.to - p.x} y={top + 6} />
          </div>,
          <div key={p.id} className="heavy-peg" data-calm={calm} style={{ transform: `translate(${rem(p.to)}, ${rem(ROPE)})`, zIndex: 5 }}>
            <Face index={table.who(p.id).avatar} size={size} top={top} />
          </div>,
        ];
      })}
      {result.strays.map((id, i) => (
        <div key={id} className="absolute" style={{ left: rem(54 + i * 74), top: rem(ROPE - 2), zIndex: 5, transform: "rotate(13deg)", transformOrigin: "0 0" }}>
          <Peg x={0} y={40} />
          <Face index={table.who(id).avatar} size={58} top={34} mood="shock" />
        </div>
      ))}
    </div>
  );
}

function Face({ index, size, top, mood }: { index: number; size: number; top: number; mood?: Mood }) {
  return <Avatar index={index} mood={mood} style={{ position: "absolute", left: rem(-size / 2), top: rem(top), fontSize: rem(size / 1.8), boxShadow: `0 0 0 0.18rem ${INK}` }} />;
}

/** A clothespin, and a string down to where the portrait is. */
function Peg({ x, y }: { x: number; y: number }) {
  return (
    <svg viewBox="-10 -10 20 20" style={{ position: "absolute", left: rem(-10), top: rem(-10), width: rem(20), height: rem(20), overflow: "visible" }} aria-hidden>
      <path d={`M0 0L${x} ${y}`} stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <rect x="-5" y="-7" width="10" height="17" rx="3" fill="#e0a060" stroke={INK} strokeWidth="3" />
    </svg>
  );
}
