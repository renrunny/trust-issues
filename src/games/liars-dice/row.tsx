/** Everybody at the table: who they are, their cup, their dice once it is up, and how many they have left. */

import type { CSSProperties } from "react";
import { Die } from "@/games/_shared/Die";
import type { SeatView, TableView } from "@/hub/contract";
import { Character, cx, memberOf, type Mood } from "@/hub/kit";
import { Cup, DiceLeft, Returning } from "./art";
import type { Cup as Dice, Lift, SeatInfo, View } from "./rules";

/* ------------------------------------------------------------------ */
/* Who stands where, in rem. The scene is 76 by 35.4.                  */
/* ------------------------------------------------------------------ */

/** The far edge of the table, where everybody's body disappears behind it. */
const EDGE = 24.8;
/** The part of a character (in its own drawing, see Character.tsx) that is level with that edge. */
const WAIST = 172;

/** How big the characters are. */
const tall = (n: number): number => (n <= 4 ? 11.6 : n === 5 ? 11 : n === 6 ? 10 : n === 7 ? 9.2 : 8.6);

/** The middle of somebody's place. */
export const spotOf = (index: number, n: number): number => (76 * (index + 0.5)) / n;

/** Just above somebody's head: where the tail of their bubble ends. */
export function headAt(seat: SeatView, n: number): { x: number; y: number } {
  const { crown } = memberOf(seat.avatar);
  return { x: spotOf(seat.index, n) + ((crown.x - 100) / 200) * tall(n), y: EDGE - ((WAIST - crown.y) / 200) * tall(n) - 1.2 };
}

/** How big the dice are in the open, and the widest a row of them may be. */
function diceSize(n: number, each: number): { die: number; row: number } {
  if (each <= 3) return { die: n <= 4 ? 4.1 : n <= 6 ? 3.3 : 2.7, row: 3 };
  if (n <= 3) return { die: 3.7, row: 5 };
  if (n === 4) return { die: 3.2, row: 5 };
  return { die: n <= 6 ? 2.75 : 2.55, row: 3 };
}

/* ------------------------------------------------------------------ */

/** How far the TV has got while the cups are up. */
export interface Telling {
  /** Dice counted so far. */
  found: number;
  /** Lines of the commentary that have been read out since: 0 while counting, 1 is the verdict. */
  told: number;
  /** How many of those lines there are. */
  lines: number;
}

/** What one place at the table shows. While dice are being counted it stays what it was before the call. */
export interface Scene {
  state: "in" | "ghost" | "out";
  dice: number;
  right: number;
  mood: Mood;
  /** Looks to the left. */
  flip?: boolean;
  /** How it turned out for them. */
  tone?: "mint" | "coral";
  change?: "loses" | "gains";
  /** What a ghost had guessed. */
  says?: string;
}

export function sceneOf(view: View, table: TableView, seat: SeatInfo, telling: Telling): Scene {
  const { lift, call, bid, turn } = view;
  const now: Scene = { state: seat.status, dice: seat.dice, right: seat.guessedRight ?? 0, mood: seat.status === "out" ? "deadpan" : "idle" };
  if (lift) return telling.told ? after(now, lift, seat, view, telling) : before(now, lift, seat, view);
  if (seat.status !== "in") return now;
  if (call) {
    if (seat.id === bid!.who) return { ...now, mood: "shock" };
    if (seat.id !== call.who) return { ...now, mood: "think" };
    return { ...now, mood: "point", flip: table.who(bid!.who).index < table.who(call.who).index };
  }
  return { ...now, mood: seat.id === turn ? "think" : seat.id === bid?.who ? "sly" : "idle" };
}

/** Nobody may tell from the plates how it is going to end. */
function before(now: Scene, lift: Lift, seat: SeatInfo, view: View): Scene {
  const cup = lift.cups.find((c) => c.id === seat.id);
  if (cup) return { ...now, state: "in", dice: cup.dice.length, mood: seat.id === view.bid!.who ? "shock" : seat.id === view.call!.who ? "think" : "deadpan" };
  const ghost = lift.ghosts.find((g) => g.id === seat.id);
  return ghost ? { ...now, state: "ghost", dice: 0, right: ghost.right, mood: "idle" } : now;
}

/** The verdict first, then who is a ghost from now on, and last of all who is back. */
function after(now: Scene, lift: Lift, seat: SeatInfo, view: View, { told, lines }: Telling): Scene {
  const { id } = seat;
  if (id === lift.loses) return { ...now, state: seat.dice || told < 2 ? "in" : now.state, mood: seat.dice ? "sad" : "shock", tone: "coral", change: "loses" };
  if (id === lift.gains) return { ...now, mood: "win", tone: "mint", change: "gains" };
  if (lift.back.includes(id) && told === lines) return { ...now, mood: "win", tone: "mint", change: "gains" };
  const ghost = lift.ghosts.find((g) => g.id === id);
  const guess = lift.guesses.find((g) => g.id === id);
  if (ghost) return { ...now, state: "ghost", dice: 0, right: ghost.right + (guess?.right ? 1 : 0), mood: !guess ? "idle" : guess.right ? "happy" : "sad", says: guess && (guess.says === "true" ? "True" : "A lie"), tone: guess && (guess.right ? "mint" : "coral") };
  if (id === view.call!.who || (view.call!.kind === "liar" && id === view.bid!.who)) return { ...now, mood: "win" };
  return now;
}

/* ------------------------------------------------------------------ */

/** The dice from under one cup. They light up one after another, all round the table. */
function Opened({ cup, first, telling, n, each }: { cup: Dice; /** How many were counted before this cup. */ first: number; telling: Telling; n: number; each: number }) {
  const { die, row } = diceSize(n, each);
  let no = first;
  return (
    <span className="ld-dice" style={{ fontSize: `${die}rem`, width: `${row * 1.12 + 0.05}em` }}>
      {cup.dice.map(({ face, counts }, i) => {
        const lit = counts && ++no <= telling.found;
        return (
          <span key={i} data-lit={lit ? "" : undefined} data-dull={!counts && telling.found + telling.told > 0 ? "" : undefined}>
            <Die value={face} ring={lit ? "var(--color-gold)" : undefined} />
          </span>
        );
      })}
    </span>
  );
}

function Place({ view, seat, who, scene, n, first, telling }: { view: View; seat: SeatInfo; who: SeatView; scene: Scene; n: number; first: number; telling: Telling }) {
  const cup = view.lift?.cups.find((c) => c.id === seat.id);
  const { crown, color } = memberOf(who.avatar);
  const active = view.turn === seat.id;
  return (
    <li className="ld-place" data-active={active ? "" : undefined} data-state={scene.state} data-gone={who.gone ? "" : undefined} style={{ left: `${(100 * who.index / n).toFixed(3)}%`, width: `${100 / n}%`, "--i": who.index } as CSSProperties}>
      {active && <span className="ld-light" aria-hidden />}
      <span className="ld-body" style={{ fontSize: `${tall(n)}rem` }}>
        <span className="ld-who">
          <Character index={who.avatar} mood={scene.mood} flip={scene.flip} />
          {cup && (
            <span className="ld-hat" style={{ left: `${(crown.x + 24) / 200}em`, top: `${(crown.y + 22) / 200}em` }}>
              <Cup band={color} />
            </span>
          )}
        </span>
      </span>
      {scene.says && (
        <span className="ld-tag" data-tone={scene.tone}>
          {scene.says}
        </span>
      )}
      {(cup || (!view.lift && seat.dice > 0)) && (
        <span key={view.round} className="ld-cup" data-up={view.lift ? "" : undefined}>
          <Cup band={color} />
        </span>
      )}
      {cup && <Opened cup={cup} first={first} telling={telling} n={n} each={view.diceEach} />}
      <span className={cx("ld-plate", n > 6 && "ld-plate-small")} data-tone={scene.tone}>
        <b data-long={who.name.length > 11 ? "" : undefined}>{who.name}</b>
        {scene.state === "in" ? (
          <DiceLeft left={scene.dice} of={view.diceEach} change={scene.change} />
        ) : scene.state === "ghost" ? (
          <Returning right={scene.right} needed={view.guessesNeeded} fresh={!!scene.says && scene.tone === "mint"} />
        ) : (
          <small>out</small>
        )}
      </span>
    </li>
  );
}

export function Row({ view, table, telling }: { view: View; table: TableView; telling: Telling }) {
  const n = view.seats.length;
  const counted = (id: string) => {
    const cups = view.lift?.cups ?? [];
    return cups.slice(0, Math.max(0, cups.findIndex((c) => c.id === id))).reduce((sum, c) => sum + c.count, 0);
  };
  return (
    <>
      <div className="ld-table" aria-hidden />
      <ol className="ld-row" data-many={n > 5 ? "" : undefined} style={{ "--cup": n <= 4 ? "5.6rem" : n <= 6 ? "5.2rem" : "4.7rem" } as CSSProperties}>
        {view.seats.map((seat) => (
          <Place key={seat.id} view={view} seat={seat} who={table.who(seat.id)} scene={sceneOf(view, table, seat, telling)} n={n} first={counted(seat.id)} telling={telling} />
        ))}
      </ol>
    </>
  );
}
