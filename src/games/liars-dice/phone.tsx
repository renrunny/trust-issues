"use client";

/** The phone: your own dice, and then either a bid to make, a bid to doubt, or something to watch on the TV. */

import { useEffect, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { Die } from "@/games/_shared/Die";
import { plain } from "@/games/_shared/news";
import { PhoneScreen, Stepper, Turn, useWhy, Why } from "@/games/_shared/Phone";
import type { PhoneProps, TableView } from "@/hub/contract";
import { Avatar, Character, cx, type Mood } from "@/hub/kit";
import { BidFace, DiceLeft, Returning } from "./art";
import { verdictAt } from "./pace";
import type { Mine, Move, Raise, View } from "./rules";
import { bidWords, diceWords, faceName, hiddenWords, holdWords } from "./words";

type Props = PhoneProps<View, Move>;

/**
 * Notes are a headline and an explanation: "You start. How many of one number are there?" They are split before the names are
 * filled in, because "Sam B. is thinking" is one sentence.
 */
function split(note: string, table: TableView): { title: string; sub?: string } {
  const [title, ...rest] = note.split(/(?<=[.?!]) /);
  return { title: plain(title.replace(/\.$/, ""), table), sub: rest.length ? plain(rest.join(" "), table) : undefined };
}

/** False until the TV has finished counting, so that nobody's phone gives the end away. */
function useCounted(key: string, seconds: number | null): boolean {
  const [done, setDone] = useState<string | null>(null);
  useEffect(() => {
    if (seconds === null) return;
    const timer = setTimeout(() => setDone(key), seconds * 1000);
    return () => clearTimeout(timer);
  }, [key, seconds]);
  return done === key;
}

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

/** "You hold 2 fours. 9 dice are hidden." Breaks between the two sentences if it has to. */
function Help({ text }: { text: string }) {
  return (
    <p className="ld-help">
      {text.split(/(?<=\.) /).map((sentence) => (
        <span key={sentence}>{sentence} </span>
      ))}
    </p>
  );
}

/** The bid on the table, as large as on the TV. */
function Claimed({ view, children }: { view: View; children?: ReactNode }) {
  if (!view.bid) return null;
  return (
    <div className="ld-claimed">
      <BidFace key={view.bids.length} count={view.bid.count} face={view.bid.face} />
      {children}
    </div>
  );
}

/**
 * What is under your own cup. The ones that count towards the bid on the table have a gold edge, or those that count towards
 * `picking`, the number somebody is about to bid on. The dice tumble when they are new, and never again after the first bid:
 * that would look like another roll.
 */
function MyDice({ view, mine, picking }: { view: View; mine: Mine; picking?: number }) {
  const face = picking ?? view.bid?.face;
  const counts = (die: number) => face !== undefined && (die === face || (view.wild && die === 1));
  const ones = view.wild ? mine.dice.filter((die) => die === 1).length : 0;
  return (
    <div className="ld-mine">
      <div className="ld-tray" key={view.round} style={{ fontSize: mine.dice.length > 3 ? "3.2rem" : "4.5rem" }} data-testid="my-dice">
        {mine.dice.map((die, i) => (
          <Die key={i} value={die} rolling={!view.bid} style={{ "--i": i } as CSSProperties} ring={counts(die) ? "var(--color-gold)" : undefined} />
        ))}
      </div>
      {mine.help && <Help text={picking ? `${holdWords(mine.holds[picking], ones, picking)} ${hiddenWords(mine.hidden)}` : mine.help} />}
    </div>
  );
}

/** Everybody else, starting with whoever plays after you: what they said last, and how many dice they have. */
function Others({ view, table, me }: { view: View; table: TableView; me: string }) {
  const at = view.seats.findIndex((s) => s.id === me);
  const others = [...view.seats.slice(at + 1), ...view.seats.slice(0, at)];
  return (
    <ul className="ld-others" data-many={others.length > 5 ? "" : undefined} data-small={view.diceEach > 3 ? "" : undefined}>
      {others.map((s) => {
        const who = table.who(s.id);
        return (
          <li key={s.id} data-turn={view.turn === s.id ? "" : undefined} data-bid={view.bid?.who === s.id ? "" : undefined} data-without={s.dice ? undefined : ""}>
            <Avatar index={who.avatar} mood={view.turn === s.id ? "think" : "idle"} dim={!s.dice} className="text-[1.05rem]" />
            <b>{who.name}</b>
            {s.lastBid && <BidFace count={s.lastBid.count} face={s.lastBid.face} />}
            {s.status === "in" ? <DiceLeft left={s.dice} of={view.diceEach} /> : <small>{s.status === "ghost" ? "ghost" : "out"}</small>}
          </li>
        );
      })}
    </ul>
  );
}

/** One big face, one big line, one small one. For everything that happens on the TV. */
function Watch({ avatar, mood, pale, title, sub, tone, children }: { avatar: number; mood: Mood; pale?: boolean; title: string; sub?: string; tone?: "mint" | "coral" | "gold"; children?: ReactNode }) {
  return (
    <div className="ld-watch">
      <span className={cx("ld-face", pale && "ld-pale")}>
        <Character index={avatar} mood={mood} />
      </span>
      <h1 className={cx("font-display", tone && `text-${tone}`)}>{title}</h1>
      {sub && <p>{sub}</p>}
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Your turn                                                           */
/* ------------------------------------------------------------------ */

/**
 * How many, and of what. Starts on a bid that is allowed, and never leaves those: a number that needs more dice gets them, and
 * gives them back when another number is picked.
 */
function useBid(raise: Raise) {
  const [wanted, setWanted] = useState(raise.suggest);
  /** A number has been tapped, so from now on it is about that one, and not about the bid on the table. */
  const [chosen, setChosen] = useState(false);
  const from = raise.faces.find((f) => f.face === wanted.face)!.from!;
  return {
    count: Math.min(raise.max, Math.max(from, wanted.count)),
    face: wanted.face,
    from,
    chosen,
    setCount: (count: number) => setWanted({ ...wanted, count }),
    setFace: (face: number) => {
      setWanted({ ...wanted, face });
      setChosen(true);
    },
  };
}

function Raising({ view, table, raise, mine, send, busy }: Pick<Props, "view" | "table" | "send" | "busy"> & { raise: Raise; mine: Mine }) {
  const bid = useBid(raise);
  const [why, tellWhy] = useWhy();
  /** Minus and plus are off at the ends. Tapping one all the same gets an answer. */
  const tapped = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest("button")) return tellWhy(null);
    const { left, width } = e.currentTarget.getBoundingClientRect();
    const at = (e.clientX - left) / width;
    if (at < 0.2 && bid.count <= bid.from) tellWhy(view.bid ? `You need at least ${bidWords({ count: bid.from, face: bid.face })} to beat ${bidWords(view.bid)}.` : "You have to say at least one.");
    if (at > 0.8 && bid.count >= raise.max) tellWhy(`There are only ${diceWords(raise.max)} under all the cups.`);
  };
  return (
    <PhoneScreen
      className="ld-phone"
      actions={
        <div className="ld-buttons">
          <button type="button" className="btn btn-gold btn-lg" data-testid="bid" disabled={busy} onClick={() => void send({ type: "bid", count: bid.count, face: bid.face })}>
            {view.bid ? "Raise to" : "Bid"} {bidWords(bid)}
          </button>
          <Calls view={view} mine={mine} send={send} busy={busy} />
        </div>
      }
    >
      <Turn mine {...split(mine.note, table)} />
      <MyDice view={view} mine={mine} picking={bid.chosen || !view.bid ? bid.face : undefined} />
      <div className="ld-pick">
        <div onPointerDown={tapped}>
          <Stepper label="how many" testid="count" value={bid.count} min={bid.from} max={raise.max} onChange={bid.setCount}>
            <BidFace count={bid.count} face={bid.face} />
          </Stepper>
        </div>
        <div className="ld-faces" role="group" aria-label="Which number">
          {raise.faces.map((f) => (
            <button
              key={f.face}
              type="button"
              data-testid={`face-${f.face}`}
              aria-label={faceName(f.face, 2)}
              aria-pressed={f.face === bid.face}
              aria-disabled={f.why ? true : undefined}
              onClick={() => {
                tellWhy(f.why);
                if (!f.why) bid.setFace(f.face);
              }}
            >
              <Die decorative value={f.face} />
            </button>
          ))}
        </div>
        {why && <Why why={why} />}
      </div>
    </PhoneScreen>
  );
}

/** Under each call, in small print, what it says about the bid. */
function Calls({ view, mine, send, busy }: { mine: Mine } & Pick<Props, "view" | "send" | "busy">) {
  const { bid } = view;
  if (!mine.canCall || !bid) return null;
  return (
    <div className="ld-calls">
      <button type="button" className="btn btn-coral btn-lg" data-testid="liar" disabled={busy} onClick={() => void send({ type: "liar" })}>
        Liar!
        <small>{bid.count === 1 ? `not a single ${faceName(bid.face)}` : `fewer than ${bidWords(bid)}`}</small>
      </button>
      {mine.canSpot && (
        <button type="button" className="btn btn-lg" data-testid="spot" disabled={busy} onClick={() => void send({ type: "spot" })}>
          Spot on!
          <small>exactly {bidWords(bid)}</small>
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Ghosts                                                              */
/* ------------------------------------------------------------------ */

function Haunting({ view, table, me, mine, send }: Pick<Props, "view" | "table" | "me" | "send"> & { mine: Mine }) {
  const ghost = mine.ghost!;
  const left = ghost.needed - ghost.right;
  const { title, sub } = split(mine.note, table);
  const choice = (says: "true" | "lie", text: string) => (
    <button
      type="button"
      className={cx("btn", says === "true" ? "btn-mint" : "btn-coral")}
      data-testid={`guess-${says}`}
      aria-pressed={ghost.says === says}
      data-other={ghost.says && ghost.says !== says ? "" : undefined}
      onClick={() => void send({ type: "guess", says })}
    >
      {text}
    </button>
  );
  return (
    <PhoneScreen
      className="ld-phone"
      actions={
        ghost.canGuess ? (
          <div className="ld-choices">
            {choice("true", "True")}
            {choice("lie", "A lie")}
          </div>
        ) : undefined
      }
    >
      <Turn mine={ghost.canGuess && !ghost.says} title={title} sub={sub} />
      <div className="ld-haunt">
        <span className="ld-face ld-pale">
          <Character index={me.avatar} mood={ghost.says ? "sly" : "idle"} />
        </span>
        <p>
          <Returning right={ghost.right} needed={ghost.needed} />
          <b>{left === 1 ? "One more right guess" : `${left} right guesses`}</b> and you are back with one die.
        </p>
      </div>
      {view.bid ? <Claimed view={view}>{mine.help && <Help text={mine.help} />}</Claimed> : <Others view={view} table={table} me={me.id} />}
    </PhoneScreen>
  );
}

/* ------------------------------------------------------------------ */
/* The cups are going up                                               */
/* ------------------------------------------------------------------ */

function Revealing({ view, table, me, mine }: Pick<Props, "view" | "table" | "me"> & { mine: Mine }) {
  const lift = view.lift;
  const counted = useCounted(table.step, lift ? verdictAt(lift.count) : null) || view.phase === "over";
  const seat = view.seats.find((s) => s.id === me.id)!;
  const called = view.call!.who === me.id;
  const accused = view.bid!.who === me.id;
  if (!lift || !counted) {
    const { title, sub } = split(mine.note, table);
    const ghost = !mine.dice.length;
    return <Watch avatar={me.avatar} pale={ghost} mood={called ? "point" : accused ? "shock" : "think"} title={lift ? "The cups are up" : title} sub={lift ? "Look up at the TV." : sub} tone={lift ? undefined : accused ? "coral" : called ? "gold" : undefined} />;
  }
  const back = lift.back.includes(me.id) || lift.gains === me.id;
  const lost = lift.loses === me.id;
  const guess = lift.guesses.find((g) => g.id === me.id);
  const glad = back || view.winner === me.id || guess?.right || (!lost && (called || accused));
  return (
    <Watch avatar={me.avatar} pale={seat.status !== "in"} mood={lost ? "sad" : glad ? "win" : guess ? "sad" : "idle"} {...split(mine.note, table)} tone={lost || (guess && !guess.right) ? "coral" : glad ? "mint" : undefined}>
      {lost || back ? (
        <DiceLeft left={seat.dice} of={view.diceEach} change={lost ? "loses" : "gains"} />
      ) : guess && seat.status === "ghost" ? (
        <Returning right={seat.guessedRight ?? 0} needed={view.guessesNeeded} fresh={guess?.right} />
      ) : null}
    </Watch>
  );
}

/* ------------------------------------------------------------------ */
/* All of it                                                           */
/* ------------------------------------------------------------------ */

export function LiarsDicePhone({ view, table, me, send, busy }: Props) {
  const mine = view.mine!;
  if (view.call) return <Revealing key={view.round} view={view} table={table} me={me} mine={mine} />;
  if (mine.ghost) return <Haunting view={view} table={table} me={me} mine={mine} send={send} />;
  if (mine.raise) return <Raising key={table.step} view={view} table={table} raise={mine.raise} mine={mine} send={send} busy={busy} />;
  if (mine.status === "out") {
    return (
      <PhoneScreen className="ld-phone">
        <Turn mine={false} {...split(mine.note, table)} />
        <span className="ld-face ld-resting ld-pale">
          <Character index={me.avatar} mood="deadpan" />
        </span>
        <Others view={view} table={table} me={me.id} />
      </PhoneScreen>
    );
  }
  return (
    <PhoneScreen
      className="ld-phone"
      actions={
        mine.canCall ? (
          <div className="ld-buttons">
            <Calls view={view} mine={mine} send={send} busy={busy} />
          </div>
        ) : undefined
      }
    >
      <Turn mine={mine.myTurn} {...split(mine.note, table)} />
      <MyDice view={view} mine={mine} />
      {/* With a full table the list below says it, and there is no room to say it twice. */}
      {view.bid && !mine.myTurn && view.seats.length < 6 && (
        <Claimed view={view}>
          <p>{view.bid.who === me.id ? "You said that" : `${table.who(view.bid.who).name} said that`}</p>
        </Claimed>
      )}
      <Others view={view} table={table} me={me.id} />
    </PhoneScreen>
  );
}
