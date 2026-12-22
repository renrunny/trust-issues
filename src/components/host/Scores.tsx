"use client";

/** The scores beat that ends every round: what each player earned, and the new totals counting up. */

import type { Deltas, PublicPlayer } from "@/game/types";
import { Avatar, cx, fmt, signed } from "@/components/ui";
import { DoomMark, useCountUp, useTv, vars } from "./bits";

const KIND = ["Nothing this time.", "A quiet one.", "Saving it for later.", "The next one is yours.", "Biding their time."];

interface Row {
  p: PublicPlayer;
  delta: Deltas[string];
  before: number;
  /** Places climbed (positive) or dropped (negative) this round. */
  moved: number;
}

function Total({ from, to, delay }: { from: number; to: number; delay: number }) {
  const { calm } = useTv();
  const value = useCountUp(from, to, { calm, delay, duration: 900 });
  return <>{fmt(value)}</>;
}

export function Scores({ deltas }: { deltas: Deltas }) {
  const { view } = useTv();
  const everyone = view.players.filter((p) => p.role === "player");
  // Totals already include this round, so the old total is one subtraction away.
  const before = new Map(everyone.map((p) => [p.id, Math.max(0, p.score - (deltas[p.id]?.total ?? 0))]));
  const oldRank = (id: string) => 1 + everyone.filter((o) => (before.get(o.id) ?? 0) > (before.get(id) ?? 0)).length;
  // While everyone was level (the first round) there is no "before" to move from.
  const hadOrder = new Set(before.values()).size > 1;

  const rows: Row[] = everyone
    .filter((p) => deltas[p.id] !== undefined)
    .map((p) => ({ p, delta: deltas[p.id], before: before.get(p.id) ?? 0, moved: hadOrder ? oldRank(p.id) - p.rank : 0 }))
    .sort((a, b) => b.p.score - a.p.score);

  // Rows come in as they stood before the round, then overtake each other into the new order.
  const stood = new Map([...rows].sort((a, b) => b.before - a.before || a.p.rank - b.p.rank).map((r, i) => [r.p.id, i]));

  const best = Math.max(0, ...rows.map((r) => r.delta.total));
  const n = rows.length;
  // Row type sizes: generous for a small room, compact but still legible for ten.
  const size = n <= 4 ? 1.9 : n <= 6 ? 1.6 : n <= 8 ? 1.4 : 1.25;
  const gap = n <= 6 ? "0.55rem" : n <= 8 ? "0.4rem" : "0.28rem";
  const mult = view.round?.mult ?? 1;

  return (
    <div className="flex flex-1 flex-col justify-center" style={{ gap }}>
      <div className="flex items-baseline gap-4">
        <h1 className="font-display animate-drop font-extrabold" style={{ fontSize: n > 8 ? "2rem" : "2.6rem" }}>
          The damage
        </h1>
        {mult > 1 && <span className="pill tv-gold text-[1.25rem]">x{mult} points this round</span>}
        <span className="text-mute ml-auto text-[1.25rem] font-bold">This round · Total</span>
      </div>
      <ol className="flex flex-col" style={{ gap }} aria-label="Scores after this round">
        {rows.map((r, i) => {
          const top = best > 0 && r.delta.total === best;
          const climb = hadOrder ? (stood.get(r.p.id) ?? i) - i : 0;
          return (
            <li
              key={r.p.id}
              className={cx("tv-line gap-[0.6em] px-[0.6em]", climb === 0 ? "animate-rise stagger" : "tv-overtake")}
              data-top={top}
              style={{
                fontSize: `${size}rem`,
                paddingBlock: n > 8 ? "0.12em" : "0.22em",
                // Whoever climbs passes in front.
                ...(climb > 0 ? { position: "relative", zIndex: 1 } : {}),
                ...vars({ "--i": i, "--step": "70ms", "--climb": climb, "--row-gap": gap }),
              }}
            >
              <span className="font-display tabular w-[1.4em] shrink-0 text-center font-extrabold">{r.p.rank}</span>
              {hadOrder && (
                <span className="w-[2.3em] shrink-0">
                  <span
                    className={cx(
                      "text-[max(1.25rem,0.8em)] font-extrabold whitespace-nowrap",
                      r.moved > 0 ? "text-mint" : r.moved < 0 ? "text-coral" : "text-mute",
                    )}
                    aria-label={r.moved > 0 ? `up ${r.moved}` : r.moved < 0 ? `down ${-r.moved}` : "no change"}
                  >
                    {r.moved > 0 ? `▲ ${r.moved}` : r.moved < 0 ? `▼ ${-r.moved}` : "–"}
                  </span>
                </span>
              )}
              <Avatar index={r.p.avatar} mood={top ? "win" : r.delta.total < 0 ? "sad" : r.delta.total === 0 ? "deadpan" : "happy"} className="text-[1.05em]" />
              <span className="flex w-[9.2em] shrink-0 items-center font-bold">
                <span className="truncate">{r.p.name}</span>
                {r.p.doomed && <DoomMark />}
              </span>
              <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-[0.5em] gap-y-[0.15em]">
                {r.delta.parts.length === 0 ? (
                  <span className="text-mute text-[max(1.25rem,0.8em)] italic">{KIND[i % KIND.length]}</span>
                ) : (
                  r.delta.parts.map((part, k) => (
                    <span key={k} className="pill text-[max(1.25rem,0.78em)] leading-tight">
                      {part.label}
                      <span className={cx("font-display tabular font-extrabold", part.pts < 0 ? "text-coral" : "text-mint")}>{signed(part.pts)}</span>
                    </span>
                  ))
                )}
                {top && (
                  <span className="pill tv-gold text-[max(1.25rem,0.78em)] leading-tight">
                    <span aria-hidden>🔥</span> Top earner
                  </span>
                )}
              </span>
              <span
                className={cx(
                  "font-display tabular w-[4em] shrink-0 text-right font-extrabold",
                  r.delta.total > 0 ? "text-mint" : r.delta.total < 0 ? "text-coral" : "text-mute",
                )}
              >
                {signed(r.delta.total)}
              </span>
              <span className="font-display text-gold tabular w-[4.4em] shrink-0 text-right text-[1.15em] font-extrabold">
                <Total from={r.before} to={r.p.score} delay={300 + i * 70} />
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
