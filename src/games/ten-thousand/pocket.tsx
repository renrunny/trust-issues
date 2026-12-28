"use client";

/**
 * Ten Thousand without a TV: one tray with the same dice on every phone. Whoever has them picks and rolls, and the
 * others watch the points pile up and shout what they would do.
 */

import { useState } from "react";
import { Die } from "@/games/_shared/Die";
import { useWhy } from "@/games/_shared/Phone";
import { PocketMoment, PocketScores, PocketTable, Rail, type RailSeat } from "@/games/_shared/Pocket";
import type { PocketProps, SeatView, TableView } from "@/hub/contract";
import { Character, cx, fmt, listNames } from "@/hub/kit";
import { Sheet } from "@/hub/phone/Sheet";
import { CrownMark, Cup, Flame } from "./art";
import { Climb } from "./Climb";
import { looseOf, Shelf, Tray } from "./DiceTray";
import { Buttons, CribList, forWhat, hintFor, LooseDice, usePicked } from "./Phone";
import type { Move } from "./rules";
import { choiceFor } from "./screens";
import { MOODS } from "./Tv";
import type { Choice, View } from "./view";
import { diceCount, oneIn, RARE, standing } from "./words";

type Props = PocketProps<View, Move>;

const SHOUTS = { roll: "Roll!", bank: "Bank!" } as const;

/* ------------------------------------------------------------------ */
/* Everybody                                                           */
/* ------------------------------------------------------------------ */

/** Totals under the names. In front of everybody: how their last turn ended, or what they are shouting. */
function about(view: View) {
  return (seat: SeatView): RailSeat => {
    const p = view.players[seat.id];
    const up = seat.id === view.turn;
    const last = p.pad.at(-1);
    const shout = view.shouts[seat.id];
    return {
      sub: fmt(p.score),
      active: up,
      mood: up ? MOODS[view.phase] : shout ? "happy" : "idle",
      // Has had the last turn, and it wasn't enough.
      dim: seat.gone || (p.last === "done" && p.place > 1 && !up),
      ...(p.place === 1 && p.score > 0 ? { badge: <CrownMark />, badgeName: "In front" } : {}),
      ...(shout
        ? { says: SHOUTS[shout] }
        : last !== undefined && (!up || view.outcome)
          ? {
              front: (
                <span className="tenkp-last" data-bust={last ? undefined : ""} aria-label={last ? `Last turn: ${last} points` : "Last turn: bust"}>
                  {last ? `+${fmt(last)}` : "bust"}
                </span>
              ),
            }
          : {}),
    };
  };
}

/* ------------------------------------------------------------------ */
/* What is at stake                                                    */
/* ------------------------------------------------------------------ */

interface Figures {
  /** Points run up and down, words don't. */
  big: number | string;
  small: string;
  tone?: "quiet";
}

function figuresFor(view: View, me: string, table: TableView, picked: Choice | null): Figures {
  const { phase, chase, offer, stake, took } = view;
  const mine = view.turn === me;
  const nameOf = (id: string) => table.who(id).name;
  if (phase === "ready" && offer) return { big: offer.points, small: `left on the table by ${offer.from === me ? "you" : nameOf(offer.from)}` };
  if (phase === "ready" && chase) return { big: fmt(chase.needs), small: `is what ${mine ? "you need" : `${nameOf(view.turn)} needs`} to win`, tone: "quiet" };
  // Between two turns: how you are doing.
  if (phase === "ready" || view.outcome) {
    const [big, small] = standing(view, me, nameOf);
    return { big, small, tone: "quiet" };
  }
  if (picked) return { big: picked.stake, small: forWhat(view, picked) };
  if (phase === "pick") {
    const more = `+${fmt(view.ahead!.stake - stake)}`;
    return stake ? { big: stake, small: `at stake, and ${more} on the table` } : { big: more, small: "on the table", tone: "quiet" };
  }
  const from = took && `${fmt(took.points)} of it from ${took.from === me ? "you" : nameOf(took.from)}`;
  return stake ? { big: stake, small: chase ? `at stake, ${mine ? "you need" : "needs"} ${fmt(chase.needs)}` : (from ?? "at stake") } : { big: "First roll", small: "nothing at stake yet", tone: "quiet" };
}

/** The more there is to lose, the bigger it gets. */
const heatOf = (points: number): number => [500, 1000, 2000].filter((x) => points >= x).length;

function Stake({ view, me, table, picked, help }: { view: View; me: string; table: TableView; picked: Choice | null; help: () => void }) {
  const { big, small, tone } = figuresFor(view, me, table, picked);
  const heat = typeof big === "number" && !tone ? heatOf(big) : 0;
  return (
    <div className="tenkp-stake" data-tone={tone} data-heat={heat}>
      <p className="tenkp-points">
        <b>{typeof big === "number" ? <Climb key={view.turn} to={big} calm={table.calm} /> : big}</b>
        {(view.laps > 0 || heat > 2) && !tone && <Flame />}
      </p>
      <Sign view={view} mine={view.turn === me} />
      <p className="tenkp-small">{small}</p>
      <button type="button" className="tenkp-help" data-testid="crib" aria-label="What are the dice worth?" onClick={help}>
        <span>?</span>
      </button>
    </div>
  );
}

/** How dangerous the next roll is. In the last round only winning counts. Whoever picks has it on the buttons. */
function Sign({ view, mine }: { view: View; mine: boolean }) {
  const { chase } = view;
  if (view.outcome) return null;
  if (chase) return <Pill key="chance" tone="gold" big={chase.chance === 100 ? "Enough" : oneIn(chase.chance)} small="to win" />;
  if (mine && view.phase !== "rolling") return null;
  const next = view.phase === "ready" ? view.offer : (view.ahead ?? view.roll);
  if (!next || next.bust <= RARE) return null;
  return <Pill key={`risk${next.dice}`} tone="coral" big={oneIn(next.bust)} small={`to bust with ${diceCount(next.dice)}`} />;
}

function Pill({ tone, big, small }: { tone: "gold" | "coral"; big: string; small: string }) {
  return (
    <p className="tenkp-sign" data-tone={tone}>
      <b>{big}</b>
      <small>{small}</small>
    </p>
  );
}

/** Somebody has just reached the target, and the others get one more turn. */
const opens = (view: View): boolean => view.phase === "banked" && view.lastRound?.by === view.turn && view.lastRound.toGo.length > 0;

/* ------------------------------------------------------------------ */
/* In the tray                                                         */
/* ------------------------------------------------------------------ */

function Felt({ view, table, me, picked, tap, roll }: { view: View; table: TableView; me: string; picked: readonly number[]; tap?: (i: number) => void; roll?: () => void }) {
  const who = table.who(view.turn);
  if (view.dice[0].value === null) {
    return (
      <div className="tenkp-up">
        <Character key={who.id} index={who.avatar} mood="happy" />
        {roll ? (
          <button type="button" data-testid="cup" aria-label="Roll the dice" onClick={roll}>
            <Cup className="tenkp-cup" />
          </button>
        ) : (
          <Cup className="tenkp-cup" />
        )}
      </div>
    );
  }
  const banked = view.outcome?.kind === "bank" && !opens(view);
  return (
    <>
      {!banked && <LooseDice view={view} picked={picked} tap={tap} />}
      {banked && view.outcome && (
        <div className="tenkp-safe" role="status">
          <Character index={who.avatar} mood="win" />
          <p>
            <b>+{fmt(view.outcome.points)}</b>
            <span>{who.id === me ? "You have" : "Now"} {fmt(view.outcome.total)}</span>
          </p>
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Moments                                                             */
/* ------------------------------------------------------------------ */

/** Everything gone. Whoever saw it coming gets to say so. */
function Bust({ view, table, me }: { view: View; table: TableView; me: string }) {
  const mine = view.turn === me;
  const told = [...view.told.filter((id) => id === me).map(() => "You"), ...view.told.filter((id) => id !== me).map((id) => table.who(id).name)];
  const what = view.stake ? (mine ? "You lose" : `${table.who(view.turn).name} loses`) : "Not one die scores.";
  return (
    <PocketMoment table={table} tone="coral" title="Bust!" who={view.turn} mood={view.stake ? "shock" : "sad"}>
      {/* The evidence. */}
      <span className="tenkp-duds">
        {looseOf(view.dice).map(({ i, die }) => (
          <Die key={i} value={die.value} />
        ))}
      </span>
      <p className="pk-moment-sub">{what}</p>
      {view.stake > 0 && (
        <p className="tenkp-gone" data-heat={heatOf(view.stake)}>
          {fmt(view.stake)}
        </p>
      )}
      {told.length > 0 && view.stake > 0 && <p className="tenkp-told">{listNames(told)} said bank!</p>}
    </PocketMoment>
  );
}

/** Somebody has reached the target. */
function LastRound({ view, table, me }: { view: View; table: TableView; me: string }) {
  const { by: first, lead, toGo } = view.lastRound!;
  const mine = first === me;
  const sub = mine
    ? `You have ${fmt(lead)}. ${toGo.length === 1 ? `${table.who(toGo[0]).name} gets` : "The others get"} one last turn.`
    : `${table.who(first).name} has ${fmt(lead)}. ${toGo.length === 1 ? "You get one last turn." : "One last turn for everybody else."}`;
  return (
    <div className="tenkp-lastround">
      <PocketMoment table={table} title="Last round!" who={first} sub={sub} confetti />
    </div>
  );
}

/** The last scores, best first, with the turn everybody was proudest of and what they threw away. */
function Scores({ view, table, me }: { view: View; table: TableView; me: string }) {
  const { mostLost } = view.summary!;
  const won = Object.values(view.players).filter((p) => p.place === 1);
  /** Plenty of room with a few people: whoever won gets some of it. */
  const cheer = table.seats.length <= 5 && won.length <= 2;
  const names = [...won.filter((p) => p.id === me).map(() => "You"), ...won.filter((p) => p.id !== me).map((p) => table.who(p.id).name)];
  const alone = won.length === 1;
  const thrown = mostLost && `${mostLost.who === me ? "You" : table.who(mostLost.who).name} threw away the most: ${fmt(mostLost.points)}.`;
  return (
    <PocketScores
      table={table}
      me={me}
      title={!alone ? "A shared win!" : names[0] === "You" ? "You win!" : `${names[0]} wins!`}
      sub={alone ? (thrown ?? undefined) : `${listNames(names)}, ${fmt(won[0].score)} each.`}
      columns={["Best turn", "Busts"]}
      rows={table.seats.map((seat) => {
        const p = view.players[seat.id];
        return { who: seat.id, cells: [fmt(p.best), p.busts], total: p.score, mark: p.place === 1 ? ("good" as const) : undefined };
      })}
    >
      {cheer && (
        <span className="tenkp-winners">
          {won.map((p) => (
            <Character key={p.id} index={table.who(p.id).avatar} mood="win" />
          ))}
        </span>
      )}
    </PocketScores>
  );
}

/* ------------------------------------------------------------------ */

/** The line over the buttons. */
function askFor(view: View, me: string, table: TableView, picked: Choice | null): string {
  const name = table.who(view.turn).name;
  if (view.outcome) return view.next === me ? "You're next!" : view.next ? `Next: ${table.who(view.next).name}` : "That was the last turn";
  if (view.turn !== me) {
    // With two of you there is nobody else it could be.
    const next = view.next === me && table.seats.length > 2 ? " You're next." : "";
    switch (view.phase) {
      case "ready":
        return view.offer ? `${name}: play on, or start fresh?` : `${view.lastRound ? `Last turn for ${name}.` : `${name} is up.`}${next}`;
      case "rolling":
        return `${name} rolls ${diceCount(view.roll!.dice)}.${next}`;
      case "pick":
        return `${name} is picking.${next}`;
      default:
        return `${name}: roll, or bank?${next}`;
    }
  }
  switch (view.phase) {
    case "ready":
      return view.offer ? "Play on, or start fresh?" : view.lastRound ? "Your last turn. Roll!" : "Your turn. Roll!";
    case "rolling":
      return "Fingers crossed!";
    case "pick":
      return hintFor(view, picked?.dice ?? []) ?? "Roll on, or bank it?";
    default:
      return "Roll on, or bank it?";
  }
}

/** Nothing to do but have an opinion. */
function ShoutButtons({ view, me, send }: { view: View; me: string; send: Props["send"] }) {
  const over = !!view.outcome;
  const can = { roll: !over, bank: !over && (view.stake > 0 || view.phase === "pick") };
  return (["roll", "bank"] as const).map((say) => (
    <button key={say} type="button" className="btn tenkp-shout" data-testid={`shout-${say}`} aria-pressed={view.shouts[me] === say} disabled={!can[say]} onClick={() => void send({ type: "shout", say })}>
      Shout &ldquo;{SHOUTS[say]}&rdquo;
    </button>
  ));
}

export function Pocket({ view, table, me, send, busy }: Props) {
  const [crib, setCrib] = useState(false);
  const [why, tellWhy] = useWhy();
  const [picked, tap] = usePicked(view, table, tellWhy);
  const mine = view.turn === me.id;
  const choice = mine ? choiceFor(view, picked) : null;
  if (view.summary) return <PocketTable table={table} news={view.news} mine={false} sheet={<Scores view={view} table={table} me={me.id} />} />;

  return (
    <div className="tenkp">
      <PocketTable
        table={table}
        news={view.news}
        mine={me.waiting}
        rail={<Rail table={table} me={me.id} about={about(view)} front="talk" />}
        ask={askFor(view, me.id, table, choice)}
        why={why}
        moment={view.phase === "bust" ? <Bust view={view} table={table} me={me.id} /> : opens(view) && <LastRound view={view} table={table} me={me.id} />}
        actions={
          mine && !view.outcome ? <Buttons view={view} picked={picked} nameOf={(id) => table.who(id).name} busy={busy} send={send} tellWhy={tellWhy} /> : <ShoutButtons view={view} me={me.id} send={send} />
        }
      >
        <Stake view={view} me={me.id} table={table} picked={choice} help={() => setCrib(true)} />
        <Tray shelf={<Shelf view={view} />} className={cx("tenk-tray-phone", mine && "tenkp-mine")}>
          <Felt view={view} table={table} me={me.id} picked={picked} tap={mine ? tap : undefined} roll={mine ? () => !busy && void send({ type: "roll" }) : undefined} />
        </Tray>
      </PocketTable>
      {crib && (
        <Sheet label="What are the dice worth?" onClose={() => setCrib(false)}>
          <h2 className="font-display text-2xl font-extrabold">What are the dice worth?</h2>
          <CribList />
          <button type="button" className="btn btn-gold btn-block" onClick={() => setCrib(false)}>
            Back to the game
          </button>
        </Sheet>
      )}
    </div>
  );
}
