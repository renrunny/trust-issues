"use client";

/**
 * Last stop: a small station in the snow, some time after midnight. Whoever won
 * is out on the platform with the best tray of the trip. The others look out of
 * the windows, except for whoever has to fetch the peanuts.
 */

import { memo, useMemo, type Ref } from "react";
import { memberOf, Portrait } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TableView } from "@/hub/contract";
import { present, shortName, type Scores } from "@/party/rules";
import { Thing, Tray } from "./cargo";
import { bringing, carrying, Figure } from "./person";
import { u } from "./scene";
import { WIDE } from "./stage";
import { headline } from "./told";
import { Say } from "./words";
import { BRASS, CREAM, ink, Paper, Peanuts, WARM } from "./world";

const CAR = { base: "#8c2f46", dark: "#6a2039", light: "#a9475a" } as const;
/** What is worth carrying home. */
const PRIZES = ["goose", "moose", "bathtub", "hippo", "flamingo", "fishbowl", "tuba", "gnome"];

/** As told.ts says it: who won, who goes for the peanuts, and who just looks. */
function placesOf(table: TableView, scores: Readonly<Scores>) {
  const ids = table.seats.map((s) => s.id);
  const score = (id: PlayerId) => scores[id] ?? 0;
  const best = Math.max(0, ...ids.map(score));
  const winners = best > 0 ? ids.filter((id) => score(id) === best) : [];
  const rest = present(table.seats).filter((id) => !winners.includes(id));
  const least = Math.min(...rest.map(score));
  const last = best > 0 ? rest.filter((id) => score(id) === least) : [];
  const fetch = last.length > 2 ? [] : last;
  return { winners, fetch, inside: ids.filter((id) => !winners.includes(id) && !fetch.includes(id)) };
}

/** Not everybody takes it the same way. */
const FACES = ["sad", "deadpan", "shock", "think"] as const;

/** `ground`: where the platform ends, and the dark begins that the hub's button lies on. `over`: the hub's bar has everybody's points by now, so that it can be said who won with how many. */
export function Platform({ table, scores, h, ground, over = false }: { table: TableView; scores: Readonly<Scores>; h: number; ground: number; over?: boolean }) {
  const { winners, fetch, inside } = useMemo(() => placesOf(table, scores), [table, scores]);
  const text = over ? headline(scores, table.seats) : null;
  const all = table.seats.map((s) => s.name);
  /** Feet stand a little above this. */
  const edge = ground - 16;
  const car = edge - 236;
  const n = Math.max(1, winners.length);
  const room = winners.length ? (fetch.length ? (n === 1 ? 190 : 270) : WIDE - 20) : 200;
  const big = Math.min(1.06, room / n / 128, n > 1 ? 0.86 : 2);
  const middle = fetch.length !== 1 ? WIDE / 2 : n > 1 ? 150 : WIDE / 2 - 22;
  const half = Math.floor(inside.length / 2);
  const windows = [inside.slice(0, half), inside.slice(half)];
  /** Where the winner's elbow is, nobody can look out. */
  const clear = [fetch.length === 1 && n === 1 ? 92 : WINDOW_W, WINDOW_W];
  return (
    <div className="your-problem-platform" data-testid="platform">
      <Station h={h} edge={edge} car={car} beside={fetch.length < 2 && winners.length < 2} />
      {windows.map((ids, side) =>
        ids.map((id, i) => {
          const s = table.who(id);
          const each = clear[side] / ids.length;
          const x = WINDOW[side] + (i + 0.5) * each;
          const face = Math.min(56, each + 10);
          return (
            <div key={id} className="your-problem-passenger" style={{ left: u(x - face / 2), top: u(car + 90 - face), width: u(face), height: u(face) }} data-gone={s.gone ? "" : undefined}>
              <Portrait index={s.avatar} mood={FACES[s.index % FACES.length]} />
              {each > 40 && <b style={{ width: u(each + 4) }}>{shortName(s.name, all)}</b>}
            </div>
          );
        }),
      )}
      <Paper h={h} z={4}>
        {/* The sill, in front of whoever leans on it */}
        {WINDOW.map((x) => (
          <path key={x} d={`M${x - 5} ${car + 88}H${x + WINDOW_W + 5}V${car + 95}H${x - 5}z`} fill={BRASS.base} {...ink} strokeWidth="2.800" />
        ))}
        {fetch.map((id, i) => {
          const x = i === 0 ? WIDE - 58 : 58;
          return (
            <g key={id} transform={`translate(${x} ${edge - 6}) scale(0.7) translate(-100 -222)`}>
              <Figure index={table.who(id).avatar} mood="sad">
                <Fetched index={table.who(id).avatar} />
              </Figure>
            </g>
          );
        })}
        {winners.map((id, i) => {
          const { avatar, index } = table.who(id);
          const m = memberOf(avatar);
          const x = middle + (i - (n - 1) / 2) * (room / n);
          const top = Math.min(m.crown.y - 14, m.arms.y - 44) - 8;
          return (
            <g key={id} transform={`translate(${x.toFixed(1)} ${edge + 4}) scale(${big.toFixed(3)}) translate(-100 -222)`}>
              <g className="your-problem-proud">
                <Figure index={avatar} mood="win">
                  {carrying(m)}
                </Figure>
                <g transform={`translate(${m.crown.x} ${top - 8}) scale(0.72)`}>
                  <g className="your-problem-balance">
                    <Tray />
                    <Thing id={PRIZES[index % PRIZES.length]} />
                  </g>
                </g>
              </g>
            </g>
          );
        })}
        {winners.length === 0 && (
          <g transform={`translate(${WIDE / 2} ${edge - 4}) scale(1.1)`}>
            <Thing id="goose" />
          </g>
        )}
      </Paper>
      <Snow h={edge + 10} />
      {text && (
        <div className="your-problem-headline" style={{ height: u(68) }}>
          <Say w={346} h={67} most={29}>
            {text}
          </Say>
        </div>
      )}
    </div>
  );
}

const WINDOW = [8, 266] as const;
const WINDOW_W = 116;

/** A whole bowl, held out in front. */
function Fetched({ index }: { index: number }) {
  const m = memberOf(index);
  return (
    <>
      <g transform={`translate(${m.face.x} ${m.arms.y + 52}) scale(1.25)`}>
        <Peanuts n={99} />
      </g>
      {bringing(m)}
    </>
  );
}

/** As far as it goes. */
const Sign = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M0 0V-60" stroke={INK} strokeWidth="9" strokeLinecap="round" />
    <path d="M0 0V-60" stroke="#54468a" strokeWidth="3.600" strokeLinecap="round" />
    <path d="M-40 -104H40Q45 -104 45 -99V-51Q45 -46 40 -46H-40Q-45 -46 -45 -51V-99Q-45 -104 -40 -104z" fill="#27408b" {...ink} />
    <path d="M-39 -98.500H39V-51.500H-39z" fill="none" stroke={CREAM} strokeWidth="1.800" />
    <text className="your-problem-stop" textAnchor="middle" y="-78">
      LAST
    </text>
    <text className="your-problem-stop" textAnchor="middle" y="-57">
      STOP
    </text>
    <path d="M-44 -105C-30 -113 -12 -108 4 -110S36 -112 44 -105" fill="#fff" {...ink} strokeWidth="2.600" />
  </g>
);

/** Everything that stands still. */
const Station = memo(function Station({ h, edge, car, beside }: { h: number; edge: number; car: number; /** There is room for the sign on the platform. */ beside: boolean }) {
  const win = car + 28;
  return (
    <Paper h={h} z={1}>
      <rect width={WIDE} height={h} fill="#1f2d6b" />
      <circle cx="318" cy={car - 62} r="31" fill="#fdeec4" />
      <path d={`M331 ${car - 90}c-19 12 -21 42 -5 58a31 31 0 0 0 5 -58z`} fill="#fff8e2" />
      <circle cx="306" cy={car - 68} r="5.500" fill="#ecd59c" />
      <circle cx="314" cy={car - 48} r="4" fill="#ecd59c" />
      <path d={`M-4 ${car - 40}C70 ${car - 62} 150 ${car - 34} 220 ${car - 54}S340 ${car - 60} 396 ${car - 36}V${h}H-4z`} fill="#2a3b82" />
      <path d={`M-4 ${car + 6}L48 ${car - 34}L84 ${car - 12}L140 ${car - 56}L206 ${car - 8}L262 ${car - 40}L320 ${car - 6}L362 ${car - 30}L396 ${car - 10}V${car + 40}H-4z`} fill="#4c6cbc" />
      <path d={`M140 ${car - 56}L170 ${car - 34}L156 ${car - 36}L146 ${car - 28}L134 ${car - 38}L122 ${car - 32}zM262 ${car - 40}L286 ${car - 27}L272 ${car - 26}L260 ${car - 22}L246 ${car - 28}zM48 ${car - 34}L64 ${car - 24}L50 ${car - 23}L38 ${car - 26}z`} fill="#c3d8fb" />
      {/* Behind the car if there is no room in front of it, and no higher than the headline allows */}
      {!beside && <Sign x={60} y={Math.min(car + 48, Math.max(car - 6, 188))} />}
      {/* Our car, from outside, where it looks respectable */}
      <path d={`M-6 ${car + 18}Q-6 ${car} 14 ${car - 2}H376Q396 ${car} 396 ${car + 18}V${edge - 60}H-6z`} fill={CAR.base} {...ink} />
      <path d={`M-6 ${car + 11}Q-4 ${car - 1} 14 ${car - 2}H376Q394 ${car - 1} 396 ${car + 11}z`} fill="#d9e6ff" {...ink} />
      <path d={`M-6 ${edge - 92}H396V${edge - 60}H-6z`} fill={CAR.dark} />
      <path d={`M-6 ${car + 104}H396M-6 ${edge - 96}H396`} stroke={BRASS.base} strokeWidth="3" />
      {WINDOW.map((x) => (
        <g key={x}>
          <path d={`M${x} ${win + 62}V${win + 18}Q${x} ${win} ${x + 18} ${win}H${x + WINDOW_W - 18}Q${x + WINDOW_W} ${win} ${x + WINDOW_W} ${win + 18}V${win + 62}z`} fill={WARM} {...ink} strokeWidth="7" />
          <path d={`M${x} ${win + 62}V${win + 18}Q${x} ${win} ${x + 18} ${win}H${x + WINDOW_W - 18}Q${x + WINDOW_W} ${win} ${x + WINDOW_W} ${win + 18}V${win + 62}z`} fill="none" stroke={BRASS.base} strokeWidth="2.600" />
          <path d={`M${x + 14} ${win + 6}C${x + 14} ${win + 26} ${x + 10} ${win + 34} ${x + 4} ${win + 40}V${win + 12}zM${x + WINDOW_W - 14} ${win + 6}C${x + WINDOW_W - 14} ${win + 26} ${x + WINDOW_W - 10} ${win + 34} ${x + WINDOW_W - 4} ${win + 40}V${win + 12}z`} fill="#97304a" />
        </g>
      ))}
      {/* The door they came out of */}
      <path d={`M140 ${edge - 60}V${win + 2}Q140 ${win - 8} 150 ${win - 8}H240Q250 ${win - 8} 250 ${win + 2}V${edge - 60}z`} fill="#fff1c4" {...ink} />
      <path d={`M140 ${win + 2}Q140 ${win - 8} 150 ${win - 8}H160V${edge - 60}H140zM250 ${win + 2}Q250 ${win - 8} 240 ${win - 8}H230V${edge - 60}H250z`} fill={CAR.dark} {...ink} />
      <path d={`M-6 ${edge - 60}H396V${edge - 30}H-6z`} fill="#141a3c" />
      <path d={`M40 ${edge - 44}m-20 0a20 20 0 1 0 40 0a20 20 0 1 0 -40 0M100 ${edge - 44}m-20 0a20 20 0 1 0 40 0a20 20 0 1 0 -40 0M296 ${edge - 44}m-20 0a20 20 0 1 0 40 0a20 20 0 1 0 -40 0M356 ${edge - 44}m-20 0a20 20 0 1 0 40 0a20 20 0 1 0 -40 0`} fill="#3a3f63" {...ink} />
      {/* The platform, swept once today */}
      <path d={`M-4 ${edge - 30}C60 ${edge - 36} 120 ${edge - 26} 200 ${edge - 31}S340 ${edge - 35} 396 ${edge - 29}V${edge + 16}H-4z`} fill="#dbe7ff" {...ink} />
      <path d={`M-4 ${edge - 6}C70 ${edge - 12} 140 ${edge} 220 ${edge - 6}S350 ${edge - 10} 396 ${edge - 4}V${edge + 14}H-4z`} fill="#b3c7f2" />
      <path d={`M-4 ${edge + 14}H396V${h + 4}H-4z`} fill="#241a45" />
      <path d={`M-4 ${edge + 14}H396`} stroke={INK} strokeWidth="5" />
      {beside && <Sign x={50} y={edge - 6} />}
    </Paper>
  );
});

/** It has been falling since the first stop. */
const Snow = memo(function Snow({ h }: { h: number }) {
  const flakes = Array.from({ length: 26 }, (_, i) => `M${(i * i * 61 + i * 143) % WIDE} ${(i * 97) % h}v.1`).join("");
  return (
    <div className="your-problem-snow" style={{ height: u(h - 82) }}>
      <Paper h={h}>
        <path d={flakes} stroke="#fff" strokeWidth="4.500" strokeLinecap="round" />
        <path d={flakes} transform={`translate(0 ${-h})`} stroke="#fff" strokeWidth="4.500" strokeLinecap="round" />
      </Paper>
    </div>
  );
});

/** Steam from under the car: behind it, everybody changes places. */
export function Steam({ h, ref }: { h: number; ref: Ref<SVGSVGElement> }) {
  return (
    <Paper h={h} z={95} ref={ref} className="your-problem-moves" style={{ opacity: 0 }}>
      <path d={`M-20 ${h + 260}V60C-24 20 24 -4 52 16C64 -30 126 -36 146 4C166 -40 232 -34 244 8C268 -26 326 -20 334 20C372 0 416 26 410 66V${h + 260}C380 ${h + 310} 330 ${h + 306} 312 ${h + 270}C290 ${h + 320} 226 ${h + 316} 206 ${h + 274}C186 ${h + 322} 118 ${h + 318} 104 ${h + 272}C80 ${h + 308} 10 ${h + 304} -20 ${h + 260}z`} fill="#eef3ff" {...ink} strokeWidth="5" />
      <path d={Array.from({ length: 5 }, (_, i) => `M${10 + (i % 2) * 40} ${92 + i * 130}c14 -26 48 -26 58 0M${128 + (i % 2) * 34} ${70 + i * 130}c16 -28 56 -24 66 2c14 -14 38 -10 42 8M${262 + (i % 2) * 24} ${104 + i * 130}c14 -26 52 -26 64 0`).join("")} fill="none" stroke="#c3d1f3" strokeWidth="9" strokeLinecap="round" />
    </Paper>
  );
}
