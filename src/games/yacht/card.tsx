/** The TV: one big score card that everybody fills in at the same time. */

import type { CSSProperties } from "react";
import { Die } from "@/games/_shared/Die";
import { Count } from "@/games/_shared/Tv";
import type { TableView } from "@/hub/contract";
import { Avatar, Character, type Mood } from "@/hub/kit";
import { BoxSign, Crown } from "./art";
import { BOX_NAMES, BOXES, type Box } from "./boxes";
import type { SeatInfo, Shown, View } from "./rules";

/** What goes in, for whoever has forgotten. The other boxes say it with their name. */
const TAGS: Partial<Record<Box, string>> = {
  fullHouse: "3 and 2",
  littleStraight: "1 to 5",
  bigStraight: "2 to 6",
  choice: "anything",
  yacht: "5 the same",
};

/**
 * Names stay on one line for as long as they can be read: smaller type for long ones, and in a crowd a second line.
 * The widths, in rem, are those of yacht.css.
 */
function nameStyle(name: string, players: number): CSSProperties {
  const fit = (room: number, letters: number, most: number, least: number) => `${Math.min(most, Math.max(least, room / (letters * 0.62)))}rem`;
  if (players <= 4) return { fontSize: fit(Math.min(19, 57.4 / players) - 4.3, name.length, 1.7, 1.25), whiteSpace: "nowrap" };
  const room = 61.8 / players - 0.1;
  if (room / (name.length * 0.62) >= 1.2) return { fontSize: fit(room, name.length, 1.5, 1.2), whiteSpace: "nowrap" };
  return { fontSize: fit(room, Math.max(...name.split(" ").map((word) => word.length)), 1.4, 1.2) };
}

const PLACES = ["1st", "2nd", "3rd"];
const ordinal = (n: number) => PLACES[n - 1] ?? `${n}th`;

/** One player's column, with everything that is known about it. */
interface Column {
  seat: SeatInfo;
  /** What they did this round, while everybody is looking at it. */
  did: Shown | null;
  won: boolean;
}

/** `wait` is how long the reveal holds back, in seconds, because something bigger is on top of it. */
export function ScoreCard({ view, table, wait = 0 }: { view: View; table: TableView; wait?: number }) {
  const over = view.phase === "over";
  const columns: Column[] = view.seats.map((seat, i) => ({ seat, did: over ? null : (view.shown?.[i] ?? null), won: over && seat.place === 1 }));
  const n = columns.length;
  const card = (
    <div className="yt-card" data-crowd={n > 6 ? "many" : n > 4 ? "some" : undefined} style={{ "--n": n, "--wait": `${wait}s` } as CSSProperties}>
      <div className="yt-line yt-heads">
        <span />
        {columns.map((c, i) => (
          <Head key={c.seat.id} column={c} table={table} over={over} at={i} players={n} />
        ))}
      </div>
      <div className="yt-paper">
        {BOXES.map((box) => (
          <div key={box} className="yt-line" data-box={box}>
            <span className="yt-name">
              <BoxSign box={box} />
              {BOX_NAMES[box]}
              {TAGS[box] && n <= 4 && <small>{TAGS[box]}</small>}
            </span>
            {columns.map((c, i) => (
              <Cell key={c.seat.id} column={c} box={box} at={i} />
            ))}
          </div>
        ))}
      </div>
      <div className="yt-line yt-totals">
        <span className="yt-name">Total</span>
        {columns.map(({ seat, did }) => (
          <b key={seat.id} data-leading={seat.leading ? "" : undefined}>
            {/* Only while it counts up: <Count> would stay where it was when somebody presses Skip halfway. */}
            {did ? <Count from={did.totalBefore} to={did.total} calm={table.calm} delay={(wait + 1.5) * 1000} /> : seat.total}
          </b>
        ))}
      </div>
    </div>
  );
  if (n > 2) return card;
  // Two columns leave room for the players themselves.
  const stand = (c: Column) => <Character index={table.who(c.seat.id).avatar} mood={moodOf(c, over)} crowned={c.seat.leading} className="yt-stand" />;
  return (
    <div className="yt-duel">
      {columns[1] ? stand(columns[0]) : <span />}
      {card}
      {stand(columns[1] ?? columns[0])}
    </div>
  );
}

function moodOf({ seat, did, won }: Column, over: boolean): Mood {
  if (over) return won ? "win" : "happy";
  if (did) return did.best ? "win" : did.points === 0 ? "sad" : "happy";
  return seat.done ? "happy" : "idle";
}

function Head({ column, table, over, at, players }: { column: Column; table: TableView; over: boolean; at: number; players: number }) {
  const { seat, did } = column;
  const who = table.who(seat.id);
  return (
    <div className="yt-head" style={{ "--at": at } as CSSProperties}>
      <div className="yt-who">
        <span className="yt-face">
          <Avatar index={who.avatar} mood={moodOf(column, over)} dim={who.gone || !who.connected} ring={column.won || did?.best ? "var(--color-gold)" : undefined} />
          {seat.leading && <Crown className="yt-crown" />}
        </span>
        <b style={nameStyle(who.name, players)}>
          <span>{who.name}</span>
        </b>
      </div>
      {over ? (
        <span className="yt-state" data-won={column.won ? "" : undefined}>
          {ordinal(seat.place)}
        </span>
      ) : did ? (
        <span className="yt-dice" aria-label={did.dice.map((d) => d.face).join(", ")}>
          {did.dice.map((d, i) => (
            <Die key={i} value={d.face} decorative rolling dim={!d.counts} style={{ "--i": i + at * 0.6 } as CSSProperties} />
          ))}
        </span>
      ) : seat.done ? (
        <span className="yt-state" data-done="">
          Done
        </span>
      ) : (
        <span className="yt-dice" data-rolling="" aria-label="rolling">
          {[0, 1, 2, 3, 4].map((i) => (
            <Die key={i} value={null} decorative style={{ "--i": i } as CSSProperties} />
          ))}
        </span>
      )}
    </div>
  );
}

/** Sparks behind the best throw of the round. Gone when it is over. */
function Burst({ at }: { at: number }) {
  return (
    <svg viewBox="-50 -50 100 100" aria-hidden className="yt-burst" style={{ "--at": at } as CSSProperties}>
      {Array.from({ length: 10 }, (_, i) => (
        <path key={i} d="M0 -25V-44" transform={`rotate(${i * 36 + 18})`} />
      ))}
    </svg>
  );
}

function Cell({ column: { seat, did, won }, box, at }: { column: Column; box: Box; at: number }) {
  const points = seat.card[box];
  const fresh = did?.box === box;
  return (
    <span className="yt-cell" data-empty={points === null ? "" : undefined} data-zero={points === 0 ? "" : undefined} data-lit={won || did?.best ? "" : undefined}>
      <b data-fresh={fresh ? (did.best ? "best" : "") : undefined} style={fresh ? ({ "--at": at } as CSSProperties) : undefined}>
        {points}
      </b>
      {fresh && did.best && <Burst at={at} />}
    </span>
  );
}
