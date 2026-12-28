"use client";

/** Before the first round: what the game is, on a notice that I hold up myself. And what hangs over the counter while people wait. */

import { useRef } from "react";
import type { SeatView, TableView } from "@/hub/contract";
import { cx, ems } from "@/hub/kit";
import { LayDown, Words } from "@/party";
import { Bust, Grip } from "./folk";
import { fitOf, planOf, WIDE } from "./stage";
import { BEFORE } from "./told";
import { Art, at, Key, Notice, u } from "./world";

/** A hand that is still flying from the round before mustn't press what has only just come up. In ms. */
const SOON = 400;

/** The one thing to press. */
export function Press({ y, h, words, onPress }: { y: number; h: number; words: string; onPress: () => void }) {
  const up = useRef(0);
  const w = WIDE - 32;
  return (
    <button
      ref={(el) => {
        if (el) up.current ||= performance.now();
      }}
      type="button"
      className="toast-press"
      data-go
      style={{ transform: at(16, y), width: u(w), height: u(h) }}
      onClick={() => performance.now() - up.current > SOON && onPress()}
    >
      <Key w={w} h={h} />
      <span className="toast-type" style={{ fontSize: u(Math.min(30, (w - 40) / ems(words))), height: u(h - 10) }}>
        {words}
      </span>
    </button>
  );
}

const INSIDE = WIDE - 28 - 30;

export function Opening({ h, me, table, away, onDown }: { h: number; me: SeatView; table: TableView; /** I have pressed it. */ away: boolean; onDown: () => void }) {
  const { small } = planOf(h);
  const top = small ? 92 : 126;
  const key = small ? 64 : 70;
  const high = h - top - key - 18;
  const fit = fitOf(me.avatar, 4, top - 8, small ? 170 : 196);
  const crowded = table.seats.filter((s) => !s.gone).length > 7;
  const lay = 80;
  const room = high - lay - 44;
  const [first, second, third] = BEFORE[0];
  return (
    <div className={cx("toast-over", away && (table.calm ? "toast-fades" : "toast-lifts"))} data-testid="opening">
      <Art x={WIDE / 2} y={top + 6} z={1}>
        <Bust index={me.avatar} looks={["three"]} fit={fit} />
      </Art>
      <Notice y={top} h={high} z={2} className="toast-rules">
        <Words w={INSIDE} h={room * 0.36} most={25}>
          {first}
        </Words>
        <div className="toast-lay" style={{ height: u(lay), transform: crowded ? "scale(0.93)" : undefined }}>
          <LayDown table={table} me={me} />
        </div>
        <Words w={INSIDE} h={room * 0.27} most={22}>
          {second}
        </Words>
        <Words w={INSIDE} h={room * 0.37} most={22}>
          {third}
        </Words>
      </Notice>
      {([-1, 1] as const).map((side) => (
        <Art key={side} x={WIDE / 2 + side * Math.min(150, fit.hand + 16)} y={top + 2} z={3}>
          <g transform="scale(1.35)">
            <Grip side={side} />
          </g>
        </Art>
      ))}
      <Press y={h - key - 10} h={key} words="My phone is down" onPress={onDown} />
    </div>
  );
}

/** One or two lines on the wall over the first toaster. */
export function Overhead({ h, most, less }: { h: number; most: string; less?: string }) {
  const plan = planOf(h);
  const high = plan.rows[0] - 34;
  const second = less ? 26 : 0;
  return (
    <Notice y={8} h={high} z={40}>
      <Words w={WIDE - 58} h={high - second - 16} most={33}>
        {most}
      </Words>
      {less && <p style={{ fontSize: u(Math.min(19, (WIDE - 62) / ems(less))) }}>{less}</p>}
    </Notice>
  );
}
