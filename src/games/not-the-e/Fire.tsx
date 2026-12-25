"use client";

/** The burning, from the first flame to the name of whoever did it. */

import { useRef } from "react";
import type { PlayerId, TableView } from "@/hub/contract";
import { easeInOut, easeOut, lerp, NameTag, place, ramp, useFrames } from "@/party";
import { KillerFace } from "./Case";
import { culprits, type Ash } from "./engine";
import { Wooden } from "./Press";
import type { FireTimes } from "./show";
import { BUCKET, CASE, slotX, type Skyline, type Spot } from "./stage";
import { Flame, LetterArt } from "./world";

/** After a tile has caught fire: it is black, then it falls, then the flame is out. The last one is out just before the TV says who did it. */
export const TILE = { fall: 0.42, out: 0.62 } as const;
export const LAST = { fall: 0.5, out: 0.78 } as const;
/** After the dark: the last letter arrives in the middle, opens its eyes, and something lights up above it. */
export const ALONE = { arrive: 0.5, wake: 0.55, spark: 1 } as const;
/** After the blame: the culprit's face leaves for the gap. */
export const MARK = { from: 1.05, to: 1.5 } as const;

/** Centre stage for the last letter: its feet. */
const STAGE = { x: 600, y: 356 };
const SMALL = CASE.tile / 194;

const SHARDS = [
  { x: -70, y: -150, vx: -260, vy: -330, turn: -300, d: "M-26 -20L18 -28L28 12L-14 26z" },
  { x: 10, y: -170, vx: -40, vy: -430, turn: 260, d: "M-24 -14L10 -26L26 6L2 28L-28 16z" },
  { x: 74, y: -140, vx: 270, vy: -350, turn: 340, d: "M-20 -26L24 -16L22 20L-22 22z" },
  { x: -60, y: -60, vx: -330, vy: -170, turn: -220, d: "M-22 -18L14 -24L26 14L-12 22z" },
  { x: 12, y: -70, vx: 30, vy: -260, turn: 180, d: "M-28 -10L4 -26L28 -4L10 24L-20 20z" },
  { x: 70, y: -50, vx: 340, vy: -200, turn: 280, d: "M-18 -22L22 -12L18 22L-24 18z" },
];

export function Fire({
  table,
  times,
  ash,
  sky,
  passed,
}: {
  table: TableView;
  times: FireTimes;
  ash: readonly Ash[];
  sky: Skyline;
  /** Whether a moment of the show has come. */
  passed: (what: string, n?: number) => boolean;
}) {
  const n = ash.length;
  const last = n - 1;
  const doomed = ash[last];
  const { calm } = table;
  const dark = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLDivElement>(null);
  const gaze = useRef<SVGGElement>(null);
  const crumbs = useRef<(HTMLDivElement | null)[]>([]);
  const shards = useRef<(HTMLDivElement | null)[]>([]);
  const blaze = times.flames[last];
  const top = (letter: string) => CASE.floor - (sky.uses[letter] ?? 0) * sky.per;

  useFrames(table, (t) => {
    if (dark.current) {
      const night = ramp(t, times.dark, times.dark + (calm ? 0.5 : 0.22));
      const light = calm ? ramp(t, times.blame - 0.3, times.blame) : 0.72 * ramp(t, blaze, blaze + 0.12) + 0.28 * ramp(t, times.blame - 0.25, times.blame);
      dark.current.style.opacity = String(0.93 * Math.min(night, 1 - light));
    }
    if (hero.current && doomed) {
      const since = t - times.dark;
      const k = calm ? 1 : easeInOut(ramp(since, 0, ALONE.arrive));
      const shiver = calm || since < ALONE.wake ? 0 : Math.sin(t * 70) * (t > blaze ? 5 : 1.6);
      hero.current.style.transform = place(lerp(slotX(doomed.letter), STAGE.x, k) + shiver, lerp(top(doomed.letter), STAGE.y, k), `scale(${lerp(SMALL, 1, k)})`);
      hero.current.style.opacity = calm ? String(ramp(since, 0, 0.4) * (1 - ramp(t, blaze, blaze + LAST.fall))) : "1";
      // Left. Right. Up.
      const look = since < 0.68 ? [0, 0] : since < 0.84 ? [-12, 3] : since < ALONE.spark ? [12, 3] : [2, -15];
      if (gaze.current) gaze.current.style.transform = `translate(${look[0]}px, ${look[1]}px)`;
    }
    ash.slice(0, last).forEach((a, i) => {
      const el = crumbs.current[i];
      if (!el) return;
      const from = times.flames[i] + TILE.fall;
      const k = ramp(t, from, from + 0.42);
      el.style.opacity = !calm && k > 0 && k < 1 ? "1" : "0";
      const y = top(a.letter) - 20;
      el.style.transform = place(lerp(slotX(a.letter), BUCKET.x, k), lerp(y, BUCKET.rim - 8, k) - Math.sin(k * Math.PI) * 120, `rotate(${k * 420}deg) scale(${1 - k * 0.35})`);
    });
    SHARDS.forEach((s, i) => {
      const el = shards.current[i];
      if (!el) return;
      const since = t - blaze - LAST.fall;
      el.style.opacity = !calm && since > 0 && since < 1.2 ? "1" : "0";
      if (since > 0) el.style.transform = place(STAGE.x + s.x + s.vx * since, STAGE.y + s.y + s.vy * since + 900 * since * since, `rotate(${s.turn * since}deg)`);
    });
  });

  const alone = passed("dark");
  const burning = passed("flame", last);
  const gone = passed("fall", last);
  return (
    <>
      <div ref={dark} className="not-the-e-dark" />
      {!calm &&
        ash.slice(0, last).map((a, i) => (
          <div key={a.letter}>
            {passed("flame", i) && !passed("out", i) && (
              <div className="party-at" style={{ zIndex: 50, transform: place(slotX(a.letter), top(a.letter) + 4) }}>
                <div className="not-the-e-whoosh" data-dying={passed("fall", i) ? "" : undefined} style={{ marginLeft: "-3.83rem", marginTop: "-9.4rem" }}>
                  <Flame size={160} late={i * 0.1} />
                </div>
              </div>
            )}
            <div ref={(el) => void (crumbs.current[i] = el)} className="party-at" style={{ zIndex: 24, opacity: 0 }}>
              <svg viewBox="-20 -20 40 40" style={{ position: "absolute", left: "-1.25rem", top: "-1.25rem", width: "2.5rem" }} aria-hidden>
                <path d="M-14 -12L10 -16L16 6L4 15L-15 12z" fill="#1c1422" stroke="#22143f" strokeWidth="3" />
                <path d="M-6 -4L6 2" stroke="#ff6b4a" strokeWidth="4" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        ))}

      {/* The last one, alone */}
      {alone && !calm && burning && !passed("out", last) && (
        <div className="party-at" style={{ zIndex: 62, transform: place(STAGE.x, STAGE.y + 22) }}>
          <div className="not-the-e-whoosh" data-dying={gone ? "" : undefined} style={{ marginLeft: "-11.25rem", marginTop: "-29rem" }}>
            <Flame size={470} />
          </div>
        </div>
      )}
      {alone && !gone && doomed && (
        <div ref={hero} style={{ position: "absolute", left: 0, top: 0, zIndex: 63 }}>
          <svg viewBox="-130 -270 260 280" style={{ position: "absolute", left: "-8.125rem", top: "-16.875rem", width: "16.25rem", overflow: "visible" }} aria-hidden>
            <LetterArt letter={doomed.letter} look={burning && !calm ? "burnt" : "scared"} shut={!passed("wake")} gaze={gaze} />
          </svg>
          {passed("spark") && !burning && !calm && (
            <div className="not-the-e-whoosh" style={{ position: "absolute", left: "-1.6rem", top: "-20.2rem" }}>
              <Flame size={68} />
            </div>
          )}
          {burning && !calm && (
            <div className="not-the-e-whoosh" style={{ position: "absolute", left: "-8.6rem", top: "-6.4rem", display: "flex" }}>
              <Flame size={112} late={0.05} />
              <Flame size={86} late={0.17} style={{ marginTop: "1.7rem" }} />
              <Flame size={120} late={0.1} style={{ marginTop: "-0.5rem" }} />
            </div>
          )}
        </div>
      )}
      {!calm && (
        <div className="not-the-e-behind" style={{ zIndex: 61 }}>
          {SHARDS.map((s, i) => (
            <div key={i} ref={(el) => void (shards.current[i] = el)} className="party-at" style={{ opacity: 0 }}>
              <svg viewBox="-32 -32 64 64" style={{ position: "absolute", left: "-2rem", top: "-2rem", width: "4rem" }} aria-hidden>
                <path d={s.d} fill="#1c1422" stroke="#22143f" strokeWidth="4" strokeLinejoin="round" />
                <path d="M-9 -3L8 5" stroke="#ff6b4a" strokeWidth="5" strokeLinecap="round" />
              </svg>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/** What somebody contributed, laid out over their head: "Dad 3" and three small E's in a row. A clue has six letters at most. */
function Share({ table, id, letter, n, spot, width, late }: { table: TableView; id: PlayerId; letter: string; n: number; spot: Spot; width: number; late: number }) {
  const size = Math.min(40, width / n - 2);
  return (
    <div className="party-at" style={{ zIndex: 40, transform: place(spot.x, spot.y - spot.size * 1.1) }}>
      <div className="not-the-e-pop absolute bottom-0 flex -translate-x-1/2 flex-col items-center gap-1.5" style={{ animationDelay: `${late}s`, translate: "-50% 0", width: "max-content" }}>
        <span className="flex" style={{ height: `${size / 16}rem`, gap: "0.1rem" }}>
          {Array.from({ length: n }, (_, i) => (
            <span key={i} className="relative" style={{ width: `${size / 16}rem` }}>
              <span className="absolute" style={{ left: "50%", top: "50%" }}>
                <Wooden letter={letter} size={size} />
              </span>
            </span>
          ))}
        </span>
        {/* The tag cuts off what doesn't fit, so the number stands beside it. */}
        <span className="flex items-center gap-1.5">
          <NameTag table={table} id={id} width={width - 34} size={1.7} />
          <b className="not-the-e-share">{n}</b>
        </span>
      </div>
    </div>
  );
}

/** Who used it, and how often. The culprit's face then moves into the gap for good. */
export function Blame({ table, ash, spots, times, marked }: { table: TableView; ash: Ash; spots: Readonly<Record<PlayerId, Spot>>; times: FireTimes; marked: boolean }) {
  const face = useRef<HTMLDivElement>(null);
  const guilty = culprits(ash);
  const homes = guilty.map((id) => spots[id]).filter(Boolean);
  const start = homes.length ? { x: homes.reduce((s, h) => s + h.x, 0) / homes.length, y: homes[0].y - homes[0].size * 0.62 } : null;
  useFrames(table, (t) => {
    if (!face.current || !start) return;
    const k = easeInOut(ramp(t, times.blame + MARK.from, times.blame + MARK.to));
    const x = lerp(start.x, slotX(ash.letter), k);
    const y = lerp(start.y, CASE.floor - 21, k) - Math.sin(k * Math.PI) * 60;
    face.current.style.opacity = k > 0 && !table.calm ? "1" : "0";
    face.current.style.transform = place(x, y, `scale(${lerp(2.6, 1, easeOut(k))})`);
  });
  const shown = ash.who.filter((w) => spots[w.by]);
  const closest = Math.min(272, ...shown.flatMap((a) => Object.entries(spots).filter(([id, s]) => id !== a.by && Math.abs(s.y - spots[a.by].y) < 60).map(([, s]) => Math.abs(s.x - spots[a.by].x))));
  return (
    <>
      {shown.map((w, i) => (
        <Share key={w.by} table={table} id={w.by} letter={ash.letter} n={w.n} spot={spots[w.by]} width={closest - 8} late={0.12 + i * 0.12} />
      ))}
      {start && guilty.length <= 2 && !marked && (
        <div ref={face} className="party-at" style={{ zIndex: 45, opacity: 0 }}>
          <span className="absolute grid -translate-x-1/2 -translate-y-1/2">
            <KillerFace table={table} ids={guilty} size={33} />
          </span>
        </div>
      )}
    </>
  );
}

