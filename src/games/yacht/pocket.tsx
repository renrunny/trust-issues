"use client";

/**
 * Yacht without a TV: your dice in the middle and your card under them, and everybody else along the top, done or still
 * rolling. After each round one list shows what everybody rolled and where it went.
 */

import type { CSSProperties } from "react";
import { Die } from "@/games/_shared/Die";
import { plain } from "@/games/_shared/news";
import { waitingFor } from "@/games/_shared/Phone";
import { by, cap, some } from "@/games/_shared/play";
import { PocketMoment, PocketScores, PocketTable, Rail, type RailSeat } from "@/games/_shared/Pocket";
import type { PocketProps, SeatView, TableView } from "@/hub/contract";
import { Avatar, Character, listNames } from "@/hub/kit";
import { BoxSign, Crown } from "./art";
import { counting, DICE, entryWords } from "./boxes";
import { Briefly, callFor, many, YACHT_SECONDS } from "./calls";
import { allSame, Dice, filledItself, hasYacht, RollButtons, useRolling } from "./phone";
import type { Move, Row, Shown, View } from "./rules";

type Props = PocketProps<View, Move>;

/* ------------------------------------------------------------------ */
/* Everybody                                                           */
/* ------------------------------------------------------------------ */

/** Totals under the names, a tick for whoever is done, and a die that can't sit still for whoever isn't. */
function about(view: View) {
  return (seat: SeatView): RailSeat => {
    const s = view.seats[seat.index];
    return {
      sub: (
        <span className="ytp-total">
          {s.leading && <Crown />}
          {s.total}
        </span>
      ),
      mood: s.done ? "happy" : "idle",
      badge: s.done ? "\u2713" : <Die value={null} decorative />,
      badgeName: s.done ? "Done" : "Still rolling",
    };
  };
}

/* ------------------------------------------------------------------ */
/* Your card                                                           */
/* ------------------------------------------------------------------ */

/** The numbers are known by their die, so six of them fit in one row. The other six say their names. */
function Box({ row, picked, onTap }: { row: Row; picked: boolean; onTap: () => void }) {
  const state = row.fresh ? "fresh" : row.filled !== null ? "used" : row.now === null ? "waiting" : row.most ? "most" : row.now ? "some" : "none";
  return (
    <button type="button" className="yt-box" data-state={state} data-testid={`box-${row.box}`} aria-label={`${row.name}${row.filled === null ? "" : `, ${row.filled}`}`} aria-pressed={picked} aria-disabled={row.why ? true : undefined} onClick={onTap}>
      <BoxSign box={row.box} />
      <span>{row.name}</span>
      <b>{row.filled ?? row.now}</b>
    </button>
  );
}

/** The one line over the card. Once a box is picked it says what goes in there. */
function askFor(view: View, rolling: ReturnType<typeof useRolling>): string {
  const { mine, keep, box, row } = rolling;
  if (mine.rolls === 0) return view.round === view.rounds ? "The last round. Roll!" : view.seats.length > 1 ? "Everybody rolls at once!" : "Roll the dice!";
  if (box && !allSame(mine.dice)) return row!.hint;
  if (allSame(mine.dice)) return hasYacht(mine) ? "Five the same: a yacht!" : "Five the same!";
  if (mine.nextRoll === null) return "Now fill a box";
  if (keep.length === DICE) return "All kept. Now fill a box";
  return keep.length ? "Roll the rest, or fill a box" : "Tap the dice you want to keep";
}

function Round(props: Props) {
  const { view, table, me, send, busy } = props;
  const rolling = useRolling(props);
  const { mine, keep, box, row, open, why, tapDie, tapBox } = rolling;
  const wrote = mine.rows.find((r) => r.fresh);
  /** On your own: the card is full, and stays up until you have seen enough of it. */
  const full = view.phase !== "roll" && view.round === view.rounds;
  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={me.waiting}
      // On your own there is nobody to keep an eye on, and your total is at the top of the phone.
      rail={view.seats.length > 1 && <Rail table={table} me={me.id} about={about(view)} />}
      ask={
        open ? (
          askFor(view, rolling)
        ) : full ? (
          <span className="ytp-end">{some(mine.total, "point")}!</span>
        ) : (
          <>
            {cap(entryWords(wrote!.box, wrote!.filled!))}.{" "}
            <small className="ytp-then">{filledItself(mine, view.shown?.find((s) => s.id === me.id)) ?? (view.phase === "roll" ? `${waitingFor(table, me.id)}.` : "")}</small>
          </>
        )
      }
      why={why}
      hand={
        <ul className="ytp-boxes" aria-label="Your card">
          {mine.rows.map((r) => (
            <li key={r.box}>
              <Box row={r} picked={r.box === box} onTap={() => tapBox(r)} />
            </li>
          ))}
        </ul>
      }
      actions={
        full ? (
          // Where the hub puts its "Carry on".
          <span className="ytp-room" />
        ) : open ? (
          <RollButtons rolling={rolling} send={send} busy={busy} />
        ) : (
          <button type="button" className="btn" style={{ visibility: "hidden" }} disabled>
            Done
          </button>
        )
      }
    >
      <Dice mine={mine} keep={keep} counts={row && (row.counts ?? counting(row.box, mine.dice))} throwing={busy && !box} live={open} onTap={tapDie} round={view.round} />
    </PocketTable>
  );
}

/* ------------------------------------------------------------------ */
/* What everybody rolled                                               */
/* ------------------------------------------------------------------ */

/** "You and Maya": you come first, or it would say "Maya and You". */
const names = (all: readonly Shown[], table: TableView, me: string) => listNames([...all.filter((s) => s.id === me).map(() => "You"), ...all.filter((s) => s.id !== me).map((s) => table.who(s.id).name)]);

/** Who did best, in a few words. The last round says who has won. */
function headFor({ view, table, me }: Props): string {
  const shown = view.shown!;
  if (view.round === view.rounds) {
    const won = shown.filter((s) => s.place === 1);
    if (won.length > 1) return `${names(won, table, me.id)} share the win!`;
    return won[0].id === me.id ? "You win!" : `${table.who(won[0].id).name} wins!`;
  }
  const best = shown.filter((s) => s.best);
  if (!best.length) return "Zeros all round!";
  const who = names(best, table, me.id);
  const call = best.length === 1 ? callFor(best[0]) : null;
  return call ? `${call.slice(0, -1)} for ${who === "You" ? "you" : who}!` : `${who} rolled best`;
}

/** Who is in front, if that has just changed, and by how much at the end. */
function footFor({ view, table, me }: Props): string | undefined {
  const [first, second] = [...view.shown!].sort((a, b) => b.total - a.total);
  if (!second || first.total === second.total) return undefined;
  const lead = some(first.total - second.total, "point");
  if (view.round === view.rounds) return `By ${lead}, after ${view.rounds} rounds.`;
  if (view.round === 1 || first.placeBefore === 1) return undefined;
  return first.id === me.id ? `You take the lead, by ${lead}.` : plain(`${by(first.id)} takes the lead, by ${lead}.`, table);
}

const Thrown = ({ s }: { s: Shown }) => (
  <span className="ytp-thrown" role="img" aria-label={s.dice.map((d) => d.face).join(", ")}>
    {s.dice.map((d, i) => (
      <Die key={i} value={d.face} decorative dim={!d.counts} style={{ "--i": i } as CSSProperties} />
    ))}
  </span>
);

const wentInto = (s: Shown): string => (s.late ? `${s.name}, out of time` : s.name);

/** So many people fit with dice that can be read from the next stool. More of them get one line each. */
const ROOMY = 5;

/** Best first: their dice as they fell, the box they went into, and what that makes. */
function Throws({ shown, table, me }: { shown: readonly Shown[]; table: TableView; me: string }) {
  return (
    <ol className="ytp-throws">
      {[...shown]
        .sort((a, b) => b.total - a.total)
        .map((s, i) => (
          <li key={s.id} data-me={s.id === me ? "" : undefined} data-mark={s.best ? "good" : s.points ? undefined : "bad"} style={{ "--i": i } as CSSProperties}>
            <Avatar index={table.who(s.id).avatar} mood={s.best ? "win" : s.points ? "idle" : "sad"} />
            <p>
              <b>{s.id === me ? "You" : table.who(s.id).name}</b> <small>{wentInto(s)}</small>
            </p>
            <Thrown s={s} />
            <span className="ytp-plus">+{s.points}</span>
            <span className="ytp-sum">{s.total}</span>
          </li>
        ))}
    </ol>
  );
}

function Results(props: Props) {
  const { view, table, me } = props;
  const shown = view.shown!;
  const last = view.round === view.rounds;
  const foot = footFor(props);
  const round = last ? "Last round" : `Round ${view.round} of ${view.rounds}`;
  if (shown.length > ROOMY) {
    return (
      <PocketScores
        table={table}
        me={me.id}
        title={headFor(props)}
        sub={foot}
        columns={[round]}
        rows={shown.map((s) => ({
          who: s.id,
          cells: [
            <span key="dice" className="ytp-rolled">
              <Thrown s={s} />
              <small>{wentInto(s)}</small>
            </span>,
          ],
          change: s.points,
          total: s.total,
          mark: s.best ? "good" : s.points ? undefined : "bad",
        }))}
      />
    );
  }
  // Whoever did best, or has won, gets to cheer. Not if that is nearly everybody.
  const stars = shown.filter((s) => (last ? s.place === 1 : s.best));
  return (
    <div className="pk-sheet ytp-results" data-n={shown.length}>
      {stars.length > 0 && stars.length <= 2 && (
        <span className="ytp-stars">
          {stars.map((s) => (
            <Character key={s.id} index={table.who(s.id).avatar} mood="win" />
          ))}
        </span>
      )}
      <h1 className="font-display leading-[1.08] font-extrabold text-balance">{headFor(props)}</h1>
      <p className="text-mute leading-snug font-semibold text-balance">{foot ?? round}</p>
      <Throws shown={shown} table={table} me={me.id} />
    </div>
  );
}

/** Five the same in the yacht box, by one player or, once in a lifetime, by several. */
function YachtMoment({ yachts, table, me }: { yachts: readonly Shown[]; table: TableView; me: string }) {
  const [first, second] = yachts;
  return (
    <div className="ytp-yacht">
      <PocketMoment table={table} confetti title={second ? `${yachts.length} yachts!` : "Yacht!"} who={first.id} mood="win" sub={second ? `${names(yachts, table, me)}: 50 points each` : `Five ${many(first.dice[0].face)}, 50 points for ${first.id === me ? "you" : table.who(first.id).name}`}>
        <span className="ytp-five">
          {first.dice.map((d, i) => (
            <Die key={i} value={d.face} rolling decorative style={{ "--i": i } as CSSProperties} />
          ))}
        </span>
      </PocketMoment>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function Pocket(props: Props) {
  const { view, table, me } = props;
  const yachts = view.shown?.filter((s) => s.yacht) ?? [];
  return (
    <div className="ytp-show">
      {/* Whoever plays on their own has nothing to compare. */}
      {view.phase === "roll" || view.seats.length === 1 ? <Round {...props} /> : <PocketTable table={table} news={view.news} mine={false} sheet={<Results {...props} />} />}
      {yachts.length > 0 && (
        <Briefly key={view.round} seconds={YACHT_SECONDS}>
          <YachtMoment yachts={yachts} table={table} me={me.id} />
        </Briefly>
      )}
    </div>
  );
}
