"use client";

/**
 * The secret, asked in the open: phones lie next to each other on a bar.
 *
 * The whole phone is a hedge, and I am in it. Through a few holes I see whom I
 * could trip, in another order on every phone, so nobody learns anything from
 * where my thumb goes. As soon as I have chosen, whatever it is, all the holes
 * close and every phone in the row is the same hedge with two innocent eyes.
 * What I did shows only for as long as I hold a thumb on it, and small.
 */

import { useMemo, useRef, useState, type CSSProperties } from "react";
import { INK } from "@/components/cast/ink";
import { Avatar, cue, cx, ems } from "@/hub/kit";
import { easeOut, Pad, PocketScene, ramp, useWish } from "@/party";
import type { Trick } from "./engine";
import type { Props } from "./Pocket";
import { cells, columnsFor, shuffledFor, type Cell } from "./pocket-stage";
import { Heading, people, sizeFor } from "./pocket-words";
import { clump, HedgeWall, LEAF, PhoneSky } from "./pocket-world";
import { EmptyGloves, Peel, Pillow, Rosette, Signpost } from "./props";
import { RacerArt } from "./racer";
import type { RunnerView } from "./rules";
import { move, put, ticking, useDrawing } from "./scene";

/** The upper edge of the hedge. */
const EDGE = 96;
const THING: Record<Trick, string> = { banana: "banana", nap: "pillow", wrong: "wrong-way sign" };

/** What everybody has in their pocket. */
function Thing({ trick }: { trick: Trick }) {
  return trick === "banana" ? <Peel /> : trick === "nap" ? <Pillow /> : <Signpost />;
}

/** A hole in the hedge, from the inside, 160 wide, with somebody on the track behind it. `racer` null is nobody at all. */
function Hole({ racer, favorite, id }: { racer: RunnerView | null; favorite: boolean; id: string }) {
  return (
    <svg viewBox="-88 -88 176 176" className="fix-p-hole" aria-hidden>
      <defs>
        <clipPath id={id}>
          <circle r="67" />
        </clipPath>
      </defs>
      <path d={clump(74, 12)} fill={LEAF.deep} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <g clipPath={`url(#${id})`}>
        <rect x="-70" y="-70" width="140" height="140" fill="#8d8f9f" />
        <rect x="-70" y="6" width="140" height="70" fill="#a57a52" />
        <path d="M-70 -20H70V-10H-70zM-70 -4H70V6H-70z" fill="#fffaf0" stroke={INK} strokeWidth="3" />
        {racer ? (
          <g transform="translate(-68 -56) scale(0.68)">
            <RacerArt cast={racer.cast} mood="point" champion={racer.champion} />
          </g>
        ) : null}
      </g>
      {!racer && (
        <svg x="-52" y="-44" width="104" height="80">
          <EmptyGloves />
        </svg>
      )}
      <circle r="67" fill="none" stroke={INK} strokeWidth="5" />
      {favorite && (
        <g transform="translate(50 -46) scale(0.82)">
          <Rosette />
        </g>
      )}
    </svg>
  );
}

export function PocketHedge(props: Props) {
  return <PocketScene className="fix-p-scene">{(h) => <Picture h={h} {...props} />}</PocketScene>;
}

function Picture({ h, view, table, me, send }: Props & { h: number }) {
  const { calm } = table;
  const { pick, trick, trip } = view.mine ?? { pick: null, trick: null, trip: null };
  const [choice, choose] = useWish<string | null>(table, trip, (racer) => send({ type: "trip", racer: racer! }));
  /** Open again, for somebody who wants to change it. */
  const [again, setAgain] = useState(false);
  const [peek, setPeek] = useState(false);
  const shut = view.phase === "lock";
  const open = !shut && (choice === null || again);

  const rows = useMemo(() => shuffledFor([...view.field.filter((r) => r.id !== pick).map((r) => r.id), "nobody"], `${me.id}:${view.race}:${table.gameNo}`), [view.field, pick, me.id, view.race, table.gameNo]);
  const spots = useMemo(() => cells(rows.length, EDGE + 20, h - 8, rows.length <= 4 ? 2 : columnsFor(rows.length, h - EDGE - 28, 50)), [rows.length, h]);
  const words = spots[0].w > 150 ? 46 : 52;
  const hole = Math.min(spots[0].w * 0.96, spots[0].h - words + 8);

  const wall = useRef<HTMLDivElement>(null);
  const lids = useRef<SVGGElement>(null);
  const pupils = useRef<SVGGElement>(null);
  useDrawing(table, (t) => {
    // It comes up out of the ground, and there it stays.
    const up = calm || view.phase !== "fix" ? 1 : easeOut(ramp(t, 0, 0.45));
    put(wall.current, "transform", move(0, EDGE - 14 + (1 - up) * (h - EDGE + 20)));
    const now = ticking();
    const u = now % 3.4;
    put(lids.current, "at", `scale(1 ${calm ? 1 : (1 - Math.sin(ramp(u, 0, 0.18) * Math.PI)).toFixed(2)})`);
    // To the left, to the right, straight ahead: nothing to see here.
    const way = calm ? 0 : [0, -1, -1, 1, 1, 0][Math.floor(now / 0.85) % 6];
    put(pupils.current, "at", `translate(${way * 9} ${way ? 0 : 1})`);
  });

  const others = table.seats.filter((s) => s.waiting && !s.gone && s.id !== me.id).map((s) => s.id);
  const target = view.field.find((r) => r.id === choice);
  const title = shut ? (choice ? "Hands off." : "Too late this time.") : open ? "Who has an accident?" : "Now look innocent.";
  const note = shut ? "They're at the gate." : open ? "Nobody finds out until the replay." : others.length ? `Waiting for ${people(table, me.id, others, others.length > 1)}.` : "That was everybody.";

  const narrow = spots[0].w < 150;
  const label = (id: string): { big: string; small: string; faces: string[] } => {
    const r = view.field.find((x) => x.id === id);
    if (!r) return { big: "Nobody", small: pick ? `Win clean, get ${view.prize.clean} extra` : "Clean hands", faces: [] };
    const fans = view.backers![id];
    return fans.length ? { big: people(table, me.id, fans, narrow || fans.length > 1), small: r.name, faces: fans } : { big: r.name, small: "Nobody's racer", faces: [] };
  };

  return (
    <>
      <PhoneSky course={view.course} h={h} far={EDGE + 20} />
      <div className="fix-p-dusk" />
      <Heading note={note}>{title}</Heading>
      <div ref={wall} className="fix-p-layer" style={{ zIndex: 5 }}>
        <HedgeWall h={h - EDGE + 24} />
      </div>

      <div className="fix-p-layer" style={{ zIndex: 8 }} data-open={open ? "" : undefined}>
        <svg viewBox="-100 -60 200 120" className="fix-p-eyes" style={{ top: `${(EDGE + (h - EDGE) * 0.36) / 16}rem` }} aria-hidden>
          <g ref={lids}>
            <ellipse rx="92" ry="48" fill="#1a1233" />
            <ellipse cx="-35" rx="28" ry="33" fill="#fff" />
            <ellipse cx="35" rx="28" ry="33" fill="#fff" />
            <g ref={pupils}>
              <circle cx="-35" cy="1" r="14" fill={INK} />
              <circle cx="35" cy="1" r="14" fill={INK} />
              <circle cx="-40" cy="-5" r="4.5" fill="#fff" />
              <circle cx="30" cy="-5" r="4.5" fill="#fff" />
            </g>
          </g>
        </svg>
      </div>

      <div className="fix-p-holes" data-open={open ? "" : undefined} data-calm={calm ? "" : undefined}>
        {rows.map((id, i) => {
          const c: Cell = spots[i];
          const { big, small, faces } = label(id);
          const r = view.field.find((x) => x.id === id) ?? null;
          return (
            <button
              key={id}
              type="button"
              data-testid={`trip-${id}`}
              data-mine={choice === id ? "" : undefined}
              aria-pressed={choice === id}
              disabled={!open}
              tabIndex={open ? 0 : -1}
              onClick={() => {
                choose(id);
                setAgain(false);
                cue("lock");
              }}
              style={{ left: `${(c.x - c.w / 2) / 16}rem`, top: `${(c.y - c.h / 2) / 16}rem`, width: `${c.w / 16}rem`, height: `${c.h / 16}rem`, paddingTop: `${Math.max(0, (c.h - hole - 62) / 2 / 16)}rem` } as CSSProperties}
            >
              <span className="fix-p-through" style={{ width: `${hole / 16}rem`, height: `${hole / 16}rem` }}>
                <Hole racer={r} favorite={id === view.favorite} id={`fix-hole-${id}`} />
                {faces.length > 0 && (
                  <span className="fix-p-faces">
                    {faces.slice(0, 3).map((f) => (
                      <Avatar key={f} index={table.who(f).avatar} />
                    ))}
                  </span>
                )}
              </span>
              <b style={{ fontSize: `${sizeFor(big, c.w - 10, ems(big) > 8 && narrow ? 2 : 1, 0.86, 1.2).toFixed(2)}rem` }}>{big}</b>
              <small style={{ fontSize: `${sizeFor(small, c.w - 8, small.length > 14 && c.w < 150 ? 2 : 1, 0.82, 0.95).toFixed(2)}rem` }}>{small}</small>
            </button>
          );
        })}
      </div>

      {!open && choice && !shut && (
        <div className="fix-p-pockets">
          <Pad testid="peek" className="fix-p-plank" onDown={() => setPeek(true)} onUp={() => setPeek(false)}>
            Hold to look
          </Pad>
          <button type="button" className="fix-p-plank" data-testid="change" onClick={() => setAgain(true)}>
            Change it
          </button>
        </div>
      )}
      {peek && !open && choice && (
        <div className={cx("fix-p-peek", calm && "fix-p-calm")} data-testid="secret">
          <Hole racer={target ?? null} favorite={false} id="fix-hole-peek" />
          {target && trick && (
            <svg viewBox="-56 -44 112 76" className="fix-p-thing" aria-hidden>
              <Thing trick={trick} />
            </svg>
          )}
          <p>{target ? `A ${THING[trick ?? "banana"]} for ${target.name}.` : "Nobody. Clean hands."}</p>
        </div>
      )}
    </>
  );
}
