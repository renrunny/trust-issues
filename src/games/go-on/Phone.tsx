"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import type { PhoneProps, SeatView, TableView } from "@/hub/contract";
import { cx } from "@/hub/kit";
import { Ask, Choice, LookUp, Pad, useBeats, usePlayhead, useWish, Won } from "@/party";
import { cue } from "./cues";
import { Dial } from "./Dial";
import { CARD_FROM, CLOSE, CLOSE_PAYS, COUCH_AFTER, LEAST_PAYS, NEAR, NEAR_PAYS, revealTimes, standing } from "./engine";
import "./go-on.css";
import { useSpoken, useWhen } from "./live";
import type { Move, View } from "./rules";
import { createThumb, type Thumb, type ThumbIs } from "./thumb";
import { number, RULE, secondsOf } from "./words";

type Props = PhoneProps<View, Move>;

/** A subject this long is set smaller, so that it takes two lines and not three. */
const isLong = (subject: string) => subject.length > 56;

export function Phone(props: Props) {
  const { view, table, me } = props;
  const { phase, mine, turn } = view;
  const name = table.who(view.talker).name;
  if (!mine) return null;

  if (phase === "stage" || phase === "talk") return mine.talking ? <Talking key={turn} {...props} /> : phase === "stage" ? <Rule view={view} name={name} /> : <Listening key={turn} {...props} name={name} />;
  if (phase === "pick") return mine.talking ? <NextUp {...props} /> : <Picking key={turn} {...props} name={name} />;
  if (phase === "bet") return mine.talking ? <GetReady view={view} /> : <Betting key={turn} {...props} name={name} />;
  if (phase === "reveal") return <Told key={turn} {...props} name={name} />;
  if (phase === "break") {
    const again = view.encore.includes(me.id);
    const off = view.excused.includes(me.id);
    return (
      <LookUp me={me} mood={again ? "shock" : "happy"} title={again ? "You're talking again" : off ? "You're let off" : "You're on the couch"}>
        {again ? "Same rules. They know you better now." : off ? "You're too far ahead." : "You still bet."}
      </LookUp>
    );
  }
  return <Won me={me} n={view.scores[me.id] ?? 0} title="That was the evening" mood="happy" />;
}

/* ------------------------------------------------------------------ */
/* The talker                                                          */
/* ------------------------------------------------------------------ */

function NextUp({ view, me, send, busy }: Props) {
  return (
    <>
      <LookUp me={me} mood="shock" title="You're up">
        They&apos;re about to bet on how long you&apos;ll talk. Every bet that misses pays you.
      </LookUp>
      {view.mine?.pass && (
        <div className="pb-1 text-center">
          <button type="button" data-testid="pass" className="btn btn-ghost" disabled={busy} onClick={() => void send({ type: "pass" })}>
            Somebody else first
          </button>
          <p className="text-mute mt-2">You&apos;ll go later in the round.</p>
        </div>
      )}
    </>
  );
}

function GetReady({ view }: { view: View }) {
  const subject = view.subject?.text ?? "";
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-7 text-center">
      <h1 className={cx("font-display leading-tight font-extrabold text-balance", isLong(subject) ? "text-[1.75rem]" : "text-[2.1rem]")}>{subject}</h1>
      <div className="flex flex-col gap-3 text-lg leading-snug text-balance">
        <p className="font-bold">Get ready. Stand beside the TV and face the couch.</p>
        {/* Before they look up: a thumb that already lies there when the button comes doesn't count. */}
        <p>When a button comes up here, press it and hold it while you talk.</p>
        <p className="text-mute">Short is allowed. So is long.</p>
      </div>
    </section>
  );
}

const TITLE: Record<ThumbIs, string> = {
  ready: "Hold while you talk",
  holding: "",
  lifted: "Finished? If not, thumb back on.",
  back: "Thumb back on",
  done: "One moment",
};
const ON_PAD: Record<ThumbIs, string> = { ready: "Press and hold", holding: "Keep holding", lifted: "Put it back", back: "Press and hold", done: "Press and hold" };
/** Quiet while it is held, and hard to miss when it should be. */
const PAINT: Record<ThumbIs, CSSProperties> = {
  ready: { "--pad": "var(--game)", "--pad-ink": "#0f2b2c" } as CSSProperties,
  holding: { "--pad": "#1f5a58", "--pad-ink": "#d8f3ef" } as CSSProperties,
  lifted: { "--pad": "var(--color-gold)", "--pad-ink": "var(--color-gold-ink)" } as CSSProperties,
  back: { "--pad": "var(--color-gold)", "--pad-ink": "var(--color-gold-ink)" } as CSSProperties,
  done: { "--pad": "#2e4f55", "--pad-ink": "#d8f3ef" } as CSSProperties,
};

/** For somebody who holds down a key. No finger has this number. */
const KEY = -1;
const isKey = (e: KeyboardEvent) => e.key === " " || e.key === "Enter";

/** The pad stays the same one from "you may begin" to the end. What counts as down and up is decided in thumb.ts. */
function Talking({ view, table, send }: Props) {
  const now = usePlayhead(table);
  const live = useRef({ table, view, send, now });
  useLayoutEffect(() => {
    live.current = { table, view, send, now };
  });
  const thumb = useRef<Thumb | null>(null);
  const [is, setIs] = useState<ThumbIs>("ready");
  useEffect(() => {
    const mine = createThumb(
      () => {
        const { table, view, now } = live.current;
        const phase = view.mine?.talking && (view.phase === "stage" || view.phase === "talk") ? view.phase : null;
        return { ms: table.serverNow(), phase, taps: view.taps, paused: table.paused, hidden: document.hidden, playhead: now(), lead: view.lead };
      },
      (move) => live.current.send(move),
    );
    thumb.current = mine;
    const look = () => setIs(mine.look());
    const id = setInterval(look, 100);
    // A phone that is being put away may not get as far as the next look.
    document.addEventListener("visibilitychange", look);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", look);
    };
  }, []);
  const press = (finger: number, alone?: boolean) => thumb.current && setIs(thumb.current.press(finger, alone));
  const release = (finger: number, lost?: boolean) => thumb.current && setIs(thumb.current.release(finger, lost));

  const subject = view.subject?.text ?? "";
  const held = is === "holding";
  // They have their back to the TV: this is the only place where they can read what it is about.
  const long = isLong(subject);
  return (
    <section className="flex flex-1 flex-col gap-3">
      {/* Always the same height, so that the pad never moves under the thumb. */}
      <header className="flex h-[9.4rem] flex-col items-center justify-center gap-2 text-center">
        {!held && <p className={cx("text-mute leading-snug font-bold text-balance", long ? "text-base" : "text-lg")}>{subject}</p>}
        <h1 className={cx("font-display leading-tight font-extrabold text-balance", long ? "text-[1.55rem]" : "text-[1.8rem]")}>{held ? subject : is === "ready" && view.taps > 0 ? "Don't tap. Press and keep holding." : TITLE[is]}</h1>
        {(held || (is === "ready" && !long)) && <p className="text-mute text-lg leading-snug">Lift when you&apos;re finished.</p>}
      </header>
      {/*
        Not the Pad's own onDown and onUp: thumb.ts wants to know about every finger, and which of them was the first. But touches, like the
        Pad, and not pointers: there are none of those any more once a finger that rests on the words has slid a little.
      */}
      <div
        className="flex flex-1 flex-col"
        onTouchStart={(e) => Array.from(e.changedTouches, (t) => press(t.identifier, e.touches.length === 1))}
        onTouchEnd={(e) => Array.from(e.changedTouches, (t) => release(t.identifier))}
        onTouchCancel={(e) => Array.from(e.changedTouches, (t) => release(t.identifier, true))}
        onPointerDown={(e) => e.pointerType !== "touch" && e.button <= 0 && press(e.pointerId, e.isPrimary)}
        onPointerUp={(e) => e.pointerType !== "touch" && release(e.pointerId)}
        onPointerCancel={(e) => e.pointerType !== "touch" && release(e.pointerId, true)}
        onKeyDown={(e) => isKey(e) && !e.repeat && press(KEY)}
        onKeyUp={(e) => isKey(e) && release(KEY)}
      >
        <Pad testid="talk" label={ON_PAD[is]} className="goon-pad" style={PAINT[is]}>
          {ON_PAD[is]}
        </Pad>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* The couch                                                           */
/* ------------------------------------------------------------------ */

function Picking({ view, table, send, name }: Props & { name: string }) {
  const [pick, choose] = useWish(table, view.mine!.pick, (n) => send({ type: "pick", n: n! }));
  const { locked } = view;
  return (
    <Ask title={`What should ${name} talk about?`} hint={locked ? (pick === null ? `Look at ${name}.` : `Done. Look at ${name}.`) : pick === null ? "The most wanted one goes up." : "You can still change your mind."}>
      <div className="flex flex-col gap-3">
        {view.mine!.offer?.map((text, n) => (
          <Choice key={n} testid={`pick-${n}`} on={pick === n} disabled={locked} onPick={() => choose(n)} className="goon-choice">
            {text}
          </Choice>
        ))}
      </div>
    </Ask>
  );
}

function Betting({ view, table, me, send, name }: Props & { name: string }) {
  const [bet, place] = useWish(table, view.mine!.bet, (n) => send({ type: "bet", n: n! }));
  const [n, setN] = useState<number | null>(null);
  const [again, setAgain] = useState(false);
  const { locked } = view;

  // Somebody who has touched the dial wants to bet, also if the clock is faster than their thumb. And a bet that is
  // already in follows the thumb wherever it rests: when the last of the others has bet there is no time for the button.
  const latest = useRef({ table, place, bet, n, locked });
  useEffect(() => {
    latest.current = { table, place, bet, n, locked };
  });
  useEffect(() => {
    let rests = 0;
    let was: number | null = null;
    const id = setInterval(() => {
      const { table, place, bet, n, locked } = latest.current;
      rests = n === was ? rests + 1 : 0;
      was = n;
      if (n === null || n === bet || table.paused || !table.clock) return;
      if (locked || (bet !== null && rests >= 2) || table.clock.deadline - table.serverNow() <= 1000) place(n);
    }, 100);
    return () => clearInterval(id);
  }, []);

  if (bet !== null && (!again || locked)) {
    return (
      <section className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <p className="font-display text-[7rem] leading-[0.85] font-extrabold tabular">{bet}</p>
        <p className="font-display text-2xl font-extrabold">{bet === 1 ? "second" : "seconds"}</p>
        <p className="text-mute mt-3 text-xl">Now make it happen.</p>
        {/* It takes a moment to appear: this is where the thumb has just pressed "Bet", and it may press twice. */}
        <div className={cx("mt-4", locked ? "invisible" : "goon-late")}>
          <button type="button" data-testid="change" className="btn btn-ghost" onClick={() => (setN(bet), setAgain(true))}>
            Change it
          </button>
        </div>
      </section>
    );
  }
  if (locked && n === null)
    return (
      <LookUp me={me} mood="asleep" title="You didn't bet">
        Be a good audience.
      </LookUp>
    );
  const times = view.last ? 2 : 1;
  return (
    <Ask title={`How long will ${name} talk?`} hint={view.subject?.about === me.id ? "This one is about you." : view.last ? "The last word counts double." : undefined}>
      <Dial value={n} onChange={setN} />
      <button type="button" data-testid="bet" className="btn btn-gold btn-lg btn-block" disabled={n === null || locked} onClick={() => (place(n!), setAgain(false))}>
        {n === null ? "Bet" : `Bet ${secondsOf(n)}`}
      </button>
      {/* Two sentences on two lines, and no number on a line without what it is for. */}
      <p className="goon-fine text-mute text-center leading-snug text-balance">
        <span className="block">
          Within {CLOSE} seconds pays&nbsp;{CLOSE_PAYS * times}, within {NEAR} pays&nbsp;{NEAR_PAYS * times}.
        </span>
        <span className="block">Nobody close? The closest gets&nbsp;{LEAST_PAYS * times}.</span>
      </p>
    </Ask>
  );
}

/** Before the thumb goes down: the one rule, and nothing to press. */
function Rule({ view, name }: { view: View; name: string }) {
  const bet = view.mine?.bet ?? null;
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
      <h1 className="font-display flex flex-col gap-3 text-[1.9rem] leading-tight font-extrabold text-balance">
        <span>Questions keep {name} going.</span>
        <span>Compliments make {name} finish.</span>
      </h1>
      {view.later && <p className="text-coral text-lg font-bold text-balance italic">{RULE.later}</p>}
      <p className="text-mute text-lg">{RULE.only}</p>
      <div className="mt-2">
        <p className="font-display text-3xl font-extrabold">{bet === null ? "You didn't bet" : `You bet ${bet}`}</p>
        {bet !== null && <p className="text-mint mt-1.5 text-lg leading-snug text-balance">Your phone gets a green frame when the clock is near your bet.</p>}
      </div>
    </section>
  );
}

/**
 * While somebody talks. Nothing in here ticks and nothing gives advice: the
 * talker can see all of these phones, and could read the bets off them.
 */
function Listening({ view, table, me, send, busy, name }: Props & { name: string }) {
  const spoken = useSpoken(table, view);
  const { bet, stopped } = view.mine!;
  const where = useWhen(() => (bet === null ? "none" : standing(bet, spoken())), "none");
  const card = useWhen(() => spoken() >= CARD_FROM, false);
  const mayEnd = useWhen(() => spoken() >= COUCH_AFTER, false);
  const seed = me.index * 5 + view.turn * 3;
  const [said, setSaid] = useState(() => ({ n: 0, ask: cue("ask", seed, 0, 0), praise: cue("praise", seed, 0, 0) }));
  const inside = where === "close" || where === "near";
  const lost = view.line !== "";
  // None, if a phone has gone quiet since and fewer are needed: then whoever presses next ends it.
  const more = (view.stopped?.need ?? 1) - (view.stopped?.who.length ?? 0);
  /** What it is about, for as long as there is nothing else to say: the couch is supposed to ask questions, and the TV doesn't have it any more. */
  const subject = view.subject?.text ?? "";
  const news =
    bet === null
      ? "Be a good audience."
      : inside
        ? "Now would be good."
        : where === "gone"
          ? "Too late for your bet. Help somebody else, or help the hook."
          : view.subject?.about === me.id
            ? "This one is about you. Stay calm."
            : null;

  return (
    <section className="flex flex-1 flex-col items-center gap-2 text-center">
      <div className="goon-dark" data-in={inside ? where : undefined} />
      <h1 className="font-display text-[2.4rem] leading-tight font-extrabold">{bet === null ? "You didn't bet." : `You bet ${bet}`}</h1>
      <p className={cx("min-h-[3.1rem] leading-snug text-balance", inside ? "text-mint font-bold" : "text-mute", !news && isLong(subject) ? "goon-fine" : "text-lg")}>{news ?? subject}</p>
      <div className="flex w-full flex-1 flex-col items-center justify-center gap-3">
        {card ? (
          <>
            <div className="goon-tools">
              <p>
                <span>Ask</span>
                {said.ask}
              </p>
              <p>
                <span>Say</span>
                {said.praise}
              </p>
            </div>
            <button
              type="button"
              data-testid="another"
              className="btn btn-ghost"
              onClick={() => {
                const n = said.n + 1;
                const t = spoken();
                setSaid({ n, ask: cue("ask", seed, n, t), praise: cue("praise", seed, n, t) });
              }}
            >
              Another
            </button>
          </>
        ) : (
          <p className="font-display text-2xl font-extrabold text-balance">Let {name} get going.</p>
        )}
      </div>
      <div className={cx("flex min-h-[4.8rem] flex-col items-center gap-1", !mayEnd && !lost && "invisible")}>
        {stopped && more > 0 ? (
          <p className="text-mute flex min-h-[3rem] items-center text-lg font-bold">Waiting for {more} more</p>
        ) : (
          <button type="button" data-testid="over" className="btn btn-ghost text-mute text-base" disabled={busy || (!mayEnd && !lost)} onClick={() => void send({ type: "over" })}>
            They&apos;ve stopped talking
          </button>
        )}
        <p className="text-mute text-base">{lost ? "Open bets then don't count." : `Every bet then pays ${name}.`}</p>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* What it brought                                                     */
/* ------------------------------------------------------------------ */

function talkerSays(view: View): string {
  const o = view.result!;
  if (o.end === "silent") return "Nothing ventured.";
  const missed = o.bets.filter((b) => b.how === "miss").length;
  const open = o.bets.some((b) => b.how === "void") ? " Open bets don't count." : "";
  const bets = missed === 0 ? "" : missed === 1 ? "one bet that missed" : `${number(missed)} bets that missed`;
  if (o.end === "hook") return `The hook took your points for the time.${bets ? ` ${o.fooled} for ${bets}.` : ""}`;
  if (open && !bets) return `${o.time ? `${o.time} for the time.` : "Cut short."}${open}`;
  if (o.time && bets) return `${o.time} for the time, ${o.fooled} for ${bets}.`;
  if (bets) return `${bets[0].toUpperCase()}${bets.slice(1)}.`;
  // No bet missed, and none was let go: they were all good.
  return o.time ? `${o.time} for the time.` : o.bets.length ? "Every bet was a good one." : "Nobody had a bet on it.";
}

function couchSays(view: View, me: SeatView, name: string): string {
  const o = view.result!;
  const b = o.bets.find((x) => x.id === me.id);
  if (!b) return "You didn't bet.";
  if (o.end === "couch") return `The couch ended it. Your bet pays ${name}.`;
  if (b.how === "close") return `You know ${name}.`;
  if (b.how === "near") return "Close enough.";
  if (b.how === "void") return "Your bet didn't count.";
  return b.pays > 0 ? "The least wrong. That pays too." : `Off by ${secondsOf(Math.abs(b.off))}.`;
}

/** Points only once the TV has them on screen, so that nobody reads the end on their phone. */
function Told({ view, table, me, name }: { view: View; table: TableView; me: SeatView; name: string }) {
  const { result } = view;
  const times = result ? revealTimes(result) : null;
  const paid = useBeats(table, times ? [times.points === null ? times.verdict : view.mine?.talking ? (times.misses.at(-1) ?? times.time) + 0.2 : times.points] : [], undefined, view.turn) > 0;
  if (!result || !paid)
    return (
      <LookUp me={me} mood={view.mine?.talking ? "shock" : "idle"} title="Look up.">
        {view.mine?.talking ? "Now you can turn around." : null}
      </LookUp>
    );
  const n = result.points[me.id] ?? 0;
  const talking = view.mine?.talking;
  return (
    <Won me={me} n={n} title={talking ? (result.end === "hook" ? "The hook got you" : result.end === "silent" ? "Not a word" : `You talked for ${secondsOf(result.seconds)}`) : couchSays(view, me, name)} mood={n > 0 ? "happy" : result.bets.some((b) => b.id === me.id && b.how === "miss") ? "sad" : "idle"}>
      {talking ? talkerSays(view) : null}
    </Won>
  );
}
