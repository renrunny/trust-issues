"use client";

/**
 * Euchre on phones alone: four people side by side, and the whole table on
 * every phone (see _shared/Pocket.tsx). Partners don't sit next to each other
 * here either, so each side has its colour, and yours says "partner".
 */

import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import type { Play as TablePlay } from "@/cards/tricks";
import { CardBack, CardFace, SuitSign } from "@/components/cards/CardFace";
import type { PocketProps, SeatView, TableView } from "@/hub/contract";
import { Avatar, Character, cx, useClock, type Mood } from "@/hub/kit";
import { Sheet } from "@/hub/phone/Sheet";
import { useWhy } from "@/games/_shared/Phone";
import { LastTrick, PocketMoment, PocketScores, PocketTable, Rail, Secret, useCover, type RailSeat } from "@/games/_shared/Pocket";
import { cardName, isLeft, printedSuit, SUITS, sortHand, suitIn, type Card, type Suit } from "./cards";
import { leftOf, partnerOf, SEATS, teamOf, type Call, type Play, type Seat, type Team } from "./engine";
import { askCoach, CardOrder, Fan, refusal, SIGN, type Hinted, type Mine } from "./Phone";
import { Fives, TrumpPlaque } from "./Room";
import type { Move, View } from "./rules";
import { ahead, inTheBarn, newsOf, sealed, story, suitName, suitTitle, verdictFor } from "./words";
import "./table.css";

type Props = PocketProps<View, Move>;
type Seated = Omit<Props, "view"> & { view: Mine };

/** Red and white, like the pack. The same colours as on names and scores. */
const SIDE_COLOUR: Record<Team, string> = { 0: "#e8324f", 1: "#fff8ec" };
const INK_OF = (suit: Suit) => (suit === "H" || suit === "D" ? "#d9203f" : "#1b1330");

/* ------------------------------------------------------------------ */
/* Everybody                                                           */
/* ------------------------------------------------------------------ */

/** What somebody says, as short as people say it. */
function said(call: Call, dealer: Seat): ReactNode {
  if (call.say === "pass") return "Pass";
  const what = call.say === "order" ? (call.seat === dealer ? "I\u2019ll take it" : "Pick it up") : suitTitle(call.suit!);
  return call.alone ? (
    <>
      {what}
      <b className="eu-pk-loud">Alone!</b>
    </>
  ) : (
    what
  );
}

function moodOf(view: View, seat: Seat): Mood | undefined {
  if (view.phase === "trick" && view.tricks.at(-1)!.winner === seat) return "win";
  if (view.alone && view.maker === seat) return "sly";
  return undefined;
}

/** A card in front of somebody. The one jack that isn't what it says gets a label. */
function Thrown({ play, trump, best, lost }: { play: Play; trump: Suit | null; best: boolean; lost: boolean }) {
  return (
    <span key={play.card} className="pk-played eu-pk-card" data-best={best ? "" : undefined} data-lost={lost ? "" : undefined}>
      <CardFace card={play.card} ring={best ? "var(--color-gold)" : undefined} />
      {isLeft(play.card, trump) && <i>counts as {SIGN[trump!]}</i>}
    </span>
  );
}

function Everybody({ view, table, me }: Seated) {
  const cut = useCut(view, table);
  const tricks = (view.phase === "play" || view.phase === "trick") && !view.announcing;
  const best = view.phase === "trick" ? view.tricks.at(-1)!.winner : (ahead(view.trick, view.trump)?.seat ?? null);
  const partner = partnerOf(view.me.seat);
  const about = (person: SeatView): RailSeat => {
    const seat = person.index as Seat;
    const out = view.out.includes(seat);
    const turned = cut?.filter((p) => p.seat === seat).at(-1);
    const play = tricks ? view.trick.find((p) => p.seat === seat) : undefined;
    // In round two, a pass from round one is old news until they speak again.
    const call = tricks ? undefined : view.calls.filter((c) => c.seat === seat && !(view.upState === "down" && c.round === 1)).at(-1);
    return {
      tone: SIDE_COLOUR[teamOf(seat)],
      // The empty ones keep the line, so that what lies in front of everybody is level.
      sub: out ? "sits out" : seat === partner ? "partner" : "\u00a0",
      mark: out || seat === partner ? "good" : undefined,
      badge: seat === view.dealer && view.phase !== "cut" ? "D" : undefined,
      badgeName: "Dealer",
      dim: person.gone || out,
      mood: moodOf(view, seat),
      active: view.turn === seat,
      says: call ? said(call, view.dealer) : undefined,
      front: turned ? (
        <Thrown play={turned} trump={null} best={turned.card === view.cut.at(-1)!.card} lost={false} />
      ) : play ? (
        <Thrown play={play} trump={view.trump} best={best === seat} lost={view.phase === "trick" && best !== seat} />
      ) : undefined,
    };
  };
  return (
    <div className="eu-pk-rail" data-calling={tricks || view.phase === "cut" ? undefined : ""}>
      <Rail table={table} me={me.id} about={about} front="card" />
    </div>
  );
}

/** The cut for the deal: the cards that have been turned over by now. They go round in the first part of the time, then the jack gets a look. */
function useCut(view: View, table: TableView): Play[] | null {
  const { fraction } = useClock(table);
  if (view.phase !== "cut") return null;
  const gone = table.calm || fraction === null ? 1 : Math.min(1, (1 - fraction) / 0.6);
  return view.cut.slice(0, Math.max(1, Math.ceil(gone * view.cut.length)));
}

/** The question, until the jack that answers it has landed. */
function FirstDealer({ view, table }: { view: View; table: TableView }) {
  const cut = useCut(view, table);
  if (cut && cut.length < view.cut.length) return "Who deals first?";
  return <span className="eu-pk-first">{view.dealer === view.me?.seat ? "You deal first!" : `${table.seats[view.dealer].name} deals first!`}</span>;
}

/* ------------------------------------------------------------------ */
/* The middle: what is trump, who has what                             */
/* ------------------------------------------------------------------ */

function Score({ view, team, label }: { view: View; team: Team; label: string }) {
  return (
    <section className="eu-pk-score" data-team={team}>
      <p>
        <span>{label}</span>
        <b key={view.score[team]}>{view.score[team]}</b>
      </p>
      <Fives points={view.score[team]} target={view.rules.target} tone={team === 0 ? "a" : "b"} />
    </section>
  );
}

/** Five tricks, in the colours of whoever has them, and what the callers still need. */
function Tally({ view }: { view: Mine }) {
  const makers = teamOf(view.maker!);
  const got = view.tookBy[makers];
  const lost = view.tookBy[1 - makers];
  // Somebody alone is named right above it.
  const callers = view.alone ? (view.maker === view.me.seat ? "Need" : "Needs") : makers === teamOf(view.me.seat) ? "You two need" : "They need";
  const need = 3 - got;
  const note = lost >= 3 ? "Euchred!" : got === 5 ? "All five!" : need <= 0 ? (lost ? "Made it" : "Made it. Going for five!") : `${callers} ${need}${got ? " more" : ""} ${need > 1 ? "tricks" : "trick"}`;
  return (
    <p className="eu-pk-tally" role="img" aria-label={`Tricks: ${view.tookBy[teamOf(view.me.seat)]} for you, ${view.tookBy[1 - teamOf(view.me.seat)]} for them. ${note}`}>
      <span className="eu-pk-tricks">
        {Array.from({ length: 5 }, (_, i) => (
          <i key={i} data-team={view.tricks[i] ? teamOf(view.tricks[i].winner) : undefined} />
        ))}
      </span>
      <span data-lost={lost >= 3 ? "" : undefined}>{note}</span>
    </p>
  );
}

/** The turned card with the three spare ones under it, or the whole pack while they cut for the deal. */
function Turned({ card, down }: { card: Card | null; down?: boolean }) {
  return (
    <span className="eu-pk-up">
      <CardBack />
      <CardBack />
      {down || !card ? <CardBack className={down ? "animate-flip" : undefined} /> : <CardFace card={card} className="animate-flip" ring="var(--color-gold)" />}
    </span>
  );
}

function Middle({ view, table, note, children }: { view: Mine; table: TableView; note?: ReactNode; children?: ReactNode }) {
  const us = teamOf(view.me.seat);
  const made = view.trump !== null && view.maker !== null;
  return (
    <>
      <div className="eu-pk-middle">
        <Score view={view} team={us} label="Us" />
        <div className="eu-pk-centre">
          {children ??
            (made ? (
              <>
                <p className="eu-pk-trump" key={view.trump}>
                  <TrumpPlaque suit={view.trump!} />
                  <span>
                    <strong>{suitTitle(view.trump!)}</strong>
                    <small>
                      <em>{view.maker === view.me.seat ? "You" : table.seats[view.maker!].name}</em> {view.alone ? "alone" : "called"}
                    </small>
                  </span>
                </p>
                <Tally view={view} />
              </>
            ) : view.up || view.phase === "cut" ? (
              <Turned key={view.upState} card={view.up} down={view.upState === "down"} />
            ) : null)}
        </div>
        <Score view={view} team={(1 - us) as Team} label="Them" />
      </div>
      {note && <p className="eu-pk-note">{note}</p>}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Your hand                                                           */
/* ------------------------------------------------------------------ */

/** The hand, and beside it the button for a hint and the card order. */
function MyHand({ view, trump, picked, legal, fresh, onTap, onHelp }: { view: Mine; trump: Suit | null; picked: Card | null; legal: readonly Card[] | null; fresh?: Card | null; onTap: (card: Card) => void; onHelp: () => void }) {
  const hand = useMemo(() => sortHand(view.me.hand, trump), [view.me.hand, trump]);
  return (
    <div className={cx("eu-pk-hand", view.me.out && "opacity-45")} data-empty={hand.length ? undefined : ""}>
      <button type="button" className="eu-pk-help" data-testid="euchre-help" aria-label="A hint, and which card beats which" onClick={onHelp}>
        ?
      </button>
      {hand.length > 0 && (
        <Secret
          covered={
            <span className="eu-fan" style={{ "--n": hand.length } as CSSProperties}>
              {hand.map((c, i) => (
                <span key={c} className="eu-fan-card" style={{ "--i": i, "--off": i - (hand.length - 1) / 2 } as CSSProperties}>
                  <CardBack />
                </span>
              ))}
            </span>
          }
        >
          <Fan hand={hand} trump={trump} picked={picked} legal={legal} fresh={fresh} bowers onTap={onTap} />
        </Secret>
      )}
    </div>
  );
}

/** Before the first deal: where the five cards are going to lie, so that nothing moves when they come. */
function NoCards() {
  return (
    <div className="eu-pk-hand" aria-hidden>
      <span className="eu-fan" style={{ "--n": 5 } as CSSProperties}>
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="eu-fan-card eu-pk-place" style={{ "--i": i, "--off": i - 2 } as CSSProperties} />
        ))}
      </span>
    </div>
  );
}

/** A hint for this turn, and the card order, a tap away at any time. */
function Help({ view, suit, onHint, onClose }: { view: Mine; suit: Suit; onHint: (h: Hinted) => void; onClose: () => void }) {
  const [covered] = useCover();
  const [hint, setHint] = useState<Hinted | "asked" | null>(null);
  return (
    <Sheet label="Hint and card order" onClose={onClose}>
      {view.me.can && !covered && (
        <div className="flex flex-col gap-2">
          {hint && hint !== "asked" ? (
            <p className="eu-hintline" role="status">
              {hint.why}
            </p>
          ) : (
            <button
              type="button"
              className="btn btn-block"
              data-testid="euchre-hint"
              disabled={hint === "asked"}
              onClick={() => {
                setHint("asked");
                void askCoach(view)
                  .then((h) => {
                    setHint(h);
                    if (h) onHint(h);
                  })
                  .catch(() => setHint(null));
              }}
            >
              {hint ? "Thinking" : "What would you do here?"}
            </button>
          )}
        </div>
      )}
      <div>
        <h2 className="font-display text-2xl font-extrabold">{view.trump ? `${suitTitle(suit)} are trump` : `If ${suitName(suit)} were trump`}</h2>
        <CardOrder view={view} suit={suit} />
      </div>
      <button type="button" className="btn btn-gold btn-block" onClick={onClose}>
        Back to the game
      </button>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ */
/* What is asked                                                       */
/* ------------------------------------------------------------------ */

function question(view: Mine, table: TableView, covered: boolean): string {
  const { me, phase } = view;
  const can = me.can!;
  if (phase === "order") return me.seat === view.dealer ? "Pick it up?" : `${suitTitle(printedSuit(view.up!))} as trump?`;
  if (phase === "name") return can.pass ? "Name a trump suit?" : "You\u2019re stuck. Name a suit!";
  if (phase === "discard") return "Bury one card.";
  if (phase === "defend") return `Take on ${table.seats[view.maker!].name} alone?`;
  if (!view.led) return "You lead. Play any card.";
  // Whether you can follow is nobody else's business yet.
  if (covered) return `${suitTitle(view.led)} led. Your turn.`;
  return me.hand.some((c) => suitIn(c, view.trump) === view.led) ? `Follow ${suitName(view.led)}.` : `No ${suitName(view.led)}? Play any card.`;
}

function meanwhile(view: Mine, table: TableView): ReactNode {
  const { phase, me, dealer, maker } = view;
  const name = (s: Seat) => (s === me.seat ? "you" : table.seats[s].name);
  const partner = partnerOf(me.seat);
  const mine = maker !== null && teamOf(maker) === teamOf(me.seat);
  if (view.late === me.seat) return "Time ran out, so the computer played for you.";
  if (view.announcing) {
    if (me.out) return "You sit this one out.";
    if (view.alone) return mine ? "All five would pay 4!" : "Stop them. Take a trick!";
    return mine ? "Three tricks, and it\u2019s yours." : "Three tricks euchre them.";
  }
  switch (phase) {
    case "cut":
      return <FirstDealer view={view} table={table} />;
    case "deal":
      return dealer === me.seat ? "You deal." : `${name(dealer)} deals.`;
    case "order":
    case "name":
      // On one line also with the longest names, or everything above it moves.
      return `${name(view.turn!)} ${leftOf(view.turn!) === me.seat ? "decides. Then you." : "is thinking."}`;
    case "discard":
      return `${name(dealer)} buries a card.`;
    case "defend":
      return `${name(view.turn!)} may defend alone.`;
    case "thrown":
      return "New cards.";
    case "trick": {
      // Who took it is written above, and lit.
      if (view.tricks.length === 5) return "That\u2019s the hand.";
      const { winner } = view.tricks.at(-1)!;
      return winner === me.seat ? "Your trick! You lead next." : `${name(winner)} leads next.`;
    }
    default: {
      if (me.out) return `${name(partner)} plays alone. You sit out.`;
      const turn = view.turn!;
      const next = leftOf(turn) === me.seat && !view.trick.some((t) => t.seat === me.seat);
      return `${name(turn)} ${view.trick.length ? "is next" : "leads"}.${next ? " Then you." : ""}`;
    }
  }
}

function Alone({ on, set, forced }: { on: boolean; set: (v: boolean) => void; forced?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on || !!forced} className="eu-pk-alone" data-testid="euchre-alone" disabled={forced} onClick={() => set(!on)}>
      <span className="eu-switch" aria-hidden />
      Go alone
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* The table                                                           */
/* ------------------------------------------------------------------ */

function Table(props: Seated) {
  const { view, table, me: person, send, busy } = props;
  const { me, phase } = view;
  const { can } = me;
  const [covered] = useCover();
  const [help, setHelp] = useState(false);
  // A card lifted early is a plan for the next trick. It must never carry over into burying one, or into another hand.
  const [lifted, lift] = useState<{ of: string; card: Card | null }>({ of: "", card: null });
  const plan = `${view.hand}${phase === "discard" ? "b" : ""}`;
  const picked = lifted.of === plan ? lifted.card : null;
  const setPicked = (card: Card | null) => lift({ of: plan, card });
  const [why, tellWhy] = useWhy();
  /** What somebody is weighing up while calling. Forgotten as soon as the moment has passed. */
  const [weighing, weigh] = useState<{ step: string; suit: Suit | null; alone: boolean }>({ step: "", suit: null, alone: false });
  const idea = weighing.step === table.step ? weighing : { step: table.step, suit: null, alone: false };

  // While trump is still open, hold the hand as if the suit in question were it, so that the bowers sit together.
  const trump = view.trump ?? (phase === "order" && view.up ? printedSuit(view.up) : idea.suit);
  const legal = can?.play ?? can?.discard ?? null;
  const card = picked && me.hand.includes(picked) && (!legal || legal.includes(picked)) ? picked : legal?.length === 1 ? legal[0] : null;
  const off = busy || table.paused;
  const the = (c: Card) => (covered ? "the card you picked" : `the ${cardName(c)}`);
  const name = (s: Seat) => table.seats[s].name;
  const up = view.up;
  const down = up && printedSuit(up);

  const tap = (c: Card) => {
    if (can?.play && !can.play.includes(c)) return tellWhy(refusal(c, view));
    tellWhy(null);
    setPicked(c === picked ? null : c);
  };
  const hinted = (h: Hinted) => {
    const m = h.move;
    if (m.t === "play" || m.t === "discard") setPicked(m.card);
    if (m.t === "name" || m.t === "order") weigh({ step: table.step, suit: m.t === "name" ? m.suit : null, alone: !!m.alone });
  };

  let note: ReactNode;
  let centre: ReactNode;
  let actions: ReactNode;
  if (can && phase === "order") {
    const to = view.dealer;
    const forced = can.order?.mustBeAlone;
    const what = cardName(up!).split(" ")[0];
    if (can.farmer)
      centre = (
        <div className="eu-pk-swap">
          <Turned card={up} />
          <button type="button" className="btn btn-sm" data-testid="euchre-farmer" disabled={off} onClick={() => void send({ t: "farmer" })}>
            Swap three low cards
          </button>
        </div>
      );
    if (!can.order) note = `House rule: you need a ${suitName(down!).slice(0, -1)} to call them.`;
    else if (to === me.seat) note = `You\u2019d take the ${what} and bury a card.`;
    else if (to !== partnerOf(me.seat)) note = `They would get the ${what}.`;
    else note = idea.alone || forced ? `Your partner sits out, and nobody gets the ${what}.` : `Your partner would get the ${what}.`;
    actions = (
      <div className="eu-pk-call">
        {can.order && <Alone on={idea.alone} set={(alone) => weigh({ ...idea, alone })} forced={forced} />}
        <button type="button" className="btn" data-testid="euchre-pass" disabled={off} onClick={() => void send({ t: "pass" })}>
          {to === me.seat ? "Turn it down" : "Pass"}
        </button>
        <button type="button" className="btn btn-gold" data-testid="euchre-order" disabled={off || !can.order} onClick={() => void send({ t: "order", alone: idea.alone || forced })}>
          {to === me.seat ? "Pick it up" : "Order it up"}
        </button>
      </div>
    );
  } else if (can && phase === "name") {
    centre = (
      <div className="eu-pk-suits" role="group" aria-label="Suits">
        {SUITS.filter((s) => s !== down).map((s) => (
          <button key={s} type="button" className="eu-suit" data-testid={`euchre-suit-${s}`} aria-label={suitTitle(s)} aria-pressed={idea.suit === s} disabled={!can.name?.includes(s)} onClick={() => weigh({ ...idea, suit: s })}>
            <SuitSign suit={s} fill={INK_OF(s)} />
          </button>
        ))}
      </div>
    );
    if ((can.name?.length ?? 0) < 3) note = "House rule: you need a card of the suit you call.";
    actions = (
      <div className="eu-pk-call">
        <Alone on={idea.alone} set={(alone) => weigh({ ...idea, alone })} />
        {can.pass && (
          <button type="button" className="btn" data-testid="euchre-pass" disabled={off} onClick={() => void send({ t: "pass" })}>
            Pass
          </button>
        )}
        <button type="button" className="btn btn-gold" data-testid="euchre-name" disabled={off || !idea.suit} onClick={() => idea.suit && void send({ t: "name", suit: idea.suit, alone: idea.alone })}>
          {idea.suit ? `Call ${suitName(idea.suit)}` : "Pick a suit"}
        </button>
      </div>
    );
  } else if (can && phase === "defend") {
    note = `Stop ${name(view.maker!)} without ${name(partnerOf(me.seat))} and it pays 4, not 2.`;
    actions = (
      <div className="eu-pk-call">
        <button type="button" className="btn" data-testid="euchre-together" disabled={off} onClick={() => void send({ t: "defend", alone: false })}>
          Together
        </button>
        <button type="button" className="btn btn-gold" data-testid="euchre-defend" disabled={off} onClick={() => void send({ t: "defend", alone: true })}>
          On my own
        </button>
      </div>
    );
  } else {
    const burying = !!can?.discard;
    actions = (
      <button
        type="button"
        className={cx("btn btn-lg", burying ? "btn-coral" : "btn-gold")}
        data-testid={burying ? "euchre-bury" : "euchre-play"}
        // It keeps its place while others play, so that the hand never moves.
        style={legal ? undefined : { visibility: "hidden" }}
        disabled={off || !legal || !card}
        onClick={() => {
          if (!card) return;
          void send(burying ? { t: "discard", card } : { t: "play", card }).then((r) => r.ok && setPicked(null));
        }}
      >
        {card ? `${burying ? "Bury" : "Play"} ${the(card)}` : "Pick a card"}
      </button>
    );
  }

  const last = view.tricks.at(view.phase === "trick" ? -2 : -1);
  const ids = table.seats.map((s) => s.id);
  const id = (seat: Seat) => ids[seat];
  return (
    <>
      <PocketTable
        table={table}
        news={newsOf(view, ids)}
        mine={person.waiting}
        rail={<Everybody {...props} />}
        ask={can ? question(view, table, covered) : meanwhile(view, table)}
        why={why}
        hand={phase === "cut" ? <NoCards /> : <MyHand view={view} trump={trump} picked={card} legal={can?.play ?? null} fresh={phase === "discard" && can ? up : null} onTap={tap} onHelp={() => setHelp(true)} />}
        actions={actions}
        moment={<Moment view={view} table={table} />}
        missed={last && <LastTrick plays={last.plays.map((p): TablePlay => ({ seat: id(p.seat), card: p.card }))} winner={id(last.winner)} table={table} me={person.id} />}
      >
        <Middle view={view} table={table} note={note}>
          {centre}
        </Middle>
      </PocketTable>
      {help && <Help view={view} suit={trump ?? SUITS.find((s) => s !== down)!} onHint={hinted} onClose={() => setHelp(false)} />}
    </>
  );
}

/** Somebody takes on both of the others, or nobody wants anything to do with this hand. */
function Moment({ view, table }: Pick<Seated, "view" | "table">) {
  const name = (s: Seat) => (s === view.me.seat ? "you" : table.seats[s].name);
  if (view.phase === "thrown") return <PocketMoment table={table} tone="coral" who={table.seats[view.dealer].id} mood="shock" title="Nobody wants it!" sub={`${leftOf(view.dealer) === view.me.seat ? "You deal" : `${name(leftOf(view.dealer))} deals`} the next one.`} />;
  const maker = view.maker;
  // The third trick on the wrong side. With the last one the result says it.
  if (maker !== null && sealed(view) && view.tricks.length < 5) {
    const ours = teamOf(maker) === teamOf(view.me.seat);
    const them = view.alone ? name(maker) : `${name(maker)} and ${name(partnerOf(maker))}`;
    return <PocketMoment table={table} tone={ours ? "coral" : "gold"} who={table.seats[maker].id} mood="shock" title={ours ? "You\u2019re euchred!" : "Euchred!"} sub={`${them[0].toUpperCase()}${them.slice(1)} can\u2019t get to three any more. That pays ${ours ? "them" : "you"} ${view.loneDefender === null ? 2 : 4}.`} />;
  }
  if (!view.announcing || !view.alone || maker === null) return null;
  const mine = maker === view.me.seat;
  const against = view.loneDefender;
  return (
    <PocketMoment
      table={table}
      who={table.seats[maker].id}
      mood="sly"
      title={mine ? "You go alone!" : "Alone!"}
      sub={
        against === null
          ? `${mine ? "You play" : `${name(maker)} plays`} ${suitName(view.trump!)} without ${name(partnerOf(maker))}.`
          : `${mine ? "You play" : `${name(maker)} plays`} ${suitName(view.trump!)}, and only ${name(against)} ${against === view.me.seat ? "stand" : "stands"} in the way.`
      }
    />
  );
}

/* ------------------------------------------------------------------ */
/* After a hand                                                        */
/* ------------------------------------------------------------------ */

function Leftover({ label, cards }: { label: string; cards: readonly Card[] }) {
  return (
    <span>
      <small>{label}</small>
      {cards.map((c) => (
        <CardFace key={c} card={c} />
      ))}
    </span>
  );
}

function Result({ view, table, me }: Seated) {
  const { shown, me: mine } = view;
  const result = view.result!;
  const names = table.seats.map((s) => (s.id === me.id ? "you" : s.name));
  const cap = (text: string) => text[0].toUpperCase() + text.slice(1);
  const v = verdictFor(result, mine.seat, names);
  const euchred = result.kind === "euchre";
  const over = view.winner !== null;
  const won = view.winner === teamOf(mine.seat);
  const next = leftOf(view.dealer);
  const team = (t: number) => SEATS.filter((s) => teamOf(s) === t);
  // Whoever did it, large, and whoever it was done to. Nobody has to look sad about one point.
  const winners = result.loneDefender !== null && euchred ? [result.loneDefender] : result.alone && !euchred ? [result.maker] : team(result.team);
  const losers = result.kind === "made" && !over ? [] : euchred && result.alone ? [result.maker] : team(1 - result.team);
  const barn = ([0, 1] as const).filter((t) => inTheBarn(view, t));
  const close = barn.length > 1 ? "One point each to go. The next hand wins it!" : barn.length ? `${barn[0] === teamOf(mine.seat) ? "You need" : "They need"} one more point!` : `First to ${view.rules.target}.`;
  return (
    <PocketScores
      table={table}
      me={me.id}
      title={
        <span className="eu-pk-verdict" data-tone={over ? (won ? "gold" : "coral") : v.tone}>
          {over ? (won ? "You win!" : "They win!") : v.stamp}
        </span>
      }
      // "You and Ana", never "Ana and you".
      sub={cap(story(result, names).replace(/^(.+) and you played/, "you and $1 played"))}
      columns={["Tricks"]}
      rows={[0, 1].map((t) => ({
        who: team(t).map((s) => table.seats[s].id),
        cells: [result.tricks[t]],
        change: t === result.team ? result.points : 0,
        total: view.score[t],
        mark: t === result.team ? "good" : euchred ? "bad" : undefined,
      }))}
      foot={
        <>
          {shown && (
            <span className="eu-pk-left">
              {shown.satOut.map((s) => (
                <Leftover key={s.seat} label={`${cap(names[s.seat])} had`} cards={s.cards} />
              ))}
              {shown.buried && <Leftover label="Buried" cards={[shown.buried]} />}
              {!shown.satOut.length && <Leftover label={view.farmer === null ? "Never dealt" : "Swapped"} cards={shown.kitty} />}
            </span>
          )}
          {over ? "And that\u2019s the game." : `${close} ${next === mine.seat ? "You deal" : `${names[next]} deals`} next.`}
        </>
      }
    >
      <p className="eu-pk-faces" aria-hidden>
        {winners.map((s) => (
          <Character key={s} index={table.seats[s].avatar} mood="win" />
        ))}
        {losers.map((s) => (
          <Character key={s} index={table.seats[s].avatar} mood={s === result.maker ? "shock" : "sad"} flip className="eu-pk-loser" />
        ))}
      </p>
    </PocketScores>
  );
}

export function Pocket(props: Props) {
  const { view, table } = props;
  if (!view.me)
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <Avatar index={props.me.avatar} className="text-5xl" />
        <h1 className="font-display text-3xl font-extrabold">All four chairs are taken</h1>
        <p className="text-mute text-lg">You&apos;re in the next one.</p>
      </div>
    );
  const p = { ...props, view: view as Mine };
  return <div className="eu-pk">{view.phase === "result" || view.phase === "over" ? <PocketTable table={table} news={[]} mine={false} sheet={<Result {...p} />} /> : <Table {...p} />}</div>;
}
