"use client";

/**
 * Blackjack on phones alone. The house stands behind its half of the table, my cards lie on this side of it with what they count
 * beside them, and everybody else's bet is in front of them in the rail. When all have played, the hands are turned over there
 * and the dealer draws, one card at a time, on every phone at once.
 */

import { useState, type CSSProperties, type ReactNode } from "react";
import { CardBack, CardFace } from "@/components/cards/CardFace";
import { rankOf } from "@/cards/cards";
import { plain } from "@/games/_shared/news";
import { useWhy, waitingFor } from "@/games/_shared/Phone";
import { PocketScores, PocketTable, Rail, Secret, useCover, type RailSeat } from "@/games/_shared/Pocket";
import type { PocketProps, SeatView } from "@/hub/contract";
import { Character, Confetti, cx, signed } from "@/hub/kit";
import { Coin, Pile } from "@/games/_shared/Chips";
import { Dealer, DealerCards, Table } from "./dealer";
import { Late } from "@/games/_shared/Late";
import type { Act, HandView, Move, PlayerView, View } from "./rules";
import { askFor, dealerMood, dealerSays, riskWords, tipFor, wouldWin } from "./says";
import "./blackjack.css";

type Props = PocketProps<View, Move>;

/** From here on all hands are open. */
const opened = (view: View): boolean => view.phase === "show" || view.phase === "dealer" || view.phase === "pay" || view.phase === "over";

/* ------------------------------------------------------------------ */
/* Everybody                                                           */
/* ------------------------------------------------------------------ */

/** Chips on the table, with what they come to. */
function Bet({ amount, className }: { amount: number; className?: string }) {
  return (
    <span className={cx("bj-bet", className)}>
      <Pile amount={amount} />
      <b>{amount}</b>
    </span>
  );
}

/** What somebody has, small: the cards for a look, the number for a glance. In colour how it stands against the dealer. */
function Shown({ hand, shaking }: { hand: HandView; shaking: boolean }) {
  return (
    <span className="bj-shown" data-now={hand.outcome ?? undefined} data-shaking={shaking && (hand.outcome === "win" || hand.outcome === "lose" || hand.outcome === "push") ? "" : undefined}>
      <span className="bj-fan">
        {hand.cards.map((card) => (
          <i key={card}>
            <CardFace card={card} />
          </i>
        ))}
      </span>
      <b aria-label={hand.blackjack ? "Blackjack" : undefined}>
        {hand.blackjack && <Star />}
        {hand.total}
      </b>
    </span>
  );
}

/** What makes a blackjack more than any other 21. */
const Star = () => (
  <svg viewBox="0 0 20 20" aria-hidden className="bj-star">
    <path d="M10 1l2.700 5.900 6.400.700-4.800 4.300 1.400 6.300L10 15l-5.700 3.200 1.400-6.300L.900 7.600l6.400-.700z" fill="currentColor" />
  </svg>
);

function frontOf(view: View, p: PlayerView): ReactNode {
  if (p.change !== null)
    return (
      <span className="bj-paid" data-sign={Math.sign(p.change)}>
        <b>{signed(p.change)}</b>
        <span className="bj-hands">
          {p.hands!.map((hand, i) => (
            <Shown key={i} hand={hand} shaking={false} />
          ))}
        </span>
        {p.change > 0 && <Pile amount={p.change} />}
      </span>
    );
  if (p.hands)
    return (
      <span className="bj-hands">
        {p.hands.map((hand, i) => (
          <Shown key={i} hand={hand} shaking={view.dealer.draws} />
        ))}
      </span>
    );
  if (p.bet !== null) return <Bet amount={p.bet} />;
  return p.done ? <Coin worth={null} className="bj-hidden" /> : undefined;
}

function about(view: View) {
  const asking = view.phase === "bet" || view.phase === "play";
  return (seat: SeatView): RailSeat => {
    const p = view.players[seat.id];
    const lit = p.change !== null && p.change !== 0;
    return {
      // Less what the house has lent, like the points at the top and in the end: that is how somebody stands.
      sub: p.honour ? "broke" : `${p.net}`.replace("-", "\u2212"),
      mark: lit ? (p.change! > 0 ? "good" : "bad") : p.honour ? "bad" : undefined,
      ...(asking && p.done ? { badge: "\u2713", badgeName: "Done" } : {}),
      mood: p.change ? (p.change > 0 ? "win" : "sad") : asking && !p.done ? "think" : "idle",
      active: asking && !p.done && Object.values(view.players).filter((x) => !x.done).length === 1 && Object.keys(view.players).length > 1,
      front: frontOf(view, p),
    };
  };
}

/* ------------------------------------------------------------------ */
/* The dealer's side                                                   */
/* ------------------------------------------------------------------ */

function House({ view, children }: Pick<Props, "view"> & { children?: ReactNode }) {
  const { dealer } = view;
  return (
    <Table index={dealer.character} mood={dealerMood(view)} says={dealerSays(view)} flat={!!children}>
      {children ?? (
        <>
          <DealerCards cards={dealer.cards} turned={view.phase === "dealer"} />
          <b key={dealer.text} className="bj-count" data-tone={dealer.bust ? "bust" : dealer.blackjack ? "blackjack" : undefined} data-long={/ or /.test(dealer.text) ? "" : undefined}>
            {dealer.blackjack ? "21" : dealer.bust ? dealer.total : dealer.text}
          </b>
        </>
      )}
    </Table>
  );
}

/* ------------------------------------------------------------------ */
/* My side                                                             */
/* ------------------------------------------------------------------ */

/** One of my hands: large, with what it counts and what hangs on it. */
function MyHand({ hand, lit, two, paid, honour, hush }: { hand: HandView; lit: boolean; two: boolean; paid: boolean; honour: boolean; /** The button says that it is a blackjack. */ hush: boolean }) {
  const { win, blackjack } = wouldWin(hand.stake);
  // The line over the cards says why. Here it is only how much.
  const brought = paid && hand.change !== null;
  const label = brought ? (hand.change ? signed(hand.change) : "\u00b10") : hand.bust ? "Too many" : hand.blackjack && !hush ? "Blackjack!" : null;
  return (
    <div className="bj-hand" data-two={two ? "" : undefined} data-lit={lit ? "" : undefined} data-now={paid ? (hand.outcome ?? undefined) : hand.bust ? "bust" : hand.blackjack ? "blackjack" : undefined}>
      <span className="bj-row" style={{ "--n": hand.cards.length } as CSSProperties}>
        {hand.cards.map((card) => (
          <span key={card} data-new="mine">
            <CardFace card={card} />
          </span>
        ))}
      </span>
      <span className="bj-tells">
        <b key={hand.text} className="bj-count" data-long={/ or /.test(hand.text) ? "" : undefined}>
          {hand.blackjack ? 21 : hand.bust ? hand.total : hand.text}
        </b>
        {label && (
          <em data-paid={brought ? "" : undefined}>
            {brought && hand.change! > 0 && <Pile amount={hand.change!} />}
            {label}
          </em>
        )}
        {!(paid || hand.bust) && (
          <span className="bj-stake">
            <Pile amount={hand.stake} />
            {two && <b>{hand.stake}</b>}
            <span>
              {honour ? "free, " : `${hand.stake} `}to win <b>{hand.blackjack ? blackjack : win}</b>
            </span>
          </span>
        )}
      </span>
    </div>
  );
}

function MyHands({ view, me }: { view: View; me: string }) {
  const { hands, active } = view.mine!;
  const two = hands.length > 1;
  const open = opened(view);
  const cards = (
    <div className="bj-mine" data-shown={open ? "" : undefined}>
      {hands.map((hand, i) => (
        <MyHand key={i} hand={hand} two={two} lit={two && active === i} paid={view.players[me].change !== null} honour={view.players[me].honour} hush={!!view.mine!.can} />
      ))}
    </div>
  );
  // As soon as every hand is on the table, there is nothing left to hide.
  if (open) return <div className="pk-secret">{cards}</div>;
  return (
    <Secret
      covered={
        <span className="bj-mine">
          <span className="bj-hand">
            <span className="bj-row" style={{ "--n": 2 } as CSSProperties}>
              <span>
                <CardBack />
              </span>
              <span>
                <CardBack />
              </span>
            </span>
          </span>
        </span>
      }
    >
      {cards}
    </Secret>
  );
}

/** What the two small buttons do, or what is in their way. */
function smallWords(view: View, me: string): { double: string; split: string } {
  const { hands, active, can } = view.mine!;
  const hand = hands[active ?? 0];
  const pair = hands.length === 1 && hand.cards.length === 2 && rankOf(hand.cards[0]) === rankOf(hand.cards[1]);
  const short = view.players[me].honour ? "not with a free bet" : "not enough chips";
  return {
    double: can?.double.can ? `bet ${2 * hand.stake}, one last card` : short,
    split: can?.split.can ? `two hands, ${hand.stake} each` : pair ? short : hands.length > 1 ? "only once" : "only a pair",
  };
}

/** Hit and stand are the largest buttons there are. The other two are only there while they can be used. */
function Buttons({ view, table, me, busy, send, tellWhy }: Pick<Props, "view" | "table" | "me" | "busy" | "send"> & { tellWhy: (why: string | null) => void }) {
  const mine = view.mine!;
  // Which buttons there are says something about the cards, and so do the small words on them.
  const [down] = useCover();
  const { can } = mine;
  const go = (type: Act) => {
    if (!can) return;
    if (can[type].can) void send({ type, act: mine.act });
    else tellWhy(can[type].why);
  };
  const quiet = { visibility: "hidden" } as const;
  if (can && !can.hit.can && !down)
    return (
      <div className="bj-acts">
        <button type="button" className="btn btn-gold bj-huge" data-testid="stand" disabled={busy} onClick={() => go("stand")}>
          Blackjack!
          <small>tap, and don{"\u2019"}t say a word</small>
        </button>
      </div>
    );
  const hand = mine.hands[mine.active ?? 0];
  const first = can && hand.cards.length === 2;
  const words = smallWords(view, me.id);
  return (
    <div className="bj-place">
      <div className="bj-acts" style={can ? undefined : quiet} aria-hidden={can ? undefined : true}>
        <div style={first && !down ? undefined : quiet}>
          <button type="button" className="btn bj-small" data-testid="double" aria-disabled={!can?.double.can} disabled={busy || !can} onClick={() => go("double")}>
            Double
            <small>{words.double}</small>
          </button>
          <button type="button" className="btn bj-small" data-testid="split" aria-disabled={!can?.split.can} disabled={busy || !can} onClick={() => go("split")}>
            Split
            <small>{words.split}</small>
          </button>
        </div>
        <div>
          <button type="button" className="btn btn-gold bj-big" data-testid="hit" disabled={busy || !can} onClick={() => go("hit")}>
            Hit
            <small>{!down && mine.risk !== null ? riskWords(mine.risk) : "one more card"}</small>
          </button>
          <button type="button" className="btn btn-mint bj-big" data-testid="stand" disabled={busy || !can} onClick={() => go("stand")}>
            Stand
            <small>{down || !can ? "stop here" : `stop at ${hand.total}`}</small>
          </button>
        </div>
      </div>
      {view.phase === "play" && !can && <Late table={table} me={me.id} />}
      {view.phase === "deal" && <p className="bj-tip">{tipFor(view.round)}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Betting                                                             */
/* ------------------------------------------------------------------ */

/** The chip goes on the table with the first tap, where it says what it could bring. The button bets it. */
function Betting({ view, table, me, send, busy, usual, onBet }: Props & { usual: number; onBet: (amount: number) => void }) {
  const mine = view.mine!;
  const [down] = useCover();
  const open = mine.bets;
  const [picked, setPicked] = useState<number>(() => mine.bet ?? [...(open ?? [])].reverse().find((b) => b.amount <= usual)?.amount ?? open?.[0].amount ?? 0);
  const bet = open ? picked : (mine.bet ?? 0);
  const { win, blackjack } = wouldWin(bet);
  const same = mine.bet === bet;
  return (
    <PocketTable
      className="bj"
      table={table}
      news={view.news}
      mine={me.waiting}
      rail={<Rail table={table} me={me.id} front="talk" about={about(view)} />}
      ask={askFor(view, plain(view.prompt, table), waitingFor(table, me.id))}
      hand={
        open && (
          <Secret
            covered={
              <span className="bj-chips">
                {open.map((b) => (
                  <span key={b.amount} className="bj-chip">
                    <Coin worth={null} />
                  </span>
                ))}
              </span>
            }
          >
            <div className="bj-chips" role="group" aria-label="Your bet">
              {open.map((b) => (
                <button key={b.amount} type="button" className="bj-chip" data-testid={`bet-${b.amount}`} aria-label={b.all ? `All ${b.amount}` : `${b.amount}`} aria-pressed={picked === b.amount} onClick={() => setPicked(b.amount)}>
                  <Coin worth={b.amount} all={b.all} />
                </button>
              ))}
            </div>
          </Secret>
        )
      }
      actions={
        open && (
          <button
            type="button"
            className="btn btn-gold btn-lg"
            data-testid="bet"
            disabled={busy || same}
            onClick={() => {
              onBet(bet);
              void send({ type: "bet", amount: bet });
            }}
          >
            {down ? "Bet" : `${same ? "You bet" : mine.bet === null ? "Bet" : "Change it to"} ${bet === open.at(-1)!.amount ? "all " : ""}${bet}`}
          </button>
        )
      }
    >
      <House view={view}>
        <span className="bj-spot">{down ? <Coin worth={null} /> : <Pile key={bet} amount={bet} />}</span>
        <dl className="bj-wins">
          <div>
            <dt>Win</dt>
            <dd>{down ? "?" : `+${win}`}</dd>
          </div>
          <div>
            <dt>Blackjack</dt>
            <dd>{down ? "?" : `+${blackjack}`}</dd>
          </div>
        </dl>
      </House>
    </PocketTable>
  );
}

/* ------------------------------------------------------------------ */
/* The screen                                                          */
/* ------------------------------------------------------------------ */

/** The last round and the whole match at once: what everybody had, and what they go home with. */
function Final({ view, table, me }: Props) {
  const { dealer, players } = view;
  const all = table.seats.map((s) => players[s.id]);
  const loans = all.some((p) => p.lent);
  const first = table.seats.filter((s) => players[s.id].place === 1);
  const alone = all.length === 1;
  const title = alone
    ? players[me.id].net > 100
      ? "You beat the house!"
      : players[me.id].net === 100
        ? "You break even."
        : "The house wins."
    : first.length > 1
      ? first.length > 2
        ? first.some((s) => s.id === me.id)
          ? "You share the win!"
          : `${first.length} share the win!`
        : `${first.map((s) => (s.id === me.id ? "You" : s.name)).join(" and ")} share it!`
      : first[0].id === me.id
        ? "You win!"
        : `${first[0].name} wins!`;
  return (
    <PocketScores
      table={table}
      me={me.id}
      title={title}
      columns={loans ? ["Last hand", "Lent"] : ["Last hand"]}
      totalLabel="Chips"
      rows={table.seats.map((s) => {
        const p = players[s.id];
        return {
          who: s.id,
          cells: [
            <span key="hand" className="bj-hands">
              {p.hands!.map((hand, i) => (
                <Shown key={i} hand={hand} shaking={false} />
              ))}
            </span>,
            ...(loans ? [p.lent ? <span key="lent" className="text-coral">{`\u2212${p.lent}`}</span> : ""] : []),
          ],
          change: p.change,
          total: p.net,
          mark: p.change! > 0 ? ("good" as const) : p.change! < 0 ? ("bad" as const) : undefined,
        };
      })}
    >
      {!alone && (
        <div className="bj-best" data-n={all.length} aria-hidden>
          {first.slice(0, 3).map((s) => (
            <Character key={s.id} index={s.avatar} mood="win" still={table.calm} />
          ))}
        </div>
      )}
      <div className="bj-last" data-alone={alone ? "" : undefined}>
        <Dealer index={dealer.character} mood={alone ? (players[me.id].net > 100 ? "sad" : "win") : dealer.bust ? "sad" : "happy"} />
        <span>
          <DealerCards cards={dealer.cards} turned={false} />
          <p>The dealer had {dealer.blackjack ? "a blackjack" : dealer.text}.</p>
        </span>
      </div>
      {players[me.id].place === 1 && !alone && !table.calm && <Confetti />}
    </PocketScores>
  );
}

function Playing(props: Props) {
  const { view, table, me } = props;
  const [why, tellWhy] = useWhy();
  const mine = view.mine!;
  const [down] = useCover();
  const open = opened(view);
  const hush = !down && mine.can && !mine.can.hit.can;
  const lucky = view.phase === "pay" && mine.hands.some((h) => h.outcome === "blackjack");
  return (
    <PocketTable
      className="bj"
      table={table}
      news={view.news}
      mine={me.waiting}
      rail={
        <div className="bj-rail" data-open={open ? "" : undefined} data-show={view.phase === "show" ? "" : undefined}>
          <Rail table={table} me={me.id} front="talk" about={about(view)} />
        </div>
      }
      ask={hush ? "Keep a straight face." : askFor(view, plain(view.prompt, table), waitingFor(table, me.id))}
      why={why}
      hand={<MyHands view={view} me={me.id} />}
      actions={open ? undefined : <Buttons {...props} tellWhy={tellWhy} />}
    >
      <House view={view} />
      {lucky && !table.calm && <Confetti />}
    </PocketTable>
  );
}

export function Pocket(props: Props) {
  const { view, me } = props;
  /** What I bet last time is on the table again: most people don't want to think about it every round. */
  const [usual, setUsual] = useState(10);
  if (view.phase === "over" || (view.phase === "pay" && view.last)) return <PocketTable className="bj" table={props.table} news={view.news} mine={false} sheet={<Final {...props} />} />;
  if (view.phase === "bet") return <Betting key={`${view.round}${me.id}`} {...props} usual={usual} onBet={setUsual} />;
  return <Playing {...props} />;
}
