"use client";

/** The scores that end every game: what each player earned, who came for whom with a Grudge, and the new totals. */

import type { Delta, GrudgeHit, PublicPlayer } from "../types";
import { Avatar, cx, fmt, signed } from "../ui";
import { Hand } from "../cast/Hand";
import { Names, useCountUp, useLater, useTv, vars } from "./bits";

const NOTHING = ["Nothing this time.", "A quiet one.", "Saving it for later.", "The next one is yours.", "Biding their time."];

interface Row {
  p: PublicPlayer;
  delta: Delta;
  before: number;
}

function Total({ from, to, delay }: { from: number; to: number; delay: number }) {
  const { calm } = useTv();
  return <>{fmt(useCountUp(from, to, { calm, delay, duration: 900 }))}</>;
}

function Hits({ hits }: { hits: GrudgeHit[] }) {
  const shown = useLater(1.6);
  if (!hits.length) return null;
  return (
    <ul className="flex min-h-[4.6rem] flex-wrap items-center justify-center gap-4" aria-label="Grudges">
      {shown &&
        hits.map((hit) => (
          <li key={`${hit.holder}${hit.against}`} className="fc-ribbon animate-stamp text-[1.5rem]" style={{ background: "var(--color-red)", color: "#fff", ...vars({ "--stamp-tilt": "-1deg" }) }}>
            <GrudgeHand hit={hit} />
            <span>
              <Names ids={[hit.holder]} /> had a Grudge. {fmt(hit.points)} from <Names ids={[hit.against]} />.
            </span>
          </li>
        ))}
    </ul>
  );
}

function GrudgeHand({ hit }: { hit: GrudgeHit }) {
  const { who } = useTv();
  return <Hand index={who(hit.holder).hand} pose="fist" mood="angry" cuff={10} className="-my-4" style={{ fontSize: "4rem" }} />;
}

export function Scores({ deltas, grudges }: { deltas: Record<string, Delta>; grudges: GrudgeHit[] }) {
  const { view } = useTv();
  const everyone = view.players.filter((p) => p.role === "player");
  // Totals already include this game, so the old total is one subtraction away.
  const before = new Map(everyone.map((p) => [p.id, Math.max(0, p.score - (deltas[p.id]?.total ?? 0))]));
  // While everyone was level there is no "before" to move from.
  const hadOrder = new Set(before.values()).size > 1;
  const rows: Row[] = everyone
    .filter((p) => deltas[p.id] !== undefined)
    .map((p) => ({ p, delta: deltas[p.id], before: before.get(p.id) ?? 0 }))
    .sort((a, b) => b.p.score - a.p.score);
  // Rows come in as they stood before the game, then overtake each other into the new order.
  const stood = new Map([...rows].sort((a, b) => b.before - a.before || a.p.rank - b.p.rank).map((r, i) => [r.p.id, i]));
  const best = Math.max(0, ...rows.map((r) => r.delta.total));
  const n = rows.length;
  const size = n <= 4 ? 1.85 : n <= 6 ? 1.55 : n <= 8 ? 1.3 : 1.15;
  const gap = n <= 6 ? "0.6rem" : n <= 8 ? "0.4rem" : "0.28rem";

  return (
    <div className="flex flex-1 flex-col justify-center" style={{ gap }}>
      <div className="flex items-end justify-between gap-4">
        <h1 className="fc-font-display animate-drop leading-none" style={{ fontSize: n > 8 ? "2.2rem" : "3rem" }}>
          The damage
        </h1>
        <span className={cx("text-[1.2rem] font-bold", n > 6 && "pr-[6rem]")}>This game · Tonight</span>
      </div>
      <ol className="flex flex-col" style={{ gap }} aria-label="Scores after this game">
        {rows.map((r, i) => {
          const top = best > 0 && r.delta.total === best;
          const climb = hadOrder ? (stood.get(r.p.id) ?? i) - i : 0;
          const lines = merge(r.delta);
          return (
            <li
              key={r.p.id}
              className={cx("fc-line gap-[0.6em] px-[0.7em]", climb === 0 ? "animate-rise stagger" : "fc-overtake")}
              data-top={top}
              style={{
                fontSize: `${size}rem`,
                paddingBlock: n > 8 ? "0.1em" : "0.24em",
                // Whoever climbs passes in front.
                ...(climb > 0 ? { position: "relative", zIndex: 1 } : {}),
                ...vars({ "--i": i, "--step": "70ms", "--climb": climb, "--row-gap": gap }),
              }}
            >
              <span className="tabular w-[1.1em] shrink-0 text-center font-black">{r.p.rank}</span>
              <Avatar index={r.p.hand} mood={top ? "laugh" : r.delta.total < 0 ? "sad" : r.delta.total === 0 ? "flat" : "grin"} className="text-[1.05em]" />
              <span className="w-[8em] shrink-0 truncate font-extrabold">{r.p.name}</span>
              <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-[0.45em] gap-y-[0.2em]">
                {lines.length === 0 ? (
                  <span className="text-mute text-[max(1.15rem,0.76em)] font-bold">{NOTHING[i % NOTHING.length]}</span>
                ) : (
                  lines.map((part) => (
                    <span key={part.label} className={cx("fc-pill text-[max(1.05rem,0.66em)] leading-tight", part.label.includes("Grudge") && "fc-red")}>
                      {part.label}
                      <span className="tabular font-black">{signed(part.points)}</span>
                    </span>
                  ))
                )}
              </span>
              <span className={cx("tabular w-[3.8em] shrink-0 text-right font-black", r.delta.total > 0 ? "fc-text-teal-deep" : r.delta.total < 0 ? "fc-text-red-deep" : "text-mute")}>
                {signed(r.delta.total)}
              </span>
              <span className="tabular w-[3.9em] shrink-0 text-right text-[1.2em] font-black">
                <Total from={r.before} to={r.p.score} delay={300 + i * 70} />
              </span>
            </li>
          );
        })}
      </ol>
      <Hits hits={grudges} />
    </div>
  );
}

/** Three people read right is one line, not three. */
function merge(delta: Delta): { label: string; points: number }[] {
  const sums = new Map<string, number>();
  for (const line of delta.lines) sums.set(line.label, (sums.get(line.label) ?? 0) + line.points);
  return [...sums].map(([label, points]) => ({ label, points })).filter((l) => l.points !== 0);
}
