"use client";

/** The last picture. Whoever won has the boat, and everybody else has the lake. */

import { useCallback, useMemo, useRef, useState } from "react";
import type { PlayerId, TableView } from "@/hub/contract";
import { easeOut, Puppet, ramp, useFrames } from "@/party";
import { winners } from "./engine";
import { Figure, labelFor, shapeFor, strike, Tag, useRefs } from "./pocket-figure";
import { lay, nameAt, WIDE, type Shore, type Spot } from "./pocket-stage";
import { Foam, Hull } from "./pocket-world";
import type { View } from "./rules";
import { move, put } from "./scene";
import { Boat } from "./world";

/** Where winners stand, in the units of the boat, and how large they are. The captain keeps his place at 110. More than three don't fit, and then nobody gets the boat. */
const SEATS: readonly (readonly { x: number; size: number }[])[] = [[], [{ x: 214, size: 170 }], [{ x: 178, size: 128 }, { x: 250, size: 128 }], [{ x: 40, size: 112 }, { x: 180, size: 112 }, { x: 246, size: 112 }]];

export function PocketLast({ view, table, me, shore }: { view: View; table: TableView; me: PlayerId; shore: Shore }) {
  const { scores } = view;
  const { calm } = table;
  const { tall } = shore;
  const { best, aboard, wet, at } = useMemo(() => {
    const best = winners(scores);
    const aboard = best.length < SEATS.length ? best : [];
    const wet = table.seats.map((s) => s.id).filter((id) => !aboard.includes(id) && scores[id] !== undefined);
    const line = Math.round(tall * (wet.length > 6 ? 0.45 : 0.49));
    const spots = lay(wet.map((id) => shapeFor(table.seats.find((s) => s.id === id)!.avatar).half), line + 34, tall - 8);
    return { best, aboard, wet, at: { line, spots: Object.fromEntries(wet.map((id, i) => [id, spots[i]])) as Record<PlayerId, Spot> } };
  }, [scores, table.seats, tall]);
  /** The boat is as large as the words above it allow. */
  const k = Math.min(1.14, (at.line - 46) / 172);

  const crowd = wet.length > 6;
  const labels = useMemo(() => {
    const all = table.seats.map((s) => s.name);
    const nameOf = (id: PlayerId) => (id === me ? "You" : (table.seats.find((s) => s.id === id)?.name ?? "Someone"));
    return Object.fromEntries(wet.map((id) => [id, labelFor(nameOf(id), all, at.spots[id].room, crowd ? 0 : `${scores[id]}`.length * 0.6 + 0.35, crowd ? 14 : 15)]));
  }, [wet, at, table.seats, scores, me, crowd]);

  const figure = useRefs<HTMLDivElement>();
  const tag = useRefs<HTMLSpanElement>();
  const boat = useRef<HTMLDivElement>(null);
  const spray = useRef<HTMLDivElement>(null);
  const [born] = useState(() => performance.now() / 1000);
  const draw = useCallback(() => {
    const t = calm ? 60 : performance.now() / 1000;
    const since = calm ? 60 : t - born;
    // It comes in from the left, and then it stays: that is what winning is for.
    const come = 1 - easeOut(ramp(since, 0.1, 1.1));
    const y = calm ? 0 : Math.sin(t * 5) * 3 - 9 * come;
    const turn = calm ? 0 : Math.sin(t * 5 + 0.8) * 1.4 - 5 * come;
    put(boat.current, "transform", `${move(WIDE / 2 - 142 * k - 520 * come, at.line + y)} rotate(${turn.toFixed(2)}deg)`);
    put(spray.current, "transform", `scale(${(calm ? 1 : 1 + Math.sin(t * 19) * 0.05).toFixed(3)})`);
    for (const [i, id] of wet.entries()) {
      const s = at.spots[id];
      const p = { x: s.x, y: s.y + (calm ? 0 : Math.sin(t * 2.1 + i * 1.7) * 2.5), size: s.size, k: 1, lift: 0, turn: 0, flip: 0, wide: 1, tall: 1, out: false, sink: shapeFor(table.who(id).avatar).sink, wet: true };
      strike(figure.current[id], p);
      put(tag.current[id], "display", "block");
      put(tag.current[id], "transform", `${move(nameAt(p.x, labels[id].half), p.y + 4)} translateX(-50%)`);
    }
  }, [born, calm, k, at, wet, table, labels, figure, tag]);
  useFrames(table, draw);

  return (
    <>
      <div ref={boat} className="party-at" style={{ zIndex: 12, transform: "translateX(-40rem)" }}>
        <div ref={spray} className="party-at">
          <svg viewBox="0 0 16 16" className="hang-prop" aria-hidden>
            <g transform={`scale(${k}) translate(136 4)`}>
              <Foam wide={132} />
            </g>
          </svg>
        </div>
        <svg viewBox="0 0 16 16" className="hang-prop" aria-hidden>
          <g transform={`scale(${k})`}>
            <Boat which="boat" duck={best.length ? "steady" : "alone"} />
          </g>
        </svg>
        {/* Up to their hips in the boat: its side is drawn over them. */}
        {aboard.map((id, i) => {
          const { x, size } = SEATS[aboard.length][i];
          return (
            <div key={id} className="party-at" style={{ fontSize: `${(size * k) / 16}rem`, transform: move(x * k, (0.26 * size - 30) * k) }}>
              <div className="hang-aboard">
                <Puppet index={table.who(id).avatar} mood="win" l="up" r="up" still={calm} />
              </div>
            </div>
          );
        })}
        <svg viewBox="0 0 16 16" className="hang-prop" aria-hidden>
          <g transform={`scale(${k})`}>
            <Hull />
          </g>
        </svg>
      </div>
      {wet.map((id) => (
        <Figure key={id} ref={(el) => void (figure.current[id] = el)} avatar={table.who(id).avatar} size={at.spots[id].size} mood={best.includes(id) ? "win" : best.length ? "idle" : "deadpan"} l={best.includes(id) ? "up" : "hang"} r={best.includes(id) ? "up" : "hang"} calm={calm} z={14 + Math.round(at.spots[id].y / 40)} wet />
      ))}
      {wet.map((id) => (
        <Tag key={id} ref={(el) => void (tag.current[id] = el)} label={labels[id]} me={id === me} style={crowd ? { whiteSpace: "normal" } : undefined}>
          <b className={crowd ? "block" : undefined}>{scores[id]}</b>
        </Tag>
      ))}
    </>
  );
}
