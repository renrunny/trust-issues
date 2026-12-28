"use client";

/** The phone: five dice to keep or throw, and your own card to write in. */

import { useRef, useState, type CSSProperties } from "react";
import { Die } from "@/games/_shared/Die";
import { PhoneScreen, Rest, Turn, useWhy, waitingFor, Why } from "@/games/_shared/Phone";
import { cap, some } from "@/games/_shared/play";
import type { PhoneProps, TableView } from "@/hub/contract";
import { BoxSign, Lock } from "./art";
import { counting, DICE, entryWords, type Box } from "./boxes";
import type { Mine, Move, Row, Shown, View } from "./rules";

/** What I have tapped since my last roll. It starts afresh with every roll. */
interface Taps {
  /** Which roll this was for. */
  roll: string;
  /** The dice that stay, by position. */
  keep: number[];
  box: Box | null;
}

/** After a throw the button waits this long, in milliseconds, so that a double tap doesn't throw the dice twice. */
const ONE_THROW = 700;

/** What a tap does: keep a die, throw the rest, pick a box. The same with a TV and without one. */
export function useRolling({ view, busy, send }: Pick<PhoneProps<View, Move>, "view" | "busy" | "send">) {
  const mine = view.mine!;
  const [why, tellWhy] = useWhy();
  const roll = `${view.round}:${mine.rolls}`;
  const [taps, setTaps] = useState<Taps | null>(null);
  const thrown = useRef(0);
  // Dice I kept last time stay kept until I let them go, and nobody should throw a yacht away by accident.
  const { keep, box } = taps?.roll === roll ? taps : { keep: mine.kept.flatMap((kept, i) => (kept ? [i] : [])), box: hasYacht(mine) ? ("yacht" as const) : null };

  const open = view.phase === "roll" && !mine.done;
  const row = box ? mine.rows.find((r) => r.box === box)! : (mine.rows.find((r) => r.fresh) ?? null);

  const throwDice = () => {
    if (busy || Date.now() - thrown.current < ONE_THROW) return;
    thrown.current = Date.now();
    void send({ type: "roll", roll: mine.nextRoll!, keep });
  };
  const tapDie = (i: number) => {
    if (!open) return;
    if (mine.nextRoll === null) return tellWhy(mine.whyNoRoll!);
    if (mine.rolls === 0) return throwDice();
    tellWhy(null);
    setTaps({ roll, box: null, keep: keep.includes(i) ? keep.filter((x) => x !== i) : [...keep, i] });
  };
  const tapBox = (r: Row) => {
    if (!open) return;
    if (r.why) return tellWhy(r.filled === null ? r.why : `You have used ${r.name.toLowerCase()} already.`);
    tellWhy(null);
    setTaps({ roll, keep, box: r.box === box ? null : r.box });
  };
  return { mine, keep, box, row, open, why, tellWhy, throwDice, tapDie, tapBox };
}

type Rolling = ReturnType<typeof useRolling>;

/** Roll the rest, or write it down. */
export function RollButtons({ rolling, send, busy }: { rolling: Rolling } & Pick<PhoneProps<View, Move>, "send" | "busy">) {
  const { mine, keep, box, row, tellWhy, throwDice } = rolling;
  return (
    <>
      {mine.nextRoll !== null && (
        <button
          type="button"
          // Not gold while no die is kept: that would throw a good roll away.
          className={!box && (mine.rolls === 0 || (keep.length > 0 && keep.length < DICE)) ? "btn btn-gold" : "btn"}
          data-testid="roll"
          disabled={busy}
          aria-disabled={keep.length === DICE || undefined}
          onClick={() => (keep.length === DICE ? tellWhy("You are keeping all five. Let one go first.") : throwDice())}
        >
          {rollWords(mine, keep.length, !!box)}
        </button>
      )}
      {(box || mine.nextRoll === null) && (
        <button type="button" className={box && !row!.now ? "btn btn-coral" : "btn btn-gold"} data-testid="write" disabled={busy || !box} onClick={() => void send({ type: "score", roll: mine.rolls, box: box! })}>
          {row && box ? `Write ${entryWords(box, row.now!)}` : "Pick a box"}
        </button>
      )}
    </>
  );
}

export function YachtPhone({ view, table, me, send, busy }: PhoneProps<View, Move>) {
  const rolling = useRolling({ view, busy, send });
  const { mine, keep, box, row, open, why, tapDie, tapBox } = rolling;

  if (table.results) return <Rest title={table.results.headline} sub="Look up at the TV." />;

  /** What I did, once the round is over. */
  const did = view.shown?.find((s) => s.id === me.id);

  return (
    <PhoneScreen
      className="yt-phone"
      actions={
        !open ? (
          <p className="yt-foot">{view.shown ? standing(view, table, me.id) : waitingFor(table, me.id)}</p>
        ) : (
          <RollButtons rolling={rolling} send={send} busy={busy} />
        )
      }
    >
      <Header view={view} mine={mine} did={did} keep={keep.length} box={box} />
      <Dice mine={mine} keep={keep} counts={row && (row.counts ?? counting(row.box, mine.dice))} throwing={busy && !box} live={open} onTap={tapDie} round={view.round} />
      <Why why={why}>{open ? (row?.hint ?? hintFor(mine, keep.length)) : filledItself(mine, did)}</Why>
      <ul className="yt-boxes" aria-label="Your card">
        {mine.rows.map((r) => (
          <li key={r.box}>
            <BoxButton row={r} picked={r.box === box} onTap={() => tapBox(r)} />
          </li>
        ))}
      </ul>
    </PhoneScreen>
  );
}

export const allSame = (dice: readonly number[]) => dice.length > 0 && dice.every((face) => face === dice[0]);
export const hasYacht = (mine: Mine) => mine.rows.some((r) => r.box === "yacht" && !!r.now);

/** `short` when there is a second button next to it. */
function rollWords(mine: Mine, kept: number, short: boolean): string {
  if (mine.rolls === 0) return "Roll all five dice";
  if (kept === DICE) return "All five are kept";
  const what = kept ? some(DICE - kept, "die", "dice") : short ? "all five" : "all five again";
  return `Roll ${what} (${mine.rollsLeft === 1 ? "last roll" : `${mine.rollsLeft} rolls left`})`;
}

export function hintFor(mine: Mine, kept: number): string {
  if (mine.rolls === 0) return "Three rolls, then fill one box.";
  if (mine.nextRoll === null) return "Tap a box to see what counts.";
  if (kept === DICE) return "Or let one go and roll it again.";
  return kept ? "Tap a kept die to let it go." : "Then roll the others, or fill a box.";
}

/** Why there is something on my card that I didn't write there. */
export function filledItself(mine: Mine, did?: Shown): string | null {
  if (did?.late) return "Time was up, so this was filled in for you.";
  return mine.done && mine.rows.every((r) => r.filled !== null) ? "One box was left, so it filled itself." : null;
}

interface HeaderProps {
  view: View;
  mine: Mine;
  did?: Shown;
  /** How many dice are kept, and which box is picked. */
  keep: number;
  box: Box | null;
}

/** One line, in every state, so that the dice and the card below never move. */
function Header({ view, mine, did, keep, box }: HeaderProps) {
  if (did) return <Turn mine={did.best} title={did.best ? "Best of the round!" : did.line} />;
  if (mine.done) {
    const { box: written, filled } = mine.rows.find((r) => r.fresh)!;
    return <Turn mine={false} title={cap(entryWords(written, filled!))} />;
  }
  if (mine.rolls === 0) return <Turn mine title={view.round === view.rounds ? "The last round. Roll!" : `Round ${view.round}. Roll the dice!`} />;
  if (allSame(mine.dice)) return <Turn mine title={hasYacht(mine) ? "Five the same: a yacht!" : "Five the same!"} />;
  if (mine.nextRoll === null) return <Turn mine title="Now fill a box" />;
  if (box) return <Turn mine title="Write it down, or roll again" />;
  if (keep === DICE) return <Turn mine title="Now fill a box" />;
  return <Turn mine title={keep ? "Roll the rest, or fill a box" : "Tap the dice to keep"} />;
}

/** "You have 96 points. Maya is 14 ahead." */
export function standing(view: View, table: TableView, me: string): string {
  const { total } = view.seats.find((s) => s.id === me)!;
  const have = `You have ${some(total, "point")}`;
  const [next] = view.seats.filter((s) => s.id !== me).sort((a, b) => b.total - a.total);
  if (!next) return `${have}.`;
  const name = table.who(next.id).name;
  if (next.total === total) return `${have}, level with ${name}.`;
  return next.total > total ? `${have}. ${name} is ${next.total - total} ahead.` : `${have} and lead by ${total - next.total}.`;
}

export function Dice({ mine, keep, counts, throwing, live, onTap, round }: { mine: Mine; keep: number[]; counts: boolean[] | null; throwing: boolean; live: boolean; onTap: (i: number) => void; round: number }) {
  return (
    <div className="yt-tray" role="group" aria-label="Your dice" data-wow={live && allSame(mine.dice) ? "" : undefined}>
      {Array.from({ length: DICE }, (_, i) => {
        const face = mine.dice[i] ?? null;
        const kept = live && mine.nextRoll !== null && keep.includes(i);
        const tone = !counts ? undefined : counts[i] ? "counts" : "idle";
        return (
          <button key={i} type="button" className="yt-slot" data-testid={`die-${i}`} aria-pressed={kept} aria-label={face === null ? "A die you have not rolled yet" : `${face}${kept ? ", kept" : ""}`} data-kept={kept ? "" : undefined} data-tone={tone} style={{ "--i": i } as CSSProperties} onClick={() => onTap(i)}>
            <Die
              key={`${round}:${mine.rolls}`}
              value={face}
              decorative
              rolling={face !== null && !mine.kept[i]}
              ring={live && tone === "counts" ? "var(--color-gold)" : undefined}
              className={throwing && !kept ? "yt-shake" : undefined}
            />
            {kept && (
              <span aria-hidden>
                <Lock /> Kept
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function BoxButton({ row, picked, onTap }: { row: Row; picked: boolean; onTap: () => void }) {
  const state = row.fresh ? "fresh" : row.filled !== null ? "used" : row.now === null ? "waiting" : row.most ? "most" : row.now ? "some" : "none";
  return (
    <button type="button" className="yt-box" data-state={state} data-testid={`box-${row.box}`} data-can={row.why ? undefined : ""} aria-pressed={picked} aria-disabled={row.why ? true : undefined} onClick={onTap}>
      <BoxSign box={row.box} />
      <span>{row.name}</span>
      <b>{row.filled ?? row.now}</b>
    </button>
  );
}
