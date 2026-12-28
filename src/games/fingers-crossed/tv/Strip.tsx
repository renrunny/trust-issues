"use client";

/** Everyone who is playing, along the lip of the stage: their hand, their points, and any Grudge they hold. */

import { Prop } from "../props";
import type { PublicPlayer } from "../types";
import { Avatar, cx, fmt } from "../ui";
import { useTv } from "./bits";
import { finishedIds } from "./hooks";

function Chip({ p, done, size, slim }: { p: PublicPlayer; done: boolean; size: number; /** Name and points on one line, for two rows of people. */ slim: boolean }) {
  const away = !p.connected;
  return (
    <li data-testid={`player-${p.id}`} className="fc-chip" data-slim={slim || undefined} data-done={done} style={{ fontSize: `${size}rem` }}>
      <span className="relative inline-flex shrink-0">
        <Avatar index={p.hand} dim={away || p.waiting} className={slim ? "text-[0.88em]" : "text-[1.05em]"} />
        {done && (
          <span className="fc-tick animate-pop">
            <span aria-hidden>✓</span>
            <span className="sr-only">done</span>
          </span>
        )}
      </span>
      <span className={cx("flex min-w-0", slim ? "flex-1 items-center justify-between gap-[0.6em]" : "flex-col")}>
        <span className="truncate font-extrabold" style={{ letterSpacing: "-0.02em" }}>
          {p.name}
        </span>
        <span className="flex items-center gap-[0.35em] whitespace-nowrap">
          {/* The palms are read before the scores are. */}
          {p.rank > 0 && <span className="tabular font-bold">{fmt(p.score)}</span>}
          {p.grudges > 0 && (
            <span className="inline-flex items-center gap-[0.15em]" role="img" aria-label={`holds ${p.grudges} ${p.grudges === 1 ? "Grudge" : "Grudges"}`} title="Holds a Grudge">
              {Array.from({ length: Math.min(3, p.grudges) }, (_, i) => (
                <Prop key={i} name="grudge" style={{ fontSize: "1.05em" }} />
              ))}
            </span>
          )}
          {away && <span className="fc-tag">phone asleep</span>}
          {p.waiting && !away && <span className="fc-tag">next game</span>}
        </span>
      </span>
    </li>
  );
}

export function Strip() {
  const { view } = useTv();
  const players = view.players.filter((p) => p.role === "player");
  const watching = view.players.length - players.length;
  const done = new Set(finishedIds(view));
  const n = players.length;
  const twoRows = n > 5;
  const cols = twoRows ? Math.ceil(n / 2) : Math.max(1, n);
  const size = twoRows ? 1.3 : n === 5 ? 1.35 : 1.6;
  return (
    <footer className="mt-[0.7rem] flex h-[5rem] shrink-0 items-center gap-3">
      <ul aria-label="Players and scores" className="grid min-w-0 flex-1 items-center justify-center gap-x-3 gap-y-[0.3rem]" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 17rem))` }}>
        {players.map((p) => (
          <Chip key={p.id} p={p} done={done.has(p.id)} size={size} slim={twoRows} />
        ))}
      </ul>
      {watching > 0 && <p className="shrink-0 text-[1.15rem] leading-tight font-bold text-white">+{watching} watching</p>}
    </footer>
  );
}
