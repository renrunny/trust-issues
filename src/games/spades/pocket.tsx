"use client";

/**
 * Spades on phones alone (see _shared/Pocket.tsx). The rail is the table; the
 * middle is the score board: what each side wants, has, and carries in bags.
 */

import { useState } from "react";
import { cardName, SUIT_NAMES, suitOf, type Card } from "@/cards/cards";
import { plain } from "@/games/_shared/news";
import { NumberPicker, useWhy } from "@/games/_shared/Phone";
import { cap, type News } from "@/games/_shared/play";
import { LastTrick, PocketHand, PocketMoment, PocketScores, PocketTable, Rail, useCover, type RailSeat } from "@/games/_shared/Pocket";
import type { PlayerId, PocketProps, SeatView, TableView } from "@/hub/contract";
import { Character, cx, listNames, signed } from "@/hub/kit";
import type { Mine, Move, Side, View } from "./rules";
import { verdict } from "./ScorePad";
import { Bag, Emblem, inSide, leftOver, SIDE_COLOURS, stillOpen, Tally, twoParts } from "./sides";
import "./spades.css";

type Props = PocketProps<View, Move> & { mine: Mine };

const minus = (n: number): string => `${n}`.replace("-", "\u2212");
/** Not a card has been played yet. */
const isBidding = (view: View): boolean => view.phase === "deal" || view.phase === "bid" || view.phase === "ready";

/* ------------------------------------------------------------------ */
/* The table                                                           */
/* ------------------------------------------------------------------ */

function about(view: View, mine: Mine) {
  const bidding = isBidding(view);
  return (person: SeatView): RailSeat => {
    const seat = view.seats[person.index];
    const base: RailSeat = { tone: SIDE_COLOURS[seat.side], badge: seat.dealer ? "D" : undefined, badgeName: "Dealer", active: seat.turn };
    // Nobody has a trick yet, so there is room to say who belongs to whom.
    if (bidding) return { ...base, sub: seat.id === mine.partner ? "partner" : "\u00a0", mark: seat.id === mine.partner ? "good" : undefined, says: seat.bid === null ? undefined : seat.bid || <span className="sp-nil">Nil!</span>, mood: seat.bid === 0 ? "sly" : undefined };
    if (seat.nil) {
      const gone = seat.nil === "broken";
      return { ...base, sub: gone ? `nil, ${seat.won}` : "nil", mark: gone ? "bad" : "good", mood: gone ? "sad" : seat.nil === "made" ? "win" : seat.turn ? undefined : "sly" };
    }
    return { ...base, sub: `${seat.won} of ${seat.bid}`, mood: view.phase === "trick" && view.winning?.seat === seat.id ? "win" : undefined };
  };
}

/** A side in its colour: its points and bags, and what it has of what it said. */
function SideBoard({ view, side, label, table }: { view: View; side: Side; label: string; table: TableView }) {
  const line = view.sides[side];
  const bags = line.bags + line.extra;
  const names = listNames(line.players.map((id) => table.who(id).name));
  return (
    <section className="sp-pk-side" style={inSide(side)} aria-label={names}>
      <p className="sp-pk-score">
        <span>
          {label} <b key={line.score}>{minus(line.score)}</b>
        </span>
        {bags > 0 && (
          <small data-full={bags >= 8 ? "" : undefined} role="img" aria-label={`${bags} ${bags === 1 ? "bag" : "bags"}`}>
            <Bag />
            {bags}
          </small>
        )}
      </p>
      {line.bid !== null && (
        <>
          <p className="sp-pk-got" key={line.state} data-state={line.state}>
            {line.state === "bidding" ? `${line.bid || "nil"} so far` : line.state === "nil" ? "both nil" : isBidding(view) ? `want ${line.bid}` : `${line.won} of ${line.bid}`}
            {!isBidding(view) && line.state !== "nil" && <small>tricks</small>}
          </p>
          {!isBidding(view) && line.bid <= 13 && <Tally side={line} open={stillOpen(view)} />}
        </>
      )}
    </section>
  );
}

function Middle({ view, mine, table, line, plain: bare }: { view: View; mine: Mine; table: TableView; /** Under it all. */ line?: string | null; /** Only the points: the numbers to bid from need the room. */ plain?: boolean }) {
  const them: Side = mine.side === 0 ? 1 : 0;
  const open = view.broken || view.phase === "last";
  return (
    <>
      <div className="sp-pk-middle" data-bare={bare ? "" : undefined}>
        <SideBoard view={view} side={mine.side} label="Us" table={table} />
        {bare ? (
          <p className="sp-pk-line">{line}</p>
        ) : isBidding(view) ? (
          <p className="sp-pk-hand">
            Hand <b>{view.hand}</b>
          </p>
        ) : (
          <p className="sp-pk-lock">
            <Emblem open={open} />
            {open ? "open" : "locked"}
          </p>
        )}
        <SideBoard view={view} side={them} label="Them" table={table} />
      </div>
      {!bare && line && <p className="sp-pk-line">{line}</p>}
    </>
  );
}

/**
 * For whoever looks up after half a minute. Of the tricks that have been swept
 * up only who took them is left: the last one is drawn under it, card by card.
 */
function inShort(view: View): News[] {
  const isCard = (text: string) => /^\{[^}]+\} (plays|leads|throws|trumps) /.test(text) && !text.endsWith("open now.");
  let onTable = view.phase === "trick" ? 0 : view.trick.length;
  return [...view.news].reverse().filter((x, i) => !isCard(x.text) || onTable-- > 0 || i === 0).reverse();
}

/** Where the last card was, so that the table doesn't drop when it is gone. The second child is what the hand has too: the button that hides it. */
const NoCards = () => (
  <div className="pk-secret" aria-hidden>
    <div className="tb-hand">
      <div className="tb-row">
        <span className="tb-slot" />
      </div>
    </div>
    <i hidden />
  </div>
);

/** The newest line in one sentence where the middle of the table says the rest: how the bids compare, that a nil is gone. */
function headlines(view: View): News[] {
  const news = inShort(view);
  const last = news.at(-1);
  const nil = view.phase === "trick" && view.highlight?.kind.startsWith("nil");
  if (!last || !(view.phase === "ready" || nil)) return news;
  return [...news.slice(0, -1), { ...last, text: twoParts(last.text)[0] }];
}

/** Who everybody is waiting for. Whoever is next along gets a warning, because they may be talking. */
function waitingLine(view: View, mine: Mine, table: TableView, me: PlayerId): string {
  const line = plain(mine.say, table);
  if (!view.turn || view.turn === me || view.trick.some((p) => p.seat === me)) return line;
  const at = view.seats.findIndex((s) => s.id === view.turn);
  // On one line also with a long name, or everything above it would move.
  return view.seats[(at + 1) % view.seats.length].id === me ? `${line.replace("is bidding", "bids")}. Then you.` : line;
}

/** What is worth stopping the table for: a nil that is said, broken or kept, and a bid that can't be made any more. */
function Big({ view, table, me }: Pick<Props, "view" | "table" | "me">) {
  const seats = view.phase === "ready" ? view.seats.filter((s) => s.bid === 0) : [];
  const names = (ids: readonly string[]) => listNames(ids.map((id) => (id === me.id ? "you" : table.who(id).name)));
  const start = (text: string) => text[0].toUpperCase() + text.slice(1);
  if (seats.length) {
    const ids = seats.map((s) => s.id);
    return <PocketMoment table={table} who={ids[0]} mood="sly" title={ids.length > 1 ? "Two nils!" : "Nil!"} sub={`${start(names(ids))} ${ids.length > 1 || ids[0] === me.id ? "promise" : "promises"} not to win a single trick.`} />;
  }
  if (view.phase !== "trick" || !view.highlight) return null;
  const { kind, who, side } = view.highlight;
  // What is bad for one side is good for the other.
  const ours = side === view.seats.find((s) => s.id === me.id)!.side;
  if (kind === "nilBroken") return <PocketMoment table={table} who={who} mood="shock" tone={ours ? "coral" : "gold"} title="So much for nil!" sub={`${start(names([who]))} took a trick: minus 100.`} />;
  if (kind === "bidLost") {
    const pair = view.sides[side].players;
    return <PocketMoment table={table} who={ours ? me.id : pair[0]} mood="shock" tone={ours ? "coral" : "gold"} title={ours ? "You\u2019re set!" : "They\u2019re set!"} sub={`${start(names([...pair].sort((a) => (a === me.id ? -1 : 0))))} can\u2019t make ${ours ? "your" : "their"} ${view.sides[side].bid} any more.`} />;
  }
  if (kind !== "nilMade") return null;
  const kept = view.seats.filter((s) => s.nil === "made").map((s) => s.id);
  return <PocketMoment table={table} who={kept[0]} mood="win" tone={ours || kept.length > 1 ? "mint" : "coral"} confetti={ours || kept.length > 1} title="Not one trick!" sub={`${start(names(kept))} kept the nil: 100 points${kept.length > 1 ? " each" : ""}.`} />;
}

/* ------------------------------------------------------------------ */
/* Saying a number                                                     */
/* ------------------------------------------------------------------ */

const NUMBERS = Array.from({ length: 14 }, (_, n) => n);

function Bidding({ view, table, me, mine, send, busy }: Props) {
  const [n, setN] = useState<number | null>(null);
  const [covered] = useCover();
  const turn = mine.bids.length > 0;
  const partner = view.seats.find((s) => s.id === mine.partner)!;
  const both = (n ?? 0) + (partner.bid ?? 0);
  // The guess is about the cards, so it hides with them.
  const guess = mine.guess === null || covered ? null : `${turn ? "Good" : "Your hand looks good"} for about ${mine.guess} ${mine.guess === 1 ? "trick" : "tricks"}`;
  const line = view.phase === "ready" ? leftOver(view.sides[0].bid! + view.sides[1].bid!) : !turn || n === null ? guess : n === 0 ? "None: +100. Any: \u2212100." : both > 13 ? "There are only 13 tricks" : guess;
  return (
    <PocketTable
      table={table}
      news={headlines(view)}
      mine={me.waiting}
      rail={<Rail table={table} me={me.id} about={about(view, mine)} front="talk" />}
      ask={turn ? "Your bid. How many tricks?" : waitingLine(view, mine, table, me.id)}
      moment={<Big view={view} table={table} me={me} />}
      hand={
        <>
          {turn && <NumberPicker testid="bid" columns={7} numbers={NUMBERS} picked={n} name={(x) => x || <span className="sp-pk-nil">Nil</span>} onPick={setN} />}
          <PocketHand cards={mine.hand} className="sp-pk-still" />
        </>
      }
      actions={
        // It keeps its place while others bid, so that the hand never moves.
        <button type="button" className="btn btn-gold btn-lg" data-testid="bid" style={turn ? undefined : { visibility: "hidden" }} disabled={busy || n === null} onClick={() => void send({ type: "bid", tricks: n! })}>
          {n === null ? "Pick a number" : `Bid ${n || "nil"}${n && partner.bid ? `, that makes ${both}` : ""}`}
        </button>
      }
    >
      <Middle view={view} mine={mine} table={table} line={line} plain={turn} />
    </PocketTable>
  );
}

/* ------------------------------------------------------------------ */
/* Tricks                                                              */
/* ------------------------------------------------------------------ */

function Playing({ view, table, me, mine, send, busy }: Props) {
  // It belongs to one trick: a card that was up when the table played for its owner must not be up again in the next.
  const [pick, setPick] = useState<{ card: Card; trick: number } | null>(null);
  const [why, tellWhy] = useWhy();
  const [covered] = useCover();
  const turn = view.phase === "play" && view.turn === me.id;
  // With one card to choose from, it is already up.
  const up = pick?.trick === view.trickNo && mine.legal.includes(pick.card) ? pick.card : mine.only;
  const card = turn ? up : null;
  const last = view.lastTrick;
  // Who took a trick is written above, and lit. What comes next isn't.
  const next = view.phase !== "trick" || !view.winning ? null : !mine.hand.length ? "That\u2019s the hand" : view.winning.seat === me.id ? "You lead next" : `${table.who(view.winning.seat).name} leads next`;
  // Face down: whether somebody can follow is nobody else's business yet.
  const ask = next ?? (turn && covered ? (view.led ? `${cap(SUIT_NAMES[view.led])} led. Your turn.` : "You lead.") : turn && !view.led && mine.legal.length < mine.hand.length ? "You lead. No spades yet." : turn && view.led && !mine.hand.some((c) => suitOf(c) === view.led) ? `No ${SUIT_NAMES[view.led]}? Play any card.` : waitingLine(view, mine, table, me.id));
  return (
    <PocketTable
      table={table}
      news={headlines(view)}
      mine={me.waiting}
      missed={last && <LastTrick plays={last.plays} winner={last.winner} table={table} me={me.id} />}
      rail={<Rail table={table} me={me.id} about={about(view, mine)} front="card" plays={view.trick} winner={view.winning?.seat} done={view.phase === "trick"} />}
      ask={ask}
      why={turn ? why : null}
      moment={<Big view={view} table={table} me={me} />}
      hand={
        mine.hand.length ? (
          <PocketHand
            cards={mine.hand}
            picked={card ? [card] : []}
            playable={turn ? mine.legal : null}
            onTap={(c) => {
              tellWhy(null);
              setPick(c === card ? null : { card: c, trick: view.trickNo });
            }}
            onBlocked={(c) => tellWhy(mine.why[c] ?? "Not that one.")}
          />
        ) : (
          <NoCards />
        )
      }
      actions={
        <button
          type="button"
          className="btn btn-gold btn-lg"
          data-testid="play"
          style={turn ? undefined : { visibility: "hidden" }}
          disabled={busy || !card}
          // The card stays up until it has left the hand, so that a slow line doesn't look like a no.
          onClick={() => void send({ type: "play", card: card! })}
        >
          {!card ? "Pick a card" : covered ? "Play the card you picked" : `Play the ${cardName(card)}`}
        </button>
      }
    >
      <Middle view={view} mine={mine} table={table} />
    </PocketTable>
  );
}

/* ------------------------------------------------------------------ */
/* The scores                                                          */
/* ------------------------------------------------------------------ */

/** Two long names go one under the other (see .pk-who in spades.css). */
function pair(ids: readonly string[], table: TableView, me: string): string {
  const [a, b] = ids.map((id) => (id === me ? "You" : table.who(id).name));
  return `${a}${a.length + b.length < 12 ? " " : "\n"}& ${b}`;
}

function Scores({ view, table, me, mine }: Props) {
  const { sides, outcome, last } = view.summary!;
  const ours = sides[mine.side];
  const word = verdict(ours);
  const [a, b] = sides.map((s) => s.after);
  const won = last && a !== b ? (sides[mine.side].after === Math.max(a, b) ? "You win!" : "They win!") : null;
  // What the row of numbers can't say: a nil, and a tenth bag.
  const extras = sides.flatMap((s) => s.lines.filter((x) => Math.abs(x.points) >= 100 && !x.text.startsWith("Bid")).map((x) => ({ ...x, key: `${s === ours}${x.text}` })));
  return (
    <PocketScores
      table={table}
      me={me.id}
      title={
        <span className="sp-pk-verdict" data-good={!won && word.good ? "" : undefined} data-won={won === "You win!" ? "" : undefined}>
          {won ?? word.yours}
        </span>
      }
      columns={["Tricks", "Bags"]}
      rows={([0, 1] as const).map((side) => ({
        who: view.sides[side].players,
        name: pair(view.sides[side].players, table, me.id),
        cells: [`${sides[side].won} of ${sides[side].bid}`, sides[side].bagsAfter],
        change: sides[side].total,
        total: sides[side].after,
        mark: sides[side].total > 0 ? "good" : "bad",
      }))}
      foot={
        <>
          {extras.map((x) => (
            <span key={x.key} className="sp-pk-extra">
              {plain(x.text, table)} <b className={x.points < 0 ? "text-coral" : "text-mint"}>{signed(x.points)}</b>
            </span>
          ))}
          {plain(outcome, table)}
          {!/[.!]$/.test(outcome) && "."}
          {!last && Math.max(sides[0].bagsAfter, sides[1].bagsAfter) >= 7 && " Ten bags cost 100!"}
          {!last && view.target !== null && ` First to ${view.target} wins.`}
        </>
      }
    >
      <p className="sp-pk-faces" aria-hidden>
        {[mine.side, 1 - mine.side].flatMap((side) => view.sides[side].players.map((id) => <Character key={id} index={table.who(id).avatar} mood={(won ? sides[side].after === Math.max(a, b) : sides[side].total > 0) ? "win" : sides[side].nils.some((x) => x.id === id && !x.made) ? "shock" : "sad"} className={cx(side !== mine.side && "sp-pk-other")} />))}
      </p>
    </PocketScores>
  );
}

export function Pocket(props: PocketProps<View, Move>) {
  const { view, table } = props;
  const p = { ...props, mine: view.me! };
  return (
    <div className="sp-pk">
      {view.summary ? (
        <PocketTable table={table} news={view.news} mine={false} sheet={<Scores {...p} />} />
      ) : isBidding(view) ? (
        // A new hand starts with nothing picked.
        <Bidding key={view.hand} {...p} />
      ) : (
        <Playing {...p} />
      )}
    </div>
  );
}
