"use client";

/**
 * The near edge of the bar, with my coaster on it. It carries the only secret of
 * the game, so on every phone it looks and moves the same at the same time. Only
 * under a thumb does the coaster turn over, and a slip of paper comes up behind
 * the edge, high enough for the thumb not to cover it.
 */

import { useState } from "react";
import type { SeatView, TableView } from "@/hub/contract";
import { Pad, ramp, useFrames, easeInOut } from "@/party";
import { Coaster, CoasterFace } from "./members";
import { move, put, size, turn, u, type Parts } from "./scene";
import { fitIn, WIDE } from "./stage";
import { Bar, CREAM, ink, Prop, Spot } from "./world";
import { Said, said } from "./words";

const SLIP = 104;
/** The coaster takes so long to spin, in seconds. */
export const SPIN = 0.75;

export function Strip({ y, h, table, me, parts, says, secret, open, spin, gone }: {
  /** The far edge of the bar, and how much of it there is. */
  y: number;
  h: number;
  table: TableView;
  me: SeatView;
  parts: Parts;
  /** What it says to everybody. */
  says: string | null;
  /** What it says to me, while I hold it. */
  secret: string;
  /** While a show has something to hide it stays shut, also under a thumb. */
  open: boolean;
  /** When it spins, on the clock of the show, or null. */
  spin: number | null;
  /** On its way out, 0 to 1 at a time of the show. */
  gone?: (t: number) => number;
}) {
  const [held, setHeld] = useState(false);
  const up = held && open;
  const { calm } = table;
  const r = h * 0.4;
  useFrames(table, (t) => {
    const k = spin === null ? 1 : ramp(t, spin, spin + SPIN);
    const quick = 1 - (1 - k) ** 2.4;
    const hop = k > 0 && k < 1 ? Math.sin(k * Math.PI) : 0;
    put(parts.at("strip:coaster"), "transform", calm ? "none" : move(0, -hop * 9, `${turn(quick * 720 - 6)}${size(1 + hop * 0.12)}`));
    if (gone) put(parts.at("strip"), "transform", move(0, y + easeInOut(gone(t)) * (h + 20)));
  });
  const words = said(secret);
  return (
    <Spot ref={parts.hold("strip")} y={y} z={40} near>
      <div className="pineapple-slip-hole" style={{ top: u(-SLIP), height: u(SLIP) }}>
        <div className="pineapple-slip" data-up={up ? "" : undefined} data-calm={calm ? "" : undefined} aria-hidden={!up}>
          <Prop>
            <path d={`M10 12L${WIDE - 12} 8L${WIDE - 7} ${SLIP + 12}H6z`} fill={CREAM} {...ink} strokeWidth="3.600" />
          </Prop>
          {up && (
            <p style={{ fontSize: u(fitIn(words, { w: WIDE - 54, h: SLIP - 24 }, 22, 14)) }} role="status">
              <Said text={secret} />
            </p>
          )}
        </div>
      </div>
      <Bar h={h} />
      <Spot x={14 + r} y={h / 2 + 3}>
        <div ref={parts.hold("strip:coaster")}>
          <div className="pineapple-turn" data-up={up ? "" : undefined} data-calm={calm ? "" : undefined}>
            <span>
              <Coaster r={r} />
            </span>
            <span>
              <CoasterFace index={me.avatar} hat={me.index} mood="sly" r={r} />
            </span>
          </div>
        </div>
      </Spot>
      {says && (
        <p className="pineapple-strip-words" style={{ left: u(30 + 2 * r), width: u(WIDE - 44 - 2 * r), height: u(h), fontSize: u(fitIn(said(says), { w: WIDE - 48 - 2 * r, h: Math.min(h - 20, 48) }, 21, 15)) }}>
          <span>
            <Said text={says} />
          </span>
        </p>
      )}
      <Pad testid="look" label="Hold to look under your coaster" className="pineapple-look" style={{ height: u(h + 40) }} onDown={() => setHeld(true)} onUp={() => setHeld(false)} />
    </Spot>
  );
}
