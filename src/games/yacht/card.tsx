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

/** Roughly how wide a name is, in em. */
const widthOf = (name: string) => [...name].reduce((sum, c) => sum + (/[mwMW]/.test(c) ? 0.94 : /[ijlIí.,' ]/.test(c) ? 0.27 : /[frt]/.test(c) ? 0.42 : /[A-Z]/.test(c) ? 0.7 : 0.61), 0);

/**
 * One size for everybody's name, in rem: as large as the longest one allows, on one line or, if that is larger, on two.
 * The widths are those of yacht.css.
 */
function nameSize(names: readonly string[]): number {
  const n = names.length;
  const [room, one, two] = n <= 4 ? [Math.min(19, 57.4 / n) - 4.4, 1.7, 1.5] : [61.8 / n - 0.3, 1.5, 1.4];
  const fits = names.map((name) => Math.max(Math.min(one, room / widthOf(name)), Math.min(two, room / Math.max(...name.split(" ").map(widthOf)))));
  return Math.max(1.2, Math.min(...fits));
}

const PLACES = ["1st", "2nd", "3rd"];
const ordinal = (n: number) => PLACES[n - 1] ?? `${n}th`;

/** One player's column, with everything that is known about it. */
interface Column {
  seat: SeatInfo;
  /** What they did this round, while everybody is looking at it. */
  did: Shown | null;
  /** A gold column: the best of the round, once everybody has seen the dice, or the winner. */
  gold: boolean;
  /** Wears the crown. It stays where it was until the new totals are in. */
  leading: boolean;
  mood: Mood;
}

/** When the round is shown, in seconds: the numbers land on the card, and the totals have been counted. */
export const TOLD_AT = 0.95;
export const COUNTED_AT = 2.4;

interface CardProps {
  view: View;
  table: TableView;
  /** How long the reveal holds back, in seconds, because something bigger is on top of it. */
  wait: number;
  /** While a round is shown: TOLD_AT and COUNTED_AT have gone by. */
  told: boolean;
  counted: boolean;
}

export function ScoreCard({ view, table, wait, told, counted }: CardProps) {
  const over = view.phase === "over";
  const n = view.seats.length;
  const columns = view.seats.map((seat, i): Column => {
    const did = over ? null : (view.shown?.[i] ?? null);
    const gold = over ? seat.place === 1 : told && !!did?.best;
    const leading = did && !counted ? n > 1 && did.placeBefore === 1 && did.totalBefore > 0 : seat.leading;
    const mood = gold ? "win" : did && told && !did.points ? "sad" : over || did || seat.done ? "happy" : "idle";
    return { seat, did, gold, leading, mood };
  });
  const names = nameSize(view.seats.map((seat) => table.who(seat.id).name));
  const card = (
    <div className="yt-card" data-crowd={n > 6 ? "many" : n > 4 ? "some" : undefined} style={{ "--n": n, "--wait": `${wait}s`, "--names": `${names}rem` } as CSSProperties}>
      <div className="yt-line yt-heads">
        <span />
        {columns.map((c, i) => (
          <Head key={c.seat.id} column={c} table={table} over={over} at={i} />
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
        {columns.map(({ seat, did, leading }) => (
          <b key={seat.id} data-leading={leading ? "" : undefined}>
            {/* Only while it counts up: <Count> would stay where it was when somebody presses Skip halfway. */}
            {did ? <Count from={did.totalBefore} to={did.total} calm={table.calm} delay={(wait + 1.5) * 1000} /> : seat.total}
          </b>
        ))}
      </div>
    </div>
  );
  if (n > 2) return card;
  // Two columns leave room for the players themselves.
  const stand = (c: Column) => <Character index={table.who(c.seat.id).avatar} mood={c.mood} crowned={c.leading} className="yt-stand" />;
  return (
    <div className="yt-duel">
      {columns[1] ? stand(columns[0]) : <span />}
      {card}
      {stand(columns[1] ?? columns[0])}
    </div>
  );
}

function Head({ column: { seat, did, gold, leading, mood }, table, over, at }: { column: Column; table: TableView; over: boolean; at: number }) {
  const who = table.who(seat.id);
  return (
    <div className="yt-head" style={{ "--at": at } as CSSProperties}>
      <div className="yt-who">
        <span className="yt-face">
          <Avatar index={who.avatar} mood={mood} dim={who.gone || !who.connected} ring={gold ? "var(--color-gold)" : undefined} />
          {leading && <Crown className="yt-crown" />}
        </span>
        <b>
          <span>{who.name}</span>
        </b>
      </div>
      {over ? (
        <span className="yt-state" data-won={gold ? "" : undefined}>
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

function Cell({ column: { seat, did, gold }, box, at }: { column: Column; box: Box; at: number }) {
  const points = seat.card[box];
  const fresh = did?.box === box;
  return (
    <span className="yt-cell" data-empty={points === null ? "" : undefined} data-zero={points === 0 ? "" : undefined} data-lit={gold ? "" : undefined}>
      <b data-fresh={fresh ? (did.best ? "best" : "") : undefined} style={fresh ? ({ "--at": at } as CSSProperties) : undefined}>
        {points}
      </b>
      {fresh && did.best && <Burst at={at} />}
    </span>
  );
}
