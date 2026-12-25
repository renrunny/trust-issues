"use client";

/** The last picture: it is night, everybody's dog is asleep, and Kevin is wherever Kevin got to. */

import { INK } from "@/components/cast/ink";
import type { TableView } from "@/hub/contract";
import { cx, ems, fmt } from "@/hub/kit";
import { NameTag, ranked } from "@/party";
import { DogArt, HatArt, KevinArt, puffs } from "./animals";
import { Family } from "./Column";
import { COLLARS } from "./dogs";
import { CollarTag } from "./Farm";
import type { View } from "./rules";
import { VIEW } from "./scene";
import { Lamp, PAINTS } from "./world";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** The hub makes the picture smaller while its results are up, so names are larger than elsewhere. */
const TYPE = 1.8;
const tagWidth = (name: string): number => (ems(name) * 1.06 + 0.8) * TYPE * 16;

export function Ending({ view, table }: { view: View; table: TableView }) {
  const rows = ranked(table, view.scores);
  const n = rows.length;
  const home = !!view.home;
  const c = PAINTS.evening;
  // More than six sleep in two rows, the best in front.
  const front = n > 6 ? Math.ceil(n / 2) : n;
  // As far apart as the picture allows, with a lamp on one side of them and Kevin's head on the other.
  const wide = Math.min(170, 690 / (front + (n > front ? 0.66 : 0.24)));
  // Names under the dogs if they fit there, otherwise in the column.
  const few = n <= 6 && rows.every((s) => tagWidth(s.name) <= wide - 6);
  const scale = (wide * 1.1) / 200 + 0.05;
  const x0 = VIEW.w / 2 - (wide * (front - 1)) / 2 + (home ? -10 : 18) - (n > front ? wide * 0.21 : 0);
  const floor = few ? 424 : 474;
  const xOf = (i: number) => x0 + (i < front ? i : i - front + 0.42) * wide;
  const yOf = (i: number) => floor + 20 + (i % 2) * 5 - (i < front ? 0 : wide * 0.62);
  const long = wide * (front - 1) + 90;
  // On the hill, too far away to catch, and not behind anybody's ears.
  const far = { x: x0 + (Math.floor((370 - x0) / wide) + 0.5) * wide, y: 240 };

  return (
    <div className={cx("kevin-no-tv", table.calm && "animate-fade")} data-calm={table.calm ? "" : undefined}>
      <div className="kevin-no-column" data-over="">
        <Family n={view.family} perfect={view.perfect} gold={view.best !== null && view.family > view.best} calm={table.calm} />
        {!few && (
          <ol className="kevin-no-standings" data-few={n <= 6 ? "" : undefined}>
            {rows.map((s) => (
              <li key={s.id}>
                <NameTag table={table} id={s.id} width={232} size={TYPE} className="kevin-no-plain" />
                <b>{fmt(s.points)}</b>
              </li>
            ))}
          </ol>
        )}
      </div>
      <div className="kevin-no-window" style={{ "--wool": c.wool } as React.CSSProperties}>
        <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} className="kevin-no-paint" aria-hidden>
          <rect width={VIEW.w} height={VIEW.h} fill="#232b63" />
          <path d="M96 64h.1M190 150h.1M286 50h.1M668 58h.1M560 128h.1M820 208h.1M52 196h.1M420 96h.1" stroke="#dfe4ff" strokeWidth="6" strokeLinecap="round" />
          <circle cx="726" cy="118" r="62" fill="#fff0c2" {...ink} />
          <path d="M-20 300C120 232 300 214 460 250C620 286 760 262 900 226V600H-20z" fill="#2c3768" {...ink} />
          <path d="M-20 372C220 330 620 336 900 374V600H-20z" fill={c.hedge} {...ink} />
          <path d="M-20 404C220 372 640 374 900 406V600H-20z" fill={c.grass} {...ink} />
        </svg>
        {!home && (
          <div className="kevin-no-at kevin-no-far" data-waves="" data-legs="0" style={{ transform: `translate(${far.x / 16}rem, ${far.y / 16}rem)` }}>
            <svg viewBox="0 0 16 16" className="kevin-no-prop" aria-hidden>
              <g transform="scale(0.72)">
                <KevinArt mood="stare" blinks />
              </g>
            </svg>
          </div>
        )}
        <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} className="kevin-no-paint" aria-hidden>
          {/* Without Kevin they have to make do with straw. */}
          <path d={puffs(VIEW.w / 2 - (home ? 0 : 6), floor + 8, long / 2 + 40, 52, 18, 0.56)} fill={c.straw} {...ink} />
          {[...rows.keys()].reverse().map((i) => (
            <g key={rows[i].id} transform={`translate(${xOf(i)} ${yOf(i)}) scale(${i ? scale : scale * 1.08}) rotate(${i % 2 ? 3 : -4})`}>
              <DogArt avatar={rows[i].avatar} collar={COLLARS[rows[i].index % COLLARS.length]} mood="asleep" />
            </g>
          ))}
          {home ? (
            <g>
              {/* As long as it takes. */}
              <g className="kevin-no-snooze">
                <path className="kevin-no-wool" d={puffs(VIEW.w / 2 - 30, floor + 4, long / 2 + 34, 34, Math.round(long / 34), 0.6)} {...ink} />
                <path d={Array.from({ length: front * 2 }, (_, i) => `M${x0 - 20 + i * wide * 0.5} ${floor + 8 + (i % 3) * 7}q12 -12 26 -3`).join("")} fill="none" stroke={INK} strokeOpacity="0.16" strokeWidth="5" strokeLinecap="round" />
              </g>
              <g transform={`translate(${Math.min(VIEW.w - 72, VIEW.w / 2 + long / 2 + 22)} ${floor - 2}) rotate(14) scale(1.35)`}>
                <path d="M-21 -10C-34 -20 -46 -14 -47 -5C-41 5 -30 5 -20 0z M21 -10C34 -20 46 -14 47 -5C41 5 30 5 20 0z" fill="#4b3d68" {...ink} />
                <path d="M0 -34C17 -34 25 -20 24 -4C23 14 15 32 0 32C-15 32 -23 14 -24 -4C-25 -20 -17 -34 0 -34z" fill="#4b3d68" {...ink} />
                <path d="M-6 21Q1 26 8 20" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
                <g transform="translate(0 -2) rotate(-3) scale(1.1)">
                  <HatArt />
                </g>
              </g>
            </g>
          ) : (
            <path d={puffs(VIEW.w / 2, floor + 46, long / 2 + 58, 30, 22, 0.58)} fill={c.straw} {...ink} />
          )}
          {/* Whoever did best sleeps next to the lamp. */}
          <g transform={`translate(${Math.max(38, xOf(0) - wide * 0.5 - 30)} ${floor + 34}) scale(${Math.min(1.7, 0.7 + wide / 190)})`}>
            <Lamp lit />
          </g>
        </svg>
        {few &&
          rows.map((s, i) => (
            <div key={s.id} className="kevin-no-at" style={{ transform: `translate(${xOf(i) / 16}rem, ${(floor + 62) / 16}rem)` }}>
              <div className="kevin-no-under kevin-no-placed">
                <CollarTag collar={COLLARS[s.index % COLLARS.length]} style={{ fontSize: `${TYPE}rem` }}>
                  {s.name}
                </CollarTag>
                <b>{fmt(s.points)}</b>
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}
