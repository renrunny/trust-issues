"use client";

/** Whoever walks through the scene: somebody who is counting spoons, and a flamingo. */

import { useRef } from "react";
import type { TableView } from "@/hub/contract";
import { lerp, ramp, useFrames } from "@/party";
import { DOWN } from "./acting";
import { Somebody, type Look } from "./people";
import { Prop, Put } from "./pieces";
import { move, useMoments, useTurns } from "./scene";
import { FLAMINGO } from "./show";
import { H } from "./stage";
import { Flamingo, PORTRAIT } from "./world";

const PLACES = [330, 880, 560, 1020, 200, 740] as const;
const looking = (to: -1 | 1): Look => ({ mood: "think", face: to, ...(to < 0 ? { l: { pose: "point", n: 1 }, r: DOWN } : { l: DOWN, r: { pose: "point", n: 1 } }) });

/** Up and about in front of the table, looking for whatever it is. Comes in once the seat behind the table is empty. */
export function Stroll({ table, index }: { table: TableView; index: number }) {
  const { calm } = table;
  const turn = useTurns(table, true, 1.7);
  return (
    <Put x={0} y={0} z={36}>
      <div className="forty-stroll" data-out={turn ? undefined : ""} style={{ transform: move(turn ? PLACES[(turn - 1) % PLACES.length] : -260, H + 44) }}>
        <div>
          <Somebody index={index} calm={calm} look={looking(turn % 2 ? 1 : -1)} />
        </div>
      </div>
    </Put>
  );
}

/** It stops where its beak reaches the portrait. */
const STOP = PORTRAIT.x - 46;
const silence = () => {};

/** There is no flamingo. In from the right on tiptoe, and out again before anybody may look. `from` is when the hands went up. */
export function Visitor({ table, from }: { table: TableView; from: number }) {
  const bird = useRef<HTMLDivElement>(null);
  const moments = [
    { at: from + FLAMINGO.in, name: "stare" },
    { at: from + FLAMINGO.bite, name: "bite" },
    { at: from + FLAMINGO.out, name: "out" },
  ];
  const past = useMoments(table, moments, table.step, silence);
  useFrames(table, (now) => {
    const el = bird.current;
    if (!el) return;
    const t = now - from;
    const { from: enter, in: at, out, to } = FLAMINGO;
    el.style.visibility = t > enter && t < to ? "visible" : "hidden";
    const x = t < at ? lerp(1470, STOP, ramp(t, enter, at)) : lerp(STOP, 1510, ramp(t, out, to));
    el.style.transform = move(table.calm ? STOP : x, 520);
    if (table.calm) el.style.opacity = String(Math.min(ramp(t, enter, enter + 0.6), 1 - ramp(t, to - 0.6, to)));
  });
  const out = past("out");
  return (
    <Put ref={bird} x={0} y={0} z={45} style={{ visibility: "hidden" }}>
      <Prop>
        <g transform={out ? "scale(-1 1)" : undefined}>
          <Flamingo mood={out || !past("stare") ? "walk" : past("bite") ? "bite" : "stare"} />
        </g>
      </Prop>
    </Put>
  );
}
