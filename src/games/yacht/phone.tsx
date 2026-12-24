"use client";

/** The phone: five dice to keep or throw, and your own card to write in. */

import { useState, type CSSProperties } from "react";
import { Die } from "@/games/_shared/Die";
import { PhoneScreen, Rest, Turn, useWhy, waitingFor, Why } from "@/games/_shared/Phone";
import { cap, some } from "@/games/_shared/play";
import type { PhoneProps, TableView } from "@/hub/contract";
import { BoxSign, Lock } from "./art";
import { DICE, entryWords, type Box } from "./boxes";
import type { Mine, Move, Row, Shown, View } from "./rules";

/** What I have tapped since my last roll. It starts afresh with every roll. */
interface Taps {
  /** Which roll this was for. */
  roll: string;
  /** The dice that stay, by position. */
  keep: number[];
  box: Box | null;
}

export function YachtPhone({ view, table, me, send, busy }: PhoneProps<View, Move>) {
  const mine = view.mine!;
  const [why, tellWhy] = useWhy();
  const roll = `${view.round}:${mine.rolls}`;
  const [taps, setTaps] = useState<Taps | null>(null);
  // Dice I kept last time stay kept until I let them go, also after a look at another app.
  const { keep, box } = taps?.roll === roll ? taps : { keep: mine.kept.flatMap((kept, i) => (kept ? [i] : [])), box: null };

  if (table.results) return <Rest title={table.results.headline} sub="Look up at the TV." />;

  const open = view.phase === "roll" && !mine.done;
  /** What I did, once the round is over. */
  const did = view.shown?.find((s) => s.id === me.id);
  const row = box ? mine.rows.find((r) => r.box === box)! : (mine.rows.find((r) => r.fresh) ?? null);

  const throwDice = () => void (busy || send({ type: "roll", roll: mine.nextRoll!, keep }));
  const tapDie = (i: number) => {
    if (mine.nextRoll === null) return tellWhy(mine.whyNoRoll!);
    if (mine.rolls === 0) return throwDice();
    setTaps({ roll, box: null, keep: keep.includes(i) ? keep.filter((x) => x !== i) : [...keep, i] });
  };
  const tapBox = (r: Row) => {
    if (r.why) return tellWhy(r.filled !== null && open ? `You have used ${r.name.toLowerCase()} already.` : r.why);
    setTaps({ roll, keep, box: r.box === box ? null : r.box });
  };

  return (
    <PhoneScreen
      className="yt-phone"
      actions={
        !open ? (
          <p className="yt-foot">{view.shown ? standing(view, table, me.id) : waitingFor(table, me.id)}</p>
        ) : (
          <>
            {mine.nextRoll !== null && (
              <button
                type="button"
                className={box ? "btn" : "btn btn-gold"}
                data-testid="roll"
                disabled={busy}
                aria-disabled={keep.length === DICE || undefined}
                onClick={() => (keep.length === DICE ? tellWhy("You are keeping all five. Let one go first.") : throwDice())}
              >
                {rollWords(mine, keep.length)}
              </button>
            )}
            {(box || mine.nextRoll === null) && (
              <button type="button" className={box && !row!.now ? "btn btn-coral" : "btn btn-gold"} data-testid="write" disabled={busy || !box} onClick={() => void send({ type: "score", roll: mine.rolls, box: box! })}>
                {row && box ? `Write ${entryWords(box, row.now!)}` : "Pick a box"}
              </button>
            )}
          </>
        )
      }
    >
      <Header view={view} mine={mine} did={did} />
      <Dice mine={mine} keep={keep} counts={row?.counts ?? null} throwing={busy && !box} live={open} onTap={tapDie} round={view.round} />
      <Why why={why}>{open ? (row?.hint ?? hintFor(mine)) : did?.late && "Time was up, so this was filled in for you."}</Why>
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

function rollWords(mine: Mine, kept: number): string {
  if (mine.rolls === 0) return "Roll all five dice";
  return `Roll ${kept === 0 ? "all five" : some(DICE - kept, "die", "dice")} (${mine.rollsLeft} left)`;
}

function hintFor(mine: Mine): string {
  if (mine.rolls === 0) return "Three rolls, then fill one box.";
  return mine.nextRoll === null ? "Tap a box to see what counts." : "Tap the dice you want to keep.";
}

/** One line, in every state, so that the dice and the card below never move. */
function Header({ view, mine, did }: { view: View; mine: Mine; did?: Shown }) {
  if (did) return <Turn mine={did.best} title={did.best ? "Best of the round!" : did.line} />;
  if (mine.done) {
    const { box, filled } = mine.rows.find((r) => r.fresh)!;
    return <Turn mine={false} title={cap(entryWords(box, filled!))} />;
  }
  if (mine.rolls === 0) return <Turn mine title={view.round === view.rounds ? "The last round. Roll!" : `Round ${view.round}. Roll the dice!`} />;
  if (mine.dice.every((face) => face === mine.dice[0])) return <Turn mine title="Five the same. Wow!" />;
  return <Turn mine title={mine.nextRoll === null ? "Now fill a box" : "Roll again, or fill a box"} />;
}

/** "You have 96, 14 behind Maya." */
function standing(view: View, table: TableView, me: string): string {
  const mine = view.seats.find((s) => s.id === me)!;
  const others = view.seats.filter((s) => s.id !== me).sort((a, b) => b.total - a.total);
  if (!others.length) return `You have ${mine.total} points.`;
  const next = others[0];
  const gap = mine.total - next.total;
  if (gap === 0) return `You have ${mine.total}, level with ${table.who(next.id).name}.`;
  return gap > 0 ? `You lead with ${mine.total}, ${gap} more than ${table.who(next.id).name}.` : `You have ${mine.total}, ${-gap} behind ${table.who(next.id).name}.`;
}

function Dice({ mine, keep, counts, throwing, live, onTap, round }: { mine: Mine; keep: number[]; counts: boolean[] | null; throwing: boolean; live: boolean; onTap: (i: number) => void; round: number }) {
  return (
    <div className="yt-tray" role="group" aria-label="Your dice">
      {Array.from({ length: DICE }, (_, i) => {
        const face = mine.dice[i] ?? null;
        const kept = live && mine.nextRoll !== null && keep.includes(i);
        const tone = !counts ? undefined : counts[i] ? "counts" : "idle";
        return (
          <button key={i} type="button" className="yt-slot" data-testid={`die-${i}`} aria-pressed={kept} aria-label={face === null ? "A die you have not rolled yet" : `${face}${kept ? ", kept" : ""}`} data-kept={kept ? "" : undefined} data-tone={tone} onClick={() => onTap(i)}>
            <Die
              key={`${round}:${mine.rolls}`}
              value={face}
              decorative
              rolling={face !== null && !mine.kept[i]}
              ring={tone === "counts" ? "var(--color-gold)" : undefined}
              className={throwing && !kept ? "yt-shake" : undefined}
              style={{ "--i": i } as CSSProperties}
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
