"use client";

/**
 * The phone side of the classic games. Every one of them is built the same way,
 * top to bottom, so that learning one teaches the others:
 *
 *   Turn      whose turn it is and what is wanted, in one line
 *   context   what you have to beat, follow or answer
 *   hand      what you hold
 *   Actions   one to three big buttons, always at the bottom where thumbs are
 */

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { Play } from "@/cards/tricks";
import { SUIT_NAMES, SUITS, type Card, type Suit } from "@/cards/cards";
import { CardFace, SuitSign, SUIT_COLOURS } from "@/components/cards/CardFace";
import type { TableView } from "@/hub/contract";
import { cx } from "@/hub/kit";
import { wide } from "./names";
import "./tables.css";

/** The frame: fills the phone, with the buttons at the bottom. */
export function PhoneScreen({ children, actions, className }: { children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className="tp">
      <div className={cx("tp-body", className)}>{children}</div>
      {actions && <div className="tp-actions">{actions}</div>}
    </div>
  );
}

/** The line at the top. Gold when it is your turn, quiet when it isn't. */
export function Turn({ mine, title, sub }: { mine: boolean; title: ReactNode; sub?: ReactNode }) {
  return (
    <header className="tp-turn" data-mine={mine ? "" : undefined} role="status">
      <h1 className="font-display text-[1.5rem] leading-[1.1] font-extrabold text-balance">{title}</h1>
      {sub && <p className="mt-0.5 text-[1rem] leading-snug font-semibold opacity-85">{sub}</p>}
    </header>
  );
}

/** "Waiting for Maya", "Waiting for Maya and Sam", "Waiting for 4 people". Always one line, so that nothing below it moves. */
export function waitingFor(table: Pick<TableView, "seats" | "pocket">, me?: string): string {
  const names = table.seats.filter((s) => s.waiting && s.id !== me).map((s) => s.name);
  if (!names.length) return table.pocket ? "One moment" : "Look up at the TV";
  return `Waiting for ${names.length > 2 || (names.length === 2 && wide(names.join("")) > 9.5) ? `${names.length} people` : names.join(" and ")}`;
}

/**
 * Why a card or a button can't be used right now. Shown for a few seconds in
 * place of nothing: `const [why, tellWhy] = useWhy()`, then `<Why>{why}</Why>`
 * just above the hand and `onBlocked={() => tellWhy("You have to follow hearts.")}`.
 * `tellWhy(null)` takes it away early, when a card that can be played is tapped.
 */
export function useWhy(): [string | null, (reason: string | null) => void] {
  const [why, setWhy] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const tell = useCallback((reason: string | null) => {
    clearTimeout(timer.current);
    setWhy(reason);
    if (reason) timer.current = setTimeout(() => setWhy(null), 3200);
  }, []);
  return [why, tell];
}

/** Keeps its line free, so that nothing jumps when a reason appears. `children` is what to show otherwise. */
export function Why({ why, children }: { why: string | null; children?: ReactNode }) {
  return (
    <p className="tp-why" data-on={why ? "" : undefined} role={why ? "alert" : undefined}>
      {why ?? children ?? "\u00a0"}
    </p>
  );
}

/** The cards on the table, small, with who played them underneath. In the order they were played. */
export function MiniTrick({ plays, table, me, winner, empty = "Nothing on the table yet" }: { plays: readonly Play[]; table: Pick<TableView, "who">; me: string; winner?: string | null; empty?: ReactNode }) {
  if (!plays.length) return <p className="tp-empty">{empty}</p>;
  return (
    <ul className="tp-trick" aria-label="On the table" style={plays.length > 4 ? { fontSize: plays.length > 6 ? "2.2rem" : "2.7rem" } : undefined}>
      {plays.map((p) => (
        <li key={p.seat + p.card}>
          <CardFace card={p.card} ring={winner === p.seat ? "var(--color-gold)" : undefined} />
          <span className={cx(winner === p.seat && "text-gold")}>{p.seat === me ? "You" : table.who(p.seat).name}</span>
        </li>
      ))}
    </ul>
  );
}

/** A row of facts: "Bid 3 · Tricks 1". */
export function Facts({ items }: { items: { label: string; value: ReactNode; tone?: "gold" | "mint" | "coral" }[] }) {
  return (
    <dl className="tp-facts">
      {items.map((x) => (
        <div key={x.label}>
          <dt>{x.label}</dt>
          <dd className={cx(x.tone === "gold" && "text-gold", x.tone === "mint" && "text-mint", x.tone === "coral" && "text-coral")}>{x.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Four big buttons, one per suit. */
export function SuitPicker({ picked, onPick, only, testid = "suit" }: { picked?: Suit | null; onPick: (suit: Suit) => void; only?: readonly Suit[]; testid?: string }) {
  return (
    <div className="grid grid-cols-2 gap-3" role="group" aria-label="Choose a suit">
      {(only ?? SUITS).map((s) => (
        <button key={s} type="button" data-testid={`${testid}-${s}`} aria-pressed={picked === s} className="tp-suit" style={{ color: SUIT_COLOURS[s === "H" || s === "D" ? "red" : "black"] }} onClick={() => onPick(s)}>
          <SuitSign suit={s} fill="currentColor" className="text-[1.8rem]" />
          <span>{SUIT_NAMES[s]}</span>
        </button>
      ))}
    </div>
  );
}

/** A grid of numbers to choose from, for bids. `blocked` ones say why when they are tapped. */
export function NumberPicker({ numbers, picked, onPick, blocked = [], onBlocked, name = (n) => String(n), testid = "number", columns = 5 }: {
  numbers: readonly number[];
  picked?: number | null;
  onPick: (n: number) => void;
  blocked?: readonly number[];
  onBlocked?: (n: number) => void;
  name?: (n: number) => ReactNode;
  testid?: string;
  columns?: number;
}) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }} role="group">
      {numbers.map((n) => {
        const no = blocked.includes(n);
        return (
          <button key={n} type="button" data-testid={`${testid}-${n}`} aria-pressed={picked === n} aria-disabled={no || undefined} className="tp-number" onClick={() => (no ? onBlocked?.(n) : onPick(n))}>
            {name(n)}
          </button>
        );
      })}
    </div>
  );
}

/** Minus, a number, plus. Hold a button down to go faster. */
export function Stepper({ value, min, max, step = 1, onChange, children, testid = "step", label }: { value: number; min: number; max: number; step?: number; onChange: (n: number) => void; children?: ReactNode; testid?: string; label: string }) {
  const now = useRef(value);
  useEffect(() => {
    now.current = value;
  }, [value]);
  const hold = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pointed = useRef(0);
  const stop = () => clearTimeout(hold.current);
  useEffect(() => stop, []);
  const go = (by: number) => {
    const next = Math.min(max, Math.max(min, now.current + by));
    now.current = next;
    onChange(next);
  };
  const start = (by: number) => {
    // A second finger on it.
    stop();
    go(by);
    let wait = 420;
    const again = () => {
      go(by);
      wait = Math.max(55, wait * 0.8);
      hold.current = setTimeout(again, wait);
    };
    hold.current = setTimeout(again, wait);
  };
  const button = (by: number, sign: string, off: boolean, id: string, word: string) => (
    <button
      type="button"
      className="tp-step"
      data-testid={`${testid}-${id}`}
      aria-label={`${word} ${label}`}
      disabled={off}
      onPointerDown={(e) => {
        e.preventDefault();
        pointed.current = performance.now();
        start(by);
      }}
      // Beside a resting thumb that has rolled a little, a finger makes no pointer events. Otherwise they come first.
      onTouchStart={() => performance.now() - pointed.current > 50 && start(by)}
      onTouchEnd={stop}
      onTouchCancel={stop}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          go(by);
        }
      }}
    >
      {sign}
    </button>
  );
  return (
    <div className="flex items-center justify-between gap-3" role="group" aria-label={label}>
      {button(-step, "\u2212", value <= min, "down", "Lower")}
      <output className="font-display min-w-0 flex-1 text-center text-[2.4rem] leading-none font-extrabold">{children ?? value}</output>
      {button(step, "+", value >= max, "up", "Raise")}
    </div>
  );
}

/** Between hands and at the end: one big line, one small one, and room for a button. */
export function Rest({ title, sub, children }: { title: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-2 text-center">
      <h1 className="font-display text-[2.2rem] leading-[1.05] font-extrabold text-balance">{title}</h1>
      {sub && <p className="text-mute text-[1.15rem] leading-snug font-semibold text-balance">{sub}</p>}
      {children}
    </div>
  );
}

/** Taps a card up, or puts it back if it was up already. Forgets cards that have left the hand. */
export function usePicked(hand: readonly Card[], max = 1): [Card[], (card: Card) => void, () => void] {
  const [picked, setPicked] = useState<Card[]>([]);
  const held = picked.filter((c) => hand.includes(c));
  const tap = (card: Card) =>
    setPicked((was) => {
      const now = was.filter((c) => hand.includes(c));
      if (now.includes(card)) return now.filter((c) => c !== card);
      return max === 1 ? [card] : [...now, card].slice(-max);
    });
  return [held, tap, () => setPicked([])];
}
