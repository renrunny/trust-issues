"use client";

/** What gets a shout on the TV: a yacht stops the show, and other splendid throws get a banner. */

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Die } from "@/games/_shared/Die";
import { Moment } from "@/games/_shared/Tv";
import type { PlayerId, TableView } from "@/hub/contract";
import { Character, listNames } from "@/hub/kit";
import { BOX_NAMES, BOXES } from "./boxes";
import type { Shown } from "./rules";

/** How long a yacht has the screen to itself. engine.ts gives the round this much longer. */
export const YACHT_SECONDS = 3;

/** 6 is "sixes" */
export const many = (face: number) => BOX_NAMES[BOXES[face - 1]].toLowerCase();

/** What to call a throw that people will talk about, or null for an ordinary one. */
export function callFor({ box, dice, points }: Shown): string | null {
  const counted = dice.filter((d) => d.counts).map((d) => d.face);
  if (dice.every((d) => d.face === dice[0].face) && points) return `Five ${many(dice[0].face)}!`;
  if (points < 15) return null;
  if (box === "fourOfAKind") return `Four ${many(counted[0])}!`;
  return box === "fullHouse" || box === "littleStraight" || box === "bigStraight" ? `${BOX_NAMES[box]}!` : null;
}

/** The banner in the strip, when one player alone had the best of the round and it was a good one. */
export function bannerFor(shown: readonly Shown[], table: TableView) {
  const best = shown.filter((s) => s.best);
  const call = best.length === 1 ? callFor(best[0]) : null;
  if (!call) return undefined;
  const { id, points, place, placeBefore } = best[0];
  const ahead = place === 1 && placeBefore > 1 && shown.filter((s) => s.place === 1).length === 1;
  return (
    <span className="yt-call">
      <b>{call}</b>
      <span>
        {table.who(id).name}
        <small>
          {points} points{ahead && ", and the lead"}
        </small>
      </span>
    </span>
  );
}

/** Shows something for so many seconds and then gets out of the way of the card. Give it a key for each new occasion. */
export function Briefly({ seconds, children }: { seconds: number; children: ReactNode }) {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setOn(false), seconds * 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  return on ? children : null;
}

/**
 * False at first, true so many seconds after `moment` began: the couch looks at the dice before the screen says how it
 * went. At once when there is nothing to wait for.
 */
export function useBeat(moment: string, seconds: number): boolean {
  const [past, setPast] = useState("");
  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setPast(moment), seconds * 1000);
    return () => clearTimeout(timer);
  }, [moment, seconds]);
  return !seconds || past === moment;
}

/** Five of a kind in the yacht box, by one player or, once in a lifetime, by several. */
export function YachtMoment({ yachts, table }: { yachts: readonly Shown[]; table: TableView }) {
  const [first, second] = yachts;
  const names = listNames(yachts.map((s) => table.who(s.id).name));
  return (
    <Moment
      table={table}
      confetti
      who={second ? null : first.id}
      title={second ? `${yachts.length} yachts!` : "Yacht!"}
      sub={second ? `50 points each for ${names}` : `Five ${many(first.dice[0].face)}, 50 points for ${names}`}
    >
      {yachts.slice(0, 3).map((s) => (
        <span key={s.id} className="yt-five">
          {s.dice.map((d, i) => (
            <Die key={i} value={d.face} rolling decorative style={{ "--i": i } as CSSProperties} />
          ))}
        </span>
      ))}
    </Moment>
  );
}

/** The end: whoever won takes a bow before the whole card is back in view. */
export function WinnerMoment({ winners, score, table }: { winners: readonly PlayerId[]; score: number; table: TableView }) {
  const names = winners.map((id) => table.who(id).name);
  return (
    <Moment
      table={table}
      confetti
      title={names.length === 1 ? `${names[0]} wins!` : "It's a tie!"}
      sub={names.length === 1 ? `${score} points` : `${score} points each for ${listNames(names)}`}
    >
      {/* Room to jump, crown and all. */}
      <span className="mt-10 flex justify-center gap-8" style={{ fontSize: names.length === 1 ? "12rem" : "9.5rem" }}>
        {winners.slice(0, 4).map((id) => (
          <Character key={id} index={table.who(id).avatar} mood="win" crowned />
        ))}
      </span>
    </Moment>
  );
}
