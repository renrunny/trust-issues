"use client";

/**
 * The Lie Detector on a phone. Whoever is in the chair is told, for their eyes
 * only, whether it's true, and picks what to swear. Everybody else calls it.
 * LIE is always on the left and TRUE on the right, as on the dial on the TV.
 */

import { useEffect, useState, type ReactNode } from "react";
import type { RoomHandle } from "@/client/useRoom";
import { stepSeconds } from "@/game/pacing";
import type { ClientView, PublicPlayer, RoundView } from "@/game/types";
import { chairTakes, HotSeat } from "@/components/chair";
import { fmt } from "@/components/ui";
import { Chose, ErrorNote, EyesUp, Locked, playerById, Spinner, useSender, type ScreenProps, type Sender } from "./parts";
import { Footer } from "./Shell";
import "./detector.css";

type View = Extract<RoundView, { kind: "detector" }>;

/** How long the TV has the first statement in the dark to itself. */
const LIGHTS_OUT = 1.9;

/** False for `seconds` after mounting, however little this phone moves: it is the TV that has to go first. */
function useWait(seconds: number): boolean {
  const [over, setOver] = useState(seconds <= 0);
  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setTimeout(() => setOver(true), seconds * 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  return over;
}

/**
 * True once half of this step's clock is gone. Kept as it is from then on: a
 * button that has come alive never goes dead again.
 */
function useHalfGone(room: RoomHandle, view: ClientView): boolean {
  const { serverNow } = room;
  const { deadline } = view;
  const half = (stepSeconds(view) ?? 0) * 500;
  const [gone, setGone] = useState(() => deadline !== null && deadline - serverNow() <= half);
  useEffect(() => {
    if (deadline === null) return;
    const timer = setTimeout(() => setGone(true), Math.max(0, deadline - half - serverNow()));
    return () => clearTimeout(timer);
  }, [deadline, half, serverNow]);
  return gone;
}

const says = (truth: boolean) => (truth ? "TRUE" : "a LIE");

/* ------------------------------------------------------------------ */
/* Two buttons                                                         */
/* ------------------------------------------------------------------ */

/** The dial, as two buttons, in reach of a thumb. While there is an oath to `wait` for they can't be pressed. */
function LieOrTrue({ s, ask, sub, wait, lie, truth, pick }: { s: Sender; ask: string; sub: ReactNode; wait?: boolean; lie: [string, string?]; truth: [string, string?]; pick: (truth: boolean) => void }) {
  const button = (says: boolean, [label, small]: [string, string?]) => {
    const key = String(says);
    const busy = s.busy === key;
    return (
      <button
        type="button"
        data-testid={says ? "say-true" : "say-lie"}
        className={`btn stake det-say ${says ? "btn-mint" : "btn-coral"}`}
        disabled={wait || (s.busy !== null && !busy)}
        aria-busy={busy || undefined}
        onClick={() => s.busy === null && pick(says)}
      >
        {busy ? <Spinner /> : label}
        {small && <span className="stake-sub">{small}</span>}
      </button>
    );
  };
  return (
    <Footer>
      <div className="flex flex-col gap-1 text-center">
        <h2 className="font-display text-2xl leading-tight font-extrabold">{ask}</h2>
        {/* Both lines keep their place, so that nothing moves when one takes over from the other. */}
        <div className="det-sub text-base leading-snug text-balance">
          <p className={`text-mute ${wait ? "invisible" : ""}`}>{sub}</p>
          {wait !== undefined && (
            <p className={`text-gold font-bold ${wait ? "" : "invisible"}`} role="status">
              Wait for the oath. Watch their face.
            </p>
          )}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 pt-1 pb-1.5">
        {button(false, lie)}
        {button(true, truth)}
      </div>
      {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
    </Footer>
  );
}

/** Kicker and statement. The TV has it in lights; here it is for whoever sits too far away. */
function Accusation({ kicker, text }: { kicker: string; text: string }) {
  return (
    <header className="flex flex-col gap-1.5 text-center">
      <p className="text-gold truncate text-base font-extrabold">{kicker}</p>
      <h1 className={`det-text font-display font-extrabold text-balance [overflow-wrap:anywhere] ${text.length > 90 ? "text-[1.25rem]" : text.length > 44 ? "text-[1.5rem]" : "text-[1.875rem]"}`}>{text}</h1>
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* In the chair                                                        */
/* ------------------------------------------------------------------ */

/** One thing to try, out loud. */
const TIPS = ["Look one of them in the eye.", "Give them one small detail.", "Sound a little offended.", "Don't be the first to laugh.", "Tell them where you were at the time."];

function Chair({ r, me, s, callers }: { r: View; me: PublicPlayer; s: Sender; callers: number }) {
  const { truth, really, swear } = r.my!;
  const called = r.done.filter((id) => id !== me.id && r.participants.includes(id)).length;

  if (swear !== undefined) {
    return (
      <section data-testid="locked" role="status" className="flex flex-1 flex-col items-center justify-center gap-4 py-2 text-center">
        <HotSeat sitter={me.avatar} mood="deadpan" needle="doubt" wired className="det-selling animate-pop" />
        <div>
          <h1 className="font-display text-[2.75rem] leading-none font-extrabold">Now sell it.</h1>
          <p className="font-display text-gold mt-1 text-[1.75rem] leading-tight font-extrabold">Out loud.</p>
        </div>
        <div className="card flex w-full flex-col gap-1 px-4 py-3 text-base leading-snug">
          <p>
            You swore it&apos;s <strong>{says(swear)}</strong>.{" "}
            {swear === truth ? "And it is. They don't know that." : `It's ${truth ? "true" : "a lie"}. They don't know that.`}
          </p>
          <p className="text-mute">{TIPS[(r.no - 1) % TIPS.length]}</p>
        </div>
        <p className="text-mute text-base">{called >= callers ? "They've all made up their minds." : `${called} of ${callers} have made up their minds.`}</p>
      </section>
    );
  }

  return (
    <>
      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        <div className="det-room">
          <HotSeat sitter={me.avatar} mood="shock" needle="doubt" squirm wired className="det-seat" />
        </div>
        <Accusation kicker={r.from === "fact" ? "You're in the chair. Sell them this:" : "You're in the chair. This is about you:"} text={r.text} />
        {/* The same card either way: from the other end of the couch it gives nothing away. */}
        <div className="det-note animate-pop">
          <p className="text-base font-bold">Only you can see this</p>
          <p className="font-display text-[1.875rem] leading-tight font-extrabold">{truth ? "It's TRUE." : "It's a LIE."}</p>
          <p className="text-base leading-snug text-balance">{truth ? "Every word of it." : (really ?? "Somebody made that up.")}</p>
        </div>
      </div>
      <LieOrTrue
        s={s}
        ask="What will you swear?"
        sub={
          <>
            You&apos;re allowed to lie. <strong className="text-gold tabular whitespace-nowrap">+{fmt(chairTakes(r, callers))}</strong> if they all get it wrong.
          </>
        }
        lie={["It's a lie", truth ? "a bluff" : "honest"]}
        truth={["It's true", truth ? "honest" : "a bluff"]}
        pick={(yes) => void s.run(String(yes), { type: "swear", truth: yes })}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* On the couch                                                        */
/* ------------------------------------------------------------------ */

function Caller({ room, view, r, chair, s, callers }: { room: RoomHandle; view: ClientView; r: View; chair: PublicPlayer; s: Sender; callers: number }) {
  const { call } = r.my!;
  // A call can't be taken back, so it waits for the oath, which is the thing to call. But nobody waits for a sleeping chair, or for ever.
  const late = useHalfGone(room, view);
  const [open, setOpen] = useState(false);
  if (!open && (r.swore !== undefined || !chair.connected || late)) setOpen(true);
  const sworn = r.swore === undefined ? null : <strong>{says(r.swore)}</strong>;

  if (call !== undefined) {
    const called = r.done.filter((id) => id !== chair.id && r.participants.includes(id)).length;
    const left = callers - called;
    return (
      <Locked wait={left > 0 ? `${called} of ${callers} have called it.` : sworn ? null : `Everyone has. Now it's up to ${chair.name}.`}>
        <Chose label="You called it:">{call ? "true" : "a lie"}</Chose>
        <p className="text-mute">{sworn ? <>{chair.name} swears it&apos;s {sworn}.</> : `${chair.name} hasn't sworn to anything yet.`}</p>
      </Locked>
    );
  }

  return (
    <>
      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        <div className="det-room" data-talking>
          <HotSeat
            sitter={chair.avatar}
            mood={!chair.connected ? "asleep" : sworn ? "deadpan" : "think"}
            needle="doubt"
            squirm={!sworn && chair.connected}
            wired
            className="det-seat"
          />
          <p role="status" className="det-oath-said" data-sworn={sworn ? true : undefined}>
            {sworn ? (
              <span key="oath" className="animate-pop inline-block">
                <span className="sr-only">{chair.name}: </span>I swear{" "}
                <br />
                it&apos;s {sworn}.
              </span>
            ) : chair.connected ? (
              <>
                Erm…<span className="sr-only"> {chair.name} hasn&apos;t sworn to anything yet.</span>
              </>
            ) : (
              "Zzz…"
            )}
          </p>
        </div>
        <Accusation kicker={`${chair.name} is in the chair`} text={r.text} />
      </div>
      <LieOrTrue
        s={s}
        ask="True, or a lie?"
        sub={
          <>
            Get it right for <strong className="text-gold tabular whitespace-nowrap">+{fmt(r.worth)}</strong>. Get it wrong and {chair.name} cashes in.
          </>
        }
        wait={!open}
        lie={["A lie"]}
        truth={["True"]}
        pick={(yes) => void s.run(String(yes), { type: "call", truth: yes })}
      />
    </>
  );
}

export function DetectorScreen({ room, view, me }: ScreenProps) {
  const s = useSender(room.send);
  const r = view.round?.kind === "detector" ? view.round : null;
  // Decided once, as the statement comes up. Whoever gets here when the calls are already coming in has missed it.
  const [out] = useState(() => !!r?.dark && !r.done.length && !r.beats.some((b) => b.t === "detectorResult" && !b.totals));
  const lit = useWait(out ? LIGHTS_OUT : 0);
  const chair = playerById(view, r?.who);
  if (!r?.my) return null;
  // They left, and the verdict is on its way.
  if (!chair) return <EyesUp title="The chair is empty." sub="Here comes the verdict." player={me} mood="shock" />;
  if (!lit) {
    return (
      <EyesUp title="Lights out" player={me} mood="shock">
        <p className="text-mute text-lg">Nobody sees the scores until the end.</p>
      </EyesUp>
    );
  }
  const callers = r.participants.filter((id) => id !== r.who).length;
  return r.my.chair ? <Chair r={r} me={me} s={s} callers={callers} /> : <Caller room={room} view={view} r={r} chair={chair} s={s} callers={callers} />;
}
