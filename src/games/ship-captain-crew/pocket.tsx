"use client";

/**
 * Ship, Captain, Crew on phones alone. The dice build a ship: a six is the hull, a five the captain, a four the crew, and what
 * is left are two crates. Everybody rolls at once. When the last one is done all the ships lie side by side, and the best one
 * has the chest on board.
 */

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Late } from "@/games/_shared/Late";
import { Die } from "@/games/_shared/Die";
import { plain } from "@/games/_shared/news";
import { waitingFor } from "@/games/_shared/Phone";
import { PocketScores, PocketTable, Rail, Secret, useCover, type RailSeat } from "@/games/_shared/Pocket";
import type { PocketProps, SeatView } from "@/hub/contract";
import { Confetti, cx } from "@/hub/kit";
import type { Choice, DieView, Move, MyView, Role, Shown, View } from "./rules";
import { Chest, Coin, crewFor, Foam, Ship, Swimmer, Waves, Wind } from "./ship";
import "./ship.css";

type Props = PocketProps<View, Move>;

const ROLES: readonly Role[] = ["ship", "captain", "crew"];
const NONE: readonly DieView[] = [];
const EVERYBODY: Record<Role, boolean> = { ship: true, captain: true, crew: true };

const aboardIn = (dice: readonly DieView[]): Record<Role, boolean> => ({ ship: dice.some((d) => d.role === "ship"), captain: dice.some((d) => d.role === "captain"), crew: dice.some((d) => d.role === "crew") });
const loadIn = (dice: readonly DieView[]): [number, number] | null => {
  const load = dice.filter((d) => d.cargo).map((d) => d.face);
  return load.length === 2 ? [load[0], load[1]] : null;
};

/** A double tap throws the dice once, and doesn't stop with whatever comes. */
const ONE_THROW = 700;
/** So long the dice roll. Before that nothing says what they show. */
const ROLLING = 750;
/** What people shout at dice. */
const COME_ON: Record<Role, string> = { ship: "Come on, six!", captain: "Come on, five!", crew: "Come on, four!" };

const nextIn = (dice: readonly DieView[]): Role | null => ROLES.find((role) => !dice.some((d) => d.role === role)) ?? null;

/* ------------------------------------------------------------------ */
/* Everybody                                                           */
/* ------------------------------------------------------------------ */

function about(view: View) {
  return (seat: SeatView): RailSeat => {
    const p = view.players[seat.id];
    return {
      sub: (
        <span className="sc-coins">
          <Coin />
          {p.coins}
        </span>
      ),
      ...(p.done ? { badge: "\u2713", badgeName: "Done" } : {}),
      mood: !p.playing ? "asleep" : p.done ? "happy" : "idle",
      dim: !p.playing || seat.gone,
    };
  };
}

/* ------------------------------------------------------------------ */
/* My ship                                                             */
/* ------------------------------------------------------------------ */

/** The sea with my ship on it, and the pot afloat in front of it. As long as the dice roll it is still the ship from before. */
function Harbour({ view, table, me, down, rolling }: Pick<Props, "view" | "table" | "me"> & { down: boolean; rolling: boolean }) {
  const mine = view.mine!;
  const dice = (rolling ? mine.throws.at(-2) : mine.dice) ?? NONE;
  const next = nextIn(dice);
  const aboard = aboardIn(dice);
  const load = loadIn(dice);
  const seat = table.seats.findIndex((s) => s.id === me.id);
  const fresh = Object.fromEntries(ROLES.map((role) => [role, dice.some((d) => d.role === role && d.fresh)]));
  const cargo = load ? load[0] + load[1] : 0;
  return (
    <div className="sc-sea">
      <span className="sc-cloud" aria-hidden />
      {down ? (
        <span className="sc-fog" aria-hidden />
      ) : (
        <span className="sc-bob">
          <Ship
            key={mine.throws.length - (rolling ? 1 : 0)}
            avatar={me.avatar}
            crew={crewFor(seat, table.seats.map((s) => s.avatar))}
            aboard={aboard}
            load={load}
            fresh={{ ...fresh, load: true }}
            next={next}
            mood={cargo ? (cargo > 8 ? "win" : "happy") : mine.done && !rolling ? "sad" : "idle"}
            crewMood={cargo > 8 ? "win" : "happy"}
          />
        </span>
      )}
      <Waves />
      <span className="sc-raft">
        <Chest coins={view.pot} />
      </span>
    </div>
  );
}

const LABEL: Record<Role, string> = { ship: "Ship", captain: "Captain", crew: "Crew" };

/** Five dice, always in their own places. With a full crew the two cargo dice are buttons: tapped ones are rolled again. */
function Dice({ mine, again, onTap, throwing, rolling }: { mine: MyView; again: readonly number[]; onTap: (i: number) => void; throwing: boolean; rolling: boolean }) {
  const n = mine.throws.length;
  const dice = mine.dice.length ? mine.dice : null;
  return (
    <div className="sc-dice">
      {Array.from({ length: 5 }, (_, i) => {
        const d = dice?.[i];
        const free = !!d?.cargo && !!mine.choices;
        const up = free && !rolling && again.includes(i);
        // Still in the air: what it is good for comes when it lies.
        const known = !!d && (!rolling || d.kept);
        const body = (
          <>
            <Die
              key={d && !d.kept ? `${n}` : "stays"}
              value={d?.face ?? null}
              rolling={!!d && !d.kept}
              ring={!known ? undefined : d.role ? "var(--color-gold)" : d.cargo ? "#62d2ff" : undefined}
              dim={known && !d.role && !d.cargo && mine.done}
              style={{ "--i": i } as CSSProperties}
            />
            <small data-role={known && d.role ? "" : undefined}>{!known ? "" : d.role ? LABEL[d.role] : up ? "Roll it" : d.cargo ? "Cargo" : ""}</small>
          </>
        );
        const moving = throwing && (!d || (!d.role && (!d.cargo || up || !mine.choices)));
        return free ? (
          <button key={i} type="button" className="sc-die" data-up={up ? "" : undefined} data-moving={moving ? "" : undefined} data-testid={`cargo-${i}`} aria-pressed={up} aria-label={`The ${d!.face}: ${up ? "roll it again" : "keep it"}`} onClick={() => onTap(i)}>
            {body}
          </button>
        ) : (
          <span key={i} className="sc-die" data-moving={moving ? "" : undefined}>
            {body}
          </span>
        );
      })}
    </div>
  );
}

/** What most people would do: let go of the die that is more likely to get better than worse. */
function usualFor(choices: readonly Choice[]): Choice {
  return [...choices].sort((a, b) => b.better - b.worse - (a.better - a.worse))[0];
}

const percent = (x: number) => `${Math.round(x * 100)}%`;

function Rolling(props: Props) {
  const { view, table, me, send, busy } = props;
  const mine = view.mine!;
  const [down] = useCover();
  const thrown = useRef(0);
  const n = mine.throws.length;
  /** The roll that has come to rest. */
  const [lying, setLying] = useState(n);
  const rolling = lying !== n && !table.calm;
  useEffect(() => {
    const t = setTimeout(() => setLying(n), ROLLING);
    return () => clearTimeout(t);
  }, [n]);
  const before = nextIn(mine.throws.at(-2) ?? NONE);
  /** Which cargo dice go again, tapped since the last roll. */
  const [taps, setTaps] = useState<{ n: number; again: number[] } | null>(null);
  const { choices } = mine;
  const cargo = mine.dice.flatMap((d, i) => (d.cargo ? [i] : []));
  const usual = choices ? cargo.filter((i) => !usualFor(choices).keep.includes(i)) : [];
  const again = taps?.n === n ? taps.again : usual;
  const picked = again.map((i) => mine.dice[i].face);
  // With a pair it doesn't matter which one stays, so the rules know only one of the two.
  const choice = choices?.find((c) => c.again.length === again.length && c.again.every((face) => picked.includes(face)));
  const soon = () => {
    if (busy || Date.now() - thrown.current < ONE_THROW) return true;
    thrown.current = Date.now();
    return false;
  };
  const roll = () => {
    if (!soon()) void send({ type: "roll", roll: mine.nextRoll!, keep: choices ? cargo.filter((i) => !again.includes(i)) : [] });
  };
  const all = view.phase === "done";
  const left = mine.rollsLeft === 1 ? "the last roll" : `${mine.rollsLeft} rolls left`;
  return (
    <PocketTable
      className="sc"
      table={table}
      news={view.news}
      mine={me.waiting}
      rail={<Rail table={table} me={me.id} about={about(view)} />}
      ask={rolling ? (down ? "Rolling." : before ? COME_ON[before] : "Big ones, please!") : all ? "Everybody is done." : mine.done ? `${waitingFor(table, me.id)}.` : n === 0 ? (view.extra ? "Roll for the last pot!" : view.last ? "Double or nothing. Roll!" : "Everybody rolls at once!") : down ? (mine.canStop ? "Roll again, or stop?" : "Roll again!") : mine.next ? `You need a ${mine.next.role}: a ${["", "", "", "", "four", "five", "six"][mine.next.face]}.` : "All aboard! Keep it?"}
      hand={
        <Secret
          covered={
            <span className="sc-dice">
              {[0, 1, 2, 3, 4].map((i) => (
                <span key={i} className="sc-die">
                  <Die value={null} decorative />
                  <small />
                </span>
              ))}
            </span>
          }
        >
          <Dice mine={mine} again={again} throwing={busy} rolling={rolling} onTap={(i) => setTaps({ n, again: again.includes(i) ? again.filter((x) => x !== i) : [...again, i] })} />
        </Secret>
      }
      actions={
        <div className="sc-place">
          {rolling ? null : all ? <p className="sc-drum">And the best ship is&hellip;</p> : mine.done && <Late table={table} me={me.id} />}
          <div className="sc-acts" data-two={mine.canStop && !rolling ? "" : undefined} style={mine.nextRoll === null ? { visibility: "hidden" } : undefined}>
            <button type="button" className="btn btn-gold sc-big" data-testid="roll" disabled={busy || rolling || (!!choices && !choice)} onClick={roll}>
              {rolling ? "Rolling\u2026" : choices ? (down || !choice ? "Roll" : again.length === 2 ? "Roll both" : `Roll the ${choice.again[0]}`) : n === 0 ? "Roll!" : "Roll again"}
              <small>{rolling ? "\u00a0" : choices && !down ? (choice ? `${percent(choice.better)} better, ${percent(choice.worse)} worse` : "tap a cargo die") : n === 0 ? "five dice, three rolls" : left}</small>
            </button>
            {mine.canStop && !rolling && (
              <button type="button" className="btn btn-mint sc-big" data-testid="stop" disabled={busy} onClick={() => !soon() && void send({ type: "stop", roll: n })}>
                {down ? "Stop" : `Stop with ${mine.cargo}`}
                <small>{left}</small>
              </button>
            )}
          </div>
        </div>
      }
    >
      <Harbour view={view} table={table} me={me} down={down} rolling={rolling} />
    </PocketTable>
  );
}

/* ------------------------------------------------------------------ */
/* Everybody's ships                                                   */
/* ------------------------------------------------------------------ */

/** Somebody's ship at the end of a round, or what they have instead of one. */
function Theirs({ x, seat, avatar, seated }: { x: Shown; seat: number; avatar: number; seated: readonly number[] }) {
  if (x.missing === "ship") return <Swimmer avatar={avatar} />;
  const mood = x.winner ? "win" : x.tied ? "shock" : "sad";
  return <Ship still avatar={avatar} crew={crewFor(seat, seated)} aboard={aboardIn(x.throws.at(-1)!)} load={x.load} mood={mood} crewMood={mood} />;
}

/** One berth: whatever somebody has put together, their dice, and how many coins they have now. */
function Berth({ x, view, table, me, seated }: { x: Shown; seated: readonly number[] } & Pick<Props, "view" | "table" | "me">) {
  const seat = table.seats.findIndex((s) => s.id === x.id);
  const { avatar, name } = table.seats[seat];
  const dice = x.throws.at(-1)!;
  const best = x.winner || x.tied;
  return (
    <li className="sc-berth" data-won={x.winner ? "" : undefined} data-tied={x.tied ? "" : undefined} data-me={x.id === me.id ? "" : undefined} aria-label={`${name}: ${x.line}`} style={{ "--i": seat } as CSSProperties}>
      <span className="sc-at">
        {x.winner ? (
          // Off with the pot, before anybody asks for it back.
          <>
            <Wind />
            <span className="sc-away">
              <Theirs x={x} seat={seat} avatar={avatar} seated={seated} />
              <Foam />
              {/* On the hands of the crew. */}
              <span className="sc-prize">
                <Chest coins={view.pot} bare />
              </span>
            </span>
          </>
        ) : (
          <Theirs x={x} seat={seat} avatar={avatar} seated={seated} />
        )}
        <Waves />
        {x.near && !best && <em>So close!</em>}
        {x.winner && (
          <em data-pot>
            +{view.pot}
            <Coin />
          </em>
        )}
      </span>
      <span className="sc-side">
        <span className="sc-plate">
          <b>{x.id === me.id ? "You" : name}</b>
          <span className="sc-coins">
            <Coin />
            {view.players[x.id].coins}
          </span>
        </span>
        <span className="sc-rolled" aria-hidden>
          {dice.map((d, i) => (
            <Die key={i} value={d.face} decorative dim={!d.role && !d.cargo} />
          ))}
        </span>
      </span>
    </li>
  );
}

/** For whoever wants to mourn a near miss: all three rolls of everybody. */
function AllRolls({ view, table, me }: Pick<Props, "view" | "table" | "me">) {
  return (
    <ul className="sc-log">
      {view.shown!.map((x) => (
        <li key={x.id}>
          <b>{x.id === me.id ? "You" : table.who(x.id).name}</b>
          {x.throws.map((dice, n) => (
            <span key={n}>
              {dice.map((d, i) => (
                <Die key={i} value={d.face} decorative dim={!d.role && !d.cargo} />
              ))}
            </span>
          ))}
        </li>
      ))}
    </ul>
  );
}

function Fleet({ view, table, me }: Props) {
  const shown = view.shown!;
  const { winner } = view.ending!;
  const seated = table.seats.map((s) => s.avatar);
  const won = winner === me.id;
  return (
    <PocketTable className="sc" table={table} news={view.news} mine={false} missed={<AllRolls view={view} table={table} me={me} />}>
      {won && !table.calm && <Confetti />}
      <ul className="sc-fleet" data-n={shown.length} style={{ "--n": shown.length } as CSSProperties}>
        {shown.map((x) => (
          <Berth key={x.id} x={x} view={view} table={table} me={me} seated={seated} />
        ))}
      </ul>
      {/* Whoever only watched a roll-off has read it in the news already. */}
      {shown.some((x) => x.id === me.id) && (
        <p className={cx("sc-verdict", won && "text-gold")}>
          {!winner && <Chest coins={view.pot} />}
          <span>{plain(view.prompt, table)}</span>
        </p>
      )}
    </PocketTable>
  );
}

/** The others roll for the last pot, and I can only watch: they swim around the chest until somebody has a ship. */
function Watching({ view, table, me }: Props) {
  const swim = table.seats.filter((s) => view.players[s.id].playing);
  return (
    <PocketTable className="sc" table={table} news={view.news} mine={false} rail={<Rail table={table} me={me.id} about={about(view)} />} ask="You watch this one.">
      <div className="sc-sea sc-race" data-n={swim.length}>
        <span className="sc-cloud" aria-hidden />
        <span className="sc-lure">
          <Chest coins={view.pot} />
        </span>
        <span className="sc-swims">
          {swim.map((s) => (
            <Swimmer key={s.id} avatar={s.avatar} mood={view.players[s.id].done ? "win" : "wave"} />
          ))}
        </span>
        <Waves />
      </div>
    </PocketTable>
  );
}

function Final({ view, table, me }: Props) {
  const won = table.seats.filter((s) => view.players[s.id].place === 1);
  const names = won.map((s) => (s.id === me.id ? "You" : s.name));
  const seated = table.seats.map((s) => s.avatar);
  const rounds = (id: string) => view.sheet.filter((r) => r.winner === id).length;
  return (
    <PocketScores
      table={table}
      me={me.id}
      title={won.length > 2 ? (names.includes("You") ? "You share the win!" : `${won.length} share the win!`) : won.length > 1 ? `${names.join(" and ")} share it!` : names[0] === "You" ? "You win!" : `${names[0]} wins!`}
      columns={["Pots"]}
      totalLabel="Coins"
      rows={table.seats.map((s) => ({ who: s.id, cells: [rounds(s.id)], total: view.players[s.id].coins, mark: view.players[s.id].place === 1 ? ("good" as const) : undefined }))}
    >
      {names.includes("You") && !table.calm && <Confetti />}
      <div className="sc-home" data-n={table.seats.length} data-won="" aria-hidden>
        <Wind />
        {won.slice(0, 3).map((s) => (
          <span key={s.id} className="sc-away">
            <Ship still avatar={s.avatar} crew={crewFor(table.seats.indexOf(s), seated)} aboard={EVERYBODY} sail={view.players[s.id].coins} mood="win" crewMood="win" />
            <Foam />
            <span className="sc-prize">
              <Chest coins={9} bare />
            </span>
          </span>
        ))}
        <Waves />
      </div>
    </PocketScores>
  );
}

export function Pocket(props: Props) {
  const { view, table } = props;
  if (view.phase === "over") return <PocketTable className="sc" table={table} news={view.news} mine={false} sheet={<Final {...props} />} />;
  if (view.shown) return <Fleet {...props} />;
  return view.mine ? <Rolling key={`${view.round}.${view.extra}`} {...props} /> : <Watching {...props} />;
}
