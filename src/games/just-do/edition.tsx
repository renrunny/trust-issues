"use client";

/** The late edition: everybody's habit on one page, to argue about, with the winner enjoying it. */

import { useEffect, useRef } from "react";
import { INK } from "@/components/cast/ink";
import { memberOf } from "@/components/cast/Character";
import type { PlayerId, TableView } from "@/hub/contract";
import { cx } from "@/hub/kit";
import { at, box, u } from "./move";
import { Heap } from "./papers";
import { Body, LOOKS } from "./people";
import type { View } from "./rules";
import * as sound from "./sounds";
import { WIDE } from "./stage";
import { NO_PAPER, usefulLine, type NameOf } from "./told";
import { fitBox, fitLine, MASTHEAD } from "./words";

/** The hub lays "Carry on" over this much of the page. Once the game is over its button stands below, and the page is that much shorter. */
const CARRY = 98;

/** From this height on there is room for all of somebody, with their peanuts, and not only for a face. */
const TALL = 104;

interface Entry {
  name: string;
  avatar: number;
  habit: string;
  pile: number;
  won: boolean;
  /** Nobody ever did it. */
  dud: boolean;
}

/** A headline in the middle of a sentence. */
const small = (text: string): string => text[0].toLowerCase() + text.slice(1);

/** One of them: their picture, their name, what it was all this time, and what it was worth. */
function Row({ entry: { name, avatar, habit, pile, won, dud }, y, high, jumps, testid }: { entry: Entry; y: number; high: number; jumps: boolean; testid: string }) {
  const { crop } = memberOf(avatar);
  const tall = high >= TALL;
  const pic = tall ? Math.min(150, high * 1.22) : Math.min(74, high * 1.02);
  const x = 26 + pic;
  const wide = WIDE - 18 - x - (tall ? 0 : 50);
  const nameSize = tall ? Math.min(30, high * 0.24) : Math.min(20, high * 0.36);
  const left = high - nameSize * 1.2 - 8;
  const habitHigh = tall ? high * 0.56 : Math.min(left, 36);
  const nameY = tall ? high * 0.1 : (high - nameSize * 1.2 - habitHigh) / 2 - 1;
  return (
    <div className="just-do-row" data-testid={testid} style={{ ...box(0, 0, WIDE, high), transform: at(0, y) }}>
      <span className="just-do-face" style={{ ...box(18, 3, pic, high - 6), background: tall && won ? "#d9a92c" : "#b9ab83" }}>
        {tall ? (
          <svg viewBox="-24 -26 248 262" preserveAspectRatio="xMidYMax meet" aria-hidden>
            <g className={jumps && won ? "just-do-jumping" : undefined}>
              <Body avatar={avatar} look={won ? LOOKS.win : LOOKS.glum} />
            </g>
            <g transform="translate(100 236) scale(1.5)">
              <Heap n={pile} />
            </g>
          </svg>
        ) : (
          <svg viewBox={`${crop.x - crop.w / 2} ${crop.y - crop.w / 2} ${crop.w} ${crop.w}`} aria-hidden>
            <Body avatar={avatar} look={won ? LOOKS.glad : dud ? LOOKS.glum : LOOKS.calm} legs={false} />
          </svg>
        )}
      </span>
      {left < 32 ? (
        // No room for a line of its own: the name begins the sentence.
        <p className="just-do-row-one" style={{ ...box(x, 0, wide, high), fontSize: u(fitBox(`${name}: ${habit}`, wide - 4, high - 4, 17, 13, 1.15)) }}>
          <span>
            <b>{name}:</b> {small(habit)}
          </span>
        </p>
      ) : (
        <>
          <p className="just-do-row-name" style={{ ...box(x, nameY, wide, nameSize * 1.2), fontSize: u(fitLine(name, wide - (tall ? 54 : 0), nameSize)) }}>
            <b>{name}</b>
          </p>
          <p className="just-do-row-habit" style={{ ...box(x, nameY + nameSize * 1.25, wide, habitHigh), fontSize: u(fitBox(habit, wide, habitHigh, tall ? 22 : 17, 13, 1.12)) }}>
            {habit}
          </p>
        </>
      )}
      <b className="just-do-row-pile" style={{ ...box(WIDE - 78, tall ? high * 0.06 : 0, 60, tall ? 34 : high), lineHeight: u(tall ? 38 : high), fontSize: u(tall ? 38 : Math.min(27, high * 0.55)) }}>
        {pile}
      </b>
    </div>
  );
}

export function LateEdition({ table, h, view, me, name }: { table: TableView; h: number; view: View; me: PlayerId; name: NameOf }) {
  const { calm, over } = table;
  const { row, people, papers, made } = view;
  const best = Math.max(0, ...row.map((id) => people[id].pile));
  const ids = [...row].sort((a, b) => people[b].pile - people[a].pile || row.indexOf(a) - row.indexOf(b));
  const useful = made ? usefulLine(made, name) : null;
  const top = 44;
  const foot = over ? 12 : CARRY;
  const usefulHigh = useful ? 44 : 0;
  const room = h - foot - top - usefulHigh - 10;
  // Whoever has won is worth twice as much paper. With a tie nobody is.
  const alone = best > 0 && ids.filter((id) => people[id].pile === best).length === 1;
  const each = Math.min(ids.length > 3 ? 92 : 190, room / (ids.length + (alone ? 0.9 : 0)));
  const first = alone ? Math.min(230, each * 1.9) : each;
  const start = top + Math.max(0, (room - first - each * (ids.length - 1)) / 2);
  const yOf = (i: number) => (i === 0 ? start : start + first + each * (i - 1));
  const played = useRef(false);
  useEffect(() => {
    if (!over || played.current) return;
    played.current = true;
    if (best > 0) sound.winner();
  }, [over, best]);
  return (
    <div className={cx("just-do-edition", calm ? "animate-fade" : "just-do-lands")} data-testid="edition">
      <svg className="just-do-paint" viewBox={`0 0 ${WIDE} ${h}`} aria-hidden>
        <path d={`M6 5L195 3L384 6L383 ${h + 30}H7z`} fill="#efe6cc" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        <path d="M18 36H372" stroke={INK} strokeWidth="3.5" />
        <path d="M18 41H372" stroke={INK} strokeWidth="1.4" />
        <path d={ids.slice(1).map((_, i) => `M18 ${yOf(i + 1)}H372`).join("")} stroke="#b9ab83" strokeWidth="2" />
      </svg>
      <p className="just-do-mast" style={{ ...box(0, 9, WIDE, 26), fontSize: u(21) }}>
        {MASTHEAD}
      </p>
      {ids.map((id, i) => {
        const paper = papers.find((p) => p.who === id);
        const { avatar } = table.who(id);
        const { pile } = people[id];
        return <Row key={id} testid={`row-${id}`} y={yOf(i)} high={i === 0 ? first : each} jumps={over && !calm} entry={{ name: id === me ? "You" : name(id), avatar, habit: paper?.habit.text ?? NO_PAPER, pile, won: best > 0 && pile === best, dud: !!paper && !paper.times.length }} />;
      })}
      {useful && (
        <p className="just-do-useful" style={{ ...box(18, h - foot - usefulHigh - 4, WIDE - 36, usefulHigh), fontSize: u(fitBox(useful, WIDE - 40, usefulHigh, 17.5, 13, 1.14)) }}>
          {useful}
        </p>
      )}
    </div>
  );
}
