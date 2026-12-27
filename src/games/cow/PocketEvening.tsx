"use client";

/** The last picture: whoever won sits on the bridge beside the cow, feet over the edge. If there is a bridge. */

import type { SeatView, TableView } from "@/hub/contract";

import { CowArt } from "./cow";
import { Dangling, Figure, headOf, seatOf } from "./figure";
import { Banks, fitted, Hills, Layer, Name, seenFrom, Sky, Still } from "./pocketArt";
import { planksAt, span, WIDE, type Shot } from "./reel";
import type { View } from "./rules";
import { move } from "./scene";
import { LEDGE } from "./stage";
import { Prop, Rock, Weed } from "./world";

export function PocketEvening({ view, table, me, h }: { view: View; table: TableView; me: SeatView; h: number }) {
  const { calm } = table;
  const { scores, show, kind } = view;
  const broken = !!show?.trip.snapped;
  const here = table.seats.filter((s) => !s.gone);
  const best = Math.max(0, ...here.map((s) => scores[s.id] ?? 0));
  /** There is room for three. */
  const won = best > 0 ? here.filter((s) => scores[s.id] === best).slice(0, 3) : [];
  const rest = here.filter((s) => !won.includes(s)).sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0));
  const sp = span(2, kind);

  const lines = rest.length > 4 ? 2 : 1;
  const across = Math.ceil(rest.length / lines);
  const pitch = Math.min(108, 380 / Math.max(1, across));
  const rowHigh = rest.length ? Math.min(lines === 2 ? 118 : 168, pitch * 1.14 + 44) : 0;
  const rock = h - lines * rowHigh - 4;
  const size = Math.min(pitch * 0.98, (rowHigh - 40) / 1.1);

  const land = rest.length ? Math.max(h * 0.4, rock - (broken ? 40 : 150)) : h * 0.6;
  // From post to post, or the near bank with what is left of the bridge at its edge.
  const alone = won.length === 1;
  /** On her back somebody is this high, and there has to be room for it below the headline. */
  const ride = Math.min(0.96, (land - 58) / 318);
  const onTop = broken && alone && ride > 0.66;
  const shot: Shot = broken ? { x: -150, land, k: onTop ? ride : Math.min(0.96, (land - 58) / 180) } : { x: sp.long / 2, land, k: WIDE / (sp.long + 40) };
  const SAG = 78;
  const big = Math.min(alone ? 168 : won.length === 2 ? 132 : 104, alone || broken ? 999 : (land - 44) * 0.98);
  const cow = broken ? { x: onTop ? -150 : -64, y: 12, k: 1 } : { x: sp.long * 0.79, y: planksAt(sp.long * 0.79, sp.long, SAG), k: 0.8 };
  const spots = won.map((s, i) => {
    const seat = seatOf(s.avatar) * big;
    if (!broken) {
      const x = sp.long * (alone ? 0.285 : 0.3) + (i - (won.length - 1) / 2) * big * 0.8;
      return { s, x, y: planksAt(x, sp.long, SAG) + seat };
    }
    return onTop ? { s, x: cow.x - 30, y: cow.y - 140 * cow.k + seat } : { s, x: cow.x - 176 - i * big * 0.82, y: 22 + seat };
  });
  const wet = (id: string) => broken && show!.trip.points[id] === 0;
  const title = table.results?.headline ?? (won.length ? "" : "Nobody scored a thing.");

  return (
    <>
      <Layer>
        <Sky h={h} light="dusk" />
      </Layer>
      <Layer style={{ transform: move(20, land - 30) }}>
        <g>
          <Hills />
          <rect x="-300" y="-140" width="1000" height="1400" fill="#3a1d5e" opacity="0.42" />
        </g>
      </Layer>
      <div className="cow-p-world" style={{ transform: seenFrom(shot) }}>
        <Prop z={1}>
          <Banks long={broken ? 900 : sp.long} rise={60} />
          <rect x="-900" y="-10" width="908" height="1500" fill="#26124f" opacity="0.3" />
          {!broken && <rect x={sp.long - 8} y="-80" width="908" height="1500" fill="#26124f" opacity="0.3" />}
        </Prop>
        <Still kind={kind} sp={sp} sag={SAG} broken={broken} />
        <div className="party-at" style={{ zIndex: 9, transform: move(cow.x, cow.y) }}>
          <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
            <g transform={`scale(${broken ? cow.k : -cow.k} ${cow.k})`}>
              <CowArt still={calm} />
            </g>
          </svg>
        </div>
        {spots.map(({ s, x, y }, i) => (
          <div key={s.id} className="contents">
            <Figure ref={(el) => void (el && (el.style.transform = move(x, y)))} avatar={s.avatar} size={big} z={22 + i} mood="win" l="up" r="up" calm={calm} seated />
            <Dangling ref={(el) => void (el && (el.style.transform = move(x, y)))} avatar={s.avatar} size={big} z={26} />
            {/* One winner is named in the headline, with the points. */}
            {!alone && (
              <div className="party-at" style={{ zIndex: 40, transform: move(x, y - big * (headOf(s.avatar) + 0.13)) }}>
                <p className="cow-p-crowned">
                  <Name table={table} id={s.id} me={me.id} room={big * 0.86} most={1.15} />
                </p>
              </div>
            )}
          </div>
        ))}
      </div>
      {rest.length > 0 && (
        <div className="cow-p-rock">
          <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
            <g transform={`translate(0 ${rock + 26 - LEDGE})`}>
              <Rock />
            </g>
          </svg>
          {rest.map((s, i) => {
            const row = Math.floor(i / across);
            const count = row === lines - 1 ? rest.length - across * row : across;
            const x = WIDE / 2 + ((i % across) - (count - 1) / 2) * pitch;
            const y = rock + (row + 1) * rowHigh - 40;
            return (
              <div key={s.id} className="contents">
                <Figure ref={(el) => void (el && (el.style.transform = move(x, y)))} avatar={s.avatar} size={size} z={4 + row * 3} mood={wet(s.id) ? "deadpan" : "happy"} hat={wet(s.id) ? <Weed /> : undefined} calm={calm} />
                <div className="party-at" style={{ zIndex: 5 + row * 3, transform: move(x, y + 2) }}>
                  <p className="cow-p-placed">
                    <Name table={table} id={s.id} me={me.id} room={pitch} />
                    <b>{scores[s.id] ?? 0}</b>
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div className="cow-p-ask" data-high="">
        <h1 style={{ fontSize: `${fitted(title, 362, 1.75, 1.05)}rem` }}>{title}</h1>
      </div>
    </>
  );
}
