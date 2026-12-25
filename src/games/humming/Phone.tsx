"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { INK } from "@/components/cast/ink";
import type { PhoneProps, SeatView, SendResult, TableView } from "@/hub/contract";
import { cx, fmt } from "@/hub/kit";
import { Ask, drone, LookUp, Pad, PickSomeone, SoundCheck, useBeats, usePhoneSound, usePlayhead, Won, type Voice } from "@/party";
import { ALONE_POINTS, BEST_BONUS, BOARDING, GUESS_POINTS, humAt, showTimes, stoppedAt } from "./engine";
import "./humming.css";
import type { Move, View } from "./rules";
import { loud } from "./sounds";
import { THINGS } from "./things";
import { useAsleep, useFinger, useThumb } from "./thumb";
import { VOICE_NAMES } from "./words";

type Send = (m: Move) => Promise<SendResult>;

export function Phone({ view, table, me, send, busy }: PhoneProps<View, Move>) {
  usePhoneSound();
  const { phase, n } = view;
  /** The question on which this phone let go in time, whatever the server says. */
  const [safeOn, setSafeOn] = useState<number | null>(null);
  /** The TV hums for this phone because the phone has noticed by itself that it is silent. */
  const helpedRef = useRef(false);
  const finger = useFinger();
  if (phase === "check") return <Check view={view} me={me} send={send} busy={busy} />;
  if (phase === "ready" || phase === "climb") return <Hold key={n} view={view} table={table} me={me} send={send} helpedRef={helpedRef} finger={finger} onEnd={(safe) => setSafeOn(safe ? n : null)} />;
  if (phase === "coast")
    return (
      <LookUp me={me} mood="think" title="Everybody let go.">
        <span className="text-xl">Look up.</span>
      </LookUp>
    );
  return <Told key={n} view={view} table={table} me={me} send={send} safe={safeOn === n} />;
}

/* ------------------------------------------------------------------ */
/* The sound check                                                     */
/* ------------------------------------------------------------------ */

/** What they are, as the TV draws it. */
function Picture({ voice }: { voice: Voice }) {
  const { Back, Front, Part, Air } = THINGS[voice];
  const look = { on: true, broken: false, gag: false, free: true };
  const box = { fridge: "-70 -112 140 122", kettle: "14 -152 146 160", cello: "4 -232 130 242", bee: "-62 -66 124 98", engine: "-132 -128 254 136", theremin: "-126 -80 252 88", organ: "-130 -226 260 236", wind: "-146 -222 176 236" }[voice];
  return (
    <svg viewBox={box} className="hum-picture" aria-hidden>
      {Back?.(look)}
      {Front?.(look)}
      {voice === "wind" ? null : Part?.(look)}
      {Air?.()}
    </svg>
  );
}

function Check({ view, me, send, busy }: { view: View; me: SeatView; send: Send; busy: boolean }) {
  const { voice, key } = view.voices[me.id];
  const heard = view.mine?.heard ?? null;
  const play = () => {
    const hum = drone(voice, humAt(0, key), 0.6 * loud(voice, 0));
    hum.set(humAt(5, key), 0.7 * loud(voice, 5), 0.35);
    setTimeout(() => hum.stop(), 1000);
  };
  if (heard !== null)
    return (
      <LookUp me={me} mood={heard ? "happy" : "idle"} title={heard ? "You're loud and clear" : "No problem. The TV hums for you."}>
        Waiting for the others.
      </LookUp>
    );
  return (
    <div className="hum-check">
      <SoundCheck
        play={play}
        busy={busy}
        onDone={(ok) => void send({ type: "heard", ok })}
        title={
          <>
            <Picture voice={voice} />
            You are {VOICE_NAMES[voice]}.
          </>
        }
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The thumb                                                           */
/* ------------------------------------------------------------------ */

function Print() {
  return (
    <svg viewBox="-60 -76 120 152" className="hum-print" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" aria-hidden>
      <path d="M-46 34C-52 2 -50 -28 -34 -46S20 -66 38 -44S52 6 46 38" />
      <path d="M-29 52C-37 18 -37 -14 -24 -29S14 -42 25 -27S36 18 27 54" />
      <path d="M-11 64C-21 28 -22 0 -13 -11S9 -20 14 -9S20 26 9 66" />
      <path d="M0 6C2 22 1 40 -2 56" />
    </svg>
  );
}

/** An iPhone shows a magnifying glass over a thumb that stays put, unless the touch is taken away from it. A tap that wakes the speaker has to stay a tap. */
function noLoupe(el: HTMLDivElement | null) {
  const mine = (e: TouchEvent) => e.cancelable && el?.dataset.asleep === undefined && e.preventDefault();
  el?.addEventListener("touchstart", mine, { passive: false });
  return () => el?.removeEventListener("touchstart", mine);
}

/** From "ready" to the end of the climb this stays where it is, so that a thumb never loses the pad under it. */
function Hold({ view, table, me, send, helpedRef, finger, onEnd }: { view: View; table: TableView; me: SeatView; send: Send; helpedRef: RefObject<boolean>; finger: () => boolean; onEnd: (safe: boolean) => void }) {
  const { thumb, lifted, loose, press, release } = useThumb({ view, table, me: me.id, send, helpedRef });
  const climbing = view.phase === "climb";
  const boarded = useBeats(table, climbing ? [BOARDING - view.from] : [], undefined, view.phase) > 0;
  // When the clock starts again on the way up, `from` knows how late it is before the beats do.
  const late = climbing && (boarded || view.from > BOARDING);
  const deaf = view.deaf.includes(me.id);
  const [quiet, tapped] = useAsleep();
  /** First a tap that wakes the speaker. Once it climbs there is no time for that. */
  const asleep = quiet && !climbing && !deaf && thumb === "up";
  const down = useRef(false);
  useEffect(() => {
    if (asleep || !down.current) return;
    // Awake, or out of time, and the thumb is still on the glass. If it stays there, it was never meant as a tap.
    const timer = setTimeout(() => down.current && press(), climbing ? 0 : 350);
    return () => clearTimeout(timer);
  }, [asleep, climbing, press]);
  const holding = thumb === "down" && !loose;
  /** Their thumb lay here before the pad did, so the pad can't feel it. */
  const [early, setEarly] = useState(finger);
  useEffect(() => {
    if (!early) return;
    const look = setInterval(() => finger() || setEarly(false), 100);
    return () => clearInterval(look);
  }, [early, finger]);
  const tell = useRef(onEnd);
  useEffect(() => {
    tell.current = onEnd;
  });
  useEffect(() => tell.current(thumb === "off"), [thumb]);

  if (thumb === "blown") return <Blown />;
  if (thumb !== "down" && late) return <Call view={view} table={table} me={me} send={send} lifted={lifted} />;
  const hint = holding
    ? ""
    : early
      ? "Your thumb was early. Lift it, then hold."
      : asleep
        ? "Tap once to wake your speaker."
        : loose
          ? "Put your thumb back before the game goes on."
          : view.again || lifted !== null
            ? "Hold. Don't tap."
            : "Let go before the number passes the answer.";
  return (
    <div className="hum-hold" ref={noLoupe} data-asleep={asleep ? "" : undefined}>
      <Pad
        testid="hold"
        onDown={() => {
          down.current = true;
          if (!asleep) press();
        }}
        onUp={() => {
          down.current = false;
          if (asleep) tapped();
          else release();
        }}
        label={asleep ? "Tap to wake your speaker" : "Hold to hum"}
        className={cx("hum-pad", holding && "hum-held", holding && deaf && !table.calm && "hum-pulse")}
      >
        <Print />
        <span className="hum-word">{holding ? (climbing ? "" : "Look up") : early ? "Lift" : asleep ? "Tap" : "Hold"}</span>
      </Pad>
      <p className="hum-hint">{hint}</p>
    </div>
  );
}

/** A burnt fuse, for whoever stayed too long. */
function Blown() {
  const [calm, setCalm] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setCalm(true), 1200);
    return () => clearTimeout(timer);
  }, []);
  return (
    <section className="hum-blown" role="status">
      <svg viewBox="-110 -110 220 180" className="w-56" aria-hidden>
        <g fill="none" stroke="#c8bfd6" strokeWidth="6" strokeLinecap="round">
          <path className="hum-wisp" d="M-6 -38q-14 -14 0 -28t0 -30" />
          <path className="hum-wisp" style={{ animationDelay: "-1.2s" }} d="M16 -36q12 -12 0 -24t2 -26" />
        </g>
        <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
          <rect x="-58" y="-24" width="116" height="48" rx="8" fill="#e6f1f6" />
          <path d="M-44 0H-18l8 -9M44 0H22l-10 10" fill="none" stroke="#d3a052" strokeWidth="6" />
          <path d="M-22 -22Q0 -40 26 -22L34 22Q4 34 -28 22z" fill="#2b2233" stroke="none" opacity=".88" />
          <rect x="-92" y="-30" width="38" height="60" rx="7" fill="#d3a052" />
          <rect x="54" y="-30" width="38" height="60" rx="7" fill="#d3a052" />
          <path d="M-82 -16v32M82 -16v32" stroke="#a87532" strokeWidth="6" />
        </g>
      </svg>
      <h1 className="font-display text-[2.1rem] font-extrabold">You blew a fuse.</h1>
      <p className="text-mute min-h-8 text-xl">{calm ? "Look up." : ""}</p>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* The call                                                            */
/* ------------------------------------------------------------------ */

/** Who blows a fuse? One tap, for whoever isn't humming. The faces keep their places for as long as there is something to call. */
function Call({ view, table, me, send, lifted }: { view: View; table: TableView; me: SeatView; send: Send; lifted: number | null }) {
  const climb = view.climb;
  const blown = useBeats(table, climb ? [climb.bangAt - view.from] : [], undefined, "bang") > 0;
  const over = blown || (climb !== null && view.from >= climb.bangAt);
  // A thumb that has just let go in fright often comes straight back, and one tap is final.
  const [soon, setSoon] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setSoon(false), 700);
    return () => clearTimeout(timer);
  }, []);
  const [tapped, setTapped] = useState<string | null>(null);
  const playhead = usePlayhead(table);
  const others = view.holding.filter((id) => id !== me.id);
  const guess = view.mine?.guess ?? tapped;
  const number = view.mine?.number ?? (lifted !== null && climb ? stoppedAt(climb.scale, climb.bangAt, lifted) : null);
  const title = number !== null ? `You let go at ${fmt(number)}.` : "Too late to start humming.";
  if (guess || over || others.length < 2)
    return (
      <LookUp me={me} mood={guess ? "sly" : "idle"} title={title}>
        <span className="text-xl">{guess ? `${table.who(guess).name} it is. Look up.` : "Look up."}</span>
      </LookUp>
    );
  const among = view.on.filter((id) => id !== me.id);
  const call = async (who: string) => {
    if (tapped || soon) return;
    setTapped(who);
    const res = await send({ type: "guess", who, at: view.from + playhead() });
    if (!res.ok) setTapped(null);
  };
  return (
    <Ask title={title} className="hum-call">
      <div data-soon={soon ? "" : undefined}>
        <p className="font-display mb-3 text-center text-2xl font-extrabold">Who blows a fuse?</p>
        <PickSomeone table={table} among={among} onPick={(who) => void call(who)} not={Object.fromEntries(among.filter((id) => !view.holding.includes(id)).map((id) => [id, "let go"]))} />
      </div>
    </Ask>
  );
}

/* ------------------------------------------------------------------ */
/* The result                                                          */
/* ------------------------------------------------------------------ */

function Told({ view, table, me, send, safe }: { view: View; table: TableView; me: SeatView; send: Send; safe: boolean }) {
  const { result, times } = view;
  const paid = useBeats(table, result && view.phase === "result" ? [showTimes(result, !!result.note).guess + 0.3] : [], undefined, table.step) > 0;
  const row = result?.rows.find((r) => r.id === me.id);
  const silent = view.deaf.includes(me.id);
  // The button turns into its opposite as soon as the answer is back, and many people tap twice.
  const [soon, setSoon] = useState(false);
  useEffect(() => {
    if (!soon) return;
    const timer = setTimeout(() => setSoon(false), 1000);
    return () => clearTimeout(timer);
  }, [soon]);
  const swap = () => {
    if (soon) return;
    setSoon(true);
    void send({ type: "heard", ok: silent });
  };
  let body: ReactNode;
  if (!paid || !result) body = <LookUp me={me} mood="think" title="Look up." />;
  else {
    const plus = [
      row?.best ? `+${BEST_BONUS * times} for the highest` : null,
      row?.solo ? `+${row.solo} for humming alone` : null,
      row?.right && row.guess ? `+${GUESS_POINTS * times} for calling ${table.who(row.guess).name}` : null,
      row?.bang && row.alone ? `${row.alone * ALONE_POINTS * times} points went up in smoke.` : null,
    ].filter((x) => x !== null);
    const boom = safe ? (
      "Your phone got here too late. That one counts as a blown fuse."
    ) : (
      <>
        You blew a fuse.
        <br />
        The answer was {fmt(result.truth)}.
      </>
    );
    const title = row?.bang ? boom : row && row.n !== null ? `${fmt(row.n)} of ${fmt(result.truth)}` : "You sat that one out.";
    body = (
      <Won me={me} n={result.gained[me.id] ?? 0} title={title} mood={row?.bang ? "deadpan" : undefined}>
        {plus.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </Won>
    );
  }
  return (
    <>
      {body}
      <button type="button" className="btn btn-ghost mx-auto min-h-12 text-base" data-testid={silent ? "loud" : "silent"} onClick={swap}>
        {silent ? "My phone works again" : "My phone is silent"}
      </button>
    </>
  );
}
