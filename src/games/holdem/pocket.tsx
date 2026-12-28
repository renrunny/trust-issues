"use client";

/** Hold'em without a TV: everybody's chips along the top, the five cards in the middle, my two at the bottom. */

import { useEffect, useState, type ReactNode } from "react";
import type { Card } from "@/cards/cards";
import { CardBack, CardFace } from "@/components/cards/CardFace";
import { plain } from "@/games/_shared/news";
import { Stepper } from "@/games/_shared/Phone";
import { cap, type News } from "@/games/_shared/play";
import { PocketMoment, PocketScores, PocketTable, Rail, Secret, useCover, type RailSeat } from "@/games/_shared/Pocket";
import type { PocketProps, SeatView, TableView } from "@/hub/contract";
import { Avatar, Character, Confetti, fmt, listNames } from "@/hub/kit";
import { Sheet } from "@/hub/phone/Sheet";
import { Pile } from "./chips";
import { Buttons, button, Rungs, Sure, useSettled, type Panel } from "./phone";
import type { ChoicesView, Move, RaiseView, ShownHand, View } from "./rules";
import { Briefcase, pushOf, SHARK, sharkSays } from "./scenes";
import { wonBy } from "./seats";
import { Board } from "./table";
import { coreOf, sharesOf, short, unbroken, winOrShare, type Share } from "./words";

type Props = PocketProps<View, Move>;

const GOLD = "var(--color-gold)";

/** The cards are turned up first. Nothing says who wins until everybody has had time to look for themselves. */
const LOOK_MS = 2000;

function useTold(view: View, step: string): boolean {
  const compare = view.phase === "showdown";
  const [told, setTold] = useState("");
  const [now, setNow] = useState({ step, phase: view.phase, open: false });
  // When the last cards decided it, the hands have been lying there for a while and everybody has seen this coming.
  if (now.step !== step) setNow({ step, phase: view.phase, open: now.phase === "runout" });
  useEffect(() => {
    if (!compare) return;
    const timer = setTimeout(() => setTold(step), LOOK_MS);
    return () => clearTimeout(timer);
  }, [compare, step]);
  return !compare || now.open || told === step;
}

/** The last cards turn over slowly (.he-turned[data-slow]). Until one is face up, neither the news nor the chances may give it away. */
const TURN_MS = 1350;

/** What can be known by now: the view, but with the news and the open hands of the step before for as long as a card is still turning. */
function useTurned(view: View, step: string): View {
  const [seen, setSeen] = useState(step);
  const [before, setBefore] = useState(view);
  const turning = view.phase === "runout" && before.phase === "runout" && seen !== step;
  if (!turning && before !== view) setBefore(view);
  useEffect(() => {
    if (seen === step) return;
    const timer = setTimeout(() => setSeen(step), TURN_MS);
    return () => clearTimeout(timer);
  }, [seen, step]);
  return turning ? { ...view, news: before.news, shown: before.shown } : view;
}

/* ------------------------------------------------------------------ */
/* Everybody                                                           */
/* ------------------------------------------------------------------ */

/** Two cards turned up in front of their owner. */
function Open({ hand, told, won }: { hand: ShownHand; told: boolean; won: boolean }) {
  const core = told && hand.best ? coreOf(hand.five) : [];
  return (
    <span className="he-pk-open" data-lost={told && !won ? "" : undefined}>
      {hand.cards.map((card) => (
        <CardFace key={card} card={card} ring={core.includes(card) ? GOLD : undefined} />
      ))}
    </span>
  );
}

const WORDS: Partial<Record<string, string>> = { check: "Check", fold: "Fold" };

function about(view: View, told: boolean) {
  const compare = view.phase === "showdown";
  return (seat: SeatView): RailSeat => {
    const p = view.players[seat.id];
    const hand = view.shown[seat.id];
    const won = wonBy(view, seat.id);
    const lit = !!view.result && told && won > 0;
    const two = view.smallBlind === view.dealer;
    const badge = view.phase === "shark" ? undefined : view.dealer === seat.id ? "D" : !two && view.smallBlind === seat.id ? "S" : view.bigBlind === seat.id ? "B" : undefined;
    let front: ReactNode;
    if (hand) front = <Open hand={hand} told={compare && told} won={won > 0} />;
    else if (won) front = <Bet amount={won} plus />;
    else if (p.bet > 0) front = <Bet amount={p.bet} all={p.status === "allin"} sweep={view.phase === "close"} />;
    else if (p.did && WORDS[p.did.what] && view.phase !== "won") front = <span className="he-pk-word">{WORDS[p.did.what]}</span>;
    return {
      // What they have won is added to the pile only once it has been said.
      sub: p.status === "out" ? "out" : p.status === "allin" ? "All in" : fmt(p.chips - (told ? 0 : won)),
      mark: p.status === "allin" ? "bad" : lit ? "good" : undefined,
      badge,
      badgeName: badge && { D: "Dealer", S: "Small blind", B: "Big blind" }[badge],
      dim: p.status === "folded" || p.status === "out" || seat.gone,
      mood: lit ? "win" : compare && told && hand ? "sad" : view.turn === seat.id ? "think" : p.status === "allin" ? "shock" : undefined,
      active: view.turn === seat.id || lit,
      front,
    };
  };
}

/** Chips in front of somebody, with what they come to. */
function Bet({ amount, plus, all, sweep }: { amount: number; plus?: boolean; all?: boolean; sweep?: boolean }) {
  return (
    <span className="he-pk-bet" data-plus={plus ? "" : undefined} data-all={all ? "" : undefined} data-sweep={sweep ? "" : undefined}>
      <Pile amount={amount} />
      <b>{`${plus ? "+" : ""}${fmt(amount)}`}</b>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* The middle                                                          */
/* ------------------------------------------------------------------ */

const both = ({ small, big }: View["blinds"]) => `${fmt(small)}/${fmt(big)}`;

/** The pot, large. On either side what is good to know, or the side pots once there are any. */
function Pots({ view }: { view: View }) {
  if (view.pots.length > 1)
    return (
      <div className="he-pk-pots" data-many={view.pots.length > 3 ? "" : undefined}>
        {view.pots.map((pot, i) => (
          <p key={i}>
            <small>{i ? `Side pot${view.pots.length > 2 ? ` ${i}` : ""}` : "Main pot"}</small>
            <b>{fmt(pot.amount)}</b>
          </p>
        ))}
      </div>
    );
  return (
    <div className="he-pk-pots">
      <p>
        <small>Hand</small>
        <b>{view.last ? "Last" : view.hands ? `${view.handNo} of ${view.hands}` : view.handNo}</b>
      </p>
      <p className="he-pk-pot" data-gone={view.pot ? undefined : ""}>
        {view.pots[0] && <Pile amount={view.pots[0].amount} />}
        <span>
          <small>Pot</small>
          <b>{fmt(view.pot)}</b>
        </span>
      </p>
      <p>
        <small>Blinds</small>
        <b>{both(view.blinds)}</b>
      </p>
    </div>
  );
}

/** Somebody has just pushed everything in. It goes away by itself, because the next player is already thinking about it. */
function Push({ view, table }: Pick<Props, "view" | "table">) {
  const push = pushOf(view);
  if (!push) return null;
  return (
    <div key={push.n} className="he-flash">
      <PocketMoment table={table} tone="coral" who={push.who} title="All in!" sub="On two secret cards." />
    </div>
  );
}

/** No more bets, only luck: who is ahead, and how it changes with every card. */
function Race({ view, table, me }: Pick<Props, "view" | "table" | "me">) {
  const runners = Object.entries(view.shown);
  const most = Math.max(...runners.map(([, hand]) => hand.chance ?? 0));
  return (
    <ul className="he-pk-race" data-many={runners.length > 3 ? "" : undefined} aria-label="Chances to win">
      {runners.map(([id, hand]) => (
        <li key={id} data-best={hand.chance === most ? "" : undefined}>
          <Avatar index={table.who(id).avatar} mood={hand.chance === most ? "happy" : "shock"} />
          <div>
            <p>
              {id === me.id ? "You" : table.who(id).name}
              <small>{short(hand.name)}</small>
            </p>
            <i aria-hidden>
              <span style={{ transform: `scaleX(${(hand.chance ?? 0) / 100})` }} />
            </i>
          </div>
          <b>{hand.chance}%</b>
        </li>
      ))}
    </ul>
  );
}

/** Losing this much in one hand hurts. */
const OUCH = 400;

/** Who gets the pot, and what for. */
function Verdict({ view, table, me }: Pick<Props, "view" | "table" | "me">) {
  const { pots, change } = view.result!;
  // The best hand is the news, and if it won more than one pot, the biggest of them.
  const all = sharesOf(pots);
  const best = all[0].hand;
  const each = (share: Share) => share.amount / share.who.length;
  const [first, ...rest] = [...all].sort((a, b) => Number(b.hand === best) - Number(a.hand === best) || each(b) - each(a));
  const name = (id: string) => (id === me.id ? "You" : table.who(id).name);
  const says = ({ who, amount }: Share) => {
    const verb = who.length === 1 && who[0] === me.id ? "win" : winOrShare(who);
    // Me first, or it would be "Maya and You".
    const named = [...who].sort((a, b) => Number(b === me.id) - Number(a === me.id)).map(name);
    return `${who.length > 3 ? `${who.length} players` : listNames(named)} ${verb} ${fmt(amount)}`;
  };
  const mine = view.shown[me.id];
  const lost = mine && !wonBy(view, me.id);
  const gone = -change[me.id];
  // Two hands that sound the same are told apart by the rest of the name.
  const had = mine && first.hand && short(mine.name) !== short(first.hand) ? short(mine.name) : mine?.name;
  const many = rest.length > 0 || first.who.length > 1;
  return (
    <div className="he-pk-verdict" data-many={many ? "" : undefined} data-two={first.who.length > 1 ? "" : undefined} data-mine={first.who.join() === me.id ? "" : undefined}>
      <div>
        {first.who.slice(0, 2).map((id) => (
          <Character key={id} index={table.who(id).avatar} mood="win" />
        ))}
        <p>
          <b>{says(first)}</b>
          {/* The cards themselves are lit, so the short name will do where it has to. */}
          <span>{first.hand ? `with ${many ? short(first.hand) : first.hand}` : "that nobody else could win"}</span>
        </p>
      </div>
      {rest.map((share) => (
        <p key={share.who.join()}>
          <b>{says(share)}</b> {share.hand ? `with ${short(share.hand)}` : ""}
        </p>
      ))}
      {lost ? (
        <p>
          {/* On one line, if there is more to tell than one winner. */}
          You had {had}. {gone > 0 && (!many || had!.length < 20) && `${gone >= OUCH ? "Ouch: " : "That is "}${fmt(gone)} gone.`}
        </p>
      ) : null}
    </div>
  );
}

/** The gentleman with the briefcase, and whoever has nothing left. */
function Shark({ view, table, me }: Pick<Props, "view" | "table" | "me">) {
  const { lent, out } = view.shark!;
  const all = [...lent, ...out];
  return (
    <div className="he-pk-shark" role="status">
      <p>{sharkSays(view)}</p>
      <div data-crowd={all.length > 1 ? "" : undefined}>
        <ul data-many={all.length > 2 ? "" : undefined}>
          {all.map((id) => (
            <li key={id}>
              {all.length > 2 ? <Avatar index={table.who(id).avatar} mood="sad" /> : <Character index={table.who(id).avatar} mood={lent.includes(id) ? "sad" : "shock"} />}
              <b>{id === me.id ? "You" : table.who(id).name}</b>
              <small data-out={lent.includes(id) ? undefined : ""}>{lent.includes(id) ? `${id === me.id ? "owe" : "owes"} ${fmt(view.players[id].debt)}` : id === me.id ? "are out" : "is out"}</small>
            </li>
          ))}
        </ul>
        <Character index={SHARK} mood={lent.length ? "sly" : "deadpan"} flip className="he-pk-lender" />
        <Briefcase shut={!lent.length} className="he-pk-case" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* My own part                                                         */
/* ------------------------------------------------------------------ */

/** My two cards with what I have beside them. The words are a secret as well, so they turn over with the cards. */
function MyCards({ view, me, onAsk }: { view: View; me: string; onAsk: () => void }) {
  const { cards, best } = view.mine!;
  const { status, debt } = view.players[me];
  const folded = status === "folded";
  const core = best && !folded ? coreOf(best.five) : [];
  if (!cards.length) return null;
  const owes = debt > 0 && <small className="he-pk-debt">You owe {fmt(debt)}</small>;
  return (
    <Secret
      covered={
        <span className="he-pk-mine">
          <span className="he-pk-two">
            <CardBack />
            <CardBack />
          </span>
        </span>
      }
    >
      <div className="he-pk-mine">
        <div className="he-pk-two" key={view.handNo} data-fresh={view.phase === "deal" ? "" : undefined}>
          {cards.map((card: Card) => (
            <span key={card} data-card={card}>
              <CardFace card={card} dim={folded} ring={core.includes(card) ? GOLD : undefined} />
            </span>
          ))}
        </div>
        {best && (
          <button type="button" className="he-pk-best" data-testid="ladder" onClick={onAsk}>
            <small>{folded ? "You would have" : "You have"}</small>
            <b>{folded ? short(best.name) : cap(best.name)}</b>
            <span>What beats what?</span>
            {owes}
          </button>
        )}
      </div>
    </Secret>
  );
}

/** How much. In the place of my cards, so that the table stays in sight. */
function HowMuch({ raise, to, keep, onChange, onAllIn }: { raise: RaiseView; to: number; keep: number; onChange: (to: number) => void; onAllIn: () => void }) {
  return (
    <div className="he-pk-raise">
      <Stepper testid="raise" label={raise.word} value={to} min={raise.min} max={raise.max} step={raise.step} onChange={onChange}>
        <span className="he-pk-amount">
          <Pile amount={to} />
          {fmt(to)}
        </span>
        <small>{keep ? `You keep ${fmt(keep)}` : "That is everything"}</small>
      </Stepper>
      <div className="he-pk-picks" role="group" aria-label="Quick amounts">
        {raise.picks.map((pick) => (
          <button key={pick.label} type="button" data-testid={`pick-${pick.to}`} aria-pressed={pick.to === to} data-all={pick.to === raise.max ? "" : undefined} onClick={() => (pick.to === raise.max ? onAllIn() : onChange(pick.to))}>
            {pick.label}
            <b>{fmt(pick.to)}</b>
          </button>
        ))}
      </div>
    </div>
  );
}

/** What beats what. Which of them is mine is a secret, too. */
function Ladder({ view, onClose }: { view: View; onClose: () => void }) {
  const [down] = useCover();
  const turn = !!view.mine!.choices;
  return (
    <Sheet label="What beats what" onClose={onClose}>
      <div className="he-pk-ladder">
        <h2 className="font-display text-center text-[1.5rem] font-extrabold">What beats what</h2>
        <Rungs mine={down ? undefined : view.mine!.best?.kind} />
        <button type="button" className="btn btn-gold btn-block" data-testid="ladder-close" onClick={onClose}>
          {turn ? "It\u2019s your turn!" : "Back to the table"}
        </button>
      </div>
    </Sheet>
  );
}

/** What somebody else is thinking about. One line, or the cards would move. */
function needs(view: View, name: string): string {
  const { chips, bet } = view.players[view.turn!];
  const price = view.high - bet;
  if (price <= 0) return `${name} can check or ${view.high ? "raise" : "bet"}.`;
  return price < chips ? `${name} needs ${fmt(price)} to stay in.` : `${name}\u2019s last ${fmt(chips)} to stay in.`;
}

/** The line above my cards. */
function askFor({ view, table, me }: Props, choices: ChoicesView | null, panel: Panel | null): string {
  if (panel?.mode === "sure") return "All in?";
  if (panel) return choices?.raise?.word === "bet" ? "How much do you bet?" : "Raise to how much?";
  if (choices?.check) return choices.raise ? `Check for free, or ${choices.raise.word}.` : "Checking is free.";
  if (choices) return `${choices.callAllIn ? "Your last " : ""}${fmt(choices.call)} to stay in.`;
  if (view.turn) return needs(view, table.who(view.turn).name);
  if (view.phase === "deal") return "Here are your cards.";
  if (view.phase === "close") return "The bets go into the pot.";
  if (view.phase === "won") return wonBy(view, me.id) ? `You win ${fmt(wonBy(view, me.id))}!` : "The next hand is coming.";
  return plain(view.prompt, table);
}

/** Where the buttons will be when it is my turn, so that the cards stay where they are. */
function idle(view: View, me: string): string | null {
  const { status } = view.players[me];
  if (status === "out") return "You are out of chips and out of credit. Enjoy the show.";
  if (view.phase === "won") return null;
  if (status === "folded") return "You folded. You are back in with the next hand.";
  return status === "allin" ? "You are all in. There is nothing left to decide." : null;
}

/* ------------------------------------------------------------------ */
/* The screen                                                          */
/* ------------------------------------------------------------------ */

/** Chips less loans, and the best pot of the night. */
function Count({ view, table, me }: Props) {
  const rows = view.summary!;
  const loans = rows.some((r) => r.debt > 0);
  const top = view.biggest;
  // With more people the scores need the room.
  const gent = loans && rows.length < 6;
  return (
    <PocketScores
      table={table}
      me={me.id}
      title={plain(view.news.at(-1)!.text, table)}
      columns={loans ? ["Chips", "Loan"] : []}
      rows={rows.map((r) => ({
        who: r.id,
        cells: loans ? [fmt(r.chips), r.debt ? <span key="debt" className="text-coral">{`\u2212${fmt(r.debt)}`}</span> : ""] : [],
        total: r.score,
        mark: r.place === 1 ? "good" : undefined,
      }))}
      foot={top && `Biggest pot: ${fmt(top.amount)} for ${listNames(top.winners.map((id) => (id === me.id ? "you" : table.who(id).name)))}${top.hand ? ` with ${short(top.hand)}` : ""}.`}
    >
      {gent && (
        <div className="he-pk-owed">
          <Character index={SHARK} mood="sly" />
          <p>Now, about my money.</p>
        </div>
      )}
    </PocketScores>
  );
}

/** At a showdown the middle says who wins, so the line of news has the small print, and nothing at all before that. */
function newsFor(view: View, told: boolean): News[] {
  if (view.phase !== "showdown") return view.news;
  const last = view.news.at(-1)!;
  const before = view.news.slice(0, -1);
  return told && view.result!.note ? [...before, { ...last, text: view.result!.note }] : before;
}

export function Pocket(seated: Props) {
  const table: TableView = unbroken(seated.table);
  const view = useTurned(seated.view, table.step);
  const props = { ...seated, table, view };
  const { me, send, busy } = props;
  const told = useTold(view, table.step);
  /** The hand in which I asked what beats what. With the next one the list is gone by itself. */
  const [ladder, setLadder] = useState(0);
  // An open panel belongs to one turn. When the next one comes round it is gone by itself.
  const [open, setOpen] = useState<Panel | null>(null);
  const choices = view.mine?.choices ?? null;
  const panel = choices && open?.step === table.step ? open : null;
  const settled = useSettled(`${table.step} ${panel?.mode ?? ""}`);

  if (view.phase === "count" || view.phase === "over") return <PocketTable table={table} news={view.news} mine={false} sheet={<Count {...props} />} />;

  const rail = (
    <div className="he-pk-rail" data-many={table.seats.length > 5 ? "" : undefined}>
      <Rail table={table} me={me.id} front="talk" about={about(view, told)} />
    </div>
  );
  const frame = { table, news: newsFor(view, told), mine: me.waiting, rail };
  if (view.shark) return <PocketTable {...frame}>{<Shark {...props} />}</PocketTable>;

  const board = (
    <div className="he-pk-board">
      <Board view={view} />
    </div>
  );
  if (view.phase === "runout" || view.phase === "showdown")
    return (
      <PocketTable {...frame}>
        {board}
        {!view.result ? (
          <>
            <Pots view={view} />
            <Race {...props} />
          </>
        ) : told ? (
          <>
            {wonBy(view, me.id) > 0 && <Confetti />}
            <Verdict {...props} />
          </>
        ) : (
          <p className="he-pk-look">Cards on the table!</p>
        )}
      </PocketTable>
    );

  const my = view.players[me.id];
  const raise = choices?.raise;
  const everything = my.chips + my.bet;
  const show = (mode: Panel["mode"], to: number) => setOpen({ step: table.step, mode, to });
  const go = (move: Move) => {
    if (settled()) void send(move);
  };
  let hand: ReactNode = <MyCards view={view} me={me.id} onAsk={() => setLadder(view.handNo)} />;
  let actions: ReactNode = <p className="he-idle">{idle(view, me.id)}</p>;
  if (choices && panel?.mode === "sure") {
    const move: Move = choices.callAllIn ? { type: "call" } : { type: "raise", to: everything };
    hand = <Sure chips={my.chips} />;
    actions = (
      <div className="he-acts" data-n="2">
        {button("btn-ghost", "back", busy, () => setOpen(null), "Not yet")}
        {button("btn-coral", "all-in", busy, () => go(move), "Yes, all of it")}
      </div>
    );
  } else if (raise && panel) {
    const all = panel.to >= raise.max;
    hand = <HowMuch raise={raise} to={panel.to} keep={everything - panel.to} onChange={(to) => show("raise", to)} onAllIn={() => show("sure", raise.max)} />;
    actions = (
      <div className="he-acts" data-n="2">
        {button("btn-ghost", "back", busy, () => setOpen(null), "Back")}
        {all
          ? button("btn-coral", "raise-to", busy, () => show("sure", raise.max), "All in")
          : button("btn-gold", "raise-to", busy, () => go({ type: "raise", to: panel.to }), `${raise.word === "bet" ? "Bet" : "Raise to"} ${fmt(panel.to)}`)}
      </div>
    );
  } else if (choices) {
    actions = <Buttons choices={choices} busy={busy} send={go} onRaise={(r) => show(r.min === r.max ? "sure" : "raise", r.min)} onAllIn={() => show("sure", everything)} />;
  }
  return (
    <>
      <PocketTable
        {...frame}
        ask={askFor(props, choices, panel)}
        hand={
          <div className="he-pk-own" data-panel={panel ? "" : undefined}>
            {hand}
          </div>
        }
        actions={actions}
        moment={<Push {...props} />}
      >
        {board}
        <Pots view={view} />
      </PocketTable>
      {ladder === view.handNo && view.mine?.best && <Ladder view={view} onClose={() => setLadder(0)} />}
    </>
  );
}
