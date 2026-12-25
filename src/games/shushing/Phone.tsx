"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { PhoneProps, PlayerId, SeatView, SendResult, TableView } from "@/hub/contract";
import { cx } from "@/hub/kit";
import { Ask, LookUp, Pad, PickSomeone, useT, useWish, Won } from "@/party";
import { useButton, type Button } from "./button";
import { ALL_OUT, calmTimes, enough, FINE, fineTimes, FIRST, PRACTICE, STAGES } from "./engine";
import { hintFor, whereAmI, type Where } from "./hints";
import { useListening, type Listening } from "./mic";
import type { Move, View } from "./rules";
import { useSeconds } from "./seconds";
import "./shushing.css";
import { buttonsCount, typeFor } from "./stage";

type Send = (move: Move) => Promise<SendResult>;
interface Part {
  view: View;
  table: TableView;
  me: SeatView;
  send: Send;
}

/** `busy` is ignored on purpose: a thumb never waits for the network. */
export function Phone({ view, table, me, send }: PhoneProps<View, Move>) {
  // Here at the top, because the phone on the table has to keep listening whatever its screen shows.
  const ear = useListening(view, table, me.id, send);
  const part = { view, table, me, send };
  const { phase } = view;
  if (phase === "ear") return <WhoseEar send={send} ear={ear} />;
  if (phase === "practice") return <GoodNight key={view.tries} {...part} ear={ear} />;
  if (phase === "read" || phase === "stretch") return <Night key={view.stretch} {...part} ear={ear} />;
  if (phase === "awake") return <Eyes />;
  if (phase === "calm") return <Slept key={view.stretch} {...part} />;
  if (phase === "blame" || phase === "lock") return <Point key={view.stretch} {...part} />;
  return <Fined key={view.stretch} {...part} />;
}

/* ------------------------------------------------------------------ */
/* The phone on the table                                              */
/* ------------------------------------------------------------------ */

function WhoseEar({ send, ear }: { send: Send; ear: Listening }) {
  const asking = ear.how === "asking" || ear.how === "on";
  return (
    <Ask title="Whose phone listens?" hint="It lies in the middle of the table, face up.">
      <button type="button" data-testid="ear-mine" className="party-pad shushing-use" disabled={asking} onClick={ear.ask}>
        <PhoneOnTable />
        {asking ? "Say yes to the microphone." : "Use mine"}
      </button>
      <p className={cx("shushing-small-print", ear.how === "refused" && "shushing-said-no")} role="status">
        {ear.how === "refused" ? "Your browser said no. Let somebody else try." : "It hears when there is a sound, never what it was."}
      </p>
      <button type="button" data-testid="ear-none" className="btn btn-block btn-lg" onClick={() => void send({ type: "thumbs" })}>
        Nobody. Use buttons.
      </button>
    </Ask>
  );
}

function PhoneOnTable() {
  return (
    <svg viewBox="-90 -52 180 84" className="shushing-on-table" aria-hidden>
      <g stroke="#22143f" strokeLinejoin="round" strokeLinecap="round">
        <ellipse cy="6" rx="84" ry="22" fill="#b5764f" strokeWidth="6" />
        <path d="M-34 -4L-18 -20H44L28 -4z" fill="#8fd4e8" strokeWidth="6" />
        <path d="M-34 -4H28V5H-34z" fill="#2b3050" strokeWidth="5" />
        <path d="M-8 -32q12 -10 26 0M-18 -42q22 -16 46 0" fill="none" strokeWidth="6" />
      </g>
    </svg>
  );
}

/** It shows that it hears, so that people trust it with the evening. `deaf`: it has nodded off too often, and somebody has to see to it. */
function Listens({ ear: { how, ask, unclear, ring }, send, big, deaf }: { ear: Listening; send: Send; big?: boolean; deaf?: boolean }) {
  if (how === "lost" || how === "asking" || deaf)
    return (
      <div className="shushing-ear">
        <button type="button" className="btn btn-gold whitespace-nowrap" data-testid="ear-again" onClick={ask}>
          Listen again
        </button>
        <Instead send={send} />
      </div>
    );
  return (
    <div className="shushing-ear" data-big={big ? "" : undefined}>
      <span className="shushing-ring" aria-hidden>
        <span ref={ring} />
        <i />
      </span>
      <p>
        <strong>{unclear ? "Your room is loud. Move me closer." : "That's me listening"}</strong>
        <small>Only when there was a sound. Never what it was.</small>
        <Instead send={send} />
      </p>
    </div>
  );
}

const Instead = ({ send }: { send: Send }) => (
  <button type="button" className="shushing-instead" data-testid="ear-off" onClick={() => void send({ type: "thumbs" })}>
    Use buttons instead
  </button>
);

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

/** A thumb that lies on a button and holds nothing yet: it has just come down, or it has been there for a while. */
type Thumb = "ready" | "rests";

/** After this many seconds a thumb isn't getting ready any more, it is only lying there. Long enough to come down at the first "Shhh." and wait. */
const READY = 2.4;

/**
 * A <Pad> to hold. A thumb that was lying on it before it opened counts from
 * the moment it opens: nobody is told off for being ready. With `toThumb`,
 * which is what the button says to a thumb that holds nothing, that only goes
 * for one that has just come down. One that has been resting there since its
 * owner read their line would say it for them, in silence.
 *
 * It counts fingers by their touches, for the reason <Pad> has: a thumb that
 * rolls beside it ends all pointer events. <Pad> does the same, but only knows
 * of those that came down after it opened.
 */
function HoldPad({ button: { held, down, up }, off, toThumb, testid, className, children }: { button: Button; off: boolean; toThumb?: (thumb: Thumb) => string | null; testid: string; className: string; children: ReactNode }) {
  const [thumb, setThumb] = useState<Thumb | null>(null);
  const fingers = useRef(new Set<number | "mouse">());
  /** This thumb has had its turn. Before it gets another line it has to be lifted, like any other. A laugh simply goes on after a pause. */
  const began = useRef(false);
  const tires = !!toThumb;
  useEffect(() => {
    if (thumb !== "ready" || !tires) return;
    const timer = setTimeout(() => setThumb("rests"), READY * 1000);
    return () => clearTimeout(timer);
  }, [thumb, tires]);
  useEffect(() => {
    if (!thumb) return;
    if (off) return up(true);
    if (thumb === "rests" || (tires && began.current)) return;
    began.current = true;
    down();
  }, [thumb, off, tires, down, up]);

  const land = (list: (number | "mouse")[]) => {
    if (!fingers.current.size) {
      began.current = !off;
      setThumb("ready");
    }
    for (const finger of list) fingers.current.add(finger);
  };
  /** Without a finger: all of them. */
  const lift = useCallback(
    (taken: boolean, finger?: number | "mouse") => {
      if (finger === undefined) fingers.current.clear();
      else if (!fingers.current.delete(finger)) return;
      if (fingers.current.size) return;
      setThumb(null);
      up(taken);
    },
    [up],
  );
  useEffect(() => {
    const gone = () => lift(true);
    const hidden = () => document.hidden && gone();
    window.addEventListener("blur", gone);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("blur", gone);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [lift]);

  const says = thumb && !held && toThumb?.(thumb);
  return (
    <div
      className="contents"
      onTouchStartCapture={(e) => {
        // Some phones forget to say that a finger has gone.
        const there = new Set(Array.from(e.touches, (t) => t.identifier));
        for (const finger of [...fingers.current]) if (finger !== "mouse" && !there.has(finger)) lift(true, finger);
        land(Array.from(e.changedTouches, (t) => t.identifier));
      }}
      onTouchEndCapture={(e) => Array.from(e.changedTouches, (t) => lift(false, t.identifier))}
      onTouchCancelCapture={(e) => Array.from(e.changedTouches, (t) => lift(true, t.identifier))}
      onPointerDownCapture={(e) => {
        if (e.pointerType === "touch" || e.button > 0) return;
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        land(["mouse"]);
      }}
      onPointerUpCapture={(e) => e.pointerType !== "touch" && lift(false, "mouse")}
      onPointerCancelCapture={(e) => e.pointerType !== "touch" && lift(true, "mouse")}
    >
      {/* A finger that <Pad> knows may leave while another one, that was there before it opened, still holds on. */}
      <Pad testid={testid} onDown={down} onUp={(taken) => (taken || !began.current || !fingers.current.size) && up(taken)} disabled={off} className={cx(className, held && "shushing-down")}>
        {says ? <span>{says}</span> : children}
      </Pad>
    </div>
  );
}

/** Everybody tells on everybody. Nobody has to confess. */
function NoiseButton({ button, two, off = false, children, className }: { button: Button; two: boolean; off?: boolean; children: ReactNode; className?: string }) {
  return (
    <HoldPad testid="pad-noise" button={button} off={off} className={cx("shushing-noise", className)}>
      <span>{children}</span>
      {two && <small className={cx(off && "invisible")}>It takes two of you.</small>}
    </HoldPad>
  );
}

function GoodNight({ view, table, me, send, ear }: Part & { ear: Listening }) {
  const t = view.base + useT(table, 5);
  const noise = useButton("noise", view, table, send);
  const now = t < PRACTICE.say ? "hush" : t < PRACTICE.stop ? "say" : "after";
  const title =
    now === "hush" ? (view.tries > 1 ? "The phone heard nothing. Out loud this time." : "Nobody breathe.") : now === "say" ? "Good night, Mrs. Pellet." : view.sound.length ? "See? Every sound wakes her a little." : "Shhh.";
  const lead = now === "say" ? "Now all together, out loud:" : null;
  if (view.ear !== null && view.ear !== me.id)
    return (
      <LookUp
        me={me}
        mood={now === "say" ? "happy" : "deadpan"}
        title={
          <>
            {lead && <span className="shushing-lead">{lead}</span>}
            {title}
          </>
        }
      >
        {table.who(view.ear).name}&apos;s phone is listening.
      </LookUp>
    );
  return (
    <section className="shushing-phone">
      <header className="shushing-chorus" role="status">
        {lead && <p>{lead}</p>}
        <h1>{title}</h1>
      </header>
      {view.ear !== null ? (
        <Listens ear={ear} send={send} big />
      ) : (
        <NoiseButton button={noise} two={view.tellers > 1} off={now !== "say" || table.paused} className="shushing-noise-big">
          {now === "hush" ? "In a moment" : now === "say" ? "Hold while the room says it" : "Done"}
        </NoiseButton>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* My line                                                             */
/* ------------------------------------------------------------------ */

/** The slip with the line on it. On the phone that lies on the table a flap hides it from the neighbors. */
function Slip({ line, first, hidden, open }: { line: NonNullable<View["line"]>; first: boolean; hidden: boolean; open: boolean }) {
  const [lifted, setLifted] = useState(false);
  const cue = line.cue ? `“${line.cue}”` : null;
  const shut = hidden && !open && !lifted;
  const type = typeFor(line.text, 330, cue ? 124 : 152, 2.7, 1.45);
  return (
    <div
      className="shushing-slip"
      data-flap={hidden ? "" : undefined}
      onPointerDown={() => setLifted(true)}
      onPointerUp={() => setLifted(false)}
      onPointerCancel={() => setLifted(false)}
      onPointerLeave={() => setLifted(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {cue && (
        <p className="shushing-cue">
          When somebody says: <q>{line.cue}</q>
        </p>
      )}
      <p className="shushing-label">{cue ? "You say:" : first ? "You begin." : "Your line:"}</p>
      {/* On a phone with hardly any room the words keep their lines, and get smaller with its width. 375 is what they were measured for. */}
      <p className="shushing-line" data-testid="line" style={{ "--type": `${type}rem`, "--small": `${((type * 16) / 375) * 100}vw` } as CSSProperties}>
        {line.text}
      </p>
      {hidden && (
        <div className="shushing-flap" data-open={shut ? undefined : ""}>
          <strong>Your line is under here.</strong>
          <span>Hold to look.</span>
        </div>
      )}
    </div>
  );
}

const ON_BUTTON: Record<Where, string> = {
  locked: "In a moment",
  free: "Hold and say it out loud",
  tapped: "Hold and say it out loud",
  held: "Let go when you're done.",
  said: "Said",
  closed: "Closed",
};

function Night({ view, table, me, send, ear }: Part & { ear: Listening }) {
  const live = view.phase === "stretch";
  const seconds = useSeconds(table, 5, `${view.phase}:${view.base}`, live);
  const t = view.base + seconds;
  const { line } = view;
  const mine = view.ear === me.id;
  const buttons = buttonsCount(view, t);
  const button = useButton("line", view, table, send, line?.longest);
  const noise = useButton("noise", view, table, send);
  const [here, setHere] = useState(false);

  // What my thumb did is on this screen at once, and stays there until the rules have heard about it, however long that takes.
  const known = view.bubbles.find((b) => b.id === me.id);
  const { last } = button;
  const news = last && line && !last.told && (!known || known.on) ? last : null;
  const short = news !== null && news.to - news.from < enough(line!.text);
  // If the phone lifted it before I can have said anything, it was never there.
  const just = !news || (buttons && short && news.taken) ? null : !buttons && short ? "tapped" : "said";
  const where = whereAmI(view, me.id, t, button.held, just);
  const free = where === "free" || where === "held" || (where === "tapped" && t < view.lastCall);

  const toThumb = (thumb: Thumb) => {
    if (where === "locked") return thumb === "ready" ? "Hold on." : "Lift your thumb for now.";
    return where === "free" && thumb === "rests" && !table.paused ? "Lift your thumb, then hold and talk." : null;
  };

  // The place at the bottom is always taken, so that nothing moves when the phone on the table nods off.
  const bottom =
    live && buttons ? (
      <NoiseButton button={noise} two={view.tellers > 1} off={table.paused}>
        Hold while somebody else laughs, coughs or shushes.
      </NoiseButton>
    ) : mine ? (
      <Listens ear={ear} send={send} deaf={view.deaf} />
    ) : (
      <p className="shushing-bottom">{view.ear !== null && !view.deaf && `${table.who(view.ear).name}'s phone is listening.`}</p>
    );

  if (!line) {
    if (view.dozing.includes(me.id))
      return (
        <Ask title="Still there?">
          <Pad testid="here" onDown={() => void send({ type: "here" })} style={{ "--pad": "var(--game)", "--pad-ink": "#22143f" } as CSSProperties}>
            Tap to play on
          </Pad>
        </Ask>
      );
    return (
      <section className="shushing-phone">
        <LookUp me={me} mood={live ? "deadpan" : "idle"} title={live ? "Not a sound." : "No line this time."}>
          If they all get theirs out, you get {ALL_OUT * view.times} too.
        </LookUp>
        {/* A phone that nobody touches gets nothing, and with nothing to say there is nothing to touch. */}
        {view.untouched && !here && (
          <Pad
            testid="here"
            className="shushing-here"
            onDown={() => {
              setHere(true);
              // Turned down, by a pause for one: then it is still to do.
              void send({ type: "here" }).then((res) => {
                if (!res.ok) setHere(false);
              });
            }}
          >
            I&apos;m here
          </Pad>
        )}
        {bottom}
      </section>
    );
  }
  return (
    // The bar with the countdown, or the one that says "Paused", is as high as the padding of data-live.
    <section className="shushing-phone" data-live={live && !table.paused ? "" : undefined}>
      <Slip line={line} first={view.night > 1 && view.speakers[0] === me.id} hidden={mine || view.gaveUp === me.id} open={button.held} />
      <p className="shushing-hint" role="status">
        {hintFor(view, me.id, t, where)}
      </p>
      <HoldPad testid="pad-line" button={button} off={!free || table.paused} toThumb={toThumb} className="shushing-say">
        <span>{table.paused && free ? "Paused" : ON_BUTTON[where]}</span>
      </HoldPad>
      {bottom}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* What came of it                                                     */
/* ------------------------------------------------------------------ */

/** Two yellow eyes. The phone lies on the table and lights up the room. */
function Eyes() {
  return (
    <div className="shushing-eyes-only" role="img" aria-label="She is awake">
      {[0, 1].map((i) => (
        <span key={i} style={{ animationDelay: `${i * 0.7}s` }}>
          <i />
        </span>
      ))}
    </div>
  );
}

/** "3 for nerve, 1 because everybody was brave" */
function because(view: View, me: PlayerId): string {
  const { outcome, times } = view;
  const mine = outcome?.said.find((s) => s.id === me);
  const parts: string[] = [];
  if (mine?.late) parts.push("Yours came late");
  else if (mine) parts.push(`${STAGES[mine.stage].pays * times} for nerve`);
  if (mine?.first) parts.push(`${FIRST * times} for going first`);
  if (outcome?.all) parts.push(`${ALL_OUT * times} because everybody was brave`);
  return parts.length > 1 || mine?.late || !mine ? `${parts.join(", ")}.` : "";
}

function Slept({ view, table, me }: Part) {
  const { outcome } = view;
  const t = useT(table, 5);
  const { gains, bonus } = calmTimes(outcome?.said.length ?? 0, outcome?.all ?? false);
  const unsaid = view.unsaid?.find((u) => u.id === me.id);
  // Never before the TV has shown it.
  if (!outcome || t < (bonus ?? gains[gains.length - 1] ?? 0.6) + 0.5) return <LookUp me={me} mood="idle" />;
  // Said out loud, but turned down with no time left to say it again.
  const again = view.again[me.id];
  if (unsaid)
    return (
      <LookUp me={me} mood="sly" title={again === "together" ? "Somebody was talking already." : again === "unheard" ? "Too quiet to count." : "You kept that one to yourself."}>
        “{unsaid.text}”
      </LookUp>
    );
  const n = outcome.points[me.id] ?? 0;
  if (!n && outcome.all)
    return (
      <LookUp me={me} mood="idle" title="Every line got out.">
        Next time tap that you&apos;re here, and you get {ALL_OUT * view.times} too.
      </LookUp>
    );
  if (!n && !outcome.said.some((s) => s.id === me.id))
    return (
      <LookUp me={me} mood="idle" title="She sleeps on.">
        Not every line got out, so there is nothing for keeping quiet.
      </LookUp>
    );
  return (
    <Won me={me} n={n} title={n ? "She never noticed." : "Said, but late."}>
      {because(view, me.id)}
    </Won>
  );
}

function Point({ view, table, me, send }: Part) {
  const [pick, choose] = useWish<PlayerId | undefined>(table, view.vote, (who) => send({ type: "blame", who: who! }));
  const shut = view.phase === "lock";
  const due = FINE * view.times;
  // Whoever leaves now keeps their place, or another face would slide under a thumb that is already on its way.
  const [before] = useState(() => table.seats.filter((s) => !s.gone).map((s) => s.id));
  const others = table.seats.filter((s) => s.id !== me.id && (!s.gone || before.includes(s.id)));
  return (
    <Ask
      title="Who woke her?"
      hint={
        <span className="shushing-steady">
          {shut ? (pick ? "Too late to change." : "Too late to point.") : pick ? "Tap another if you change your mind." : view.stretch === view.of ? `Most fingers pays ${due}. It goes to whoever is last.` : `Most fingers pays a fine of ${due}.`}
        </span>
      }
    >
      <PickSomeone table={table} among={others.map((s) => s.id)} not={Object.fromEntries(others.filter((s) => s.gone).map((s) => [s.id, "left"]))} chosen={pick} onPick={choose} disabled={shut} />
    </Ask>
  );
}

function Fined({ view, table, me }: Part) {
  const { fine } = view;
  const t = useT(table, 5);
  if (!fine) return <LookUp me={me} />;
  const { verdict, gift } = fineTimes(Object.keys(fine.votes).length, fine.to.length > 0);
  if (gift !== null && t > gift + 0.5 && fine.to.includes(me.id)) return <Won me={me} n={fine.gets} title="A gift from the library." mood="happy">Don&apos;t ask.</Won>;
  if (t > verdict + 0.5 && fine.who === me.id)
    return fine.paid ? (
      <Won me={me} n={-fine.paid} title="That one's on you." mood="shock" />
    ) : (
      <LookUp me={me} mood="shock" title="That one's on you.">
        You have nothing to take. You owe the library a cookie.
      </LookUp>
    );
  return <LookUp me={me} mood="sly" />;
}
