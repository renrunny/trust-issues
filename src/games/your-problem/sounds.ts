"use client";

/** What the car sounds like, for those who have turned the sound on. Everything here can also be seen. */

import { useEffect, useMemo, useRef } from "react";
import type { TableView } from "@/hub/contract";
import { bell, fx, hiss, midi, tone, tuba, useBeats, useDrone } from "@/party";
import type { Thumb } from "./car";
import { falling, FALL_SECONDS, FINALE, SHOW, weightOf, type Layer } from "./engine";
import { sidesOf } from "./play";
import type { View } from "./rules";
import { hitsOf } from "./stage";

/** Some of them have something to say when they land. */
function land(id: string, weight: number): void {
  fx.thud(0, 0.3 + weight * 0.1);
  if (id === "piano") [48, 54, 59, 61, 68].forEach((n) => tone({ f: midi(n), len: 1.4, type: "triangle", gain: 0.13, attack: 0.003 }));
  else if (id === "tuba") tuba(34, 0.03, 0.5);
  else if (id === "goose") [0, 0.16].forEach((at) => tone({ f: 330, at, len: 0.13, type: "sawtooth", gain: 0.16, to: 250, attack: 0.01 }));
  else if (id === "chicken") tone({ f: 700, len: 0.35, type: "square", gain: 0.1, to: 1150, attack: 0.02 });
  else if (id === "accordion") [57, 60, 64].forEach((n) => tone({ f: midi(n), len: 0.6, type: "sawtooth", gain: 0.07, attack: 0.08 }));
  else if (weight >= 3) fx.creak(0.12, 0.4, 0.1);
}
const tray = (at = 0) => tone({ f: 1450, at, len: 0.16, type: "triangle", gain: 0.16, attack: 0.002 });
/** Two notes, the second one lower: the bend. */
const whistle = (): void => {
  for (const n of [69, 72, 76]) tone({ f: midi(n), len: 0.9, type: "sine", gain: 0.09, attack: 0.09, vibrato: [5, 6] });
  hiss({ len: 0.9, f: 1900, gain: 0.05, attack: 0.1 });
};
const brakes = (): void => tone({ f: 2100, len: 1.6, type: "sawtooth", gain: 0.05, to: 1500, attack: 0.2, vibrato: [23, 60] });

type Cue = readonly [number, () => void];

export function useSounds(view: View, table: TableView, me: string, thumb: Thumb | null): void {
  const { phase, show, mine } = view;
  const told = useRef(0);
  useEffect(() => {
    if (!thumb || !mine || told.current === thumb.stamp) return;
    told.current = thumb.stamp;
    if (performance.now() - thumb.stamp > 300) return;
    const piece = mine.hand[thumb.i];
    fx.whoosh(0, FALL_SECONDS, 0.12);
    setTimeout(() => {
      if (Math.abs(thumb.x) > 1) return fx.crash(0, 0.2);
      land(piece.id, weightOf(piece));
      tray(0.42);
    }, FALL_SECONDS * 1000);
  }, [thumb, mine]);

  const act = useMemo(() => (phase === "show" && show ? sidesOf(show, me) : null), [phase, show, me]);
  useDrone(table, phase === "show" && !!act, "cello", 74, 0.16);
  const cues = useMemo((): Cue[] => {
    if (!act) return [];
    const list: Cue[] = [
      [0.1, () => fx.creak(0, 1.25, 0.16)],
      [SHOW.slide + 0.1, act.last ? brakes : whistle],
    ];
    const down = (layers: readonly Layer[], from: number) => {
      const { hits, last } = hitsOf(layers);
      hits.forEach((s, i) => list.push([from + s, () => (i === last ? fx.pop(0, 0.4) : i % 2 ? fx.crash(0, 0.24) : fx.thud(0, 0.25 + 0.1 * weightOf(layers[i])))]));
    };
    if (act.mine.fell) down(act.mine.layers, SHOW.tip);
    else if (act.mine.saved) list.push([SHOW.tip + 0.5, () => fx.ding()]);
    const won = (from: number, n: number) => Array.from({ length: n }, (_, i) => list.push([from + i * 0.08, () => fx.pop(0, 0.16)]));
    if (act.mine.points) list.push([SHOW.tell, () => bell(76, 0, 0.25)]);
    if (act.mine.saved) won(SHOW.tell + 0.7, act.mine.pot);
    if (act.right.fell) won(SHOW.tell + 1, act.right.pot);
    if (falling(act.next.lean) && !act.last) list.push([SHOW.dock, () => fx.creak(0, 0.6, 0.2)]);
    if (act.last) {
      if (act.last.mine.fell) down(act.last.mine.layers, FINALE.fall);
      if (act.last.right.pot) won(FINALE.tellFall + 1, act.last.right.pot);
      list.push([FINALE.bow, () => fx.fanfare(0, 0.18)]);
    }
    return list.sort((a, b) => a[0] - b[0]);
  }, [act]);
  useBeats(table, cues.map((c) => c[0]), (i) => cues[i]?.[1](), `${table.step}:sound`);
}
