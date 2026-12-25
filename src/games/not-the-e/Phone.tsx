"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { PhoneProps, SendResult, TableView } from "@/hub/contract";
import { cx } from "@/hub/kit";
import { Ask, Choice, ems, fx, hiss, LookUp, marimba, tapSound, tone, useBeats, usePhoneSound, useWish, Won } from "@/party";
import { useAwake } from "./awake";
import { KillerFace } from "./Case";
import { clash, culprits, lockedKey, MAX_CLUE, MIN_CLUE, trouble, TROUBLE } from "./engine";
import { Keyboard, SmallKeyboard } from "./Keyboard";
import { gotLine, sentLine, writeHint } from "./lines";
import "./not-the-e.css";
import { homeAt } from "./Return";
import type { Move, View } from "./rules";
import { answerTimes, backTimes, fireTimes } from "./show";
import { Padlock } from "./world";

type Send = (move: Move) => Promise<SendResult>;
type Mine = NonNullable<View["mine"]>;

/** Letters as they stand on the TV: wooden, in a row. */
function Blocks({ text, size, className }: { text: string; size: number; className?: string }) {
  return (
    <p className={cx("flex justify-center gap-1", className)} aria-label={text}>
      {[...text].map((c, i) => (
        <span key={i} className="not-the-e-block-small" style={{ width: `${size}rem`, height: `${size}rem`, fontSize: `${size * 0.84}rem` }} aria-hidden>
          {c}
        </span>
      ))}
    </p>
  );
}

/** A sheet from the wall, in your hand. `lit` are the letters that are too close. */
function Sheet({ thing, lit = [], children }: { thing: string; lit?: readonly number[]; children?: ReactNode }) {
  return (
    <div className="not-the-e-card">
      <span className="not-the-e-card-name" style={{ fontSize: `${Math.min(2.6, 18.6 / (ems(thing) * 1.06))}rem` }} data-testid="thing">
        {[...thing].map((c, i) => (
          <span key={i} data-lit={lit.includes(i) ? "" : undefined}>
            {c}
          </span>
        ))}
      </span>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Writing                                                             */
/* ------------------------------------------------------------------ */

/**
 * Hands clues to the server one at a time, each with the next number, so that
 * a slow draft can never undo a Send. While one is on its way only the newest
 * wish waits; the ones in between are of no interest to anybody.
 */
function useClueLine(send: Send, first: number, refused: (message: string) => void, /** A draft didn't get there, and nothing newer is on its way. */ lost: () => void): (text: string, done: boolean) => void {
  const line = useRef({ n: first, wish: null as { text: string; done: boolean } | null, busy: false, over: false });
  const latest = useRef({ send, refused, lost, first });
  useEffect(() => {
    latest.current = { send, refused, lost, first };
  });
  useEffect(() => {
    const l = line.current;
    l.over = false;
    return () => {
      l.over = true;
    };
  }, []);
  return useCallback((text, done) => {
    const l = line.current;
    l.wish = { text, done };
    if (l.busy) return;
    l.busy = true;
    void (async () => {
      while (l.wish && !l.over) {
        const { text: now, done: final } = l.wish;
        l.wish = null;
        l.n = Math.max(l.n, latest.current.first) + 1;
        const res = await latest.current.send({ type: "clue", text: now, done: final, n: l.n });
        if (res.ok || l.wish || l.over) continue;
        if (final) latest.current.refused(res.message);
        else latest.current.lost();
      }
      l.busy = false;
    })();
  }, []);
}

/** A key that does nothing: a dry knock, as low as a phone's speaker can still play it. */
function dud(): void {
  tone({ f: 620, len: 0.05, gain: 0.13, to: 430, attack: 0.002 });
  hiss({ len: 0.04, f: 700, gain: 0.12 });
}

function Write({ view, table, mine, send }: { view: View; table: TableView; mine: Mine; send: Send }) {
  const [text, setText] = useState(mine.clue ?? "");
  const [open, setOpen] = useState(!mine.sent);
  /** Something the phone has to say, until the next key. */
  const [note, setNote] = useState<string | null>(null);
  const handed = useRef(mine.clue);
  /** Goes up when a draft got lost and has to be handed in again. */
  const [tries, setTries] = useState(0);
  const wrong = trouble(text, mine.thing, view.alive);
  const bell = view.locked === "bell";
  const { paused, clock, serverNow } = table;
  const end = clock?.deadline ?? null;
  // "The game is paused." stops being true when it isn't.
  const [held, setHeld] = useState(paused);
  if (held !== paused) {
    setHeld(paused);
    if (!paused) setNote(null);
  }
  const hand = useClueLine(
    send,
    mine.n,
    (message) => {
      handed.current = null;
      setOpen(true);
      setNote(message);
    },
    // Bad Wi-Fi, or the host has just pressed Pause. What stands in the slots must count at the bell, so it doesn't give up.
    () =>
      setTimeout(
        () => {
          handed.current = null;
          setTries((n) => n + 1);
        },
        bell ? 150 : 1000,
      ),
  );

  // A draft goes out 0.4 s after the first letter that the server doesn't have, whether the thumbs rest by then or not. On a bad line
  // the news of the bell comes late. So by the phone's own clock too, every letter of the last second goes out at once.
  // Whoever wipes a clue is on the way to another one: until the thumbs rest, the whole old one is worth more than a stump of it.
  const due = useRef<number | null>(null);
  useEffect(() => {
    if (!open || paused || wrong || text === handed.current) return;
    const less = !!handed.current?.startsWith(text);
    if (less) due.current = null;
    due.current ??= Date.now() + 400;
    const last = bell || (!less && end !== null && end - serverNow() < 1000);
    const timer = setTimeout(
      () => {
        due.current = null;
        handed.current = text;
        hand(text, false);
      },
      last ? 0 : due.current - Date.now(),
    );
    return () => clearTimeout(timer);
  }, [text, open, paused, wrong, bell, tries, hand, end, serverNow]);

  const type = (letter: string) => {
    fx.knock(0, 0.22);
    setNote(text.length >= MAX_CLUE ? TROUBLE.long : null);
    // Two thumbs can be faster than the next picture.
    setText((now) => (now.length < MAX_CLUE ? now + letter : now));
  };
  const erase = () => {
    fx.knock(0, 0.12);
    setNote(null);
    setText((now) => now.slice(0, -1));
  };
  const stump = (letter: string) => {
    dud();
    setNote(letter === lockedKey(mine.thing) && view.alive.includes(letter) ? TROUBLE.locked : TROUBLE.burnt);
  };
  const done = () => {
    if (wrong || bell) return;
    marimba(67, 0, 0.3);
    marimba(72, 0.09, 0.3);
    setNote(null);
    setOpen(false);
    handed.current = text;
    hand(text, true);
  };

  const change = () => {
    tapSound();
    setOpen(true);
    // A draft again, so that the round waits for them and the clock comes back.
    hand(text, false);
  };

  // A real keyboard works too, for whoever plays on a laptop.
  const keys = useRef({ type, erase, stump, done });
  useEffect(() => {
    keys.current = { type, erase, stump, done };
  });
  const typing = open && !bell && !paused;
  const usable = [...view.alive].filter((c) => c !== lockedKey(mine.thing)).join("");
  useEffect(() => {
    if (!typing) return;
    const down = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toUpperCase();
      if (/^[A-Z]$/.test(key)) keys.current[usable.includes(key) ? "type" : "stump"](key);
      else if (e.key === "Backspace") keys.current.erase();
      else if (e.key === "Enter" && document.activeElement === document.body) keys.current.done();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [typing, usable]);

  if (!open) {
    return (
      <section className="flex flex-1 flex-col items-center justify-center gap-5 text-center" role="status">
        <Sheet thing={mine.thing}>
          <Blocks text={text} size={2.9} className="not-the-e-pop mt-3" />
        </Sheet>
        <h1 className="font-display text-[1.9rem] leading-tight font-extrabold text-balance">{sentLine(text)}</h1>
        <button type="button" data-testid="change" className="btn btn-lg" disabled={bell} onClick={change}>
          Change it
        </button>
      </section>
    );
  }

  const close = wrong === "close";
  const hint = writeHint(view.round, lockedKey(mine.thing));
  const saved = view.round === 1 && !wrong && mine.clue === text;
  const print = bell ? (
    "Time's up."
  ) : note ? (
    <span className="text-coral">{note}</span>
  ) : close ? (
    <span className="text-coral">{TROUBLE.close}</span>
  ) : wrong === "short" && text ? (
    `${MIN_CLUE} to ${MAX_CLUE} letters.`
  ) : !text && hint ? (
    <>
      {view.round === 1 && <Padlock className="mr-2 inline-block h-5 -translate-y-0.5" />}
      {hint}
    </>
  ) : mine.twin ? (
    "Someone else has this thing too. Theirs is read with yours."
  ) : saved ? (
    "No need to press Send. The bell takes what you have."
  ) : null;

  return (
    <section className="not-the-e-write flex flex-1 flex-col gap-3">
      <header className="flex flex-col items-center gap-2 text-center">
        <p className="text-mute text-lg leading-none font-bold">Your thing</p>
        <Sheet thing={mine.thing} lit={close ? clash(text, mine.thing) : []} />
      </header>
      <div className="mt-auto flex flex-col items-center gap-2">
        <h1 className="font-display text-[1.7rem] leading-none font-extrabold">Write a clue</h1>
        <p className="not-the-e-slots" aria-label={text || "Nothing yet"} data-testid="clue">
          {Array.from({ length: MAX_CLUE }, (_, i) => (
            <span key={i} data-on={text[i] ? "" : undefined}>
              {text[i] ?? ""}
            </span>
          ))}
        </p>
        <p className="flex h-[2.9rem] items-center text-center text-[1.05rem] leading-tight font-bold text-balance" role="status">
          <span>{print}</span>
        </p>
      </div>
      <Keyboard alive={view.alive} locked={lockedKey(mine.thing)} dead={bell} onKey={type} onErase={erase} onStump={stump} />
      <button type="button" data-testid="send" className="btn btn-lg btn-block btn-mint" disabled={!!wrong || bell} onClick={done}>
        Send
      </button>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Everything else                                                     */
/* ------------------------------------------------------------------ */

const CHANGE = "Tap another to change.";

/** The wall, to tap on. `off`: nothing can be picked any more. */
function Things({ wall, gone, own, pick, off, onPick }: { wall: readonly string[]; gone: readonly number[]; own: number | null; pick: number | null; off: boolean; onPick: (at: number) => void }) {
  // The first one stands where the keyboard was, and somebody may still be typing.
  const awake = useAwake(600);
  return (
    <div className="mt-auto grid grid-cols-2 gap-2.5">
      {wall.map((thing, i) => {
        const done = gone.includes(i);
        const mine = own === i;
        return (
          <Choice key={thing} testid={`thing-${i}`} on={pick === i} disabled={off || done || mine} onPick={() => awake.current && onPick(i)} className="not-the-e-thing">
            <span style={{ fontSize: `${Math.min(1.25, 8.6 / (ems(thing) * 1.08))}rem` }} className={done || mine ? "line-through" : undefined}>
              {thing}
            </span>
            {(done || mine) && <span className="not-the-e-why">{mine ? "yours" : "done"}</span>}
          </Choice>
        );
      })}
    </div>
  );
}

export function Phone({ view, table, me, send }: PhoneProps<View, Move>) {
  usePhoneSound();
  const { phase, wall, reading, answer, my, fire, back } = view;
  const bell = view.locked === "bell";
  const [pick, choose] = useWish(table, my?.pick ?? null, (at) => (at === null ? Promise.resolve({ ok: true }) : send({ type: "guess", at })));
  const [vote, save] = useWish(table, view.vote ?? null, (letter) => (letter === null ? Promise.resolve({ ok: true }) : send({ type: "save", letter })));
  // Nobody reads the end on their phone before the TV has shown it.
  const reveal = phase === "answer" ? answerTimes(view.round, reading?.n ?? 0).points : phase === "burn" && fire ? fireTimes(fire.ash.length, fire.clues.length > 0).verdict + 0.4 : phase === "back" && back ? homeAt(backTimes(Object.keys(back.votes).length > 0)) : null;
  const shown = useBeats(table, reveal === null ? [] : [reveal], undefined, table.step) > 0;

  if (phase === "write") {
    if (view.mine) return <Write key={view.round} view={view} table={table} mine={view.mine} send={send} />;
    return (
      <LookUp me={me} title={view.round === view.rounds ? "The last things are out." : "You get a thing next round."}>
        {view.round === view.rounds ? "You can still guess." : "Until then, guess along."}
      </LookUp>
    );
  }

  if ((phase === "guess" || phase === "answer") && reading) {
    const clues = reading.clues.map((c) => c.text);
    /** Somebody else can have had the same thing, and be the only one with a clue for it. */
    const own = reading.clues.find((c) => c.by === me.id)?.text;
    if (answer && shown) {
      const n = answer.points[me.id] ?? 0;
      const thing = wall[answer.at];
      if (my?.writer) {
        if (!own) return <LookUp me={me} title={`It was ${thing}.`}>{"Yours. You wrote nothing."}</LookUp>;
        return (
          <Won me={me} n={n} title={gotLine(thing, answer.right.length, answer.asked.length)}>
            {n > 0 ? null : "It was a lovely clue."}
          </Won>
        );
      }
      // Whoever has just walked in hasn't been asked.
      if (!answer.asked.includes(me.id)) return <LookUp me={me} title={`It was ${thing}.`} />;
      const mine = answer.picks[me.id];
      if (n > 0) return <Won me={me} n={n} title={`${thing}. Yes.`} />;
      return (
        <LookUp me={me} mood={mine === undefined ? "asleep" : "sad"} title={`It was ${thing}.`}>
          {mine === undefined ? "You said nothing." : `You said ${wall[mine]}.`}
        </LookUp>
      );
    }
    if (my?.writer) {
      return (
        <section className="flex flex-1 flex-col items-center justify-center gap-5 text-center" role="status">
          {my.own !== null && <Sheet thing={wall[my.own]}>{own && <Blocks text={own} size={2.9} className="mt-3" />}</Sheet>}
          <h1 className="font-display text-[1.9rem] leading-tight font-extrabold text-balance">{own ? "They're reading yours. Look innocent." : "This one is about your thing. Look innocent."}</h1>
        </section>
      );
    }
    const over = phase === "answer";
    return (
      <Ask title={over ? "Eyes on the TV" : pick === null ? "Which one is it?" : "You may shout."} hint={<span className="block h-7">{over ? null : bell ? "Time's up." : pick === null ? "Tap first, then shout." : CHANGE}</span>}>
        <div className="flex flex-col gap-1.5">
          {clues.map((c, i) => (
            <Blocks key={i} text={c} size={clues.length > 1 ? 2.6 : 3.35} />
          ))}
        </div>
        <Things wall={wall} gone={view.solved.map((s) => s.at)} own={my?.own ?? null} pick={pick} off={over || bell} onPick={(at) => (tapSound(), choose(at))} />
      </Ask>
    );
  }

  if (phase === "burn" && fire) {
    const worst = fire.ash[fire.ash.length - 1];
    if (!shown || !worst) return <LookUp me={me} mood="think" />;
    const guilty = culprits(worst).includes(me.id);
    const clue = fire.clues.find((c) => c.by === me.id)?.text;
    if (guilty && clue) {
      return (
        <LookUp me={me} mood="shock" title="You did this.">
          <p className="not-the-e-guilty">
            {[...clue].map((c, i) => (
              <span key={i} data-lit={c === worst.letter ? "" : undefined}>
                {c}
              </span>
            ))}
          </p>
        </LookUp>
      );
    }
    return (
      <section className="flex flex-1 flex-col items-center justify-center gap-6 text-center" role="status">
        <SmallKeyboard alive={view.alive} fresh={fire.ash.map((a) => a.letter)} />
        <h1 className="font-display text-[1.9rem] font-extrabold text-balance">Remember these are gone.</h1>
      </section>
    );
  }

  if (phase === "vote") {
    return (
      <Ask title={vote === null ? "Which letter do you want back?" : "Now convince the others."} hint={bell ? "Time's up." : vote === null ? "Write the last clue with it." : CHANGE}>
        <div className="not-the-e-graves">
          {[...view.burnt].sort().map((letter) => {
            const by = view.blame[letter] ?? [];
            return (
              <button key={letter} type="button" data-testid={`save-${letter}`} aria-pressed={vote === letter} disabled={bell} onClick={() => (tapSound(), save(letter))}>
                <span>{letter}</span>
                {by.length > 0 && by.length <= 2 && (
                  <i>
                    <KillerFace table={table} ids={by} size={26} />
                  </i>
                )}
              </button>
            );
          })}
        </div>
      </Ask>
    );
  }

  if (phase === "back" && back && shown) {
    return (
      <LookUp me={me} mood="win" title={`The ${back.letter} is back.`}>
        <Blocks text={back.letter} size={4.5} className="mt-2" />
      </LookUp>
    );
  }
  // When the game is over the hub's own screen takes the place of this one.
  return <LookUp me={me} mood="think" />;
}
