"use client";

/**
 * The phone is one big button in one place, from the first tap to the last
 * heave. What a finger on it does is decided by touch() and letGo() in
 * engine.ts. The pad is never disabled, only painted dark, and the phone never
 * makes a sound: the others would lift on it.
 */

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { INK } from "@/components/cast/ink";
import type { PhoneProps } from "@/hub/contract";
import { buzz, cx, ems, memberOf } from "@/hub/kit";
import { LookUp, Pad, Won } from "@/party";
import { useMoments, useNow } from "./clock";
import { letGo, showTimes, signTimes, touch } from "./engine";
import "./heavy-sleeper.css";
import type { Move, View } from "./rules";
import { DRUMMING, earlyLine, extraText, GRAB_HINT, handLine, heavyLine, mineText, PAD, phoneLine, REFUSED, showsCall, SIGN, signNote, TOO_LATE } from "./words";

const seconds = () => performance.now() / 1000;

/** Big words, in rem. With large type or on a narrow phone they take as much of the width as on any other. */
const big = (size: number): string => `min(${size}rem, ${(size * 4.3).toFixed(1)}vw)`;

/** What the pad says to a tap that didn't lift anything. */
interface Note {
  step: string;
  text: string;
  /** Whoever got this believes that they have lifted. It takes the place of LIFT until they tap again. */
  stays: boolean;
}

/** What everybody is about to take hold of. */
function Corner() {
  const ink = { stroke: INK, strokeWidth: 6, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  return (
    <svg viewBox="0 0 220 120" className="mb-2 w-[11rem]" aria-hidden>
      <path d="M36 40L62 8H240V40z" fill="#fff6dd" {...ink} />
      <path d="M30 40H240V96H46Q30 96 30 80z" fill="#f3e6c8" {...ink} />
      <path d="M70 43V93M112 43V93M154 43V93M196 43V93" stroke="#7f9fd6" strokeWidth="6" />
      <path d="M86 12L74 37M126 12L116 37M166 12L158 37M206 12L200 37" stroke="#7f9fd6" strokeWidth="5" opacity="0.5" />
      <path d="M30 40H240M30 40V80Q30 96 46 96H240" fill="none" {...ink} />
      <path d="M16 74c-10-2-10-16 0-18 8-14 34-14 42-2 10 0 12 10 4 14 6 6 0 14-8 12-8 6-30 6-38-6z" fill="#fff" {...ink} />
      <path d="M34 60h22M36 71h22" {...ink} strokeWidth="4" />
    </svg>
  );
}

export function Phone({ view, table, me, send }: PhoneProps<View, Move>) {
  const { phase, mine, call, kind, result } = view;
  const { step } = table;
  const now = useNow(view, table);
  const heaving = phase === "set" || phase === "lift";
  const grabbing = phase === "grab";

  /** When this pad was last touched or let go of, whatever came of it. */
  const last = useRef(-Infinity);
  const landed = useRef(0);
  /** The step this phone has lifted in. Two fingers can land in one go, before anything is drawn again. */
  const up = useRef<string | null>(null);
  const current = useRef(step);
  useLayoutEffect(() => {
    current.current = step;
    last.current = -Infinity;
  }, [step]);

  const [sent, setSent] = useState<string | null>(null);
  const [late, setLate] = useState<string | null>(null);
  const [said, setNote] = useState<Note | null>(null);
  const note = said?.step === step ? said : null;
  useEffect(() => {
    if (!said || said.stays) return;
    const timer = setTimeout(() => setNote(null), 1300);
    return () => clearTimeout(timer);
  }, [said]);

  const opens = mine?.opens ?? 0;
  const lit = useMoments(now, phase === "lift" ? [opens] : [], undefined, `${step}:${phase}`) > 0;
  const times = result ? showTimes(result, view.stretch) : null;
  // Nobody reads the end on a phone: only once the TV has got that far.
  const paid = useMoments(now, times ? [result!.awake ? times.says : times.points] : [], undefined, `${step}:${phase}`) > 0;
  const signAt = view.signs?.findIndex((s) => s.id === me.id) ?? -1;
  const signed = useMoments(now, phase === "signs" && signAt >= 0 ? [signTimes(view.signs!.length).signs[signAt]] : [], undefined, `${step}:${phase}`) > 0;

  const caller = call ? table.who(call.who).name : null;
  const lifted = heaving && (sent === step || (mine?.lifted ?? null) !== null);
  const grabbed = grabbing && (sent === step || !!mine?.grabbed);

  if (grabbing || heaving) {
    const lift = (at: number) => {
      up.current = step;
      buzz(35);
      setSent(step);
      setNote(null);
      void send({ type: "lift", at }).then((res) => {
        if (res.ok) return;
        if (up.current === step) up.current = null;
        setSent((s) => (s === step ? null : s));
        // In a pause the hub says so. Afterwards the pad simply says LIFT again.
        if (res.code === "not_now") return;
        // Either the heave was over, or a clock was off. The next step will tell; until then the pad is up again and says so.
        setLate(step);
        if (current.current === step) setNote({ step, text: REFUSED, stays: true });
      });
    };
    const onDown = () => {
      if (grabbing) {
        if (grabbed) return;
        buzz(25);
        setSent(step);
        void send({ type: "grab" }).then((res) => !res.ok && setSent((s) => (s === step ? null : s)));
        return;
      }
      const t = seconds();
      const since = t - last.current;
      last.current = t;
      landed.current = t;
      if (lifted || up.current === step) return;
      const at = phase === "lift" ? now() : -1;
      const what = touch(at, since);
      if (what === "lift") return lift(at);
      // It feels different from a lift, for whoever is already looking at the TV again.
      buzz([20, 70, 20]);
      setNote({ step, text: what === "drumming" ? DRUMMING : earlyLine({ caller, mine: !!mine?.caller, lit }), stays: lit && kind === "silent" });
    };
    const onUp = (taken: boolean) => {
      if (grabbing) return;
      const t = seconds();
      last.current = t;
      // A call or the lock button is not letting go.
      if (lifted || taken) return;
      const at = phase === "lift" ? now() : -1;
      if (letGo(at, t - landed.current) === "lift") lift(at);
    };

    const calls = !!mine?.caller;
    const down = lifted || grabbed;
    const live = grabbing || lit || lifted;
    const own = grabbing ? (grabbed ? PAD.mine : PAD.grab) : lifted ? PAD.done : lit ? (calls ? PAD.callerLive : PAD.live) : calls ? PAD.callerDark : PAD.dark;
    // One thing at a time: what went wrong, or else what the brass tag on the TV is about.
    const words = note?.stays && !down ? note.text : own;
    const small = down || grabbing || note?.stays ? null : (note?.text ?? (view.heavy.includes(me.id) ? heavyLine(view.times) : null));
    const title = grabbing ? (grabbed ? "You have a corner" : "Take a corner") : phoneLine({ kind, caller: caller ?? "", mine: calls });
    const read = heaving && call && showsCall({ kind, mine: calls, encore: view.encore });
    const colour = { "--pad": live ? memberOf(me.avatar).color : "#262c52", "--pad-ink": live ? "#1b1730" : "#a9b3dc" } as CSSProperties;
    return (
      <section className="heavy-phone flex flex-1 flex-col gap-2.5">
        <header className="flex shrink-0 flex-col items-center justify-center gap-2 text-center">
          <h1 className={cx("font-display leading-[1.08] font-extrabold text-balance", read && "whitespace-nowrap")} style={{ fontSize: big(read ? Math.min(1.7, 19.5 / ems(title)) : 2.2) }}>
            {title}
          </h1>
          {read && (
            <p className="heavy-call w-full px-3 py-1.5" style={{ fontSize: big(Math.max(1.05, Math.min(1.75, 28 / ems(call.say)))) }}>
              {call.say}
            </p>
          )}
        </header>
        {/* Some hold their phone with a thumb on the pad and tap with the other hand, so every finger counts. */}
        <Pad testid="lift" drum={heaving} className={cx("heavy-pad", down && "heavy-down")} style={colour} onDown={onDown} onUp={onUp} label={words}>
          {grabbing && <Corner />}
          <span className="px-4 leading-[1.08] text-balance" style={{ fontSize: big(live && !down && words === own ? 2.5 : 1.9) }} role={words === own ? undefined : "status"}>
            {words}
          </span>
          {heaving && (
            <span className="mt-2 flex h-[3rem] items-start justify-center px-4 text-[1.15rem] leading-tight font-bold text-balance" role="status">
              {small}
            </span>
          )}
        </Pad>
        <footer className="flex min-h-[3.2rem] shrink-0 items-center justify-center text-center">
          {grabbed ? (
            <p className="text-mute text-[1.1rem] leading-snug text-balance">{GRAB_HINT}</p>
          ) : heaving && mine?.handTo && !lit && !lifted ? (
            <button type="button" data-testid="hand" className="btn btn-ghost" onClick={() => void send({ type: "hand", to: mine.handTo! })}>
              {handLine(table.who(mine.handTo).name)}
            </button>
          ) : null}
        </footer>
      </section>
    );
  }

  if (phase === "show" && result) {
    const missed = late !== null && late.split(":")[1] === step.split(":")[1] && result.missing.includes(me.id);
    if (!paid) return <LookUp me={me} mood="think" title={missed ? TOO_LATE : undefined} />;
    if (result.awake) return <LookUp me={me} mood="shock" title={mineText(result, me.id)} />;
    const n = result.points[me.id] ?? 0;
    return (
      <Won me={me} n={n} title={mineText(result, me.id)} mood={n > 0 ? "happy" : result.missing.includes(me.id) ? "deadpan" : "sad"}>
        {extraText(result, me.id, { heavy: view.heavy, times: view.times })}
      </Won>
    );
  }

  const sign = signAt >= 0 ? view.signs![signAt] : null;
  if (sign && (signed || phase === "over")) {
    return (
      <LookUp me={me} mood={["after", "before", "whenever", "elsewhere"].includes(sign.type) ? "shock" : "happy"} title="">
        <div className="heavy-board w-[19rem] gap-2 px-4 pt-5 pb-7">
          <b className="text-[2.2rem]">{SIGN[sign.type]}</b>
          <span className="text-[1.25rem]">{signNote(sign, signAt)}</span>
        </div>
      </LookUp>
    );
  }
  return <LookUp me={me} mood="think" />;
}
