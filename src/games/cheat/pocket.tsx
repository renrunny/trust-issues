"use client";

/**
 * Cheat without a TV. In front of everybody lies the rank they have to say
 * next, in the middle the pile with the claim over it, and below that your
 * cards and what you make of it. When somebody calls, the cards are turned over
 * on every phone at the same moment.
 */

import { useState, type CSSProperties, type ReactNode } from "react";
import { rankLabel, rankOf, type Card, type Rank } from "@/cards/cards";
import { Line, plain } from "@/games/_shared/news";
import { cap, some, type News } from "@/games/_shared/play";
import { useWhy } from "@/games/_shared/Phone";
import { PocketScores, PocketTable, Rail, Secret, useCover, type RailSeat } from "@/games/_shared/Pocket";
import type { PlayerId, PocketProps, SeatView, TableView } from "@/hub/contract";
import { Avatar, CardBack, CardFace, Character, Confetti, type Mood } from "@/hub/kit";
import { CheatHand, FAN, type CheatHandProps } from "./hand";
import { useAnswer } from "./phone";
import { BackArt, Pile } from "./pile";
import { moodOf } from "./room";
import type { Move, View } from "./rules";
import { allTurned, claimed, inWords, spoken, turnsAt, useBeat } from "./words";

type Props = PocketProps<View, Move>;
type Mine = NonNullable<View["me"]>;
type Seated = Props & { mine: Mine };

/** How long the winner has the screen to themselves before the scores come up, once the last cards have been seen. In seconds. */
const CHEER = 3;

export function Pocket(props: Props) {
  const { view } = props;
  const mine = view.me;
  if (!mine) return null;
  const seated = { ...props, mine };
  if (view.summary) return <HandOver key={view.hand} {...seated} />;
  if (view.reveal) return <TurnedOver {...seated} />;
  // A new turn starts with nothing picked and nothing said.
  const key = `${view.hand}:${view.turn}`;
  if (view.claim) return mine.canAnswer ? <Judge key={key} {...seated} /> : <LookInnocent {...seated} />;
  return mine.canPlay ? <MyTurn key={key} {...seated} /> : <Waiting {...seated} />;
}

/* ------------------------------------------------------------------ */
/* Everybody                                                           */
/* ------------------------------------------------------------------ */

/** What the table remembers about somebody. The call that is being settled only counts once the cards have been seen. */
function reputation(view: View, id: PlayerId, told: boolean): Pick<RailSeat, "sub" | "mark"> {
  const pending = view.reveal?.who === id && !told;
  const { doubted, caught } = view.seats[id];
  const lies = caught - (pending && !view.reveal!.honest ? 1 : 0);
  if (lies) return { sub: lies === 1 ? "1 lie" : `${lies} lies`, mark: "bad" };
  if (doubted - (pending ? 1 : 0)) return { sub: "0 lies", mark: "good" };
  // The line keeps its place, or everything below it would jump.
  return { sub: "\u00a0" };
}

/** What lies in front of somebody: the rank they have to say next. While the cards are being turned over, what they shouted and what they have to take. */
function inFront(view: View, id: PlayerId, told: boolean): ReactNode {
  const { reveal, seats, current } = view;
  if (reveal && told) {
    const takes = reveal.shares.find((x) => x.who === id);
    if (takes) return <b className="cht-tag">+{takes.cards}</b>;
  }
  if (reveal?.callers.includes(id)) return <b className="cht-tag" data-word>Cheat!</b>;
  const { says } = seats[id];
  return says ? <Rung rank={says} now={id === current} /> : undefined;
}

/** A very small card with only a rank on it. */
const Rung = ({ rank, now }: { rank: Rank; now?: boolean }) => (
  <i className="cht-rung" data-now={now ? "" : undefined}>
    {rankLabel(rank)}
  </i>
);

function Seats({ view, table, me, told = true }: Pick<Props, "view" | "table" | "me"> & { told?: boolean }) {
  const about = (s: SeatView): RailSeat => ({
    ...reputation(view, s.id, told),
    cards: view.seats[s.id].cards,
    mood: s.gone ? "asleep" : moodOf(s.id, view, told),
    badge: view.seats[s.id].answered ? "\u2713" : undefined,
    badgeName: "Has answered",
    front: inFront(view, s.id, told),
  });
  return <Rail table={table} me={me.id} about={about} front="talk" />;
}

/**
 * The commentary, without saying anything twice. While a claim is on the table
 * it stands there in big letters, so the line above it still tells how the last
 * one went: if nobody called, that is the news.
 */
function newsOf(view: View): News[] {
  const { reveal } = view;
  if (reveal) {
    // Their names are in the rail, each with a "Cheat!" in front of them.
    const { length } = reveal.callers;
    return length < 3 || length === Object.keys(view.seats).length - 1 ? view.news : [...view.news.slice(0, -1), { ...view.news.at(-1)!, text: `${cap(inWords(length))} people don't believe {${reveal.who}}.` }];
  }
  const before = view.claim ? view.news.slice(0, -1) : view.news;
  const last = before.at(-1);
  if (!last) return view.news;
  const said = view.said.at(view.claim ? -2 : -1);
  return last.sound === "card" && said ? [...before, { n: last.n + 0.5, text: `{${said.who}} said ${said.words}. Nobody doubted it.` }] : before;
}

/* ------------------------------------------------------------------ */
/* The middle                                                          */
/* ------------------------------------------------------------------ */

/** The pile, as untidy as it is on the TV. What was just put down lies in front of it, to be counted. */
function Heap({ view }: { view: View }) {
  return (
    <div className="cht-heap">
      <BackArt />
      {view.pile ? (
        <>
          <span className="cht-heap-cards">
            <Pile size={view.pile} fresh={view.claim?.count} front={3.4} />
          </span>
          <b>{view.pile}</b>
        </>
      ) : (
        <span className="cht-heap-none" />
      )}
    </div>
  );
}

/** One row of cards leaves more of the phone for the table. */
const roomy = (cards: readonly Card[]) => (cards.length > 8 ? undefined : "");

/** Between two claims: the pile, and what I will have to say after this. */
function Between({ view, mine }: Pick<Seated, "view" | "mine">) {
  const coming = mine.coming.slice(mine.canPlay ? 0 : 1).slice(0, 3);
  return (
    <div className="cht-row cht-between" data-bare={view.pile ? undefined : ""} data-room={roomy(mine.cards)}>
      <Heap view={view} />
      {view.countdown ? (
        <p className="cht-last-rounds">
          {view.countdown.words}
          <small>Then the fewest cards wins.</small>
        </p>
      ) : view.turn === 1 ? (
        <p>
          Put cards face down. Say what they are.
          <small>The truth is optional.</small>
        </p>
      ) : (
        coming.length > 0 && (
          <p>
            <small>{mine.canPlay ? "After this you say" : "Then you say"}</small>
            <span className="cht-after">
              {coming.map((r) => (
                <Rung key={r} rank={r} />
              ))}
            </span>
          </p>
        )
      )}
    </div>
  );
}

/** The claim, in letters that can be read from the next bar stool, and the cards it is about. */
function Claim({ view, table, me, mine: { cards } }: Pick<Seated, "view" | "table" | "me" | "mine">) {
  const { who, words } = view.claim!;
  const { cards: left } = view.seats[who];
  const mine = who === me.id;
  const { name } = table.who(who);
  return (
    <div className="cht-row cht-said-it" data-room={roomy(cards)}>
      <Quote table={table} who={who} mood={mine ? "deadpan" : "sly"}>
        {spoken(words)}
      </Quote>
      <Heap view={view} />
      {left === 0 ? (
        <p className="text-coral">If nobody calls, {mine ? "you win!" : `${name} wins!`}</p>
      ) : (
        <p>
          Whoever is wrong takes {view.pile === 1 ? "that card" : view.pile === 2 ? "both cards" : `all ${view.pile} cards`}.
          {left < 3 && <small className="text-coral!">{mine ? `You have ${some(left, "card")} left.` : `${name} has ${some(left, "card")} left.`}</small>}
        </p>
      )}
    </div>
  );
}

function Quote({ table, who, mood, children }: { table: TableView; who: PlayerId; mood: Mood; children: ReactNode }) {
  return (
    <p className="cht-quoted">
      <Avatar index={table.who(who).avatar} mood={mood} />
      <strong>{children}</strong>
    </p>
  );
}

/* ------------------------------------------------------------------ */
/* My cards                                                            */
/* ------------------------------------------------------------------ */

/** A hand that turns face down. How many of each rank there are must not show from the back either. */
function MyCards(props: CheatHandProps) {
  const n = props.cards.length;
  if (!n) return null;
  const columns = n > FAN;
  const rows = n > 8 ? [Math.ceil(n / 2), Math.floor(n / 2)] : [n];
  const backs = (count: number) => Array.from({ length: count }, (_, i) => <CardBack key={i} />);
  return (
    <Secret
      className="cht-mine"
      covered={
        columns ? (
          <span className="cht-columns" data-tight="">
            {rows.map((count, r) => (
              <span key={r} className="cht-backs" style={{ "--n": count } as CSSProperties}>
                {backs(count)}
              </span>
            ))}
          </span>
        ) : (
          <span className="tb-hand">
            {rows.map((count, r) => (
              <span key={r} className="tb-row">
                {backs(count).map((back, i) => (
                  <span key={i} className="tb-slot">
                    {back}
                  </span>
                ))}
              </span>
            ))}
          </span>
        )
      }
    >
      <CheatHand {...props} tight />
    </Secret>
  );
}

/* ------------------------------------------------------------------ */
/* Turns                                                               */
/* ------------------------------------------------------------------ */

/** The button that says it. Everybody else has one too, out of sight, so that the hand never moves. */
function SayIt({ hidden, disabled, onClick, children }: { hidden?: boolean; disabled?: boolean; onClick?: () => void; children: ReactNode }) {
  return (
    <button type="button" className="btn btn-gold btn-lg cht-button" data-testid="say" style={hidden ? { visibility: "hidden" } : undefined} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}

function MyTurn(props: Seated) {
  const { view, table, me, mine, send, busy } = props;
  const [picks, setPicks] = useState<string[]>([]);
  const picked = picks.filter((c) => mine.cards.includes(c));
  const [why, tellWhy] = useWhy();
  const [down] = useCover();
  const lies = picked.filter((c) => !mine.matching.includes(c)).length;
  return (
    <PocketTable
      table={table}
      news={newsOf(view)}
      mine={me.waiting}
      rail={<Seats view={view} table={table} me={me} />}
      ask={
        !picked.length || down ? (
          `You have to say ${view.rankNames}`
        ) : !lies ? (
          <span className="text-mint">That is the truth.</span>
        ) : (
          <span className="text-coral">{lies === picked.length ? "A lie." : "Partly a lie."} Keep a straight face.</span>
        )
      }
      why={why}
      hand={<MyCards cards={mine.cards} marked={mine.matching} picked={picked} fresh={mine.fresh} most={view.most} onPick={setPicks} onLimit={() => tellWhy(mine.limit)} />}
      actions={
        <SayIt disabled={busy || !picked.length} onClick={() => void send({ type: "play", cards: picked })}>
          {picked.length ? `Say: ${claimed(picked.length, view)}` : `Pick one to ${view.most === 4 ? "four" : "eight"} cards`}
        </SayIt>
      }
    >
      <Between view={view} mine={mine} />
    </PocketTable>
  );
}

function Waiting({ view, table, me, mine }: Seated) {
  const { next, current } = view;
  return (
    <PocketTable
      table={table}
      news={newsOf(view)}
      mine={false}
      rail={<Seats view={view} table={table} me={me} />}
      ask={next?.who === me.id ? `You're next, with ${next.name}.` : `${table.who(current).name} must say ${view.rankNames}.`}
      hand={<MyCards cards={mine.cards} fresh={mine.fresh} />}
      actions={<SayIt hidden>Say</SayIt>}
    >
      <Between view={view} mine={mine} />
    </PocketTable>
  );
}

/** Somebody else's cards are down: do I believe them? */
function Judge({ view, table, me, mine, send }: Seated) {
  const [answer, say] = useAnswer(mine.answer, send);
  const [down] = useCover();
  // A neighbour can see which button is lit, so that goes face down as well.
  const said = down ? null : answer;
  const { who, count } = view.claim!;
  // There are only so many of a rank. Whoever can count knows more.
  const sure = count > view.most - mine.known;
  const question = view.seats[who].cards ? "Do you believe it?" : `Their last ${count === 1 ? "card" : "cards"}! A lie?`;
  return (
    <PocketTable
      table={table}
      news={newsOf(view)}
      mine={me.waiting}
      rail={<Seats view={view} table={table} me={me} />}
      ask={answer ? "Sure? You can still switch." : sure && !down ? "Your cards say no!" : question}
      hand={<MyCards cards={mine.cards} marked={mine.matching} fresh={mine.fresh} />}
      actions={
        <>
          <button type="button" className="btn btn-lg cht-button cht-answer" data-testid="believe" aria-pressed={said === "believe"} data-other={said === "cheat" ? "" : undefined} onClick={() => say("believe")}>
            I believe it
          </button>
          <button type="button" className="btn btn-coral btn-lg cht-button cht-answer" data-testid="cheat" aria-pressed={said === "cheat"} data-other={said === "believe" ? "" : undefined} onClick={() => say("cheat")}>
            Cheat!
          </button>
        </>
      }
    >
      <Claim view={view} table={table} me={me} mine={mine} />
    </PocketTable>
  );
}

/** My own cards are down, and everybody is looking at me. Whether I lied I know best, and whoever sits next to me can read as well. */
function LookInnocent({ view, table, me, mine }: Seated) {
  return (
    <PocketTable
      table={table}
      news={newsOf(view)}
      mine={false}
      rail={<Seats view={view} table={table} me={me} />}
      ask="Look innocent."
      hand={<MyCards cards={mine.cards} />}
      actions={<SayIt hidden>Say</SayIt>}
    >
      <Claim view={view} table={table} me={me} mine={mine} />
    </PocketTable>
  );
}

/* ------------------------------------------------------------------ */
/* The cards are turned over                                           */
/* ------------------------------------------------------------------ */

/** Cards turning over one by one: mint for what they were said to be, coral for the others. */
function Turning({ cards, wrong, told, calm }: { cards: readonly Card[]; wrong: readonly Card[]; told: boolean; calm: boolean }) {
  return (
    <span className="cht-cards cht-show-cards" data-many={cards.length > 4 ? "" : undefined} style={{ "--n": cards.length } as CSSProperties}>
      {cards.map((card, i) => (
        <span key={card} className="cht-flip" style={{ "--turn": `${calm ? 0 : turnsAt(i, cards.length)}s` } as CSSProperties}>
          <CardFace card={card} ring={told ? (wrong.includes(card) ? "var(--color-coral)" : "var(--color-mint)") : undefined} />
          <CardBack />
        </span>
      ))}
    </span>
  );
}

/** Who said what, the cards, and the verdict on them. The whole phone below the news: nobody has anything to do for a moment. */
function Show({ table, who, mood, quote, tone, verdict, sub, children, crowned }: {
  table: TableView;
  who: PlayerId;
  mood: Mood;
  quote: string;
  tone?: "gold" | "mint" | "coral";
  /** Undefined for as long as nobody can know. */
  verdict?: string;
  sub?: ReactNode;
  children?: ReactNode;
  crowned?: boolean;
}) {
  return (
    <div className="cht-show" data-tone={tone} role="status">
      <div className="cht-liar">
        <Character index={table.who(who).avatar} mood={mood} crowned={crowned} />
        <strong>{quote}</strong>
      </div>
      {children}
      <p key={verdict} className={verdict ? "pk-moment-title" : "cht-wonder"}>
        {verdict ?? "True or a lie?"}
      </p>
      <p className="pk-moment-sub">{sub ?? "\u00a0"}</p>
    </div>
  );
}

/** Who gets the pile. */
function takes({ shares, pile }: NonNullable<View["reveal"]>, me: PlayerId): string {
  const all = pile === 1 ? "it" : pile === 2 ? "both cards" : `all ${pile} cards`;
  const mine = shares.find((x) => x.who === me);
  if (mine) return `You take ${shares.length === 1 ? all : `${mine.cards} of the ${pile} cards`}.`;
  if (shares.length === 1) return `{${shares[0].who}} takes ${all}.`;
  // Who they are, and how many each of them gets, is in front of them in the rail.
  return `${cap(inWords(shares.length))} people share the ${pile} cards.`;
}

function TurnedOver({ view, table, me, mine }: Seated) {
  const { cards, wrong, honest, who, callers } = view.reveal!;
  const told = useBeat(table.step, table.calm ? 0 : allTurned(cards.length));
  const called = callers.includes(me.id);
  const verdict = honest ? (called ? "It was true" : me.id === who ? "Honest!" : "It was true") : me.id === who ? "Caught!" : "A lie!";
  return (
    <PocketTable table={table} news={newsOf(view)} mine={false} rail={<Seats view={view} table={table} me={me} told={told} />}>
      <Show
        table={table}
        who={who}
        mood={!told ? "deadpan" : honest ? "win" : "shock"}
        quote={spoken(view.claim!.words)}
        tone={told ? (honest ? "mint" : "coral") : undefined}
        verdict={told ? verdict : undefined}
        sub={told ? <Line text={takes(view.reveal!, me.id)} table={table} /> : me.id === who ? "Your cards are being turned over." : undefined}
      >
        <Turning cards={cards} wrong={wrong} told={told} calm={table.calm} />
      </Show>
      {/* For whoever can't see the cards turn. */}
      {told && <p className="sr-only">{plain(mine.ask, table)}</p>}
    </PocketTable>
  );
}

/* ------------------------------------------------------------------ */
/* The hand is over                                                    */
/* ------------------------------------------------------------------ */

/**
 * First the winner, with their last cards: if nobody called those, they are
 * only turned over now, and by this time it can't be helped any more. Then the
 * scores.
 */
function HandOver(props: Seated) {
  const { view, table } = props;
  const { last } = view.summary!;
  const turning = last && !last.called ? last.cards : null;
  const wait = turning && !table.calm ? allTurned(turning.length) : 0;
  const told = useBeat(table.step, wait);
  const cheered = useBeat(`${table.step}:cheer`, wait + CHEER);
  return <PocketTable table={table} news={view.news} mine={false} sheet={cheered ? <Scores {...props} /> : <Winner {...props} told={told} />} />;
}

function Winner({ view, table, me, told }: Seated & { told: boolean }) {
  const { winners, last } = view.summary!;
  const [who] = winners;
  const alone = winners.length === 1;
  const wins = alone ? (who === me.id ? "You win!" : `${table.who(who).name} wins!`) : winners.includes(me.id) ? "You share the win!" : "A tie!";
  const wrong = last?.cards.filter((c) => rankOf(c) !== view.rank) ?? [];
  const turned = !!last && !last.called;
  return (
    <div className="cht-finale">
      {told && !table.calm && <Confetti />}
      {turned ? (
        <Show
          table={table}
          who={who}
          mood="win"
          crowned
          quote={spoken(last.claim)}
          tone={told ? "gold" : undefined}
          verdict={told ? wins : undefined}
          sub={told ? (wrong.length ? "That was a lie, and nobody called it." : "It was even true.") : who === me.id ? "No cards left!" : `${table.who(who).name} has no cards left!`}
        >
          <Turning cards={last.cards} wrong={wrong} told={told} calm={table.calm} />
        </Show>
      ) : (
        <Show table={table} who={who} mood="win" crowned quote={last ? "No cards left!" : `${cap(some(view.seats[who].cards, "card"))} left!`} tone="gold" verdict={wins} sub={last ? "The last call came to nothing." : alone ? "Nobody has fewer cards." : <Line text={`${winners.map((id) => `{${id}}`).join(" and ")} have the fewest.`} table={table} />} />
      )}
    </div>
  );
}

function Scores({ view, table, me }: Seated) {
  const s = view.summary!;
  const match = view.hands > 1;
  const { length } = s.winners;
  const who = length === 1 ? (s.winners[0] === me.id ? "You win" : `{${s.winners[0]}} wins`) : `${cap(inWords(length))} people share`;
  return (
    <div className={match ? "contents cht-scores" : "contents cht-scores cht-left"}>
      <PocketScores
        table={table}
        me={me.id}
        title={<Line text={match ? `${who} hand ${view.hand} of ${view.hands}.` : length === 1 ? `${who}!` : `${who} the win.`} table={table} />}
        sub={match ? "A point for every player you beat." : undefined}
        columns={match ? ["Cards left", "Lies caught"] : ["Lies caught", "Good calls"]}
        rows={s.rows.map((r) => ({
          who: r.id,
          cells: [...(match ? [r.cards] : []), r.lies ? `${r.caught} of ${r.lies}` : "\u2013", ...(match ? [] : [r.calls ? `${r.right} of ${r.calls}` : "\u2013"])],
          change: match ? r.gained : undefined,
          total: match ? r.points : r.cards,
          mark: s.winners.includes(r.id) ? "good" : undefined,
        }))}
        best={match ? "high" : "low"}
        foot={s.liar ? <Line text={s.liar} table={table} /> : s.rows.some((r) => r.lies) ? "Every single lie was caught." : "And nobody told a single lie."}
      />
    </div>
  );
}
