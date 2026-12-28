"use client";

/**
 * Trapdoor without a TV. In front of everybody is the trapdoor they are sitting
 * over, in the middle what was just claimed, and below that your cards. When
 * somebody is called, the cards turn over on every phone at once. Then the
 * whole phone is the trapdoor, and one of us is standing on it.
 */

import { useEffect, type CSSProperties, type ReactNode } from "react";
import { cardName, type Card } from "@/cards/cards";
import { Line } from "@/games/_shared/news";
import { cap } from "@/games/_shared/play";
import { usePicked, useWhy } from "@/games/_shared/Phone";
import { PocketScores, PocketTable, Rail, Secret, useCover, type RailSeat } from "@/games/_shared/Pocket";
import type { PlayerId, PocketProps, SeatView } from "@/hub/contract";
import { Avatar, CardBack, CardFace, Character, Confetti, listNames } from "@/hub/kit";
import { Curtain, Faller, lastBoard, Trapdoor } from "./art";
import { moodOf } from "./lineup";
import { rattle } from "./phone";
import type { Mine, Move, View } from "./rules";
import { change, claimed, points, turning, useBeat } from "./words";

type Props = PocketProps<View, Move>;
type Seated = Props & { mine: Mine };

export function Pocket(props: Props) {
  const { view } = props;
  if (!view.mine) return null;
  if (view.phase === "tally" || view.phase === "over") return <Tally {...props} />;
  if (view.walk) return <Pit {...props} />;
  if (view.call) return <TurnedOver {...props} />;
  return <Cards key={view.round} {...props} mine={view.mine} />;
}

/* ------------------------------------------------------------------ */
/* Everybody                                                           */
/* ------------------------------------------------------------------ */

/** What is under somebody: their trapdoor with the boards it has left, and their points. */
function Seats({ view, table, me, told = true }: Pick<Props, "view" | "table" | "me"> & { /** The cards that were called have been seen. */ told?: boolean }) {
  const { call } = view;
  const front = (id: PlayerId): ReactNode => {
    if (call && told && id === call.winner) return <b className="trap-tag">{change(call.points)}</b>;
    if (call && !told && id === call.caller) return <b className="trap-tag" data-loud>Lie!</b>;
    const { odds, score, gained } = view.seats[id];
    const now = score - (told ? 0 : gained);
    return (
      <span className="trap-spot">
        <Trapdoor left={odds} />
        <b data-below={now < 0 ? "" : undefined}>{points(now)}</b>
      </span>
    );
  };
  const about = (s: SeatView): RailSeat => {
    const { cards, odds } = view.seats[s.id];
    return { cards, sub: `1 in ${odds}`, mark: odds < 3 ? "bad" : undefined, mood: moodOf(s.id, s, view, told), front: front(s.id) };
  };
  return <Rail table={table} me={me.id} about={about} front="talk" />;
}

/* ------------------------------------------------------------------ */
/* Cards in hand                                                       */
/* ------------------------------------------------------------------ */

function Cards({ view, table, me, mine, send, busy }: Seated) {
  const [picked, tap] = usePicked(mine.hand, 3);
  const [why, tellWhy] = useWhy();
  const [down] = useCover();
  const { top } = view;
  const said = picked.length ? claimed(picked.length, view) : "";
  const play = () => (picked.length ? void send({ type: "play", cards: picked }) : tellWhy("Pick one to three cards first."));
  return (
    <PocketTable
      table={table}
      // What was just claimed stands below in big letters, so the line above it still tells what came before.
      news={top ? view.news.slice(0, -1) : view.news}
      mine={me.waiting}
      rail={<Seats view={view} table={table} me={me} />}
      ask={<Ask view={view} table={table} me={me.id} mine={mine} picked={picked} down={down} />}
      why={why}
      hand={mine.hand.length ? <MyCards view={view} mine={mine} picked={picked} onTap={view.phase === "lastcall" ? undefined : tap} /> : <Perched avatar={me.avatar} odds={view.seats[me.id].odds} />}
      actions={
        mine.canPlay && !top ? (
          <button type="button" className="btn btn-gold trap-answer" data-testid="play" disabled={busy || !picked.length} onClick={play}>
            {said ? `Say: ${said}` : "Pick one to three cards"}
          </button>
        ) : (
          // Everybody has them, out of sight until it is their turn, so that nothing ever moves.
          <>
            <button type="button" className="btn btn-mint trap-answer" data-testid="believe" style={hiddenUnless(mine.canPlay)} disabled={busy} aria-disabled={!picked.length} onClick={play}>
              Believe it
              <small>{said ? `say ${said}` : "and play your own"}</small>
            </button>
            <button type="button" className="btn btn-coral trap-answer" data-testid="lie" style={hiddenUnless(mine.canCall)} disabled={busy} onClick={() => void send({ type: "call" })}>
              Lie!
              <small>turn {top?.count === 1 ? "it" : "them"} over</small>
            </button>
          </>
        )
      }
    >
      <OnTheTable view={view} table={table} />
    </PocketTable>
  );
}

const hiddenUnless = (on: boolean): CSSProperties | undefined => (on ? undefined : { visibility: "hidden" });

/** Whose turn it is, or what you are about to do. What only you may know stays off the screen while your cards are face down. */
function Ask({ view, table, me, mine, picked, down }: Pick<Seated, "view" | "table" | "mine"> & { me: PlayerId; picked: readonly Card[]; down: boolean }): ReactNode {
  const { phase, turn, top, next, ranks } = view;
  const name = turn ? table.who(turn).name : "";
  if (phase === "deal") return turn === me ? "You go first." : `${name} goes first.`;
  if (phase === "lastcall") return turn === me ? "You have to call it!" : `${name} has to call it!`;
  if (turn === me) {
    if (picked.length && !down) {
      const lie = !picked.every((c) => mine.real.includes(c));
      // Only one other player has cards left, and nobody after them to pass the question on to.
      const sure = picked.length === mine.hand.length && mine.lastCardsGetCalled;
      if (lie) return <span className="text-coral">{sure ? "A lie, and they must call!" : "That\u2019s a lie. Look calm."}</span>;
      return <span className="text-mint">{sure ? "True, and they must call." : "That\u2019s the truth."}</span>;
    }
    if (!top) return `Put down ${ranks}. Or lie.`;
    return top.count > mine.elsewhere && !down ? "Your cards say no!" : "Do you believe it?";
  }
  // The same after a lie and after the truth: whoever sits next to me can read as well.
  if (top?.who === me) return "Look innocent.";
  if (view.seats[me].empty) return "No cards left. Enjoy the show.";
  return next === me ? "You\u2019re next." : `${name} is thinking.`;
}

/** Your cards, and which of them are what you have to say they are. */
function MyCards({ view, mine, picked, onTap }: { view: View; mine: Mine; picked: readonly Card[]; onTap?: (card: Card) => void }) {
  return (
    <Secret
      className="trap-own"
      covered={
        <span className="tb-hand">
          <span className="tb-row">
            {mine.hand.map((c) => (
              <span key={c} className="tb-slot">
                <CardBack />
              </span>
            ))}
          </span>
        </span>
      }
    >
      <div role="group" aria-label="Your hand" className="tb-hand">
        <div className="tb-row">
          {mine.hand.map((card) => {
            const up = picked.includes(card);
            const real = mine.real.includes(card);
            const name = `${cardName(card)}, ${real ? `counts as ${view.ranks}` : "a lie"}`;
            return (
              <button key={card} type="button" className="tb-slot" data-card={card} data-can={onTap ? "" : undefined} aria-pressed={up} aria-disabled={!onTap} aria-label={name} onClick={() => onTap?.(card)}>
                <CardFace decorative card={card} raised={up} ring={up ? "var(--color-gold)" : real ? "var(--color-mint)" : undefined} />
              </button>
            );
          })}
        </div>
      </div>
    </Secret>
  );
}

/** Out of cards: you, on your trapdoor, where your hand was. */
function Perched({ avatar, odds }: { avatar: number; odds: number }) {
  return (
    <div className="trap-perched">
      <span style={{ "--step": lastBoard(odds) } as CSSProperties}>
        <Character index={avatar} mood="happy" still />
      </span>
      <Trapdoor left={odds} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The middle                                                          */
/* ------------------------------------------------------------------ */

/** How untidily the cards of this round lie on each other. */
const MESS = [-14, 9, 24, -31, 4, -20, 37, -5];

/** The rank everybody says they are playing, then the last claim. Under it the cards, and how many of them there are said to be. */
function OnTheTable({ view, table }: Pick<Props, "view" | "table">) {
  const { top, plays, rank, ranks, claimed: said, possible } = view;
  const before = Math.min(MESS.length, said - (top?.count ?? 0));
  return (
    <div className="trap-table">
      {top ? (
        <p key={plays.length} className="trap-quote">
          <Avatar index={table.who(top.who).avatar} mood="sly" />
          <strong>{cap(top.claim)}!</strong>
        </p>
      ) : (
        <p key={view.round} className="trap-marquee">
          <CardFace card={`${rank}H`} decorative />
          <span>
            <small>We&apos;re collecting</small>
            <b>{cap(ranks)}</b>
          </span>
        </p>
      )}
      <dl className="trap-facts">
        <div>
          <dt>Round</dt>
          <dd>
            {view.round} of {view.rounds}
          </dd>
        </div>
        <div className="trap-heap" aria-hidden>
          {!top && <i />}
          {MESS.slice(0, before).map((turn) => (
            <CardBack key={turn} style={{ "--turn": `${turn}deg` } as CSSProperties} />
          ))}
          {top && (
            <span key={plays.length}>
              {Array.from({ length: top.count }, (_, i) => (
                <CardBack key={i} />
              ))}
            </span>
          )}
        </div>
        <div>
          <dt>{top ? "Claimed" : "In the pack"}</dt>
          <dd className={said > possible ? "text-coral" : undefined}>{top ? `${said} of ${possible}` : possible}</dd>
        </div>
      </dl>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Lie!                                                                */
/* ------------------------------------------------------------------ */

function TurnedOver({ view, table, me }: Props) {
  const { accused, lie, loser, cards, claim } = view.call!;
  const told = useBeat(table.step, table.calm ? 0 : turning(cards.length));
  const caught = me.id === accused;
  const verdict = lie ? (caught ? "Caught!" : "A lie!") : cards.length > 1 ? "All true!" : "True!";
  return (
    // Who called whom. How it went is the line after that one, and it stands below in big letters.
    <PocketTable table={table} news={view.news.slice(0, -1)} mine={false} rail={<Seats view={view} table={table} me={me} told={told} />}>
      <div className="trap-show" data-tone={told ? (lie ? "coral" : "mint") : undefined} role="status">
        <div className="trap-accused">
          <Character index={table.who(accused).avatar} mood={!told ? "deadpan" : lie ? "shock" : "win"} />
          <strong>{cap(claim)}!</strong>
        </div>
        <span className="trap-open">
          {cards.map(({ card, real }, i) => {
            const face = <CardFace card={card} ring={told ? (real ? "var(--color-mint)" : "var(--color-coral)") : undefined} />;
            return table.calm ? (
              <span key={card}>{face}</span>
            ) : (
              <span key={card} className="trap-flip" style={{ "--i": i } as CSSProperties}>
                {face}
                <CardBack />
              </span>
            );
          })}
        </span>
        <p key={String(told)} className={told ? "pk-moment-title" : "trap-wonder"}>
          {told ? verdict : "True or a lie?"}
        </p>
        <p className="pk-moment-sub">{!told ? "\u00a0" : loser === me.id ? "Trapdoor for you!" : `Trapdoor for ${table.who(loser).name}!`}</p>
      </div>
    </PocketTable>
  );
}

/* ------------------------------------------------------------------ */
/* The trapdoor                                                        */
/* ------------------------------------------------------------------ */

/** Where the boards complain, and when. Along with the shaking of the phone, see below. */
const CREAKS = [
  { "--x": "-9.5rem", "--y": "2rem", "--turn": "-8deg", "--when": "0.95s" },
  { "--x": "4.6rem", "--y": "0.6rem", "--turn": "7deg", "--when": "1.6s" },
];
/** What is left of their hand: how far from the hole it lands and at what angle. */
const LOOSE = [
  { "--x": "-9.6rem", "--y": "0.7rem", "--turn": "-24deg", "--i": 0 },
  { "--x": "9.4rem", "--y": "0.2rem", "--turn": "38deg", "--i": 1 },
];

/** The same picture on every phone at the same moment: one light, six boards or fewer, and whoever was wrong. */
function Pit({ view, table, me }: Props) {
  const { who, odds, outcome } = view.walk!;
  const { avatar } = table.who(who);
  const mine = who === me.id;
  const fell = outcome === "fell";
  const left = view.seats[who].odds;
  useEffect(() => {
    // The boards creak under one person only. Everybody feels the crash.
    if (!outcome && mine) rattle([0, 950, 30, 600, 60]);
    if (outcome === "fell") rattle(mine ? [60, 60, 260] : [0, 450, 90]);
  }, [outcome, mine]);
  return (
    <div className="pk">
      <div className="trap-pit" data-outcome={outcome ?? "wait"} data-calm={table.calm ? "" : undefined} data-testid={mine ? "on-the-trapdoor" : undefined}>
        <Curtain side="left" />
        <Curtain side="right" />
        <div className="trap-beam" aria-hidden />
        <div className="trap-under" aria-hidden />
        <div className="trap-shaft" aria-hidden>
          <span className="trap-eyes" />
        </div>
        <Trapdoor left={odds} going={outcome === "held"} open={fell} className="trap-doors" />
        <div className="trap-hero" style={{ "--step": lastBoard(outcome === "held" ? left : odds) } as CSSProperties}>
          {fell ? <Faller index={avatar} /> : <Character index={avatar} mood={outcome ? "happy" : "shock"} />}
          {outcome === "held" && <span className="trap-says">Phew!</span>}
        </div>
        {!outcome &&
          CREAKS.map((style, i) => (
            <span key={i} className="trap-creak" style={style as CSSProperties} aria-hidden>
              {i ? "creeeak" : "creak"}
            </span>
          ))}
        {fell && (
          <>
            <span className="trap-dust" aria-hidden />
            {LOOSE.map((style, i) => (
              <CardBack key={i} className="trap-loose" style={style as CSSProperties} />
            ))}
            {!table.calm && <span className="trap-says trap-below">I&apos;m okay!</span>}
          </>
        )}
        <Words key={outcome} view={view} name={mine ? null : table.who(who).name} />
      </div>
    </div>
  );
}

/** The chance, and then what it came to. `name` is null for the one who is standing on it. */
function Words({ view, name }: { view: View; name: string | null }) {
  const { odds, outcome, points: worth, who } = view.walk!;
  const { stakes, seats, round, rounds } = view;
  const left = seats[who].odds;
  if (!outcome) {
    return (
      <div className="trap-words" data-risk={odds < 3 ? "" : undefined} role="status">
        <p>{name ? `${name} steps on the trapdoor` : "You step on the trapdoor"}</p>
        <strong>
          1 <small>in</small> {odds}
        </strong>
        <p>
          {odds === 1 ? (
            "Only the rotten board is left"
          ) : (
            <>
              <b className="text-mint">{change(stakes.holds)}</b> if it holds, <b className="text-coral">{change(stakes.falls)}</b> if not
            </>
          )}
        </p>
      </div>
    );
  }
  const fell = outcome === "fell";
  const after = round >= rounds ? "That was the last round" : fell ? "Six new boards for next time" : left === 1 ? "Only the rotten board is left now" : `Next time it\u2019s 1 in ${left}`;
  return (
    <div className="trap-words" data-tone={fell ? "coral" : "mint"} role="status">
      <p>{!fell ? (name ? `It holds ${name}!` : "It holds!") : name ? `Down goes ${name}!` : "Down you go!"}</p>
      <strong>{change(worth!)}</strong>
      <p>{after}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The last round is over                                              */
/* ------------------------------------------------------------------ */

/** Who won, and what nobody noticed at the time. */
function Tally({ view, table, me }: Props) {
  const lies = (id: PlayerId) => view.seats[id].tally.gotAway ?? 0;
  const ids = table.seats.map((s) => s.id);
  const best = Math.max(...ids.map((id) => view.seats[id].score));
  const winners = ids.filter((id) => view.seats[id].score === best);
  const most = Math.max(...ids.map(lies));
  // "You" opens the sentence, wherever I sit.
  const liars = ids.filter((id) => lies(id) === most).sort((a, b) => Number(b === me.id) - Number(a === me.id));
  return (
    <div className="pk">
      {!table.calm && <Confetti />}
      <PocketScores
        table={table}
        me={me.id}
        title={winners.length === 1 && winners[0] === me.id ? "You win!" : winners.length < (ids.length > 6 ? 2 : 3) ? <Line text={`${winners.map((id) => (id === me.id ? "you" : `{${id}}`)).join(" and ").replace(/^y/, "Y")} ${winners.length > 1 ? "win" : "wins"}!`} table={table} /> : "It's a tie!"}
        columns={["Right", "Fell", "Lies"]}
        rows={ids.map((id) => ({ who: id, cells: [view.seats[id].tally.right, view.seats[id].tally.falls, lies(id)], total: view.seats[id].score, mark: winners.includes(id) ? "good" : undefined }))}
        foot={most > 1 && liars.length < 3 ? `${listNames(liars.map((id) => (id === me.id ? "You" : table.who(id).name)))} ${liars.length > 1 ? "each told" : "told"} ${most} lies that nobody caught.` : "Lies: only the ones nobody caught."}
      >
        {winners.length < 3 && (
          <div className="trap-winners">
            {winners.map((id) => (
              <Character key={id} index={table.who(id).avatar} mood="win" crowned />
            ))}
          </div>
        )}
      </PocketScores>
    </div>
  );
}
