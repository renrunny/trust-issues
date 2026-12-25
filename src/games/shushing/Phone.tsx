"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import type { PhoneProps, PlayerId, SeatView, SendResult, TableView } from "@/hub/contract";
import { cx } from "@/hub/kit";
import { Ask, LookUp, Pad, PickSomeone, useT, useWish, Won } from "@/party";
import { useButton, type Button } from "./button";
import { ALL_OUT, calmTimes, enough, FINE, fineTimes, FIRST, PRACTICE, STAGES } from "./engine";
import { hintFor, whereAmI, type Where } from "./hints";
import { useListening, type Listening } from "./mic";
import type { Move, View } from "./rules";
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

/** It shows that it hears, so that people trust it with the evening. */
function Listens({ ear: { how, ask, unclear, ring }, send, big }: { ear: Listening; send: Send; big?: boolean }) {
  if (how === "lost" || how === "asking")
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

/** Everybody tells on everybody. Nobody has to confess. */
function NoiseButton({ button, two, children, className }: { button: Button; two: boolean; children: ReactNode; className?: string }) {
  return (
    <Pad testid="pad-noise" onDown={button.down} onUp={button.up} className={cx("shushing-noise", className)}>
      <span>{children}</span>
      {two && <small>It takes two of you.</small>}
    </Pad>
  );
}

function GoodNight({ view, table, me, send, ear }: Part & { ear: Listening }) {
  const t = useT(table, 5);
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
        <NoiseButton button={noise} two={view.tellers > 1} className="shushing-noise-big">
          Hold for as long as you hear it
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
  return (
    <div
      className="shushing-slip"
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
      <p className="shushing-line" data-testid="line" style={{ fontSize: `${typeFor(line.text, 330, cue ? 124 : 152, 2.7, 1.45)}rem` }}>
        {line.text}
      </p>
      {hidden && (
        <div className="shushing-flap" data-open={shut ? undefined : ""}>
          <strong>Your line is under here.</strong>
          Hold to look.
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
  const seconds = useT(table, 5, live);
  const t = view.base + seconds;
  const { line } = view;
  const mine = view.ear === me.id;
  const buttons = buttonsCount(view, t);
  const button = useButton("line", view, table, send, line?.longest);
  const noise = useButton("noise", view, table, send);
  const [early, setEarly] = useState(false);

  // What my thumb did is on this screen at once, not when the rules have heard about it.
  const known = view.bubbles.find((b) => b.id === me.id);
  const { last } = button;
  const news = last && line && t - last.to < 1.5 && (known ? known.on : !view.again[me.id]) ? last : null;
  const just = news ? (!buttons && news.to - news.from < enough(line!.text) ? "tapped" : "said") : null;
  const where = whereAmI(view, me.id, t, button.held, just);
  const free = where === "free" || where === "held" || (where === "tapped" && t < view.lastCall);

  // The place at the bottom is always taken, so that nothing moves when the phone on the table nods off.
  const bottom =
    live && buttons ? (
      <NoiseButton button={noise} two={view.tellers > 1}>
        Hold while somebody else laughs, coughs or shushes.
      </NoiseButton>
    ) : mine && !view.deaf ? (
      <Listens ear={ear} send={send} />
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
        {bottom}
      </section>
    );
  }
  return (
    <section
      className="shushing-phone"
      data-live={live ? "" : undefined}
      // A thumb that is already waiting there when the button opens doesn't count. It has to know that.
      onPointerDownCapture={(e) => {
        if (!free && (e.target as HTMLElement).closest("[data-testid='pad-line']")) setEarly(true);
      }}
      onPointerUpCapture={() => setEarly(false)}
      onPointerCancelCapture={() => setEarly(false)}
    >
      <Slip line={line} first={view.night > 1 && view.speakers[0] === me.id} hidden={mine} open={button.held} />
      <p className="shushing-hint" role="status">
        {hintFor(view, me.id, t, where)}
      </p>
      <Pad testid="pad-line" onDown={button.down} onUp={button.up} disabled={!free} className="shushing-say">
        <span>{early && where === "locked" ? "Lift your thumb first." : ON_BUTTON[where]}</span>
      </Pad>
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
  if (unsaid)
    return (
      <LookUp me={me} mood="sly" title="Your line stays between us.">
        “{unsaid.text}”
      </LookUp>
    );
  const n = outcome.points[me.id] ?? 0;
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
  const others = table.seats.filter((s) => s.id !== me.id && !s.gone).map((s) => s.id);
  return (
    <Ask
      title="Who woke her?"
      hint={
        <span className="shushing-steady">
          {shut ? (pick ? "Too late to change." : "Too late to point.") : pick ? "Tap another if you change your mind." : view.stretch === view.of ? `Most fingers pays ${due}. It goes to whoever is last.` : `Most fingers pays a fine of ${due}.`}
        </span>
      }
    >
      <PickSomeone table={table} among={others} chosen={pick} onPick={choose} disabled={shut} />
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
