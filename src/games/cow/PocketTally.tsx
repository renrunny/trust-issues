"use client";

/** After a crossing: what nobody took and what it would have weighed, and how everybody stands. It waits until people have seen enough. */

import { useMemo } from "react";
import type { SeatView, TableView } from "@/hub/contract";
import { ems } from "@/hub/kit";
import { ranked, useBeats } from "@/party";
import { CrateArt, heightOf, SuitcaseArt } from "./crates";
import { Figure } from "./figure";
import { factTitle, mostLine, pounds, type Who } from "./lines";
import { crowded, fitted, Hills, labelType, Layer, Name, Sky, UNBROKEN } from "./pocketArt";
import { WIDE } from "./reel";
import type { View } from "./rules";
import { move } from "./scene";
import { linesOf } from "./stage";
import { PAINT, Weed } from "./world";

/** The hub's button lies over this much of the picture. */
const BUTTON = 100;

export function PocketTally({ view, table, me, h }: { view: View; table: TableView; me: SeatView; h: number }) {
  const { calm } = table;
  const show = view.show!;
  const { points, snapped, walk } = show.trip;
  const who: Who = (id) => table.who(id).name;
  const luggage = view.kind === "luggage";
  const final = view.crossing === view.crossings;
  const left = luggage ? [] : view.pile.filter((x) => show.left.includes(x.id)).sort((a, b) => show.weights[a.id] - show.weights[b.id]);
  /** One by one they say what they weigh, the heaviest last. */
  const shown = useMemo(() => (luggage ? Object.keys(show.weights).sort((a, b) => show.weights[a] - show.weights[b]) : show.left), [luggage, show]);
  const beats = useMemo(() => shown.map((_, i) => 0.5 + i * Math.min(0.45, 1.8 / Math.max(1, shown.length - 1))), [shown]);
  const open = useBeats(table, beats, undefined, table.step);
  const known = (id: string) => shown.indexOf(id) < open;

  const { fact } = show;
  const title = fact ? factTitle(fact) : luggage ? null : "Nobody carried a thing.";
  const text = fact ? fact.why : luggage ? (open < shown.length ? "What everybody typed:" : mostLine(view, show, who)) : "The things don't mind.";
  const type = title ? 1.06 : 1.3;

  /* From the top: the words, a terrace with what nobody took, and everybody in front of it. */
  const words = 14 + (title ? 30 : 0) + linesOf(text, 362 / 16 / type) * type * 19.5;
  const cell = Math.min(126, 380 / Math.max(1, left.length));
  /** Too many side by side: every other name goes one line lower, so that each has twice the room. */
  const zigzag = left.length > 3;
  /** What a tall phone has more than the smallest one. */
  const roomy = Math.max(0, h - 513);
  // On the last crossing nobody stands anywhere yet: the next picture says who won.
  const seats = final ? table.seats.filter((s) => !s.gone) : ranked(table, view.scores);
  const lines = seats.length > 4 ? 2 : 1;
  const scale = Math.min((lines === 2 ? 0.47 : left.length === 1 ? 0.7 : left.length === 2 ? 0.63 : 0.56) + roomy / 700, cell / (210 - roomy * 0.2));
  /** Two rows of people on a small phone need every bit of it. */
  const tight = lines === 2 && roomy < 80;
  const tall = Math.max(tight ? 0 : 172, ...left.map((x) => heightOf(x.id, x.look) + 8));
  const label = (name: string) => (zigzag ? fitted(name, 2 * cell - 20, 0.98, 0.82) : labelType(name, cell + 12));
  const single = !zigzag && left.every((x) => (label(x.name) * 16 * (ems(x.name) + 0.4)) < cell - 4);
  const names = single ? 18 : 34;
  const shelf = left.length ? words + tall * scale + 4 + roomy * 0.1 : words;
  const from = shelf + (left.length ? names + 8 : 6);
  const across = Math.ceil(seats.length / lines);
  const pitch = Math.min(lines === 2 ? 95 : 124, 380 / across);
  const rowHigh = (h - BUTTON - from) / lines;
  /** Long names and long scores: the points go below, for everybody. */
  const stacked = !final && crowded(table, seats.map((s) => s.id), me.id, pitch - 2, view.scores);
  const chip = stacked ? 42 : 26;
  /** Their feet are behind it then. */
  const over = tight && left.length ? 11 : 0;
  const size = Math.min(pitch * 1.08, (rowHigh - chip - 4 + over) / 1.14, 132);
  /** What is left over goes above and below them. */
  const gap = Math.min(rowHigh, size * 1.14 + chip + 18 - over);
  const spare = Math.max(0, (rowHigh - gap) * lines);
  const feet = (row: number) => h - BUTTON - chip + over - spare * 0.4 - (lines - 1 - row) * gap;
  const hill = left.length ? Math.min(from + 12, feet(0) - size * 0.4) : feet(0) - size * 0.42;

  return (
    <>
      <Layer>
        <Sky h={h} />
      </Layer>
      <Layer style={{ transform: move(30, Math.max(130, (left.length ? shelf : hill) - 40)) }}>
        <Hills />
      </Layer>
      {left.length > 0 && (
        <Layer>
          <path d={`M-10 ${shelf - 4}Q100 ${shelf - 12} 200 ${shelf - 7}T400 ${shelf - 5}V${h}H-10z`} fill={PAINT.cliff} />
          <path d={`M-10 ${shelf - 6}Q100 ${shelf - 13} 200 ${shelf - 8}T400 ${shelf - 6}v11q-22 12 -44 1q-30 14 -62 0q-40 12 -84 1q-34 13 -72 0q-40 12 -90 1q-30 10 -58 -2z`} fill={PAINT.grass} />
        </Layer>
      )}
      <Layer>
        <path d={`M-10 ${hill + 6}C80 ${hill - 12} 170 ${hill + 10} 250 ${hill + 2}S360 ${hill - 10} 400 ${hill - 2}V${h}H-10z`} fill={PAINT.turf} />
        <path d={`M-10 ${h - BUTTON + 12}Q190 ${h - BUTTON} 400 ${h - BUTTON + 10}V${h}H-10z`} fill={PAINT.moss} />
      </Layer>

      {left.map((x, i) => {
        const at = WIDE / 2 + (i - (left.length - 1) / 2) * cell;
        const type = label(x.name);
        const weight = pounds(show.weights[x.id]);
        const cut = weight.lastIndexOf(" ");
        // Nobody's name leaves the picture.
        const half = zigzag ? (type * 16 * ems(x.name) * 1.07) / 2 : 0;
        const mid = Math.min(WIDE - 6 - half, Math.max(6 + half, at));
        return (
          <div key={x.id} className="contents">
            <div className="party-at" style={{ zIndex: 2, transform: move(at, shelf) }}>
              <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
                <g transform={`scale(${scale})`}>
                  <CrateArt id={x.id} look={x.look} still={calm} />
                </g>
              </svg>
              {known(x.id) && (
                <div className="cow-hold" style={{ transform: `translate(0,${(-66 * scale) / 16}rem) translate(-50%,-50%)` }}>
                  <span className="cow-tag cow-flip cow-p-tag" data-two="" style={{ fontSize: `${Math.min(1.2, (cell - 24) / 16 / ems(weight.slice(0, cut)))}rem` }}>
                    {weight.slice(0, cut)} <span>{weight.slice(cut + 1)}</span>
                  </span>
                </div>
              )}
            </div>
            <span className="cow-p-below" data-one={zigzag ? "" : undefined} style={{ left: `${(zigzag ? mid : at - cell / 2) / 16}rem`, width: zigzag ? undefined : `${cell / 16}rem`, top: `${(shelf + 8 + (zigzag && i % 2 ? 17 : 0)) / 16}rem`, fontSize: `${type}rem` }}>
              {x.name.replaceAll("-", UNBROKEN)}
            </span>
          </div>
        );
      })}

      {seats.map((s, i) => {
        const row = Math.floor(i / across);
        const count = row === lines - 1 ? seats.length - across * row : across;
        const x = WIDE / 2 + ((i % across) - (count - 1) / 2) * pitch;
        const y = feet(row);
        const got = points[s.id] ?? 0;
        const wet = snapped && points[s.id] === 0;
        const typed = luggage ? show.weights[s.id] : undefined;
        const z = 4 + row * 4;
        return (
          <div key={s.id} className="contents">
            <Figure ref={(el) => void (el && (el.style.transform = move(x, y)))} avatar={s.avatar} size={size} z={z} calm={calm} mood={got > 0 ? "happy" : wet ? "deadpan" : "idle"} hat={wet ? <Weed /> : undefined} />
            {typed !== undefined && (
              <div className="party-at" style={{ zIndex: z + 1, transform: move(x, y + 3) }}>
                <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
                  <g transform={`scale(${(size / 200) * 0.74})`}>
                    <SuitcaseArt avatar={s.avatar} id={`typed-${s.id}`} />
                  </g>
                </svg>
                {known(s.id) && (
                  <div className="cow-hold" style={{ transform: `translate(0,${(-(size / 200) * 0.74 * 46) / 16}rem) translate(-50%,-50%)` }}>
                    <span className="cow-tag cow-flip cow-p-tag" style={{ fontSize: `${Math.min(1.35, (pitch - 20) / 16 / ems(typed.toLocaleString("en-US")))}rem` }}>
                      {typed.toLocaleString("en-US")}
                    </span>
                  </div>
                )}
              </div>
            )}
            <div className="party-at" style={{ zIndex: z + 2, transform: move(x, y + 4 - over) }}>
              <Name table={table} id={s.id} me={me.id} room={pitch - 2} most={stacked ? 1 : 1.15} stacked={stacked} score={final ? undefined : (view.scores[s.id] ?? 0)} />
            </div>
          </div>
        );
      })}

      <div className="cow-p-ask cow-p-fact" data-nobody={walk.length ? undefined : ""}>
        {title && <h1 style={{ fontSize: `${fitted(title, 362, 1.55, 1.05)}rem` }}>{title.replaceAll("-", UNBROKEN)}</h1>}
        <p style={{ fontSize: `${type}rem` }}>{text.replaceAll("-", UNBROKEN)}</p>
      </div>
    </>
  );
}
