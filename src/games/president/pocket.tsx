"use client";

/** President without a TV: everybody, the pile and my own cards on one phone. */

import type { ReactNode } from "react";
import { rankLabel, rankOf, type Card } from "@/cards/cards";
import { CardBack } from "@/components/cards/CardFace";
import { Line } from "@/games/_shared/news";
import { useWhy } from "@/games/_shared/Phone";
import { PocketMoment, PocketScores, PocketTable, Rail, Secret, useCover, type RailSeat } from "@/games/_shared/Pocket";
import type { PocketProps, SeatView, TableView } from "@/hub/contract";
import { Confetti, cx } from "@/hub/kit";
import { BroomSign, CrownSign, Enthroned, Sweeping, TitleTag } from "./art";
import { Ceremony } from "./Middle";
import { Figure, giveLabel, Traded, usePicks } from "./PhoneParts";
import { Ladder, Pile } from "./Pile";
import { RankHand, rankRows } from "./RankHand";
import type { Laid, Move, Title, View } from "./rules";
import { countWord } from "./sets";

type Props = PocketProps<View, Move>;

/* ------------------------------------------------------------------ */
/* Everybody                                                           */
/* ------------------------------------------------------------------ */

/** Crowns for the top two, brooms for the bottom two. Nobody needs a sign for a Citizen. */
function badgeFor(title: Title | null): ReactNode {
  switch (title) {
    case "President":
      return <CrownSign className="prsk-crown" />;
    case "Vice President":
      return <CrownSign fill="#e4dcff" className="prsk-crown prsk-small" />;
    case "Vice Sweeper":
      return <BroomSign className="prsk-small" />;
    case "Sweeper":
      return <BroomSign />;
    default:
      return undefined;
  }
}

/** What somebody put down last, as small as it gets: a little heap with the rank on top. */
function Tiles({ laid, top }: { laid: Laid; top: boolean }) {
  return (
    <span className="prsk-tiles" data-top={top ? "" : undefined} data-n={laid.cards.length} role="img" aria-label={`${laid.cards.length} of ${rankLabel(rankOf(laid.cards[0]))}`}>
      {laid.cards.map((c, i) => (
        <b key={c}>{i === laid.cards.length - 1 && rankLabel(rankOf(c))}</b>
      ))}
    </span>
  );
}

function about(view: View) {
  const changing = Object.values(view.players).some((p) => p.out);
  return (seat: SeatView): RailSeat => {
    const p = view.players[seat.id];
    const laid = view.pile.findLast((x) => x.seat === seat.id);
    // Last time's titles are history as soon as somebody is out.
    const title = p.out || !changing ? p.title : null;
    const badge = badgeFor(title);
    return {
      cards: p.cards,
      ...(badge ? { badge, badgeName: title! } : {}),
      mood: p.out ? (p.out === 1 ? "win" : "happy") : p.cards === 1 ? "sly" : undefined,
      active: seat.waiting || (view.turn ?? view.leads) === seat.id,
      says: p.passed ? "Pass" : undefined,
      front: !p.passed && laid ? <Tiles key={laid.cards.join()} laid={laid} top={laid === view.pile.at(-1)} /> : p.out ? <span className="prsk-out">out</span> : undefined,
    };
  };
}

/* ------------------------------------------------------------------ */
/* The middle                                                          */
/* ------------------------------------------------------------------ */

/** Seconds before the broom comes: into a sweep, into one by twos that have only just been played, and into somebody going out. */
const LOOK = 0.45;
const TWOS = 1.05;
const CHEER = 1.25;

function Middle({ view, table }: { view: View; table: TableView }) {
  const broom = view.phase === "sweep" ? (view.top?.needs ? LOOK : TWOS) : view.sweeping ? CHEER : null;
  const sweep = table.calm ? null : broom;
  return (
    <div className="prsk-middle">
      {view.pile.length ? (
        <Pile view={view} table={table} sweep={sweep} />
      ) : view.phase === "deal" ? (
        <span className="prsk-deal" aria-hidden>
          <CardBack />
          <CardBack />
          <CardBack />
        </span>
      ) : (
        <p className="prsk-fresh">One card, a pair, or three or four of a kind.</p>
      )}
      <Ladder view={view} sweep={sweep} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* My cards                                                            */
/* ------------------------------------------------------------------ */

/** More than this many go in two rows. With three players there are eighteen, and one more for the President while they swap. */
const PER_ROW = 9;
const perRow = (n: number): number => (n > 2 * PER_ROW ? PER_ROW + 1 : PER_ROW);

function MyHand({ cards, ...rest }: Omit<Parameters<typeof RankHand>[0], "perRow">) {
  if (!cards.length) return null;
  return (
    <div className="prsk-hand" data-n={cards.length > PER_ROW + 4 ? "l" : cards.length > PER_ROW ? "m" : undefined}>
      <Secret
        covered={
          <span className="tb-hand">
            {rankRows(cards, perRow(cards.length)).map((row) => (
              <span key={row[0]} className="tb-row">
                {row.map((c) => (
                  <span key={c} className="tb-slot">
                    <CardBack />
                  </span>
                ))}
              </span>
            ))}
          </span>
        }
      >
        <RankHand cards={cards} perRow={perRow(cards.length)} {...rest} />
      </Secret>
    </div>
  );
}

const nobody = <span className="btn btn-lg invisible" aria-hidden />;

/* ------------------------------------------------------------------ */
/* Playing                                                             */
/* ------------------------------------------------------------------ */

/** What is wanted, or who we are waiting for. `keep`: more than one card is up, and nobody says they all have to go. */
function ask({ view, table, me }: Props, down: boolean, keep: boolean): ReactNode {
  const mine = view.mine!;
  const turn = view.turn && `${table.who(view.turn).name}\u2019s turn.`;
  if (view.phase === "deal") return view.dealer === me.id ? "You are dealing." : `${table.who(view.dealer).name} is dealing.`;
  if (view.phase === "sweep" || view.phase === "out") {
    if (view.leads) return view.leads === me.id ? "You lead the next pile." : `${table.who(view.leads).name} leads next.`;
    // The news has said which title that makes.
    return view.moment && view.moment.id !== me.id ? `${table.who(view.moment.id).name} is out.` : <Line text={view.prompt} table={table} />;
  }
  if (view.turn === me.id) {
    if (mine.auto) return mine.auto === "lead" ? "Your last card plays itself." : down ? "You pass." : "You can\u2019t beat that. You pass.";
    if (!view.top) return keep && !down ? "Tap one to keep it back." : "You lead. Anything goes.";
    return `Play ${view.top.needs!}.`;
  }
  return turn;
}

function Playing(props: Props) {
  const { view, table, me, send, busy } = props;
  const mine = view.mine!;
  const [down, setDown] = useCover();
  const [picked, pick] = usePicks(table.step);
  const [why, tellWhy] = useWhy();
  const myTurn = mine.legal !== null && !mine.auto;
  const choice = mine.choices.find((c) => picked.length > 0 && c.cards.includes(picked[0]));
  const play = choice?.plays.find((p) => p.count === picked.length);
  const { out, title } = view.players[me.id];

  /** One tap brings the equals along: as many as the pile takes or, for a lead, all of them. After that each can be taken back. */
  const tap = (card: Card) => {
    tellWhy(null);
    const { cards, plays } = mine.choices.find((c) => c.cards.includes(card))!;
    if (choice?.cards !== cards) pick([card, ...cards.filter((c) => c !== card)].slice(0, plays.at(-1)!.count));
    else if (picked.includes(card)) pick(view.top ? [] : picked.filter((c) => c !== card));
    else pick(view.top ? [card, ...picked].slice(0, view.top.cards.length) : [...picked, card]);
  };

  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={me.waiting}
      rail={<Rail table={table} me={me.id} about={about(view)} front="talk" />}
      ask={out ? undefined : ask(props, down, picked.length > 1)}
      why={why}
      moment={<Gone {...props} />}
      hand={
        out ? (
          <div className="prsk-done">
            {/* While it is being shouted over the table, once is enough. */}
            {view.moment?.id !== me.id && (
              <>
                <Figure title={title!} avatar={me.avatar} />
                <p>
                  <TitleTag title={title!} />
                  <span>You are out. Lean back and watch.</span>
                </p>
              </>
            )}
          </div>
        ) : (
          <MyHand cards={mine.hand} legal={myTurn ? mine.legal : null} picked={picked} fresh={view.phase === "deal"} onTap={tap} onBlocked={(card) => tellWhy(mine.blocked[card] ?? "Not that one.")} />
        )
      }
      actions={
        out ? undefined : !myTurn ? (
          nobody
        ) : (
          <div className="prs-buttons" data-pass={mine.mayPass ? "" : undefined}>
            {mine.mayPass && (
              <button type="button" className="btn btn-lg" data-testid="pass" disabled={busy} onClick={() => void send({ type: "pass" })}>
                Pass
              </button>
            )}
            {down ? (
              <button type="button" className="btn btn-gold btn-lg" data-testid="look" onClick={() => setDown(false)}>
                Look at your cards
              </button>
            ) : (
              <button type="button" className="btn btn-gold btn-lg" data-testid="play" disabled={busy || !play} onClick={() => void send({ type: "play", cards: picked })}>
                {play?.label ?? "Pick a card"}
              </button>
            )}
          </div>
        )
      }
    >
      <Middle view={view} table={table} />
    </PocketTable>
  );
}

/** Somebody has got rid of their last card. Only the first one stops the table, and whoever it is stops for themselves. */
function Gone({ view, table, me }: Props) {
  if (!view.moment) return null;
  const { id, out, title } = view.moment;
  const { name, avatar } = table.who(id);
  if (out === 1) {
    return (
      <div className="pk-moment prsk-crowned" data-tone="gold" role="status">
        {!table.calm && <Confetti />}
        <Enthroned index={avatar} />
        <p className="pk-moment-title">{id === me.id ? "You are President!" : `President ${name}!`}</p>
        <p className="pk-moment-sub">{id === me.id ? "Everybody, bow!" : "The last one gets the broom!"}</p>
      </div>
    );
  }
  if (id !== me.id) return null;
  return <PocketMoment table={table} who={id} title="You are out!" sub={`That makes you ${title}.`} mood="win" />;
}

/* ------------------------------------------------------------------ */
/* Swapping                                                            */
/* ------------------------------------------------------------------ */

function Swapping(props: Props) {
  const { view, table, me, send, busy } = props;
  const mine = view.mine!;
  const { swap } = mine;
  const [down, setDown] = useCover();
  const [picked, pick] = usePicks(String(view.handNo));
  // All the cards change hands at the same time, but what I gave should be gone as soon as I gave it.
  const hand = swap && view.phase === "swap" ? mine.hand.filter((c) => !swap.gave.includes(c)) : mine.hand;
  const choosing = !!swap?.choosing;
  const missing = swap ? swap.count - picked.length : 0;
  const tap = (card: Card) => pick(picked.includes(card) ? picked.filter((c) => c !== card) : [...picked, card].slice(-swap!.count));
  const words = () => {
    if (choosing) return `Give any ${swap!.count === 1 ? "card" : countWord(swap!.count)} back.`;
    if (view.phase === "swapped") return view.leads === me.id ? "You lead." : `${table.who(view.leads!).name} leads.`;
    if (swap) return swap.gave.length && view.players[me.id].title?.includes("Sweeper") ? `Your best went to ${table.who(swap.with).name}.` : "The others are still swapping.";
    return "You keep all your cards.";
  };
  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={me.waiting}
      rail={<Rail table={table} me={me.id} about={about(view)} front="talk" />}
      ask={words()}
      hand={<MyHand cards={hand} legal={mine.legal} picked={choosing ? picked : []} marked={swap?.got} onTap={tap} />}
      actions={
        !choosing ? (
          nobody
        ) : down ? (
          <button type="button" className="btn btn-gold btn-lg" data-testid="look" onClick={() => setDown(false)}>
            Look at your cards
          </button>
        ) : (
          <button type="button" className="btn btn-gold btn-lg" data-testid="give" disabled={busy || missing > 0} onClick={() => void send({ type: "give", cards: picked })}>
            {missing ? `Pick ${countWord(missing)} ${picked.length ? "more" : missing === 1 ? "card" : "cards"}` : giveLabel(picked)}
          </button>
        )
      }
    >
      <div className={cx("prsk-swap", !swap && "prsk-watch")}>
        {swap && !down ? <Traded swap={swap} picked={picked} table={table} /> : <Ceremony view={view} table={table} />}
      </div>
    </PocketTable>
  );
}

/* ------------------------------------------------------------------ */
/* Between hands                                                       */
/* ------------------------------------------------------------------ */

const best = (n: number): string => (n === 1 ? "best card" : `${countWord(n)} best cards`);

function Scores({ view, table, me }: Props) {
  const { rows, next } = view.summary!;
  const ranking = view.sheet.at(-1)!.ranking;
  const [first, last] = [ranking[0], ranking.at(-1)!];
  const name = (id: string) => (id === me.id ? "You" : table.who(id).name);
  const mine = next?.find((x) => x.from === me.id || x.to === me.id) ?? next?.[0];
  return (
    <PocketScores
      table={table}
      me={me.id}
      title={
        <>
          <span className="prsk-said">{first === me.id ? "You are" : `${table.who(first).name} is`} President.</span>
          <span className="prsk-said">{last === me.id ? "You get" : `${table.who(last).name} gets`} the broom.</span>
        </>
      }
      columns={["Title"]}
      rows={rows.map((r) => ({
        who: r.id,
        cells: [<TitleTag key="title" title={r.title} />],
        change: r.points,
        total: r.total,
        mark: r.title === "President" ? "good" : r.title === "Sweeper" ? "bad" : undefined,
      }))}
      foot={!mine ? "That was the last hand." : `${mine.from === me.id ? "You owe" : `${name(mine.from)} owes`} ${mine.to === me.id ? "you" : name(mine.to)} ${mine.from === me.id ? "your" : "their"} ${best(mine.count)}.`}
    >
      <div className="prsk-court" aria-hidden>
        <Enthroned index={table.who(first).avatar} />
        <Sweeping index={table.who(last).avatar} mood="sad" />
      </div>
    </PocketScores>
  );
}

export function Pocket(props: Props) {
  const { view, table } = props;
  if (view.summary) return <PocketTable table={table} news={view.news} mine={false} sheet={<Scores {...props} />} />;
  return <div className="prsk" data-long={view.mine!.hand.length > PER_ROW ? "" : undefined}>{view.swaps.length ? <Swapping key={view.handNo} {...props} /> : <Playing {...props} />}</div>;
}
