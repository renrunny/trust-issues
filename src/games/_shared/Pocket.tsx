"use client";

/**
 * The classic games without a TV: the whole table on one phone, for two to
 * eight people side by side at a bar. Every game is built the same way, top to
 * bottom, so that learning one teaches the others:
 *
 *   rail     everybody, in the order they sit, with what they just played in front of them
 *   news     what just happened, in one line. Tap it for "What did I miss?"
 *   middle   the pile, the board, the pot
 *   ask      whose turn it is and what is wanted
 *   hand     what you hold. It turns face down when the phone is put down flat
 *   actions  one to three big buttons, at the bottom where thumbs are
 *
 * When it is your turn the edge of the whole phone glows, because it may be
 * lying on the bar between the glasses.
 */

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import type { Play } from "@/cards/tricks";
import { CardBack, CardFace } from "@/components/cards/CardFace";
import type { PlayerId, SeatView, TableView } from "@/hub/contract";
import { Avatar, Character, Confetti, cx, fmt, signed, type Mood } from "@/hub/kit";
import { Sheet } from "@/hub/phone/Sheet";
import { Hand, type HandProps } from "./Hand";
import { Line } from "./news";
import type { News } from "./play";
import type { SheetRow } from "./Tv";
import "./tables.css";
import "./pocket.css";

/* ------------------------------------------------------------------ */
/* The frame                                                           */
/* ------------------------------------------------------------------ */

export interface PocketTableProps {
  table: TableView;
  /** This phone's player has to do something: the edge of the phone glows. Usually `me.waiting`. */
  mine: boolean;
  /** The commentary. The newest line is always on show, the ones before it are a tap away. */
  news: readonly News[];
  /** Usually a <Rail>. */
  rail?: ReactNode;
  /** One line: "Your turn. Follow hearts." or "Maya is thinking." Gold while it is yours. */
  ask?: ReactNode;
  /** Why the last tap did nothing (see useWhy in Phone.tsx). Takes the place of `ask` for as long as it is there. */
  why?: string | null;
  /** Usually a <PocketHand>. */
  hand?: ReactNode;
  /** One to three buttons. */
  actions?: ReactNode;
  /** A <PocketMoment>, over the middle. */
  moment?: ReactNode;
  /** Instead of all the rest: a <PocketScores> between hands. */
  sheet?: ReactNode;
  /** Extra for "What did I miss?": the last trick, say. */
  missed?: ReactNode;
  /** On the outermost element, so that a game's css can say `.my-game .pk-rail`. */
  className?: string;
  /** The middle of the table. */
  children?: ReactNode;
}

export function PocketTable({ table, mine, news, rail, ask, why, hand, actions, moment, sheet, missed, className, children }: PocketTableProps) {
  if (sheet) return <div className={cx("pk", className)}>{sheet}</div>;
  return (
    <div className={cx("pk", className)} data-mine={mine ? "" : undefined}>
      {rail}
      <NewsLine table={table} news={news} missed={missed} />
      <div className="pk-middle">
        {children}
        {moment}
      </div>
      {(ask || hand || actions) && (
        <div className="pk-own">
          {(why || ask) && (
            <h1 className="pk-ask" data-why={why ? "" : undefined} role={why ? "alert" : "status"}>
              {why ?? ask}
            </h1>
          )}
          {hand}
          {actions && <div className="tp-actions">{actions}</div>}
        </div>
      )}
    </div>
  );
}

/** The newest line, and behind it "What did I miss?" for whoever was busy talking. */
function NewsLine({ table, news, missed }: { table: TableView; news: readonly News[]; missed?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const last = news.at(-1);
  const scored = table.seats.filter((s) => s.score !== null);
  return (
    <>
      <button type="button" className="pk-news" aria-label="What did I miss?" onClick={() => setOpen(true)}>
        <span key={last?.n ?? 0} aria-live="polite">
          {last && <Line text={last.text} table={table} />}
        </span>
        <i aria-hidden />
      </button>
      {open && (
        <Sheet label="What did I miss?" onClose={() => setOpen(false)}>
          <h2 className="font-display text-2xl font-extrabold">What did I miss?</h2>
          <ol className="pk-missed">
            {news.map((x) => (
              <li key={x.n}>
                <Line text={x.text} table={table} />
              </li>
            ))}
          </ol>
          {missed}
          {scored.length > 0 && (
            <ul className="pk-standings" aria-label="Points">
              {scored.map((s) => (
                <li key={s.id}>
                  <Avatar index={s.avatar} className="text-[0.95rem]" />
                  <span className="min-w-0 flex-1 truncate">{s.name}</span>
                  <b>{fmt(s.score!).replace("-", "\u2212")}</b>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="btn btn-gold btn-block" onClick={() => setOpen(false)}>
            Back to the game
          </button>
        </Sheet>
      )}
    </>
  );
}

/** For `missed`: the trick before this one. */
export function LastTrick({ plays, winner, table, me }: { plays: readonly Play[]; winner: PlayerId; table: TableView; me: PlayerId }) {
  return (
    <figure className="pk-last">
      <figcaption>The last trick, taken by {winner === me ? "you" : table.who(winner).name}</figcaption>
      <div>
        {plays.map((p) => (
          <span key={p.card + p.seat}>
            <CardFace card={p.card} ring={p.seat === winner ? "var(--color-gold)" : undefined} />
            <small>{p.seat === me ? "You" : plays.length > 6 ? table.who(p.seat).name.slice(0, 6).trim() : table.who(p.seat).name}</small>
          </span>
        ))}
      </div>
    </figure>
  );
}

/* ------------------------------------------------------------------ */
/* Everybody                                                           */
/* ------------------------------------------------------------------ */

export interface RailSeat {
  /** One very short line under the name: "2 of 3", "120", "out". */
  sub?: ReactNode;
  /** Colours that line. */
  mark?: "good" | "bad";
  /** One or two characters on the corner of the face: "D" for the dealer. `badgeName` says it in words. */
  badge?: ReactNode;
  badgeName?: string;
  /** How many cards they hold. */
  cards?: number;
  mood?: Mood;
  /** Lit. By default whoever the table is waiting for, if that is one person. */
  active?: boolean;
  /** Out of the hand, or away. */
  dim?: boolean;
  /** Colours the ring round the face: partners share one. */
  tone?: string;
  /** Said out loud, in a bubble in front of them. Very short: "3", "Pass". */
  says?: ReactNode;
  /** Something of the game's own in front of them. */
  front?: ReactNode;
}

export interface RailProps {
  table: TableView;
  me: PlayerId;
  /** What this game knows about each seat. Names, faces and whose turn it is are filled in. */
  about?: (seat: SeatView) => RailSeat;
  /** The cards on the table: each lies in front of whoever played it. */
  plays?: readonly Play[];
  /** Whose card is the best so far. Once `done`, who took the trick. */
  winner?: PlayerId | null;
  done?: boolean;
  /** Room kept in front of everybody, so that nothing jumps: for a card, for a bubble, or none. */
  front?: "card" | "talk";
  /** Makes people into buttons: ask her, bet against him. */
  onPick?: (id: PlayerId) => void;
  picked?: PlayerId | null;
  /** Who can be picked. Default: everybody but me. */
  pickable?: readonly PlayerId[];
}

/** Everybody side by side, in the order they sit along the bar: the same picture on every phone. */
export function Rail({ table, me, about, plays, winner, done, front, onPick, picked, pickable }: RailProps) {
  const n = table.seats.length;
  // Letters of a name there is room for. Up to five people see all of them, or dots.
  const room = n > 7 ? 6 : n > 6 ? 7 : n > 5 ? 8 : 12;
  // One person's turn is worth a light. While everybody is asked at once it would be light everywhere.
  const alone = table.seats.filter((s) => s.waiting).length === 1;
  return (
    <ul className="pk-rail" data-front={front} data-crowd={n > 6 ? "" : undefined} data-short={n > 5 ? "" : undefined} style={{ "--n": n } as CSSProperties} aria-label="Everybody at the table">
      {table.seats.map((s) => {
        const x = about?.(s) ?? {};
        const active = x.active ?? (alone && s.waiting && !table.over);
        const play = plays?.find((p) => p.seat === s.id);
        const best = !!play && winner === s.id;
        const can = !!onPick && (pickable ? pickable.includes(s.id) : s.id !== me && !s.gone);
        const body = (
          <>
            <span className="pk-face">
              <Avatar index={s.avatar} mood={x.mood ?? (active ? "think" : "idle")} dim={x.dim ?? s.gone} ring={x.tone} />
              {x.badge !== undefined && (
                <em role="img" aria-label={x.badgeName}>
                  {x.badge}
                </em>
              )}
              {x.cards !== undefined && x.cards > 0 && (
                <b className="pk-count" role="img" aria-label={`${x.cards} ${x.cards === 1 ? "card" : "cards"}`}>
                  {x.cards}
                </b>
              )}
            </span>
            <span className="pk-name" aria-label={s.name} style={{ "--len": s.id === me ? 3 : Math.min(s.name.length, room) } as CSSProperties}>
              {s.id === me ? "You" : n > 5 ? s.name.slice(0, room).trim() : s.name}
            </span>
            {x.sub !== undefined && (
              <span className="pk-sub" data-mark={x.mark}>
                {x.sub}
              </span>
            )}
            {(front || play || x.says !== undefined || x.front) && (
              <span className="pk-front">
                {play ? (
                  <span key={play.card} className="pk-played" data-best={best ? "" : undefined} data-lost={done && !best ? "" : undefined}>
                    <CardFace card={play.card} ring={best ? "var(--color-gold)" : undefined} />
                  </span>
                ) : (
                  (x.front ??
                  (x.says !== undefined && (
                    <span key={typeof x.says === "object" ? "says" : String(x.says)} className="pk-says">
                      {x.says}
                    </span>
                  )))
                )}
              </span>
            )}
          </>
        );
        const state = { "data-active": active ? "" : undefined, "data-me": s.id === me ? "" : undefined, "data-seat": s.id };
        return (
          <li key={s.id} {...(onPick ? {} : { ...state, className: "pk-seat" })}>
            {onPick ? (
              <button type="button" className="pk-seat" {...state} data-testid={`pick-${s.id}`} data-can={can ? "" : undefined} data-cant={!can && s.id !== me ? "" : undefined} disabled={!can} aria-pressed={picked === s.id} onClick={() => onPick(s.id)}>
                {body}
              </button>
            ) : (
              body
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Facts in one line in the middle of the table: "Trumps", "To win", "Pot". */
export function PocketFacts({ items }: { items: readonly { label: string; value: ReactNode; tone?: "gold" | "mint" | "coral" }[] }) {
  return (
    <dl className="pk-facts">
      {items.map((x) => (
        <div key={x.label}>
          <dt>{x.label}</dt>
          <dd className={cx(x.tone === "gold" && "text-gold", x.tone === "mint" && "text-mint", x.tone === "coral" && "text-coral")}>{x.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ------------------------------------------------------------------ */
/* What only you may see                                               */
/* ------------------------------------------------------------------ */

/*
 * At a bar somebody sits on either side of you, and a phone on the bar is a
 * hand of cards lying face up. So a phone that is put down flat turns its cards
 * over, like anybody would, and turns them back when it is picked up. Whoever
 * plays with the phone lying there taps them open, and from then on they stay
 * open. There is a button for it as well, for phones that don't say how they
 * are being held.
 */

/** Flatter than this counts as put down, in degrees. Picked up again is a good deal steeper, so that it can't flicker. */
const FLAT = 12;
const LIFTED = 24;
/** Down for this long before the cards turn over. */
const FLAT_MS = 900;

const cover = {
  down: false,
  /** Put down while it was open by hand: they play like that. */
  stay: false,
  flat: false,
  listening: false,
  timer: undefined as ReturnType<typeof setTimeout> | undefined,
  heard: new Set<() => void>(),
};
function turn(down: boolean): void {
  if (cover.down === down) return;
  cover.down = down;
  for (const f of cover.heard) f();
}
function onTilt(e: DeviceOrientationEvent): void {
  if (e.beta === null || e.gamma === null) return;
  const lean = Math.max(Math.abs(e.beta), Math.abs(e.gamma));
  if (!cover.flat && lean < FLAT) {
    cover.flat = true;
    clearTimeout(cover.timer);
    cover.timer = setTimeout(() => !cover.stay && turn(true), FLAT_MS);
  } else if (cover.flat && lean > LIFTED) {
    cover.flat = false;
    clearTimeout(cover.timer);
    turn(false);
  }
}
type AskTilt = { requestPermission?: () => Promise<string> };
function listen(): void {
  if (cover.listening || typeof DeviceOrientationEvent === "undefined") return;
  // An iPhone only tells after its owner has said yes, and may only be asked from a tap (see cardsDown).
  if ((DeviceOrientationEvent as unknown as AskTilt).requestPermission) return;
  cover.listening = true;
  window.addEventListener("deviceorientation", onTilt);
}
/** The button. On an iPhone the first press also asks whether the phone may notice that it is being put down. */
function cardsDown(down: boolean): void {
  if (!down && cover.flat) cover.stay = true;
  if (down) cover.stay = false;
  turn(down);
  const ask = typeof DeviceOrientationEvent === "undefined" ? undefined : (DeviceOrientationEvent as unknown as AskTilt).requestPermission;
  if (!down || cover.listening || !ask) return;
  void ask()
    .then((answer) => {
      if (answer !== "granted" || cover.listening) return;
      cover.listening = true;
      window.addEventListener("deviceorientation", onTilt);
    })
    .catch(() => {});
}
function subscribe(f: () => void): () => void {
  cover.heard.add(f);
  listen();
  return () => {
    cover.heard.delete(f);
    // One screen may only be making way for the next, with the same cards on it. Those stay as they lie.
    setTimeout(() => {
      if (cover.heard.size) return;
      // Nothing secret on the screen any more: a new hand starts face up.
      clearTimeout(cover.timer);
      if (cover.listening) window.removeEventListener("deviceorientation", onTilt);
      cover.listening = false;
      cover.flat = false;
      cover.down = false;
    }, 0);
  };
}
const isDown = () => cover.down;
const never = () => false;

/** Whether this phone's secrets are face down right now, and how to turn them. */
export function useCover(): [boolean, (down: boolean) => void] {
  return [useSyncExternalStore(subscribe, isDown, never), cardsDown];
}

/**
 * Anything only its owner may see: cards, dice under a cup. `covered` is drawn
 * instead while it is face down; it has to be the same size. Keep words that
 * give it away ("Play the ace of spades") inside as well, or out of sight
 * while `useCover()` says so.
 */
export function Secret({ covered, children, className }: { covered: ReactNode; children: ReactNode; className?: string }) {
  const [down, setDown] = useCover();
  return (
    <div className={cx("pk-secret", className)}>
      {down ? (
        <button type="button" className="pk-covered" data-testid="uncover" onClick={() => setDown(false)}>
          <span aria-hidden>{covered}</span>
          <span className="pk-peek">Tap to look</span>
        </button>
      ) : (
        <>
          {children}
          <button type="button" className="pk-hide" data-testid="cover" aria-label="Turn them face down" onClick={() => setDown(true)}>
            <svg viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 10c5 6 13 6 18 0M6 13.5 4.5 16M12 15v3M18 13.5l1.5 2.5" />
            </svg>
          </button>
        </>
      )}
    </div>
  );
}

/** A <Hand> that turns face down. */
export function PocketHand({ className, ...hand }: HandProps) {
  const { cards, perRow = 8 } = hand;
  if (!cards.length) return null;
  const rows = Math.ceil(cards.length / perRow);
  const long = Math.ceil(cards.length / rows);
  return (
    <Secret
      className={className}
      covered={
        <span className="tb-hand" style={hand.size ? ({ "--cw": hand.size } as CSSProperties) : undefined}>
          {Array.from({ length: rows }, (_, r) => (
            <span key={r} className="tb-row">
              {Array.from({ length: Math.min(long, cards.length - r * long) }, (_, i) => (
                <span key={i} className="tb-slot">
                  <CardBack />
                </span>
              ))}
            </span>
          ))}
        </span>
      }
    >
      <Hand {...hand} />
    </Secret>
  );
}

/* ------------------------------------------------------------------ */
/* Big moments, and the scores                                         */
/* ------------------------------------------------------------------ */

/**
 * Something worth a shout: "A lie!", "Bust!", "Shot the moon". Over the middle
 * of the table, so the hand stays where it is. Two or three a hand at most.
 */
export function PocketMoment({ title, sub, tone = "gold", who, mood = "win", table, children, confetti, className }: {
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
  className?: string;
}) {
  return (
    <div className={cx("pk-moment", className)} data-tone={tone} role="status">
      {confetti && !table.calm && <Confetti />}
      <div className="flex items-center justify-center gap-3">
        {who && <Character index={table.who(who).avatar} mood={mood} className="shrink-0 text-[4.6rem]" />}
        <p className="pk-moment-title">{title}</p>
      </div>
      {sub && <p className="pk-moment-sub">{sub}</p>}
      {children}
    </div>
  );
}

/**
 * The scores after a hand: the whole screen, best first. Takes the same rows
 * as the TV's <ScoreSheet>. Three columns of your own at most, with short
 * heads: "Said", "Took". Whatever needs a sentence goes in `sub` or `foot`.
 */
export function PocketScores({ table, me, title, sub, columns, rows, best = "high", totalLabel = "Total", foot, children }: {
  table: TableView;
  me: PlayerId;
  title: ReactNode;
  sub?: ReactNode;
  columns: readonly string[];
  rows: readonly SheetRow[];
  best?: "high" | "low";
  /** Over the last column, when it isn't a total: "Chips", "Left". One short word. */
  totalLabel?: string;
  foot?: ReactNode;
  /** Between the title and the scores: the cards that decided it. */
  children?: ReactNode;
}) {
  const sorted = [...rows].sort((a, b) => (best === "high" ? b.total - a.total : a.total - b.total));
  const change = rows.some((r) => r.change !== undefined);
  return (
    <div className="pk-sheet" data-crowd={rows.length > 6 ? "" : undefined}>
      <h1 className="font-display text-[1.6rem] leading-[1.08] font-extrabold text-balance">{title}</h1>
      {sub && <p className="text-mute text-[1rem] leading-snug font-semibold text-balance">{sub}</p>}
      {children}
      <table className="pk-scores">
        <thead>
          <tr>
            <th aria-label="Player" />
            {columns.map((c) => (
              <th key={c}>{c}</th>
            ))}
            {change && <th aria-label="This hand">+/−</th>}
            <th>{totalLabel}</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r, i) => {
            const ids = typeof r.who === "string" ? [r.who] : r.who;
            const people = ids.map((id) => table.who(id));
            const mine = ids.includes(me);
            return (
              <tr key={ids.join()} data-mark={r.mark} data-me={mine ? "" : undefined} style={{ "--i": i } as CSSProperties}>
                <td>
                  <span className="pk-who">
                    <span className="flex shrink-0">
                      {people.map((p, k) => (
                        <Avatar key={p.id} index={p.avatar} mood={r.mark === "good" ? "win" : r.mark === "bad" ? "shock" : "idle"} className={cx("text-[1rem]", k > 0 && "-ml-[0.5rem]")} />
                      ))}
                    </span>
                    <span className={people.length > 1 ? "pk-pair" : "truncate"}>{r.name ?? people.map((p) => (p.id === me ? "You" : p.name)).join(" & ")}</span>
                  </span>
                </td>
                {r.cells.map((c, k) => (
                  <td key={k}>{c}</td>
                ))}
                {change && <td className={cx(r.mark === "good" && "text-mint", r.mark === "bad" && "text-coral")}>{r.change === null || r.change === undefined ? "–" : signed(r.change)}</td>}
                <td className="pk-total">{fmt(r.total).replace("-", "\u2212")}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {foot && <p className="text-mute text-[1rem] leading-snug font-semibold text-balance">{foot}</p>}
    </div>
  );
}

/** "Maya is next.", for games whose rules write no prompt of their own. */
export function whoIsUp(table: Pick<TableView, "seats">, me: PlayerId): string {
  const names = table.seats.filter((s) => s.waiting && s.id !== me).map((s) => s.name);
  if (!names.length) return "One moment.";
  return names.length > 2 ? `${names.length} people are thinking.` : `${names.join(" and ")} ${names.length > 1 ? "are" : "is"} thinking.`;
}

/** True for a moment after `key` changes: long enough to flash something, without a timer in the rules. */
export function useFresh(key: string | number, ms = 1200): boolean {
  const [seen, setSeen] = useState(key);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const timer = setTimeout(() => setSeen(key), ms);
    return () => clearTimeout(timer);
  }, [key, ms]);
  return seen !== key;
}
