"use client";

/**
 * The TV side of the classic games: the strip along the top that says what is
 * going on, the table with everybody round it, and the sheet with the scores
 * between hands. A game fills in the middle of the table.
 */

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { PlayerId, SeatView, TableView } from "@/hub/contract";
import { Avatar, Character, Confetti, cx, Fit, fmt, signed, type Mood } from "@/hub/kit";
import type { News } from "./play";
import { Line, useNewsSounds } from "./news";
import { TableTop, type TableSeat } from "./Table";
import "./tables.css";

export interface StageProps {
  table: TableView;
  /** The commentary. Its newest line is written large and its sounds are played. */
  news: readonly News[];
  /** Left end of the strip: "Hand 2", "Round 3 of 8". */
  left?: ReactNode;
  /** Right end of the strip: trumps, what the score goes to, "Hearts are broken". */
  right?: ReactNode;
  /** Instead of the newest line. */
  headline?: ReactNode;
  /** Between hands: takes the whole screen, strip and all. Usually a <ScoreSheet>. */
  sheet?: ReactNode;
  children?: ReactNode;
}

/** The whole of a classic game's TV screen: the strip, and everything else below it. */
export function Stage({ table, news, left, right, headline, sheet, children }: StageProps) {
  useNewsSounds(news);
  const line = news.at(-1);
  if (sheet) {
    return (
      <Fit>
        <div className="flex flex-1 flex-col items-center justify-center py-2">{sheet}</div>
      </Fit>
    );
  }
  return (
    <div className="ts">
      <div className="ts-strip">
        <div className="ts-side">{left}</div>
        <p className="ts-news" aria-live="polite" key={headline ? "headline" : (line?.n ?? 0)}>
          {headline ?? (line ? <Line text={line.text} table={table} /> : null)}
        </p>
        <div className="ts-side" data-end="">
          {right}
        </div>
      </div>
      <div className="ts-floor">{children}</div>
    </div>
  );
}

/** A fact in the strip: a small label with something to read under it. */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="ts-fact">
      <small>{label}</small>
      <b>{children}</b>
    </span>
  );
}

/**
 * Everybody round the table. `about` adds what this game knows about each seat;
 * names, faces, whose turn it is and who has dozed off are filled in.
 */
export function RoundTable({ table, about, children, tone = "var(--game)" }: { table: TableView; about?: (seat: SeatView) => Partial<TableSeat>; children?: ReactNode; tone?: string }) {
  const seats: TableSeat[] = table.seats.map((s) => ({
    id: s.id,
    name: s.name,
    avatar: s.avatar,
    active: s.waiting && !table.over,
    dim: s.gone,
    ...about?.(s),
  }));
  return (
    <TableTop seats={seats} tone={tone}>
      {children}
    </TableTop>
  );
}

/* ------------------------------------------------------------------ */
/* Big moments                                                         */
/* ------------------------------------------------------------------ */

/**
 * Something worth a shout from the couch, over the table: "A lie!", "Bust!",
 * "Shot the moon". Give it a `key` that changes with each new moment, and only
 * draw it for as long as it lasts: two or three a hand at most, or it wears out.
 */
export function Moment({ title, sub, tone = "gold", who, mood = "win", table, children, confetti }: {
  title: ReactNode;
  sub?: ReactNode;
  tone?: "gold" | "mint" | "coral";
  /** Whose moment it is: their character stands beside the words. */
  who?: PlayerId | null;
  mood?: Mood;
  table: Pick<TableView, "who" | "calm">;
  /** Under the words: the cards that were turned over, the dice. */
  children?: ReactNode;
  confetti?: boolean;
}) {
  return (
    <div className="ts-moment" data-tone={tone} role="status">
      {confetti && !table.calm && <Confetti />}
      {who && <Character index={table.who(who).avatar} mood={mood} className="shrink-0 text-[13rem]" />}
      <div className="flex flex-col items-center gap-4">
        <p className="ts-moment-title">{title}</p>
        {sub && <p className="max-w-[30rem] text-[2rem] leading-snug font-extrabold text-balance">{sub}</p>}
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Scores between hands                                                */
/* ------------------------------------------------------------------ */

export interface SheetRow {
  /** One player, or the partners of one side. */
  who: PlayerId | readonly PlayerId[];
  /** Instead of the name(s). */
  name?: string;
  /** What happened, one per column. */
  cells: ReactNode[];
  /** This hand. Shown as +12 or −20. Null for nothing. */
  change?: number | null;
  /** The total after this hand; the total from before it is worked out from `change` and counts up. */
  total: number;
  /** Stands out: they won the hand, they are out. */
  mark?: "good" | "bad";
}

/** Counts from one number to another over about a second. */
export function Count({ from, to, calm, delay = 700 }: { from: number; to: number; calm?: boolean; delay?: number }) {
  const [n, setN] = useState(calm ? to : from);
  useEffect(() => {
    if (calm || from === to) return;
    let frame = 0;
    const start = performance.now() + delay;
    const run = (t: number) => {
      const f = Math.min(1, Math.max(0, (t - start) / 900));
      setN(Math.round(from + (to - from) * (1 - (1 - f) ** 3)));
      if (f < 1) frame = requestAnimationFrame(run);
    };
    frame = requestAnimationFrame(run);
    return () => cancelAnimationFrame(frame);
  }, [from, to, calm, delay]);
  return <>{fmt(calm || from === to ? to : n).replace("-", "\u2212")}</>;
}

/**
 * The scores after a hand, over the table. Best first. Keep it to six columns;
 * the last two (this hand, total) are added for you.
 */
export function ScoreSheet({
  table,
  title,
  sub,
  columns,
  rows,
  best = "high",
  changeLabel = "This hand",
  totalLabel = "Total",
  foot,
  wide,
}: {
  table: TableView;
  title: ReactNode;
  sub?: ReactNode;
  columns: string[];
  rows: readonly SheetRow[];
  best?: "high" | "low";
  changeLabel?: string;
  totalLabel?: string;
  foot?: ReactNode;
  wide?: boolean;
}) {
  const sorted = [...rows].sort((a, b) => (best === "high" ? b.total - a.total : a.total - b.total));
  const change = rows.some((r) => r.change !== undefined);
  const crowd = rows.length > 5;
  return (
    <div className="ts-sheet" style={wide ? ({ "--sheet": "70rem" } as CSSProperties) : undefined}>
      <h2 className="font-display text-[3rem] leading-[1.05] font-extrabold text-balance">{title}</h2>
      {sub && <p className="text-mute mt-1 text-[1.7rem] leading-snug font-bold text-balance">{sub}</p>}
      <table className={cx("ts-table", crowd && "ts-table-tight")}>
        <thead>
          <tr>
            <th aria-label="Player" />
            {columns.map((c) => (
              <th key={c}>{c}</th>
            ))}
            {change && <th>{changeLabel}</th>}
            <th>{totalLabel}</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r, i) => {
            const ids = typeof r.who === "string" ? [r.who] : r.who;
            const people = ids.map((id) => table.who(id));
            return (
              <tr key={ids.join()} data-mark={r.mark} style={{ "--i": i } as CSSProperties}>
                <td>
                  <span className="flex items-center gap-[0.8rem]">
                    <span className="flex">
                      {people.map((p, k) => (
                        <Avatar key={p.id} index={p.avatar} mood={r.mark === "good" ? "win" : r.mark === "bad" ? "shock" : "idle"} className={cx(crowd ? "text-[1.5rem]" : "text-[1.9rem]", k > 0 && "-ml-[0.8rem]")} />
                      ))}
                    </span>
                    <span className="font-extrabold whitespace-nowrap">{r.name ?? people.map((p) => p.name).join(" & ")}</span>
                  </span>
                </td>
                {r.cells.map((c, k) => (
                  <td key={k}>{c}</td>
                ))}
                {change && <td className={cx("ts-change", r.mark === "good" && "text-mint", r.mark === "bad" && "text-coral")}>{r.change === null || r.change === undefined ? "–" : signed(r.change)}</td>}
                <td className="ts-total">
                  <Count from={r.total - (r.change ?? 0)} to={r.total} calm={table.calm} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {foot && <p className="text-mute mt-4 text-[1.5rem] font-bold">{foot}</p>}
    </div>
  );
}
