"use client";

/** The kettle's lid. Up at the pop, out of sight behind the counter, and a good second later down on its owner's head. */

import { useRef } from "react";
import type { TableView } from "@/hub/contract";
import { easeOut, lerp, ramp, useFrames } from "@/party";
import { crownAt } from "./figure";
import { put, shift } from "./scene";
import type { Spot } from "./stage";
import { Lid, LID, THINGS } from "./things";

const UP = 0.25;
const DOWN = 0.4;
/** From the moment it starts to fall until it lies still. */
export const LID_LANDS = DOWN + 0.24;

/** Whoever sits under the counter loses it behind the counter, everybody else above the curtain rail. In scene units. */
const hideout = (x: number): number => (x > 250 && x < 966 ? 150 : -40);

/** Where it comes to rest on somebody, in station units. */
export function lidOn(avatar: number): { x: number; y: number } {
  const { seat } = THINGS.kettle;
  const { x, y } = crownAt(avatar, seat);
  return { x, y: y + 6 * seat.f };
}

/** `to` is where it comes to rest, in station units. `pop` and `gag` are seconds of the result. */
export function LidFlight({ table, spot, to, pop, gag, hide }: { table: TableView; spot: Spot; to: { x: number; y: number }; pop: number; gag: number; /** On another stage than the TV's: how high it goes to be out of sight, and the lower edge of what it is behind there. */ hide?: { y: number; below: number } }) {
  const place = useRef<HTMLDivElement>(null);
  const lid = useRef<HTMLDivElement>(null);
  useFrames(table, (p) => {
    const rising = p < gag;
    const x = rising ? LID.x : to.x;
    const top = ((hide?.y ?? hideout(spot.x + x * spot.k)) - spot.y) / spot.k;
    const up = ramp(p, pop, pop + UP);
    const hop = Math.sin(Math.PI * ramp(p, gag + DOWN, gag + LID_LANDS));
    const y = rising ? lerp(LID.y, top, easeOut(up)) : lerp(top, to.y, ramp(p, gag, gag + DOWN) ** 2) - 14 * hop;
    const turn = rising ? 50 * up : -28 * (1 - ramp(p, gag, gag + DOWN)) + 7 * hop;
    put(lid.current, "transform", shift(x, y, ` rotate(${turn.toFixed(1)}deg)`));
    put(place.current, "opacity", rising && up === 1 ? "0" : "1");
    // Behind the counter up there, in front of the smoke and of its owner down here.
    put(place.current, "z-index", spot.y + y * spot.k < (hide?.below ?? 232) ? "13" : "27");
  });
  return (
    <div ref={place} className="hum-place" style={{ transform: `translate(${spot.x / 16}rem, ${spot.y / 16}rem)`, fontSize: `${spot.k}rem` }}>
      <div ref={lid} className="hum-layer" data-part="">
        <svg viewBox="-150 -260 300 280" aria-hidden>
          <Lid />
        </svg>
      </div>
    </div>
  );
}
