"use client";

/**
 * The performer's phone. It has to work without the network, without looking,
 * and at the first touch: every tap sounds here, is written down here, and
 * goes to the server once, when the song is over.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { PhoneProps } from "@/hub/contract";
import { cx, ems } from "@/hub/kit";
import { canSound, fx, LookUp, wakePhoneSound } from "@/party";
import { PHONE } from "./lines";
import { Noise } from "./Noise";
import type { Act, Move, View } from "./rules";
import { wordsOf } from "./stage";
import { playVoice } from "./voices";

/** Right after the song (ms), and this long before the time is up. */
const AFTER = 300;
const SPARE = 600;

/** How large the next syllable is, how much smaller the others, and what a second of music is worth, in rem. */
const BIG = 2.6;
const SMALL = 0.6;
const SECOND = 5.2;

/** The middles of the syllables from left to right: long notes look long, and no two words touch. */
function spread({ syllables, at }: Pick<Act, "syllables" | "at">): number[] {
  const half = syllables.map((s) => (ems(s) * BIG) / 2);
  // Whichever of the two is the large one.
  const reach = (a: number, b: number) => Math.max(a + b * SMALL, a * SMALL + b);
  const x = [0];
  for (let i = 1; i < syllables.length; i++) {
    const near = reach(half[i - 1], half[i]) + (syllables[i - 1].endsWith("-") ? 0.1 : 0.6);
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

/** Every finger counts: people drum with two thumbs, and the second comes down before the first has left. */
function TapPad({ onTap, off, children }: { onTap: () => void; off: boolean; children: React.ReactNode }) {
  const pad = useRef<HTMLButtonElement>(null);
  const tap = useRef(onTap);
  useLayoutEffect(() => {
    tap.current = onTap;
  });
  const hit = () => {
    if (off) return;
    tap.current();
    pad.current?.animate([{ transform: "translateY(0.4rem)" }, { transform: "none" }], { duration: 130, easing: "ease-out" });
  };
  return (
    <button
      ref={pad}
      type="button"
      data-testid="tap"
      aria-label="Tap"
      aria-disabled={off}
      className="woodpecker-pad"
      onPointerDown={(e) => {
        if (e.button === 0) hit();
      }}
      onKeyDown={(e) => {
        if (e.repeat || (e.key !== " " && e.key !== "Enter")) return;
        e.preventDefault();
        hit();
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
  const { pass, locked, begun } = view;
  const [next, setNext] = useState(0);
  const [sent, setSent] = useState(false);
  const [open, setOpen] = useState(false);
  const tape = useRef({ first: 0, at: [] as number[], sent: false });
  const timers = useRef<{ second?: ReturnType<typeof setTimeout>; shut?: ReturnType<typeof setTimeout>; end?: ReturnType<typeof setTimeout> }>({});

  const finish = useCallback(() => {
    const t = tape.current;
    if (t.sent || !t.at.length) return;
    t.sent = true;
    setSent(true);
    void send({ type: "taps", at: t.at });
  }, [send]);

  const later = useRef(finish);
  useEffect(() => {
    later.current = finish;
  });
  useEffect(() => {
    const all = timers.current;
    return () => Object.values(all).forEach(clearTimeout);
  }, []);

  // Whatever there is goes out just before the time is up.
  const deadline = table.clock?.deadline ?? null;
  const { serverNow, paused } = table;
  useEffect(() => {
    if (!begun || locked || paused || deadline === null) return;
    const id = setTimeout(() => later.current(), Math.max(0, deadline - serverNow() - SPARE));
    return () => clearTimeout(id);
  }, [begun, locked, paused, deadline, serverNow]);

  // Locked with taps still here: either nobody has heard yet that they began, or this is the last call.
  useEffect(() => {
    if (!locked || !tape.current.at.length || tape.current.sent) return;
    if (begun) later.current();
    else void send({ type: "begin" });
  }, [locked, begun, send]);

  const sound = (i: number) => {
    const play = () => {
      if (pass === 1 || !mine.voice) return fx.knock();
      const { note, then } = act.notes[i];
      const { voice } = mine;
      playVoice(voice, note, 0, then ? then.after : 0.45);
      if (then) timers.current.second = setTimeout(() => playVoice(voice, then.note, 0, 0.45), then.after * 1000);
    };
    if (mine.quiet) return;
    if (canSound()) return play();
    // A phone that has just been reloaded needs a moment to switch its speaker on.
    wakePhoneSound();
    setTimeout(play, 160);
  };

  const tap = () => {
    const t = tape.current;
    const i = t.at.length;
    if (t.sent || i >= act.syllables.length) return;
    clearTimeout(timers.current.second);
    sound(i);
    const now = performance.now();
    if (i === 0) {
      t.first = now;
      void send({ type: "begin" });
    }
    t.at.push(Math.round(now - t.first));
    setNext(i + 1);
    if (pass === 2) {
      setOpen(true);
      clearTimeout(timers.current.shut);
      timers.current.shut = setTimeout(() => setOpen(false), 380);
    }
    if (i + 1 === act.syllables.length) timers.current.end = setTimeout(() => later.current(), AFTER);
  };

  if (sent || (locked && begun)) return <LookUp me={me} mood="deadpan" title={PHONE.done} />;
  const voice = pass === 2 && next > 0 ? mine.voice : undefined;
  return (
    <section className="woodpecker-drum">
      {pass === 1 && <p className="text-mute text-center text-lg font-bold">{PHONE.lips}</p>}
      <Ticker act={act} next={next} notes={pass === 2} />
      <TapPad onTap={tap} off={false}>
        <Rings heart={next > 0 && !voice && !mine.quiet} />
        {voice && !mine.quiet && (
          <span key={next} className="woodpecker-pops">
            <Noise voice={voice} open={open} />
          </span>
        )}
        {mine.quiet ? (
          <span className="woodpecker-pad-words">{PHONE.quietOn}</span>
        ) : (
          next === 0 && <span className="woodpecker-pad-words">{pass === 1 ? PHONE.onHint : mine.tapped ? PHONE.again : PHONE.shown}</span>
        )}
      </TapPad>
      {quietButton}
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
