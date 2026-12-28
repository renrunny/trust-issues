"use client";

/**
 * Blind Man's Bluff on phones alone. Everybody has a card stuck to their forehead: the others sit around the table with theirs
 * for me to see, and I sit in front with a question mark on mine. So it is my neighbours who mustn't look at my phone, and the
 * cards of the others are what gets covered. After the betting my own card turns over, right where it has been all the time.
 */

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { Mood } from "@/components/cast/Character";
import { rankName, rankOf, rankValue, type Card } from "@/cards/cards";
import { Pile } from "@/games/_shared/Chips";
import { plain } from "@/games/_shared/news";
import { PocketScores, PocketTable, Secret, useCover } from "@/games/_shared/Pocket";
import type { PlayerId, PocketProps, SeatView } from "@/hub/contract";
import { Confetti, cx, signed } from "@/hub/kit";
import { browOf, Forehead } from "./forehead";
import type { ChoiceView, Move, PlayerView, View } from "./rules";
import "./bluff.css";

type Props = PocketProps<View, Move>;
type Look = Pick<Props, "view" | "table" | "me">;

const some = (n: number, what: string) => `${n} ${what}${n === 1 ? "" : "s"}`;
const aCard = (card: Card) => `${/^[ae]/.test(rankName(rankOf(card))) ? "an" : "a"} ${rankName(rankOf(card))}`;

/* ------------------------------------------------------------------ */
/* Faces                                                               */
/* ------------------------------------------------------------------ */

/** Who has the best card of all those who are still in. Only for when everybody may know. */
function bestIn(view: View): PlayerId[] {
  const inIt = Object.entries(view.players).filter(([, p]) => p.playing && !p.folded && p.card);
  const most = Math.max(...inIt.map(([, p]) => rankValue(p.card!)));
  return inIt.filter(([, p]) => rankValue(p.card!) === most).map(([id]) => id);
}

/** Whoever folded, although nobody had a better card. */
const regrets = (view: View, p: PlayerView) => p.folded && Object.values(view.players).every((o) => !o.card || rankValue(o.card) <= rankValue(p.card!));

/** What somebody makes of it. While there is betting that is only ever about what they said, never about their card. */
function moodOf(view: View, id: PlayerId, known: boolean): Mood {
  const p = view.players[id];
  if (p.out && !p.playing) return "asleep";
  if (view.phase === "deal") return "happy";
  if (view.phase === "bet" || !known) return view.turn === id ? "think" : p.folded ? "sad" : p.allIn ? "shock" : p.did === "bet" || p.did === "raise" ? "sly" : "idle";
  if (regrets(view, p)) return "shock";
  if (p.folded) return "happy";
  const won = view.summary ? view.summary.winners.includes(id) : bestIn(view).includes(id);
  return won ? "win" : "sad";
}

/* ------------------------------------------------------------------ */
/* One of the others                                                   */
/* ------------------------------------------------------------------ */

/** What they said, or what the hand has brought them. */
function Bubble({ view, id }: { view: View; id: PlayerId }) {
  const p = view.players[id];
  const row = view.summary?.rows.find((r) => r.id === id);
  if (row)
    return (
      <span className="bb-says" data-tone={row.change > 0 ? "won" : row.change < 0 ? "lost" : undefined}>
        {signed(row.change)}
      </span>
    );
  if (view.turn === id)
    return (
      <span className="bb-says" data-tone="turn" aria-label="Thinking">
        <i /> <i /> <i />
      </span>
    );
  return p.says ? (
    <span key={`${view.handNo}${p.says}`} className="bb-says" data-tone={p.did!}>
      {p.says}
    </span>
  ) : null;
}

/** What somebody has taken from the pot, in front of them. */
function Winnings({ view, id }: { view: View; id: PlayerId }) {
  const won = view.summary?.rows.find((r) => r.id === id)?.won;
  return won ? (
    <span className="bb-loot" aria-hidden>
      <Pile amount={won} />
    </span>
  ) : null;
}

function Money({ p }: { p: PlayerView }) {
  return (
    <span className="bb-money" aria-label={`${some(p.chips, "chip")}${p.lent ? `, ${p.lent} of them lent` : ""}`}>
      <Chip />
      {p.chips}
      {p.lent > 0 && <i>{signed(-p.lent)}</i>}
    </span>
  );
}

const Chip = () => (
  <svg viewBox="0 0 40 40" aria-hidden className="bb-chip">
    <circle cx="20" cy="20" r="17" fill="#ff5470" stroke="#22143f" strokeWidth="4" />
    <circle cx="20" cy="20" r="13" fill="none" stroke="#fff" strokeWidth="5" strokeDasharray="6.800 6.800" />
    <circle cx="20" cy="20" r="8" fill="#ff5470" stroke="#22143f" strokeWidth="2.5" />
  </svg>
);

function Person({ seat, i, side, view, down, known, still }: { seat: SeatView; i: number; side?: "left" | "right"; view: View; down: boolean; known: boolean; still: boolean }) {
  const p = view.players[seat.id];
  const won = known && !!view.summary?.winners.includes(seat.id);
  return (
    <li className="bb-who" data-side={side} data-turn={view.turn === seat.id ? "" : undefined} data-away={seat.gone ? "" : undefined} data-won={won ? "" : undefined} data-gone={!p.playing ? "" : undefined} style={{ "--i": i } as CSSProperties}>
      <Forehead avatar={seat.avatar} mood={moodOf(view, seat.id, known)} card={!p.playing ? undefined : down ? null : p.card} dim={p.folded} still={still} tilt={[-4, 5, -6, 3, 6, -3, 4][i % 7]} />
      <Winnings view={view} id={seat.id} />
      <span className="bb-plate">
        <b>{seat.name}</b>
        <span>
          <Bubble view={view} id={seat.id} />
          {p.out && !p.playing ? <span className="bb-money">out</span> : <Money p={p} />}
        </span>
      </span>
      {view.dealer === seat.id && view.phase !== "score" && (
        <span className="bb-dealer" role="img" aria-label="Dealer">
          D
        </span>
      )}
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* The table                                                           */
/* ------------------------------------------------------------------ */

/** The others from the one after me on: round the table with the clock, from my left hand to my right one. */
function othersOf({ table, me }: Look): SeatView[] {
  const at = table.seats.findIndex((s) => s.id === me.id);
  return [...table.seats.slice(at + 1), ...table.seats.slice(0, Math.max(0, at))];
}

function Circle({ view, table, me, down, known, turning }: Look & { down: boolean; known: boolean; turning?: boolean }) {
  const others = othersOf({ view, table, me });
  const own = view.players[me.id];
  const mySeat = table.seats.find((s) => s.id === me.id);
  const won = known && !!view.summary?.winners.includes(me.id);
  // Two sit at the ends of the table, and I am between them. Seven are too many for that: they sit in two rows.
  const sideOf = (i: number) => (others.length > 6 ? undefined : i === 0 ? "left" : i === others.length - 1 ? "right" : undefined);
  return (
    <div className="bb-place">
      <div className="bb-fit">
        <div className="bb-circle" data-n={others.length} data-phase={view.phase} style={{ "--high": Math.min(1, ...others.map((s) => browOf(s.avatar))), "--mine": mySeat ? browOf(mySeat.avatar) : 1 } as CSSProperties}>
          <ul className="bb-ring">
            {others.map((seat, i) => (
              <Person key={seat.id} seat={seat} i={i} side={sideOf(i)} view={view} down={down} known={known} still={others.length > 5 || table.calm} />
            ))}
          </ul>
          <div className="bb-near">
            <span className="bb-wood" aria-hidden />
            {/* What everybody wants. Once it is won only what is left for the next hand lies here. */}
            <span className="bb-pot" data-empty={view.pot ? undefined : ""}>
              <span key={view.pot}>
                <Pile amount={view.pot} />
              </span>
              <span>
                Pot <b>{view.pot}</b>
              </span>
            </span>
            {own && mySeat && (
              <span className="bb-me" data-won={won ? "" : undefined}>
                <Forehead avatar={mySeat.avatar} mood={moodOf(view, me.id, known)} card={own.playing ? (view.mine?.card ?? null) : undefined} mine turning={turning} dim={own.folded && view.phase === "bet"} still={table.calm} tilt={-3} />
                {view.turn !== me.id && view.phase !== "look" && <Bubble view={view} id={me.id} />}
                <Winnings view={view} id={me.id} />
              </span>
            )}
            {own && (
              <span className="bb-own">
                <span>
                  <Pile amount={own.chips} />
                </span>
                <span>
                  You <b>{own.chips}</b>
                </span>
                {own.lent > 0 && <small>owes {own.lent}</small>}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Betting                                                             */
/* ------------------------------------------------------------------ */

const WORD: Record<ChoiceView["kind"], string> = { check: "Check", bet: "Bet", call: "Call", raise: "Raise", fold: "Fold" };

function costOf({ kind, cost, allIn }: ChoiceView): string {
  if (kind === "fold") return "you're out";
  if (kind === "check") return "costs nothing";
  return allIn ? `my last ${cost}` : some(cost, "chip");
}

const WARNING = "Don't let them see your phone. It shows their cards.";

function Betting(props: Props) {
  const { view, table, me, send, busy } = props;
  const [down] = useCover();
  const { mine } = view;
  const first = view.handNo === 1;
  const turn = view.turn && table.seats.find((s) => s.id === view.turn);
  const chance = mine && mine.chance > 0 && mine.chance < 1 && !view.players[me.id].folded ? ` ${Math.round(mine.chance * 100)}% chance.` : "";
  let ask: ReactNode;
  if (view.phase === "deal") ask = first ? WARNING : plain(view.prompt, table);
  else if (view.turn === me.id) ask = mine?.owes ? `${some(mine.owes, "chip")} to stay in.` : plain(view.prompt, table);
  else ask = turn ? `${turn.name}'s turn${view.left[1] === me.id ? ", then yours" : ""}.` : "";
  const note = view.phase === "deal" ? null : down ? null : first && view.turn !== me.id && !view.players[me.id].folded ? WARNING : mine ? `${mine.hint}${chance}` : "You are out of chips, so you see everything.";
  return (
    <PocketTable
      className="bb"
      table={table}
      news={view.news}
      mine={me.waiting}
      ask={
        <span className="bb-ask" data-idle={mine?.choices ? undefined : ""} data-warn={view.phase === "deal" && first ? "" : undefined}>
          {ask}
          {note && <small>{note}</small>}
        </span>
      }
      actions={
        <div className="bb-acts" data-n={mine?.choices?.length ?? 0}>
          {mine?.choices?.map((c) => (
            <button key={c.kind} type="button" data-testid={c.kind} disabled={busy} className={cx("btn", c.kind === "fold" ? "btn-ghost" : c.kind === "check" || c.kind === "call" ? "btn-mint" : "btn-gold")} onClick={() => void send({ type: c.kind })}>
              {WORD[c.kind]}
              <small>{costOf(c)}</small>
            </button>
          ))}
        </div>
      }
    >
      <Secret covered={<Circle view={view} table={table} me={me} down known={false} />} className="bb-secret">
        <Circle view={view} table={table} me={me} down={false} known={false} />
      </Secret>
    </PocketTable>
  );
}

/* ------------------------------------------------------------------ */
/* My own card                                                         */
/* ------------------------------------------------------------------ */

/** How long a card takes to turn over, and with it everybody's face. */
const TURN = 950;

/** False at first, and true from `ms` later on. */
function useLater(ms: number): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), ms);
    return () => clearTimeout(timer);
  }, [ms]);
  return late;
}

/** Everybody else has known it all along. What I had, and what I should have done with it. */
function gaspFor({ view, table, me }: Look): { tone: "won" | "lost" | "sorry"; line: string; small: string } {
  const p = view.players[me.id];
  const mine = rankValue(p.card!);
  const a = aCard(p.card!);
  const best = bestIn(view);
  const top = view.players[best[0]].card!;
  if (regrets(view, p)) return { tone: "sorry", line: `You folded ${a}!`, small: "The best card of all." };
  if (p.folded) return { tone: "lost", line: `You had ${a}.`, small: rankValue(top) > mine ? "You did well to fold it." : "" };
  if (best.includes(me.id)) {
    const alone = Object.values(view.players).filter((o) => o.playing && !o.folded).length === 1;
    return { tone: "won", line: `You had ${a}!`, small: alone ? "And they all folded." : best.length > 1 ? "And you are not the only one." : "The best card left." };
  }
  const theirs = best.length > 1 ? `${["Two", "Three", "Four"][best.length - 2]} people have` : `${table.who(best[0]).name} has`;
  return { tone: "lost", line: `You had ${a}.`, small: mine < 6 ? "Everybody knew but you." : `${theirs} ${aCard(top)}.` };
}

function Reveal(props: Props) {
  const { view, table, me } = props;
  const known = useLater(TURN);
  const card = view.mine?.card;
  const gasp = card ? gaspFor(props) : null;
  return (
    <PocketTable className="bb" table={table} news={view.news} mine={false}>
      <div className="bb-open">
        <Circle view={view} table={table} me={me} down={false} known={known} turning />
        <p className="bb-had" data-tone={known ? gasp?.tone : undefined} key={known ? "now" : "soon"}>
          {!gasp ? "Everybody sees their own card." : known ? gasp.line : "And you had\u2026"}
          <small>{(known && gasp?.small) || "\u00a0"}</small>
        </p>
      </div>
    </PocketTable>
  );
}

/* ------------------------------------------------------------------ */
/* Who takes it                                                        */
/* ------------------------------------------------------------------ */

/** What the hand meant for me. Who won it is in the news over it, unless somebody has folded the best card: then that is there, and this is here. */
function verdictFor({ view, table, me }: Look): string | null {
  const s = view.summary!;
  const row = s.rows.find((r) => r.id === me.id);
  if (!row?.won && s.sorry) return plain(s.line, table);
  if (!row) return null;
  const a = aCard(row.card);
  const card = a.slice(a.indexOf(" ") + 1);
  if (row.won) {
    if (s.alone) return s.bluff ? `Your ${card} scared them all off!` : `Your ${card} takes it without a fight!`;
    return s.winners.length > 1 ? `Your ${card} takes ${some(row.won, "chip")}.` : `Your ${card} takes the whole pot!`;
  }
  if (row.folded) return row.best ? "You folded the best card of all!" : `You folded ${a}.`;
  return `Your ${card} cost you ${some(-row.change, "chip")}.`;
}

function Score(props: Props) {
  const { view, table, me } = props;
  const s = view.summary!;
  const verdict = verdictFor(props);
  const won = s.winners.includes(me.id);
  const back = s.back && `${s.back.who === me.id ? "You get" : `${table.who(s.back.who).name} gets`} ${some(s.back.chips, "chip")} back: nobody could match ${s.back.chips === 1 ? "it" : "them"}.`;
  return (
    <PocketTable className="bb" table={table} news={view.news} mine={false}>
      {won && !table.calm && <Confetti />}
      <div className="bb-open">
        <Circle view={view} table={table} me={me} down={false} known />
        <div className="bb-verdict">
          {verdict && <p className={cx(won && "text-gold")}>{verdict}</p>}
          {back && <small>{back}</small>}
          {s.next === null && <small>That was the last hand.</small>}
        </div>
      </div>
    </PocketTable>
  );
}

function Final({ view, table, me }: Props) {
  const first = table.seats.filter((s) => view.players[s.id].place === 1);
  const names = first.map((s) => (s.id === me.id ? "You" : s.name));
  const lent = table.seats.some((s) => view.players[s.id].lent);
  return (
    <PocketScores
      table={table}
      me={me.id}
      title={first.length > 2 ? (names.includes("You") ? "You share the win!" : `${first.length} share the win!`) : first.length > 1 ? `${names.join(" and ")} share it!` : names[0] === "You" ? "You win!" : `${names[0]} wins!`}
      columns={lent ? ["Chips", "Loan"] : []}
      totalLabel={lent ? "Left" : "Chips"}
      rows={table.seats.map(({ id }) => {
        const p = view.players[id];
        return { who: id, cells: lent ? [p.chips, p.lent ? signed(-p.lent) : ""] : [], total: p.score, mark: p.place === 1 ? ("good" as const) : undefined };
      })}
    >
      {names.includes("You") && !table.calm && <Confetti />}
      {/* Still with the last card on their foreheads. */}
      <div className="bb-champ" data-n={table.seats.length} aria-hidden>
        {first.slice(0, 3).map((s, i) => (
          <Forehead key={s.id} avatar={s.avatar} mood="win" card={view.players[s.id].card ?? undefined} still={table.calm} tilt={[-5, 4, -3][i]} />
        ))}
      </div>
    </PocketScores>
  );
}

export function Pocket(props: Props) {
  const { view, table } = props;
  if (view.phase === "over") return <PocketTable className="bb" table={table} news={view.news} mine={false} sheet={<Final {...props} />} />;
  if (view.phase === "score") return <Score {...props} />;
  if (view.phase === "look") return <Reveal key={view.handNo} {...props} />;
  return <Betting {...props} />;
}
