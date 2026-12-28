"use client";

/** Everybody's window during the show, and my own when it fills my phone. */

import type { SeatView } from "@/hub/contract";
import type { Mood } from "@/hub/kit";
import { Gain } from "@/party";
import { CUT, Person, type Hands } from "./person";
import { u, type Parts } from "./scene";
import { figureIn, numberSize, PUSHED, sizeFor, WIDE, type Box } from "./stage";
import { Blind, DARK, Glow, Prop, Room, Sash, Sill, Spot, Stones } from "./world";

export interface Act {
  mood: Mood;
  hands: Hands;
}

/** Where a figure stands so that the sill cuts it off. */
const standing = (box: Pick<Box, "w" | "h">, size: number, cut = CUT) => ({ left: u(box.w / 2 - size / 2), top: u(box.h - (cut / 200) * size) });

/**
 * From the back to the front: the room, the number, whoever lives there, the
 * blind, and in front of that somebody who has just shouted. They have opened
 * the window but not the blind: nobody has seen their number yet.
 */
export function HouseWindow({ seat, label, box, sill, small, parts, n, wide, act, out, away, gain, closed }: { seat: SeatView; label: string; box: Box; sill: number; /** A small phone. */ small: boolean; parts: Parts; /** Null when they have no number in this. */ n: number | null; /** The number is too wide for the window. */ wide: boolean; act: Act; /** They lean out in front of the blind. */ out: Act | null; /** Nobody is in, or left out of this. */ away: boolean; gain: number | null; /** Its glass is about to come down, in front of somebody who can't look. */ closed: boolean }) {
  const { id } = seat;
  const size = figureIn(box);
  const text = n === null ? "" : String(n);
  const head = box.h - size * 0.83;
  const digits = (name: string) => (
    <div className="nine-cats-window-number" style={{ top: u(6), width: u(box.w), height: u(Math.max(40, head - 4)) }}>
      <b ref={parts.hold(name)} style={{ fontSize: u(Math.min(numberSize(wide ? "00" : text, { w: box.w - (box.w > 100 ? 24 : 12), h: Math.max(38, head - 10) }), box.w)) }}>{text}</b>
    </div>
  );
  return (
    <Spot x={box.x} y={box.y} z={5}>
      {wide && (
        <Spot ref={parts.hold(`${id}:glow`)} style={{ opacity: 0 }}>
          <Glow w={box.w} h={box.h} out={PUSHED} />
        </Spot>
      )}
      <div className="nine-cats-opening" style={{ width: u(box.w), height: u(box.h) }}>
        <Room w={box.w} h={box.h} lit={!away} />
        {n !== null && digits(`${id}:n`)}
        {n !== null && (
          <div className="nine-cats-stand" style={standing(box, size)}>
            <div ref={parts.hold(`${id}:in`)} className="nine-cats-lean">
              <Person index={seat.avatar} mood={act.mood} hands={act.hands} size={u(size)} parts={parts} name={`${id}:in`} />
            </div>
          </div>
        )}
        <div ref={parts.hold(`${id}:blind`)} className="nine-cats-blind">
          <Blind w={box.w} h={box.h} step={box.h > 200 ? 13 : 10} />
        </div>
        {closed && (
          <div ref={parts.hold(`${id}:sash`)} className="nine-cats-blind" style={{ opacity: 0 }}>
            <Sash w={box.w} h={box.h} />
          </div>
        )}
        <div ref={parts.hold(`${id}:shade`)} className="nine-cats-shade" style={{ background: DARK }} />
      </div>
      {/* Once more, for the moment in which it no longer fits */}
      {wide && digits(`${id}:burst`)}
      <Stones w={box.w} h={box.h} sill={0} parts={parts} name={id} />
      {out && (
        <div className="nine-cats-ledge" style={{ width: u(box.w), height: u(box.h + 8) }}>
          <div className="nine-cats-stand" style={standing(box, size, CUT + 4)}>
            <div ref={parts.hold(`${id}:out`)} className="nine-cats-lean">
              <Person index={seat.avatar} mood={out.mood} hands={out.hands} size={u(size)} parts={parts} name={`${id}:out`} />
            </div>
          </div>
        </div>
      )}
      <Prop>
        <Sill w={box.w} h={box.h} sill={sill} />
      </Prop>
      <span className="nine-cats-name" data-away={away ? "" : undefined} style={{ top: u(box.h), width: u(box.w + 10), height: u(sill - 1), fontSize: u(sizeFor(label, box.w + 4, { most: sill > 20 ? 17 : 14.5, least: 11 })) }}>
        {label}
      </span>
      {gain !== null && gain > 0 && (
        <span className="nine-cats-gain" style={{ left: u(box.w / 2), top: u(sill <= 20 ? -13 : small ? -20 : -34) }}>
          <Gain n={gain} size={sill <= 20 ? 1.6 : small ? 2.2 : box.w > 100 ? 3 : 2.6} />
        </span>
      )}
    </Spot>
  );
}

/** The sill of my own window, at the bottom of my phone, and the light that comes out between it and the blind. */
const NEAR_SILL = 34;
export const NEAR_GAP = 12;

/** My window, as large as my phone: my number, the blind over it, and in front of that me, if I have just thrown a shoe. */
export function Near({ h, parts, seat, shouts, number, unit }: { h: number; parts: Parts; seat: SeatView; shouts: boolean; number: string | null; unit: string }) {
  const size = 360;
  const sill = h - NEAR_SILL;
  return (
    <div ref={parts.hold("near")} className="nine-cats-near" style={{ height: u(h), visibility: "hidden" }}>
      <Room w={WIDE} h={h} />
      {number !== null && (
        <div className="nine-cats-near-number" style={{ height: u(sill) }}>
          <b style={{ fontSize: u(numberSize(number.padStart(2, "0"), { w: WIDE - 30, h: sill * 0.64 })) }}>{number}</b>
          <span style={{ fontSize: u(sizeFor(unit, WIDE - 40, { most: 40, least: 22, lines: 2 })) }}>{unit}</span>
        </div>
      )}
      <div ref={parts.hold("near:blind")} className="nine-cats-blind">
        <Blind w={WIDE} h={sill - NEAR_GAP} step={26} />
      </div>
      {shouts && (
        <div className="nine-cats-stand" style={{ zIndex: 5, left: u(WIDE / 2 - size / 2), top: u(sill - (CUT / 200) * size) }}>
          <div ref={parts.hold("near:body")} className="nine-cats-lean">
            <Person index={seat.avatar} mood="point" hands="up" size={u(size)} parts={parts} name="near" />
          </div>
        </div>
      )}
      <Spot y={sill} z={6}>
        <Prop>
          <Sill w={WIDE} h={0} sill={NEAR_SILL + 10} lip={6} />
        </Prop>
      </Spot>
    </div>
  );
}
