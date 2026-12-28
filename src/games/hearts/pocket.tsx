"use client";

/**
 * Hearts on phones alone (see _shared/Pocket.tsx). The rail is the table: the
 * cards of the trick, and what everybody has caught. The middle says what this
 * trick costs and what is still out there.
 */

import { useState, type CSSProperties } from "react";
import { cardName, SUIT_NAMES, suitOf, type Card } from "@/cards/cards";
import { CardBack, CardFace, SuitSign } from "@/components/cards/CardFace";
import { usePicked, useWhy, waitingFor } from "@/games/_shared/Phone";
import { cap } from "@/games/_shared/play";
import { LastTrick, PocketHand, PocketMoment, PocketScores, PocketTable, Rail, useCover, type RailSeat } from "@/games/_shared/Pocket";
import type { PlayerId, PocketProps, SeatView, TableView } from "@/hub/contract";
import { Character, Confetti, cx, listNames, type Mood } from "@/hub/kit";
import { HeartSign, MoonSign, Pips } from "./art";
import { SEAT_WORDS } from "./engine";
import { onPurpose, RAIN } from "./Moments";
import type { Mine, Move, SummaryRow, View } from "./rules";
import { cost, JACK, opening, points, QUEEN, queenDown, stillToCome, useBeat } from "./words";

type Props = PocketProps<View, Move> & { mine: Mine };

/** How long the cards lie there before the queen gets her moment. */
const QUEEN_BEAT = 900;
/** Two rows of nine, for the seventeen cards that three players hold. */
const perRow = (hand: readonly Card[]) => (hand.length > 14 ? 9 : 8);

/* ------------------------------------------------------------------ */
/* Everybody                                                           */
/* ------------------------------------------------------------------ */

/** Three cards face down in front of whoever has chosen. */
const Ready = () => (
  <span className="hrt-pk-ready" role="img" aria-label="Three cards ready">
    <CardBack />
    <CardBack />
    <CardBack />
  </span>
);

function about(view: View, mine: Mine) {
  const passing = view.phase === "pass";
  const look = view.phase === "passed";
  return (seat: SeatView): RailSeat => {
    const p = view.seats[seat.index];
    if (passing) return { sub: p.id === mine.passTo ? "gets 3" : "\u00a0", mark: "good", tone: p.id === mine.passTo ? "var(--color-mint)" : undefined, front: p.ready ? <Ready /> : undefined };
    if (look) return { sub: p.id === mine.passFrom ? "gave 3" : "\u00a0", mark: "good", tone: p.id === mine.passFrom ? "var(--color-mint)" : undefined };
    const takes = view.phase === "trick" && view.winning === p.id ? view.worth : 0;
    const queen = view.queenWith === p.id;
    const chasing = view.chasing === p.id;
    return {
      sub: `${p.points > 0 ? p.points : cost(p.points)} ${Math.abs(p.points) === 1 ? "pt" : "pts"}`,
      mark: queen ? "bad" : undefined,
      badge: chasing ? <MoonSign className="hrt-pk-moon" /> : queen ? <SuitSign suit="S" fill="#22143f" className="hrt-pk-spade" /> : undefined,
      badgeName: chasing ? "Has every point so far" : "Has the queen of spades",
      mood: takes > 0 ? "shock" : takes < 0 ? "win" : view.turn === p.id ? undefined : chasing ? "sly" : queen ? "sad" : undefined,
      active: view.turn === p.id,
    };
  };
}

/* ------------------------------------------------------------------ */
/* The middle                                                          */
/* ------------------------------------------------------------------ */

/** The queen, or the jack: still about, or caught by somebody. */
function Wanted({ card, by, here, table, me }: { card: Card; by: PlayerId | null; here: boolean; table: TableView; me: PlayerId }) {
  return (
    <div className="hrt-pk-wanted" data-caught={by ? (card === JACK ? "good" : "bad") : undefined}>
      <CardFace card={card} />
      <p>{by ? (by === me ? "You" : table.who(by).name) : here ? "on the table" : "still out"}</p>
    </div>
  );
}

function Middle({ view, table, me }: Pick<Props, "view" | "table"> & { me: PlayerId }) {
  // The queen has got to somebody the moment the trick is done, not when it is swept up.
  const lands = view.phase === "trick" ? view.winning : null;
  const about = (card: Card, by: PlayerId | null) => {
    const here = view.trick.some((p) => p.card === card);
    return { card, by: by ?? (here ? lands : null), here, table, me };
  };
  const caught = view.trick.filter((p) => suitOf(p.card) === "H").length;
  return (
    <>
      <div className="hrt-pk-middle" data-jack={view.jack ? "" : undefined}>
        <div className="hrt-pk-wanted">
          <HeartSign locked={!view.broken} />
          <p>{view.broken ? "open" : "locked"}</p>
        </div>
        <p className="hrt-pk-stakes">
          <b key={view.worth} className="hrt-cost" data-good={view.worth < 0 ? "" : undefined} data-none={view.worth === 0 ? "" : undefined}>
            {cost(view.worth)}
          </b>
          <span>in this trick</span>
        </p>
        <div className="hrt-pk-two">
          <Wanted {...about(QUEEN, view.queenWith)} />
          {view.jack && <Wanted {...about(JACK, view.jackWith)} />}
        </div>
      </div>
      <div className="hrt-pk-left" role="img" aria-label={stillToCome(view)}>
        <Pips left={view.heartsLeft - (lands ? caught : 0)} />
      </div>
    </>
  );
}

/** Three places for cards, and who they go to or came from. */
function Parcel({ cards, who, table, given, onBack }: { cards: readonly Card[]; who: PlayerId; table: TableView; /** They came from this player, and don't go to them. */ given?: boolean; onBack?: (card: Card) => void }) {
  const [covered] = useCover();
  const person = <Character index={table.who(who).avatar} mood={given ? "sly" : cards.length === 3 ? "shock" : "idle"} className="hrt-pk-person" />;
  const arrow = (
    <svg viewBox="0 0 30 24" aria-hidden className="hrt-tray-arrow">
      <path d="M3 12H24M15 3l10 9-10 9" />
    </svg>
  );
  return (
    <div className="hrt-pk-parcel">
      {given && person}
      {given && arrow}
      <span className="hrt-pk-places">
        {[0, 1, 2].map((i) => {
          const card = cards[i];
          if (!card) return <span key={i} className="hrt-tray-place" />;
          if (covered) return <CardBack key={card} />;
          if (!onBack) return <CardFace key={card} card={card} className="tt-land" />;
          return (
            <button key={card} type="button" data-testid={`back-${card}`} aria-label={`Put back the ${cardName(card)}`} onClick={() => onBack(card)}>
              <CardFace card={card} decorative className="tt-land" />
            </button>
          );
        })}
      </span>
      {!given && arrow}
      {!given && person}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Three cards for somebody else                                       */
/* ------------------------------------------------------------------ */

/** What was sent stays good until everybody is ready, also while its owner thinks again. */
function Passing({ view, table, me, mine, send, busy }: Props) {
  const [draft, setDraft] = useState<Card[] | null>(null);
  const done = mine.ready && draft === null;
  const picked = (draft ?? mine.gave).filter((c) => mine.hand.includes(c));
  const to = table.who(mine.passTo!).name;
  const tap = (card: Card) => setDraft(picked.includes(card) ? picked.filter((c) => c !== card) : [...picked, card].slice(-3));
  const pass = async () => {
    if ((await send({ type: "pass", cards: picked })).ok) setDraft(null);
  };
  const missing = 3 - picked.length;
  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={!done}
      rail={<Rail table={table} me={me.id} about={about(view, mine)} front="talk" />}
      ask={done ? waitingFor(table, me.id) : `Three cards for ${to}.`}
      hand={<PocketHand cards={mine.hand} picked={picked} playable={done ? undefined : mine.hand} onTap={tap} perRow={perRow(mine.hand)} />}
      actions={
        done ? (
          <button type="button" className="btn btn-lg hrt-pk-again" data-testid="again" onClick={() => setDraft(mine.gave)}>
            Pick others instead
          </button>
        ) : (
          <button type="button" className="btn btn-gold btn-lg" data-testid="pass" disabled={busy || missing > 0} onClick={() => void pass()}>
            {missing ? `Pick ${missing === 3 ? "three cards" : `${missing === 1 ? "one" : "two"} more`}` : `Pass to ${to}`}
          </button>
        )
      }
    >
      <Parcel cards={picked} who={mine.passTo!} table={table} onBack={done ? undefined : tap} />
    </PocketTable>
  );
}

/** A few seconds to look at the cards before the first trick. */
function Looking({ view, table, me, mine }: Props) {
  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={false}
      rail={<Rail table={table} me={me.id} about={about(view, mine)} front="talk" />}
      ask={mine.passFrom ? `${table.who(mine.passFrom).name} gave you these.` : `${cap(opening(view))} starts.`}
      hand={<PocketHand cards={mine.hand} picked={mine.got} fresh={mine.got} perRow={perRow(mine.hand)} />}
      actions={<Room />}
    >
      {mine.passFrom ? <Parcel cards={mine.got} who={mine.passFrom} table={table} given /> : <Middle view={view} table={table} me={me.id} />}
    </PocketTable>
  );
}

/** Keeps the place of the button, so that the hand never moves. */
const Room = () => <span className="btn btn-lg" style={{ visibility: "hidden" }} aria-hidden />;

/* ------------------------------------------------------------------ */
/* Tricks                                                              */
/* ------------------------------------------------------------------ */

/** Nothing worth a trick is left once these are swept up. */
function lastOfIt(view: View): boolean {
  const down = (card: Card) => view.trick.some((p) => p.card === card);
  const hearts = view.heartsLeft - view.trick.filter((p) => suitOf(p.card) === "H").length;
  return view.trickNo === view.tricks || (!hearts && (!!view.queenWith || down(QUEEN)) && (!view.jack || !!view.jackWith || down(JACK)));
}

function askLine({ view, table, me, mine }: Props, covered: boolean): string {
  const name = (id: PlayerId) => table.who(id).name;
  if (view.phase === "trick") {
    if (lastOfIt(view)) return "That\u2019s the hand.";
    return view.winning === me.id ? "You lead next." : `${name(view.winning!)} leads next.`;
  }
  // One line, or everything above it jumps. The frame in the rail says whose card it is.
  if (view.phase === "forced") {
    if (view.trickNo > 1) return "The last cards play themselves.";
    return view.turn === me.id ? `Your ${opening(view).replace("the ", "")} starts.` : `${cap(opening(view))} starts.`;
  }
  if (view.turn === me.id) {
    // Whether somebody can follow is nobody else's business yet.
    if (covered) return view.led ? `${cap(SUIT_NAMES[view.led])} led. Your turn.` : "You lead.";
    if (!view.led) return mine.playable.length === mine.hand.length ? "You lead. Play anything." : "You lead. No hearts yet.";
    if (mine.hand.some((c) => suitOf(c) === view.led)) return `Follow ${SUIT_NAMES[view.led]}.`;
    return mine.playable.length === mine.hand.length ? `No ${SUIT_NAMES[view.led]}? Play any card.` : "No points on this one yet.";
  }
  const at = view.seats.findIndex((s) => s.id === view.turn);
  const next = view.seats[(at + 1) % view.seats.length].id === me.id && !view.trick.some((p) => p.seat === me.id);
  return `${name(view.turn!)} ${view.trick.length ? "is next" : "leads"}.${next ? " Then you." : ""}`;
}

/**
 * For whoever looks up after half a minute. Of the tricks that have been swept
 * up only who took them is left: the last one is drawn under it, card by card.
 */
function inShort(view: View): View["news"] {
  const isCard = (text: string) => /^\{[^}]+\} (plays|leads|throws|has to start with) /.test(text) && !text.endsWith("open now.");
  let onTable = view.phase === "trick" ? 0 : view.trick.length;
  return [...view.news].reverse().filter((x, i) => !isCard(x.text) || onTable-- > 0 || i === 0).reverse();
}

/** The one card people shout about. She may have been wanted, by somebody who has every point so far. */
function QueenMoment({ view, table, me }: Pick<Props, "view" | "table" | "me">) {
  const past = useBeat(table.step, QUEEN_BEAT);
  if (view.phase !== "trick" || !queenDown(view) || !past) return null;
  const who = view.winning!;
  const keen = onPurpose(view, who);
  const mine = who === me.id;
  // Half the fun is knowing whom to blame.
  const by = view.trick.find((p) => p.card === QUEEN)!.seat;
  const name = (id: PlayerId) => (id === me.id ? "you" : table.who(id).name);
  const sub = by === who ? `${mine ? "You take" : `${name(who)} takes`} ${points(view.worth)} in one trick.` : mine ? `With love from ${name(by)}: ${points(view.worth)}.` : `${cap(name(by))} gave ${name(who)} ${points(view.worth)}.`;
  return (
    <PocketMoment table={table} tone={keen ? "gold" : by === me.id && !mine ? "mint" : "coral"} who={who} mood={keen ? "sly" : "shock"} title={keen ? "On purpose?" : mine ? "You got her!" : by === me.id ? "She\u2019s gone!" : "Oh no, the queen!"} sub={sub}>
      <CardFace card={QUEEN} className="hrt-pk-slap" />
    </PocketMoment>
  );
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

function Playing(props: Props) {
  const { view, table, me, mine, send, busy } = props;
  const [picked, tap] = usePicked(mine.hand);
  const [why, tellWhy] = useWhy();
  const [covered] = useCover();
  const turn = view.phase === "play" && view.turn === me.id;
  // With one card that fits there is nothing to choose, so it is picked up already.
  const card = turn ? (picked[0] ?? mine.only) : null;
  const { last } = view;
  return (
    <PocketTable
      table={table}
      news={inShort(view)}
      mine={me.waiting}
      missed={last && <LastTrick plays={last.plays} winner={last.winner} table={table} me={me.id} />}
      rail={<Rail table={table} me={me.id} about={about(view, mine)} front="card" plays={view.trick} winner={view.winning} done={view.phase === "trick"} />}
      ask={askLine(props, covered)}
      why={turn ? why : null}
      moment={<QueenMoment view={view} table={table} me={me} />}
      hand={
        mine.hand.length ? (
          <PocketHand
            cards={mine.hand}
            picked={card ? [card] : []}
            playable={turn ? mine.playable : null}
            onTap={(c) => {
              tellWhy(null);
              tap(c);
            }}
            onBlocked={(c) => tellWhy(mine.blocked[c] ?? "Not that one.")}
            perRow={perRow(mine.hand)}
          />
        ) : (
          <NoCards />
        )
      }
      actions={
        turn ? (
          // The card stays up until it has left the hand, so that a slow line doesn't look like a no.
          <button type="button" className="btn btn-gold btn-lg" data-testid="play" disabled={busy || !card} onClick={() => card && void send({ type: "play", card })}>
            {!card ? "Pick a card" : covered ? "Play the card you picked" : `Play the ${cardName(card)}`}
          </button>
        ) : (
          <Room />
        )
      }
    >
      <Middle view={view} table={table} me={me.id} />
    </PocketTable>
  );
}

/* ------------------------------------------------------------------ */
/* The points                                                          */
/* ------------------------------------------------------------------ */

function Caught({ row }: { row: SummaryRow }) {
  if (!row.hearts && !row.queen && !row.jack) return <span className="text-mute">nothing</span>;
  return (
    <span className="hrt-pk-caught">
      {row.hearts > 0 && (
        <span>
          {row.hearts}
          <SuitSign suit="H" />
        </span>
      )}
      {row.queen && <CardFace card={QUEEN} />}
      {row.jack && <CardFace card={JACK} />}
    </span>
  );
}

function Scores({ view, table, me }: Props) {
  const s = view.summary!;
  const mine = s.rows.find((r) => r.id === me.id)!;
  const winners = s.rows.filter((r) => r.place === 1).map((r) => r.id);
  const names = (ids: readonly PlayerId[]) => cap(listNames(ids.map((id) => (id === me.id ? "you" : table.who(id).name))));
  const moon = s.moon ? `${names([s.moon])} shot the moon!` : null;
  const won = winners.includes(me.id);
  const verdict = mine.points === 0 ? "Not one point!" : mine.points < 0 ? `${points(-mine.points)} off!` : mine.points >= 13 ? `Ouch! ${points(mine.points)}.` : `${points(mine.points)} for you.`;
  // Gold for a moon or the match, mint for a clean hand, coral for the queen. A few points are nothing to shout about.
  const tone = moon || s.last ? (s.moon === me.id || (!s.moon && won) ? "gold" : s.moon ? "coral" : "plain") : mine.points <= 0 ? "mint" : mine.points >= 13 ? "coral" : "plain";
  const title = moon ?? (s.last ? `${names(winners)} ${winners.length > 1 || won ? "win" : "wins"}!` : verdict);
  const next = s.last ? "" : s.next === "keep" ? "Next hand: nobody passes." : `Next: three cards go ${SEAT_WORDS[s.next!]}.`;
  const end = view.limit !== null && s.rows.some((r) => r.total >= view.limit!) ? `Somebody got to ${view.limit}, so that\u2019s the end.` : "That was the last hand.";
  // Three names or more would not fit.
  const lead = winners.length === s.rows.length ? "All square." : winners.length > 2 ? `${winners.length} of you share the lead.` : `${names(winners)} ${winners.length > 1 || won ? "are" : "is"} ahead with ${points(s.rows[0].total)}.`;
  const crowd = s.rows.length > 6;
  // Whoever it was about, and me.
  const hero = s.moon ?? (s.last ? winners[0] : (s.rows.find((r) => r.queen)?.id ?? null));
  const heroMood: Mood = s.moon || s.last ? "win" : "sad";
  const faces = [...new Set([hero, me.id])].filter((id) => id !== null);
  return (
    <>
      {s.moon && (
        <div className="hrt-pk-sky" aria-hidden>
          {!table.calm && <Confetti />}
          {!table.calm && RAIN.map((x, i) => <SuitSign key={i} suit="H" className="hrt-rain" style={{ left: `${x}%`, "--i": (i * 5) % 13 } as CSSProperties} />)}
        </div>
      )}
      <PocketScores
        table={table}
        me={me.id}
        best="low"
        title={
          <span className={cx(crowd && s.moon && "hrt-pk-head")}>
            {/* With many people their points need the room below. */}
            {crowd && s.moon && <Character index={table.who(s.moon).avatar} mood="win" className="hrt-pk-lunar" />}
            <span className={cx(tone !== "plain" && "hrt-pk-shot")} data-tone={tone}>{title}</span>
          </span>
        }
        sub={s.last ? (moon ? `${names(winners)} ${winners.length > 1 || won ? "win" : "wins"} the match.` : undefined) : moon ? "26 points for everybody else." : s.hand > 1 ? lead : "Fewest points wins."}
        columns={["Caught"]}
        rows={s.rows.map((r) => ({
          who: r.id,
          cells: [<Caught key="c" row={r} />],
          // After one hand it is the same number twice.
          change: s.hand > 1 ? r.points : undefined,
          total: r.total,
          mark: r.points <= 0 ? "good" : r.points >= 13 ? "bad" : undefined,
        }))}
        foot={s.last ? end : `${next}${view.limit === null ? "" : ` It ends at ${view.limit}.`}`}
      >
        {!(crowd && s.moon) && (
          <p className="hrt-pk-faces" data-few={s.rows.length < 5 ? "" : undefined} aria-hidden>
            {faces.map((id) => (
              <Character key={id} index={table.who(id).avatar} mood={id === hero ? heroMood : s.moon ? "shock" : mine.points <= 0 ? "win" : mine.points >= 13 ? "sad" : "idle"} className={cx(id === s.moon && "hrt-pk-lunar")} />
            ))}
          </p>
        )}
      </PocketScores>
    </>
  );
}

export function Pocket(props: PocketProps<View, Move>) {
  const { view, table } = props;
  const p = { ...props, mine: view.mine! };
  return (
    <div className="hrt-pk">
      {view.summary ? (
        <PocketTable table={table} news={view.news} mine={false} sheet={<Scores {...p} />} />
      ) : view.phase === "pass" ? (
        // A new hand starts with nothing picked.
        <Passing key={view.hand} {...p} />
      ) : view.phase === "passed" ? (
        <Looking {...p} />
      ) : (
        <Playing key={`${view.hand}:${view.trickNo}`} {...p} />
      )}
    </div>
  );
}
