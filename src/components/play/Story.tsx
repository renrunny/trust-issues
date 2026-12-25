"use client";

/** Scores as something that happened to you: what paid, where that puts you, and who is next. */

import { useEffect, useState } from "react";
import { useCalm } from "@/client/storage";
import type { ClientView, Delta, PlayerId, PublicPlayer } from "@/game/types";
import { Avatar, cx, fmt, signed } from "@/components/ui";
import { rankIn } from "./aside";
import { ordinal, seatedPlayers } from "./parts";

/** Counts up (or down) to a number, once, whenever it changes. */
export function useCount(value: number): number {
  const calm = useCalm();
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (calm || shown === value) return;
    let frame = 0;
    const from = shown;
    const begin = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - begin) / 700));
      setShown(Math.round(from + (value - from) * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // Only a new number starts it again, not every step along the way.
  }, [value, calm]); // eslint-disable-line react-hooks/exhaustive-deps
  return calm ? value : shown;
}

/** What paid, line by line. */
export function Receipt({ delta }: { delta: Delta }) {
  return (
    <ul className="receipt">
      {delta.parts.map((part, i) => (
        <li key={i} className="animate-rise" style={{ animationDelay: `${0.25 + i * 0.22}s` }}>
          <span>{part.label}</span>
          <span className={cx("tabular font-display font-extrabold", part.pts < 0 ? "text-alert" : part.pts > 0 ? "text-mint" : "text-mute")}>{signed(part.pts)}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * The player, the one above and the one below. With `was` it is the picture
 * from before the round. With `from` they have just moved, and climb (or slide)
 * into place.
 */
export function Ladder({ view, me, was, from }: { view: ClientView; me: PublicPlayer; was?: ReadonlyMap<PlayerId, number>; from?: number }) {
  const rows = seatedPlayers(view)
    .filter((p) => !p.waiting)
    .map((p) => ({ ...p, score: was ? (was.get(p.id) ?? 0) : p.score, unknown: !!was && !was.has(p.id), rank: was ? rankIn(was, p.id) : p.rank }))
    // Whoever is level with this player comes after them: nobody likes to read that they are second at first place.
    .sort((a, b) => b.score - a.score || Number(b.id === me.id) - Number(a.id === me.id));
  const at = rows.findIndex((p) => p.id === me.id);
  if (at < 0) return null;
  // Places say something only once somebody has points, and everybody's are known.
  const ranked = rows.some((p) => p.score > 0) && !rows.some((p) => p.unknown);
  const first = Math.max(0, Math.min(at - 1, rows.length - 3));
  const shown = rows.slice(first, first + 3);
  const mine = at - first;
  const moved = from === undefined ? 0 : Math.sign(from - me.rank);
  // They trade places with whoever they went past.
  const other = mine + moved;
  const swaps = moved !== 0 && shown[other] !== undefined;
  const move = (i: number, id: PlayerId) => (!swaps ? undefined : id === me.id ? (moved > 0 ? "up" : "down") : i === other ? (moved > 0 ? "down" : "up") : undefined);
  return (
    <ol className="ladder" aria-label="Around you">
      {shown.map((p, i) => (
        <li key={p.id} data-me={p.id === me.id || undefined} data-move={move(i, p.id)}>
          {ranked && <span className="font-display tabular w-[2.3em] shrink-0 font-extrabold">{ordinal(p.rank)}</span>}
          <Avatar index={p.avatar} mood={p.id === me.id ? "happy" : "idle"} className="text-[0.95em]" />
          <span className="min-w-0 flex-1 truncate text-left font-bold">{p.id === me.id ? "You" : p.name}</span>
          <span className="tabular font-display font-extrabold">{p.unknown ? "?" : fmt(p.score)}</span>
        </li>
      ))}
    </ol>
  );
}
