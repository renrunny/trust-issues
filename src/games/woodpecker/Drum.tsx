"use client";

/**
 * The performer's phone. It has to work without the network, without looking,
 * and at the first touch: every tap sounds here, is written down here, and
 * goes to the server once, when the song is over.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { PhoneProps } from "@/hub/contract";
import { cx, ems } from "@/hub/kit";
import { LookUp } from "@/party";
import { PHONE } from "./lines";
import { Noise } from "./Noise";
import type { Act, Move, View } from "./rules";
import { playAwake } from "./speaker";
import { goesOn, wordsOf } from "./stage";
import { knock, playVoice } from "./voices";

/** Right after the song (ms), and this long before the time is up. */
const AFTER = 300;
const SPARE = 600;
/** Whatever lands beside the pad this soon after a tap (ms) was meant for the pad. */
const SLIP = 250;
/** Two fingertips or a child's flat hand are one knock: that is what lands this soon after another finger (ms). No song has two syllables so close together. */
const TOGETHER = 60;
/** One tap or two, and then nothing for so long (ms): they wanted to know what it does. No song waits half as long after its first two notes. */
const TRIAL = { taps: 2, over: 2200 } as const;

/** How large the next syllable is, how much smaller the others, and what a second of music is worth, in rem. */
const BIG = 2.6;
const SMALL = 0.6;
const SECOND = 5.2;

/** Air between two syllables of a word, and between two words. The type is wider than ems() thinks. */
const GAP = { inside: 0.45, between: 1.1 } as const;

/** The middles of the syllables from left to right: long notes look long, and no two words touch. */
function spread({ syllables, at }: Pick<Act, "syllables" | "at">): number[] {
  const half = syllables.map((s) => (ems(s) * BIG) / 2);
  // Whichever of the two is the large one.
  const reach = (a: number, b: number) => Math.max(a + b * SMALL, a * SMALL + b);
  const x = [0];
  for (let i = 1; i < syllables.length; i++) {
    const near = reach(half[i - 1], half[i]) + (goesOn(syllables[i - 1]) ? GAP.inside : GAP.between);
    x.push(x[i - 1] + Math.max(near, ((at[i] - at[i - 1]) / 1000) * SECOND));
  }
  return x;
}

/** The song runs through the middle of the screen, one syllable a tap, and waits. In the second pass each one hops as high as its note. */
function Ticker({ act, next, notes }: { act: Act; next: number; notes: boolean }) {
  const x = useMemo(() => spread(act), [act]);
  const low = Math.min(...act.notes.map((n) => n.note));
  const here = next < x.length ? x[next] : x[x.length - 1] + 6;
  return (
    <div className="woodpecker-ticker" aria-label={act.syllables.join(" ")}>
      <span className="woodpecker-mark" />
      <div className="woodpecker-tape" style={{ transform: `translateX(${-here}rem)` }}>
        {act.syllables.map((s, i) => (
          <span key={i} data-on={i === next ? "" : undefined} data-gone={i < next ? "" : undefined} style={{ left: `${x[i]}rem`, transform: `translate(-50%, -50%) scale(${i === next ? 1 : SMALL})` }}>
            <span className={cx(notes && i < next && "woodpecker-hop")} style={{ "--hop": `${-0.7 - (act.notes[i].note - low) * 0.16}rem` } as CSSProperties}>
              {s}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** When the finger landed, on the clock of performance.now(). An old phone that is still drawing the last tap only gets round to this one later. */
const landed = (e: { timeStamp: number }): number => {
  const now = performance.now();
  return e.timeStamp <= now && now - e.timeStamp < 1000 ? e.timeStamp : now;
};

/**
 * Every finger counts: people drum with two thumbs, and the second comes down before the first has left.
 * It listens to touches and not to pointers, like the hub: once a thumb that rests on the glass has rolled a little, no finger makes pointer events any more.
 */
function TapPad({ onTap, off, children }: { onTap: (at: number) => void; off: boolean; children: React.ReactNode }) {
  const pad = useRef<HTMLButtonElement>(null);
  const tap = useRef(onTap);
  const before = useRef(-TOGETHER);
  useLayoutEffect(() => {
    tap.current = onTap;
  });
  const hit = (e: { timeStamp: number }) => {
    if (off) return;
    const at = landed(e);
    const same = Math.abs(at - before.current) < TOGETHER;
    before.current = at;
    if (same) return;
    tap.current(at);
    pad.current?.animate([{ transform: "translateY(0.4rem)" }, { transform: "none" }], { duration: 130, easing: "ease-out" });
  };
  return (
    <button
      ref={pad}
      type="button"
      data-testid="tap"
      aria-label="Tap"
      aria-disabled={off}
      data-off={off ? "" : undefined}
      className="woodpecker-pad"
      onTouchStart={hit}
      onPointerDown={(e) => {
        if (e.pointerType !== "touch" && e.button === 0) hit(e);
      }}
      onKeyDown={(e) => {
        if (e.repeat || (e.key !== " " && e.key !== "Enter")) return;
        e.preventDefault();
        hit(e);
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  );
}

/** The end of a log, seen from above. Something to knock on. `heart`: nothing is written in the middle. */
const Rings = ({ heart }: { heart: boolean }) => (
  <svg viewBox="0 0 300 300" className="woodpecker-rings" preserveAspectRatio="xMidYMid slice" aria-hidden>
    <g fill="none" stroke="#c98d55" strokeWidth="5" strokeLinecap="round">
      {heart && <path d="M150 138c10 -2 16 6 13 14s-16 10 -22 2 0 -15 9 -16zM152 112c26 0 40 18 38 40s-20 36 -44 34 -38 -20 -34 -42 18 -32 40 -32z" />}
      <path d="M156 80c44 2 66 32 64 72s-34 66 -76 62 -64 -36 -60 -74 34 -62 72 -60z" />
      <path d="M160 44c62 4 96 48 92 106s-48 98 -110 92 -94 -54 -88 -108 52 -94 106 -90z" />
      <path d="M160 4c86 6 134 66 128 144s-66 136 -152 128S6 200 14 124 76 -2 160 4z" />
    </g>
    <path d="M196 92L238 46" stroke="#c98d55" strokeWidth="5" strokeLinecap="round" />
  </svg>
);

export function Drum({ view, table, me, send, quietButton }: Omit<PhoneProps<View, Move>, "busy"> & { quietButton: React.ReactNode }) {
  const mine = view.me!;
  const act = mine.act!;
  const all = act.syllables.length;
  const { pass, locked, begun } = view;
  const { paused, serverNow } = table;
  const [next, setNext] = useState(0);
  const [sent, setSent] = useState(false);
  const [open, setOpen] = useState(false);
  const tape = useRef({ first: 0, at: [] as number[], sent: false, tries: 0, last: 0, tried: false });
  const timers = useRef<{ second?: ReturnType<typeof setTimeout>; shut?: ReturnType<typeof setTimeout>; trial?: ReturnType<typeof setTimeout> }>({});
  const hush = useRef(() => {});

  /* Nobody can stop in the middle of a song and still be in time. Whoever was interrupted starts over. */
  const [held, hold] = useState({ paused, again: false });
  if (held.paused !== paused) {
    const broken = paused && !sent && next > 0 && next < all;
    hold({ paused, again: held.again || broken });
    if (broken) setNext(0);
  }
  useEffect(() => {
    const t = tape.current;
    if (!paused) return;
    t.tries = 0;
    if (!t.sent && t.at.length < all) t.at = [];
  }, [paused, all, sent]);
  /** Back to the first syllable, where they can see it. The next tap is the first one, and gets the whole time again. */
  const rewind = useCallback(() => {
    const t = tape.current;
    if (t.sent || !t.at.length || t.at.length >= all) return;
    t.at = [];
    setNext(0);
    hold((was) => ({ ...was, again: true }));
  }, [all]);
  // Everybody knows that it has begun, and there is nothing here: after such a pause, a call or a reload. They get the whole time again, not what was left.
  const afresh = useCallback(() => {
    if (begun && !locked && !paused && !tape.current.at.length) void send({ type: "begin", again: true });
  }, [begun, locked, paused, send]);
  useEffect(afresh, [afresh]);
  // A call, the lock button, another app: that is an interruption too.
  useEffect(() => {
    const turned = () => (document.hidden ? rewind() : afresh());
    document.addEventListener("visibilitychange", turned);
    return () => document.removeEventListener("visibilitychange", turned);
  }, [rewind, afresh]);

  const finish = useCallback(async () => {
    const t = tape.current;
    if (t.sent || !t.at.length) return;
    t.sent = true;
    setSent(true);
    const res = await send({ type: "taps", at: t.at });
    if (res.ok) return;
    // Turned away, by a pause that nobody here knew about for instance. The taps are still good.
    t.sent = false;
    t.tries++;
    setSent(false);
  }, [send]);

  const later = useRef(finish);
  useEffect(() => {
    later.current = finish;
  });
  useEffect(() => {
    const running = timers.current;
    const t = tape.current;
    return () => {
      clearTimeout(running.shut);
      clearTimeout(running.trial);
      // A lullaby ends on two notes, and the second is due when this screen has gone already.
      if (t.at.length < all) clearTimeout(running.second);
      hush.current();
    };
  }, [all]);

  // Out they go right after the last syllable. If that fails, or a pause comes in between, as soon as possible.
  useEffect(() => {
    if (paused || sent || next < all || tape.current.tries > 5) return;
    const id = setTimeout(() => void later.current(), AFTER);
    return () => clearTimeout(id);
  }, [paused, sent, next, all]);

  // Whatever there is goes out just before the time is up.
  const deadline = table.clock?.deadline ?? null;
  useEffect(() => {
    if (!begun || locked || paused || deadline === null) return;
    const id = setTimeout(() => void later.current(), Math.max(0, deadline - serverNow() - SPARE));
    return () => clearTimeout(id);
  }, [begun, locked, paused, deadline, serverNow]);

  // Locked with taps still here: either nobody has heard yet that they began, or this is the last call.
  useEffect(() => {
    if (!locked || !tape.current.at.length || tape.current.sent) return;
    if (begun) void later.current();
    else void send({ type: "begin" });
  }, [locked, begun, send]);

  const sound = (i: number) => {
    hush.current();
    if (mine.quiet) return;
    hush.current = playAwake(() => {
      if (pass === 1 || !mine.voice) return knock();
      const { note, then } = act.notes[i];
      const { voice } = mine;
      playVoice(voice, note, 0, then ? then.after : 0.45);
      if (then) timers.current.second = setTimeout(() => playVoice(voice, then.note, 0, 0.45), then.after * 1000);
    });
  };

  const tap = (at: number) => {
    const t = tape.current;
    const i = t.at.length;
    t.last = performance.now();
    if (t.sent || i >= all) return;
    clearTimeout(timers.current.second);
    clearTimeout(timers.current.trial);
    sound(i);
    // Only once, or somebody who takes their time over every syllable never gets anywhere.
    if (i < TRIAL.taps && !t.tried)
      timers.current.trial = setTimeout(() => {
        t.tried = true;
        rewind();
      }, TRIAL.over);
    if (i === 0) {
      t.first = at;
      void send({ type: "begin", ...(held.again || begun ? { again: true } : {}) });
    }
    t.at.push(Math.max(0, Math.round(at - t.first)));
    setNext(i + 1);
    if (pass === 2) {
      setOpen(true);
      clearTimeout(timers.current.shut);
      timers.current.shut = setTimeout(() => setOpen(false), 380);
    }
  };

  if (sent || (locked && begun)) return <LookUp me={me} mood="deadpan" title={PHONE.done} />;
  const voice = pass === 2 && next > 0 ? mine.voice : undefined;
  const words = paused ? (next === all ? PHONE.pausedDone : held.again ? PHONE.pausedAgain : PHONE.paused) : mine.quiet ? PHONE.quietOn : next === 0 && (pass === 1 ? PHONE.onHint : mine.tapped ? PHONE.again : PHONE.shown);
  return (
    <section className="woodpecker-drum">
      {pass === 1 && <p className="woodpecker-lips text-mute text-center text-lg font-bold">{PHONE.lips}</p>}
      <Ticker act={act} next={next} notes={pass === 2} />
      <TapPad onTap={tap} off={paused}>
        <Rings heart={!words && !voice} />
        {voice && !words && (
          <span key={next} className="woodpecker-pops">
            <Noise voice={voice} open={open} />
          </span>
        )}
        {words && <span className="woodpecker-pad-words">{words}</span>}
      </TapPad>
      {/* A thumb that slips off the pad doesn't switch the sound off. */}
      <div
        className="woodpecker-below"
        onClickCapture={(e) => {
          if (performance.now() - tape.current.last < SLIP) e.stopPropagation();
        }}
      >
        {quietButton}
      </div>
    </section>
  );
}

/** The same strip before it starts, so that they can read ahead. */
export const Lyrics = ({ act }: { act: Act }) => (
  <p className="woodpecker-lyrics">
    {wordsOf(act.syllables).map(({ from, parts }) => (
      <span key={from}>{parts.join("")}</span>
    ))}
  </p>
);
