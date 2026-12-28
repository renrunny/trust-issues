/** Hold'em on the phones: your two cards, what they are worth, and what it costs to stay in. */

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Card } from "@/cards/cards";
import { CardFace } from "@/components/cards/CardFace";
import { plain } from "@/games/_shared/news";
import { cap } from "@/games/_shared/play";
import { Facts, PhoneScreen, Rest, Stepper, Turn } from "@/games/_shared/Phone";
import type { PhoneProps, TableView } from "@/hub/contract";
import { Character, cx, fmt, listNames, signed } from "@/hub/kit";
import { Pile } from "./chips";
import { LADDER, type Kind } from "./hands";
import type { ChoicesView, Move, RaiseView, View } from "./rules";
import { Briefcase, SHARK } from "./scenes";
import { CORE, coreOf, sharesOf, short, unbroken, winOrShare, type Share } from "./words";

type Props = PhoneProps<View, Move>;

const GOLD = "var(--color-gold)";

/** Milliseconds. A tap this soon after the buttons changed was meant for the ones before: the second half of a double tap, or a thumb already on its way. */
const TOO_SOON = 350;

/** Are the buttons that belong to `what` old enough to be meant? For event handlers. */
export function useSettled(what: string): () => boolean {
  const since = useRef(0);
  useEffect(() => {
    since.current = performance.now();
  }, [what]);
  return () => performance.now() - since.current > TOO_SOON;
}

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

/** The five in the middle, small, so that nobody has to look up for them. */
function MiniBoard({ board, core }: { board: readonly Card[]; core: readonly Card[] }) {
  return (
    <div className="he-mini" role="group" aria-label="On the TV">
      {Array.from({ length: 5 }, (_, i) => (board[i] ? <CardFace key={board[i]} card={board[i]} ring={core.includes(board[i]) ? GOLD : undefined} /> : <span key={i} />))}
    </div>
  );
}

/** Every kind of hand, best first. */
export function Rungs({ mine }: { mine: Kind | undefined }) {
  return (
    <ol className="he-ladder">
      {LADDER.map(({ kind, title, example }) => (
        <li key={kind} data-mine={kind === mine ? "" : undefined}>
          <span>
            {title}
            {kind === mine && <small>You are here</small>}
          </span>
          <span className="he-example">
            {example.map((card, i) => (
              <CardFace key={card} card={card} decorative dim={i >= CORE[kind]} />
            ))}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** What beats what, with my own hand marked. For anybody who doesn't play this every week. */
function Ladder({ mine, myTurn, onClose }: { mine: Kind | undefined; /** It has become my turn while I was reading. */ myTurn: boolean; onClose: () => void }) {
  return (
    <PhoneScreen
      actions={
        <button type="button" className={cx("btn btn-lg", myTurn && "btn-gold")} data-testid="ladder-close" onClick={onClose}>
          {myTurn ? "It\u2019s your turn!" : "Back to my cards"}
        </button>
      }
    >
      <h1 className="font-display text-center text-[1.5rem] font-extrabold">What beats what</h1>
      <Rungs mine={mine} />
    </PhoneScreen>
  );
}

/** My two cards, and the best I can make of them. Tapping the words opens the ladder. */
function MyCards({ view, folded, core, onAsk }: { view: View; folded: boolean; core: readonly Card[]; /** Not while a panel is open: then it is about the chips. */ onAsk?: () => void }) {
  const { cards, best } = view.mine!;
  return (
    <div className="he-mine">
      <div className="he-both">
        <div className="he-hand-of-two" key={view.handNo} data-fresh={view.phase === "deal" ? "" : undefined}>
          {cards.map((card) => (
            <span key={card} data-card={card}>
              <CardFace card={card} dim={folded} ring={core.includes(card) ? GOLD : undefined} />
            </span>
          ))}
        </div>
      </div>
      {best && onAsk && (
        <button type="button" className="he-best" data-testid="ladder" onClick={onAsk}>
          <b>{folded ? `You would have ${short(best.name)}` : cap(best.name)}</b>
          <span>What beats what?</span>
        </button>
      )}
    </div>
  );
}

/** What just happened, as on the TV. Long lines stay up there, but their place is kept, so that nothing jumps. */
function LastLine({ view, table, me }: Props) {
  const { did, bet } = view.players[me.id];
  const mine = view.mine!.choices;
  let text = plain(view.news.at(-1)?.text ?? "", table);
  if (view.phase === "deal" && bet > 0) text = `You start with ${fmt(bet)} in the pot, the ${did?.what === "small" ? "small" : "big"} blind.`;
  else if (mine?.noRaise && !mine.callAllIn) text = mine.noRaise;
  else if (text.length > 44) text = "\u00a0";
  return <p className="he-last">{text}</p>;
}

/** Where the buttons will be when it is my turn, so that the cards stay where they are when they appear. */
function NoButtons({ view, folded, allIn }: { view: View; folded: boolean; allIn: boolean }) {
  return <p className="he-idle">{folded ? "You folded. You are back in with the next hand." : allIn && view.phase !== "runout" ? "You are all in. There is nothing left to decide." : null}</p>;
}

/* ------------------------------------------------------------------ */
/* My turn                                                             */
/* ------------------------------------------------------------------ */

/** What is open above my cards. "sure" is the second thought before everything goes in. */
export type Panel = { step: string; mode: "raise" | "sure"; to: number };

export const button = (kind: string, id: string, busy: boolean, onClick: () => void, text: ReactNode) => (
  <button type="button" className={cx("btn btn-lg", kind)} data-testid={id} disabled={busy} onClick={onClick}>
    {text}
  </button>
);

/** Fold, check or call, raise. Whatever would take my last chip only asks. */
export function Buttons({ choices, busy, send, onRaise, onAllIn }: { choices: ChoicesView; busy: boolean; send: (move: Move) => void; onRaise: (raise: RaiseView) => void; onAllIn: () => void }) {
  const { raise } = choices;
  return (
    <div className="he-acts" data-n={1 + Number(choices.fold) + Number(!!raise)}>
      {choices.fold && button("btn-ghost", "fold", busy, () => send({ type: "fold" }), "Fold")}
      {choices.check && button("btn-gold", "check", busy, () => send({ type: "check" }), "Check")}
      {!choices.check && button("btn-gold", "call", busy, choices.callAllIn ? onAllIn : () => send({ type: "call" }), choices.callAllIn ? "Call, all in" : `Call ${fmt(choices.call)}`)}
      {raise && button("", "raise", busy, () => onRaise(raise), raise.min === raise.max ? "All in" : `${cap(raise.word)}\u2026`)}
    </div>
  );
}

function RaisePanel({ raise, to, onChange, onAllIn, keep }: { raise: RaiseView; to: number; onChange: (to: number) => void; onAllIn: () => void; /** What I hold on to. */ keep: number }) {
  return (
    <div className="he-raise">
      <Stepper testid="raise" label={raise.word} value={to} min={raise.min} max={raise.max} step={raise.step} onChange={onChange}>
        <span className="flex items-end justify-center gap-2">
          <Pile amount={to} className="text-[1.7rem]" />
          {fmt(to)}
        </span>
      </Stepper>
      <p className="he-keep">{keep ? `You keep ${fmt(keep)}` : "That is everything you have"}</p>
      <div className="he-picks" role="group" aria-label="Quick amounts">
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

export function Sure({ chips }: { chips: number }) {
  return (
    <div className="he-sure">
      <Pile amount={chips} className="text-[2.6rem]" />
      <p>{fmt(chips)} chips</p>
      <p>Everything you have goes into the middle.</p>
    </div>
  );
}

/** Short enough for one line, whoever it is about. */
function titleOf({ view, table }: Props, choices: ChoicesView | null, panel: Panel | null): string {
  if (panel?.mode === "sure") return "All in?";
  if (panel) return choices?.raise?.word === "bet" ? "How much do you bet?" : "Raise to how much?";
  if (view.phase === "deal") return "Here are your cards";
  if (view.phase === "close") return "The bets go in";
  if (view.phase === "runout") return "No more bets. Look up!";
  if (!choices) return `${table.who(view.turn!).name}\u2019s turn`;
  if (choices.check) return choices.raise ? `Check for free, or ${choices.raise.word}` : "Check for free";
  return `${choices.callAllIn ? "Your last " : ""}${fmt(choices.call)} to stay in`;
}

/** From the deal to the last bet. */
function Playing(props: Props & { onAsk: () => void }) {
  const { view, table, me, send, busy, onAsk } = props;
  const mine = view.mine!;
  const my = view.players[me.id];
  const { choices } = mine;
  // An open panel belongs to one turn. When the next one comes round it is gone by itself.
  const [open, setOpen] = useState<Panel | null>(null);
  const panel = choices && open?.step === table.step ? open : null;
  const show = (mode: Panel["mode"], to: number) => setOpen({ step: table.step, mode, to });
  const settled = useSettled(`${table.step} ${panel?.mode ?? ""}`);
  const go = (move: Move) => {
    if (settled()) void send(move);
  };
  const folded = my.status === "folded";
  const raise = choices?.raise;
  const everything = my.chips + my.bet;

  let actions: ReactNode = <NoButtons view={view} folded={folded} allIn={my.status === "allin"} />;
  if (choices && panel?.mode === "sure") {
    const move: Move = choices.callAllIn ? { type: "call" } : { type: "raise", to: everything };
    actions = (
      <div className="he-acts" data-n="stack">
        {button("btn-coral", "all-in", busy, () => go(move), "Yes, all of it")}
        {button("btn-ghost", "back", busy, () => setOpen(null), "Not yet")}
      </div>
    );
  } else if (choices && raise && panel?.mode === "raise") {
    const all = panel.to >= raise.max;
    actions = (
      <div className="he-acts" data-n="2">
        {button("btn-ghost", "back", busy, () => setOpen(null), "Back")}
        {all
          ? button("btn-coral", "raise-to", busy, () => show("sure", raise.max), `All in, ${fmt(raise.max)}`)
          : button("btn-gold", "raise-to", busy, () => go({ type: "raise", to: panel.to }), `${raise.word === "bet" ? "Bet" : "Raise to"} ${fmt(panel.to)}`)}
      </div>
    );
  } else if (choices) {
    actions = <Buttons choices={choices} busy={busy} send={go} onRaise={(r) => show(r.min === r.max ? "sure" : "raise", r.min)} onAllIn={() => show("sure", everything)} />;
  }

  // While the last cards are turned over there is nothing to decide, and the phone doesn't tell before the TV does.
  const watch = view.phase === "runout";
  const core = mine.best && !folded && !watch ? coreOf(mine.best.five) : [];
  return (
    <PhoneScreen actions={actions}>
      <Turn mine={!!choices} title={titleOf(props, choices, panel)} />
      {panel?.mode === "sure" ? (
        <Sure chips={my.chips} />
      ) : panel && raise ? (
        <RaisePanel raise={raise} to={panel.to} onChange={(to) => show("raise", to)} onAllIn={() => show("sure", raise.max)} keep={everything - panel.to} />
      ) : (
        <>
          <Facts
            items={[
              { label: "Pot", value: fmt(view.pot) },
              ...(!choices && mine.price !== null && my.status === "in" ? [{ label: "To stay in", value: mine.price ? fmt(mine.price) : "Free" }] : []),
              { label: "Your chips", value: my.status === "allin" ? "All in" : fmt(my.chips), tone: my.status === "allin" ? "coral" : "gold" },
              ...(my.debt ? [{ label: "You owe", value: fmt(my.debt) }] : []),
            ]}
          />
          {!watch && <MiniBoard board={view.board} core={core} />}
          {!watch && <LastLine {...props} />}
        </>
      )}
      <MyCards view={view} folded={folded} core={core} onAsk={panel || watch ? undefined : onAsk} />
    </PhoneScreen>
  );
}

/* ------------------------------------------------------------------ */
/* Not my turn for a while                                             */
/* ------------------------------------------------------------------ */

/** "Grandma Jo and Sam" */
const names = (ids: readonly string[], table: TableView) => listNames(ids.map((id) => table.who(id).name));

/** The pot has gone to somebody. If hands were compared the TV shows it first, and the phone keeps quiet for that long. */
function Outcome({ view, table, me }: Props) {
  const { pots, change, by } = view.result!;
  const my = view.players[me.id];
  const shares = sharesOf(pots);
  const mine = shares.filter((share) => share.who.includes(me.id));
  const won = pots.reduce((sum, pot) => sum + (pot.won[me.id] ?? 0), 0);
  const [first, ...rest] = mine.length ? [...mine, ...shares.filter((share) => !mine.includes(share))] : shares;
  const says = ({ who, amount }: Share) => `${names(who, table)} ${winOrShare(who)} ${fmt(amount)}`;
  const how = [by === "folds" ? "Everybody else folded." : first.hand ? `With ${first.hand}.` : "", ...rest.map((share) => `${says(share)}${share.hand ? ` with ${short(share.hand)}` : ""}.`)];
  const had = !won && view.shown[me.id];
  if (had) how.push(`You had ${had.name}.`);
  const plus = change[me.id];
  return (
    <div className="he-after" data-by={by}>
      <Rest title={table.results?.headline ?? (won ? `You win ${fmt(won)}!` : says(first))} sub={how.join(" ")}>
        <Character index={me.avatar} mood={won ? "win" : had ? "sad" : "idle"} className="text-[9rem]" />
        {plus !== undefined && (
          <Facts
            items={[
              { label: "This hand", value: signed(plus), tone: plus > 0 ? "mint" : plus < 0 ? "coral" : undefined },
              { label: "Your chips", value: fmt(my.chips), tone: "gold" },
              ...(my.debt ? [{ label: "You owe", value: fmt(my.debt) }] : []),
            ]}
          />
        )}
      </Rest>
      {by === "showdown" && <p className="he-look-up">Cards on the table. Look up!</p>}
    </div>
  );
}

function AtTheShark({ view, table, me }: Props) {
  const { lent, out } = view.shark!;
  if (!lent.includes(me.id)) {
    const title = lent.length ? `${names(lent, table)} ${lent.length > 1 ? "need" : "needs"} a loan` : `${names(out, table)} ${out.length > 1 ? "are" : "is"} out`;
    return (
      <Rest title={title} sub="The next hand is coming.">
        <Character index={table.who([...lent, ...out][0]).avatar} mood="sad" className="text-[9rem]" />
      </Rest>
    );
  }
  const { debt } = view.players[me.id];
  return (
    <Rest title="500 chips for you" sub={`From the Loan Shark. You owe him ${fmt(debt)}, and he takes it off your chips at the end.${debt >= 1000 ? " He won\u2019t lend you any more." : ""}`}>
      <div className="flex items-end">
        <Briefcase className="-mr-6 text-[8.5rem]" />
        <Character index={SHARK} mood="sly" flip className="text-[10rem]" />
      </div>
    </Rest>
  );
}

function Out({ view, table, me }: Props) {
  const leader = table.seats.find((s) => view.players[s.id].place === 1);
  return (
    <Rest title="You are out" sub={`No chips, and no more credit. ${leader ? `${leader.name} is in the lead. ` : ""}Enjoy the show on the TV.`}>
      <Character index={me.avatar} mood="sad" className="text-[10rem]" />
    </Rest>
  );
}

export function Phone(seated: Props) {
  const props = { ...seated, table: unbroken(seated.table) };
  const { view, me } = props;
  /** The hand in which I asked what beats what. With the next one the list is gone by itself. */
  const [asked, setAsked] = useState(0);
  if (view.shark && !view.shark.out.includes(me.id) && view.players[me.id].status !== "out") return <AtTheShark {...props} />;
  if (view.players[me.id].status === "out" && !view.result) return <Out {...props} />;
  if (view.result) return <Outcome {...props} />;
  if (asked === view.handNo && view.mine?.best) return <Ladder mine={view.mine.best.kind} myTurn={!!view.mine.choices} onClose={() => setAsked(0)} />;
  return <Playing {...props} onAsk={() => setAsked(view.handNo)} />;
}
