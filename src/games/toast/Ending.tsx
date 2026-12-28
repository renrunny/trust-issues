"use client";

/** The last picture: whoever has won sits on their rack and eats it, and the others watch them do it. */

import { useEffect, useRef } from "react";
import { memberOf } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import type { SeatView, TableView } from "@/hub/contract";
import { cx, ems } from "@/hub/kit";
import { shortName } from "@/party/rules";
import { Peeker, Sitter, sitterTall } from "./folk";
import type { Told } from "./rules";
import { put, show, useProps } from "./scene";
import { endOf, fitOf, WIDE } from "./stage";
import { Art, Crown, GOLD, PAPER, Shelf, Slice } from "./world";

/** A name in so little room that it may have to be cut. */
function tight(name: string, room: number, most: number, least = 13): { text: string; size: number } {
  const size = Math.min(most, room / ems(name));
  if (size >= least) return { text: name, size };
  let text = name;
  while (text.length > 3 && ems(`${text}.`) * least > room) text = text.slice(0, -1);
  return { text: `${text}.`, size: least };
}

/** What the crown needs above a head. */
const CROWN = 62;
/** One bite, in seconds. */
const BITE = 2.4;

export function Ending({ h, table, me, tally, calm, still }: { h: number; table: TableView; me: SeatView; tally: Told; calm: boolean; /** It was over before this phone was opened: nobody climbs up any more. */ still: boolean }) {
  const names = table.seats.map((s) => s.name);
  const people = table.seats.filter((s) => !s.gone || tally.row.includes(s.id) || (tally.after[s.id] ?? 0) > 0);
  const points = (s: SeatView) => tally.after[s.id] ?? 0;
  const best = Math.max(...people.map(points));
  const winners = best > 0 ? people.filter((s) => points(s) === best) : [];
  const others = people.filter((s) => !winners.includes(s));
  const plan = endOf(h, others.length);
  const props = useProps();

  /* They laugh, and then they chew. This runs by a clock of its own, because the last picture stays up long after the show. */
  const from = useRef(0);
  useEffect(() => {
    let frame = 0;
    const loop = () => {
      frame = requestAnimationFrame(loop);
      const now = performance.now() / 1000;
      const t = now - (from.current ||= now);
      winners.forEach((s, i) => {
        const k = Math.max(0, t - 1.1 - i * 0.3) % BITE;
        const bites = !calm && t > 1.1 + i * 0.3;
        // To the mouth, a bite, and back.
        const near = bites ? Math.min(1, k / 0.25) * (1 - Math.min(1, Math.max(0, (k - 0.55) / 0.25))) : 0;
        const chews = bites && k > 0.4 && k < BITE - 0.7;
        show(props.on[`laugh:${s.id}`], !chews);
        show(props.on[`chew:${s.id}`], chews);
        put(props.on[`slice:${s.id}`], "at", `translate(${(-13 * near).toFixed(1)} ${(-5 * near).toFixed(1)})`);
        put(props.on[`body:${s.id}`], "transform", chews ? `scale(1, ${(1 + 0.012 * Math.sin(k * 19)).toFixed(4)})` : "none");
      });
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  });

  const seats = Math.max(1, winners.length);
  const wide = Math.min(WIDE - 40, winners.length > 1 ? 176 * seats : 250);
  const each = wide / seats;
  const number = Math.min(29, each * 0.18);
  // All who have won write their names in one size: it's the only fair thing left to do.
  const beside = each - 34 - number * 0.64 * String(best).length;
  const size = Math.min(...winners.map((s) => tight(shortName(s.name, names), beside, 23).size));
  const slices = Array.from({ length: Math.round(wide / 38) }, (_, i) => i);
  const step = (wide - 20) / slices.length;
  const cell = Math.min(110, (WIDE - 12) / Math.max(1, others.length));
  // In a crowd only my own name fits. Everybody knows their faces by now, and the hub lists all names in a moment.
  const crowd = others.length > 5;
  const small = Math.min(...others.map((s) => tight(shortName(s.name, names), cell - 3, 15).size));
  return (
    <>
      {/* The rack, a good deal larger than before */}
      <Art x={WIDE / 2} y={plan.floor} z={3} className={still || calm ? undefined : "toast-lands"}>
        <path d={`M${-wide / 2 + 6} 0V${-plan.pile * 0.9}M${wide / 2 - 6} 0V${-plan.pile * 0.9}`} stroke={INK} strokeWidth="11" strokeLinecap="round" />
        {slices.map((i) => (
          <g key={i} transform={`translate(${-wide / 2 + 10 + (i + 0.5) * step} 0)`}>
            <Slice w={step * 0.86} h={plan.pile * (i % 3 === 1 ? 0.94 : 1)} step={(i * 7 + 1) % 4} />
          </g>
        ))}
        <path d={`M${-wide / 2 + 2} ${-plan.pile * 0.24}H${wide / 2 - 2}`} stroke={INK} strokeWidth="8.5" strokeLinecap="round" />
        <path d={`M${-wide / 2 + 2} ${-plan.pile * 0.24}H${wide / 2 - 2}`} stroke="#cfd3d6" strokeWidth="4" strokeLinecap="round" />
      </Art>
      {winners.map((s, i) => {
        const name = shortName(s.name, names);
        const x = WIDE / 2 - wide / 2 + (i + 0.5) * each;
        const k = Math.min((plan.room - 4) / (sitterTall(s.avatar) + CROWN), (winners.length > 1 ? each * 1.12 : 260) / 215);
        const { text } = tight(name, beside, 23);
        return (
          <div key={s.id}>
            <Art x={x} y={plan.floor - plan.pile * 0.94} z={4}>
              <g className={still || calm ? undefined : "toast-climbs"} style={{ animationDelay: `${0.12 + i * 0.12}s` }}>
                <g ref={props.ref(`body:${s.id}`)}>
                  <g transform={`scale(${k.toFixed(3)})`}>
                    <Sitter index={s.avatar} on={(what) => props.ref(`${what}:${s.id}`)} hat={<Crown />} />
                  </g>
                </g>
              </g>
            </Art>
            <Art x={x} y={plan.floor} z={5} className={still || calm ? undefined : "toast-lands"}>
              <path d={`M${-each / 2 - (winners.length > 1 ? 0 : 6)} 0H${each / 2 + (winners.length > 1 ? 0 : 6)}L${each / 2} ${plan.base - 6}H${-each / 2}z`} fill={memberOf(s.avatar).limb} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
              <text className="toast-type" x={-each / 2 + 14} y={plan.base * 0.42 + size * 0.34} fontSize={size} fill={INK}>
                {text}
              </text>
              <text className="toast-type" x={each / 2 - 13} y={plan.base * 0.42 + number * 0.34} fontSize={number} textAnchor="end" fill={INK}>
                {points(s)}
              </text>
            </Art>
          </div>
        );
      })}
      {/* Everybody else */}
      <Art y={plan.shelf} z={1}>
        <Shelf y={7} />
      </Art>
      {others.map((s, i) => {
        const mine = s.id === me.id;
        const x = WIDE / 2 + (i - (others.length - 1) / 2) * cell;
        const name = shortName(s.name, names);
        const { text } = tight(name, cell - 3, 15);
        const half = (ems(name) * 15) / 2 + 8;
        return (
          <div key={s.id} className={cx(!still && !calm && "toast-lands")}>
            <Peeker x={x} y={plan.shelf} z={2} w={cell + 44} h={plan.head + 40} index={s.avatar} looks={[i % 2 ? "sore" : "glare"]} fit={fitOf(s.avatar, 4, plan.head, cell * 0.92)} />
            <Art x={x} y={plan.shelf} z={2}>
              {(!crowd || mine) && (
                <text className="toast-name" x={crowd ? Math.max(half, Math.min(WIDE - half, x)) - x : 0} y="31" fontSize={crowd ? 15 : small} textAnchor="middle" fill={mine ? GOLD : PAPER}>
                  {crowd ? name : text}
                </text>
              )}
              <text className="toast-type" y="53" fontSize="21" textAnchor="middle" fill={PAPER}>
                {points(s)}
              </text>
            </Art>
          </div>
        );
      })}
      {/* Nobody has poked a thing. */}
      {!winners.length && (
        <Art x={WIDE / 2} y={plan.floor - plan.pile * 0.5} z={4}>
          <Slice w={150} h={plan.room * 0.72} step={1} />
          <g transform={`translate(0 ${-plan.room * 0.72 - 2}) scale(1.05)`}>
            <Crown />
          </g>
          <g transform={`translate(0 ${-plan.room * 0.36})`} fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round">
            <path d="M-38 -6q12 -15 24 0M14 -6q12 -15 24 0M-20 16q20 18 42 -4" />
          </g>
        </Art>
      )}
    </>
  );
}
