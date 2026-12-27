"use client";

/**
 * Ship, Captain, Crew on phones alone. Plain for now: every move is possible
 * and every fact is there, but it is still waiting for somebody to draw it.
 */

import { Die } from "@/games/_shared/Die";
import { Line, plain } from "@/games/_shared/news";
import { PocketFacts, PocketTable, Rail, type RailSeat } from "@/games/_shared/Pocket";
import { defineClient, type PocketProps, type SeatView } from "@/hub/contract";
import type { Choice, DieView, Move, View } from "./rules";

type Props = PocketProps<View, Move>;

function about(view: View) {
  return (seat: SeatView): RailSeat => {
    const shown = view.shown?.find((x) => x.id === seat.id);
    return {
      sub: view.players[seat.id].coins,
      says: shown ? (shown.cargo ?? "\u2013") : view.players[seat.id].done ? "\u2713" : undefined,
      mark: shown?.winner ? "good" : undefined,
      dim: !view.players[seat.id].playing,
    };
  };
}

function Dice({ dice, size }: { dice: readonly DieView[]; size: string }) {
  return (
    <span className="flex justify-center gap-1.5" style={{ fontSize: size }}>
      {dice.map((d, i) => (
        <Die key={i} value={d.face} ring={d.role ? "var(--color-gold)" : d.cargo ? "var(--color-mint)" : undefined} />
      ))}
    </span>
  );
}

function Shown({ view, table }: Pick<Props, "view" | "table">) {
  return (
    <div className="pk-sheet">
      <h1 className="font-display text-[1.4rem] leading-tight font-extrabold text-balance">
        <Line text={view.ending!.line} table={table} />
      </h1>
      <ul className="flex flex-col gap-1.5">
        {view.shown!.map((x) => (
          <li key={x.id} className="flex items-center justify-between gap-2 text-[0.85rem]">
            <b className="w-[4.5rem] truncate" style={{ color: x.winner ? "var(--color-gold)" : undefined }}>
              {table.who(x.id).name}
            </b>
            <Dice dice={x.throws.at(-1)!} size="1.2rem" />
            <span className="flex-1 text-right leading-tight">{x.line}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const word = (c: Choice): string => (c.faces.length ? `Keep the ${c.faces[0]}, roll the ${c.again[0]}` : "Roll both again");

function Pocket({ view, table, me, send, busy }: Props) {
  const { mine } = view;
  if (view.shown) return <PocketTable table={table} news={view.news} mine={false} sheet={<Shown view={view} table={table} />} />;
  const roll = (keep: number[]) => void send({ type: "roll", roll: mine!.nextRoll!, keep });
  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={me.waiting}
      rail={<Rail table={table} me={me.id} about={about(view)} front="talk" />}
      ask={plain(view.prompt, table)}
      hand={mine && mine.dice.length > 0 && <Dice dice={mine.dice} size="3.4rem" />}
      actions={
        mine &&
        mine.nextRoll !== null && (
          <>
            {mine.canStop && (
              <button type="button" className="btn btn-gold btn-lg" data-testid="stop" disabled={busy} onClick={() => void send({ type: "stop", roll: mine.throws.length })}>
                Keep the {mine.cargo}
              </button>
            )}
            {mine.choices ? (
              mine.choices.map((c, i) => (
                <button key={i} type="button" className="btn btn-ghost" data-testid={`again-${i}`} disabled={busy} onClick={() => roll(c.keep)}>
                  {word(c)}
                </button>
              ))
            ) : (
              <button type="button" className="btn btn-gold btn-lg" data-testid="roll" disabled={busy} onClick={() => roll([])}>
                {mine.nextRoll === 1 ? "Roll the dice" : "Roll again"}
              </button>
            )}
          </>
        )
      }
    >
      <PocketFacts
        items={[
          { label: view.extra ? "Roll-off" : "Round", value: view.extra || `${view.round} of ${view.rounds}` },
          { label: "In the pot", value: view.pot, tone: "gold" },
        ]}
      />
    </PocketTable>
  );
}

export default defineClient<View, Move>({ Pocket });
