"use client";

/** Identity Theft on the TV: the question, whoever is in the spotlight, and the unmasking. */

import type { Beat, IdentityView } from "../types";
import { listNames } from "../ui";
import { Prop } from "../props";
import { Actor, Clock, Kicker, Mini, Names, PhoneCue, sizeFor, useLater, useTv } from "./bits";
import { BEAT_TIMING } from "./hooks";
import { Scores } from "./Scores";

const QUESTION: [number, number][] = [
  [60, 4],
  [100, 3.3],
];

function Situation({ text }: { text: string }) {
  return (
    <h1 className="fc-font-display leading-[1.08] text-balance" style={{ fontSize: sizeFor(text.length, QUESTION, 2.8) }}>
      {text}
    </h1>
  );
}

function Study({ round }: { round: IdentityView }) {
  const n = round.participants.length;
  const size = n <= 4 ? 11 : n <= 6 ? 8.6 : 6.6;
  return (
    <div className="flex flex-1 flex-col justify-between gap-3">
      <div className="flex items-start gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Kicker>Identity Theft · Everybody answers this as somebody else</Kicker>
          <Situation text={round.situation} />
        </div>
        <Clock size={8.5} />
      </div>
      <ul className="flex items-end justify-center gap-7">
        {round.participants.map((id) => (
          <li key={id} className="relative">
            <Actor id={id} size={size} cuff={50} mood={round.done.includes(id) ? "sly" : "flat"} pose={round.done.includes(id) ? "thumb" : "open"} idle />
            {/* Masks up. */}
            <Prop name="mask" className="absolute left-1/2 -translate-x-1/2" style={{ fontSize: `${size * 0.42}rem`, top: `${size * 0.47}rem` }} />
          </li>
        ))}
      </ul>
      <div className="flex justify-center">
        <PhoneCue>Your phone says who you are. Keep a straight face.</PhoneCue>
      </div>
    </div>
  );
}

function Spotlight({ round }: { round: IdentityView }) {
  return (
    <div className="relative flex flex-1 items-center gap-10">
      <div aria-hidden className="absolute bottom-0 left-[-3rem] h-[34.6rem] w-[32rem]" style={{ background: "linear-gradient(180deg, #fff6d066, #fff6d026)", clipPath: "polygon(40% 0, 60% 0, 100% 100%, 0 100%)" }} />
      {round.performer && <Actor id={round.performer} size={20} cuff={70} pose="jazz" mood="glam" idle nameSize={2.6} className="relative shrink-0" />}
      <div className="relative flex min-w-0 flex-1 flex-col gap-5">
        <div className="flex items-start gap-5">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Kicker>
              Impression {round.turn + 1} of {round.order.length}
            </Kicker>
            <Situation text={round.situation} />
          </div>
          <Clock size={8.5} />
        </div>
        <PhoneCue>Everyone else: who are they being?</PhoneCue>
        <ol className="flex items-center gap-3" aria-label="Running order">
          {round.order.map((id, i) => (
            <li key={id} className={i < round.turn ? "opacity-50" : undefined}>
              <Mini id={id} size={i === round.turn ? 2.2 : 1.6} ring={i === round.turn ? "var(--color-gold)" : undefined} />
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function Matching({ round }: { round: IdentityView }) {
  const n = round.order.length;
  const size = n <= 4 ? 11.5 : n <= 6 ? 8.6 : 6.6;
  return (
    <div className="flex flex-1 flex-col justify-between gap-3">
      <div className="flex items-start gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Kicker>Last chance to change your mind</Kicker>
          <h1 className="fc-font-display animate-drop text-[5rem] leading-none">Who was who?</h1>
          <p className="text-[1.6rem] font-bold">Two people might have been the same person. Somebody might have been themselves.</p>
        </div>
        <Clock size={8.5} />
      </div>
      <ul className="flex items-end justify-center gap-7">
        {round.order.map((id) => (
          <li key={id} className="flex flex-col items-center gap-2">
            <span className="fc-plate text-[1.4rem]">as&nbsp;?</span>
            <Actor id={id} size={size} cuff={40} mood={round.done.includes(id) ? "sly" : "grin"} idle />
          </li>
        ))}
      </ul>
      <div className="flex justify-center">
        <PhoneCue>Name them all, then lock it in</PhoneCue>
      </div>
    </div>
  );
}

function Unmask({ beat }: { beat: Extract<Beat, { t: "unmask" }> }) {
  const { who } = useTv();
  const open = useLater(BEAT_TIMING.unmask);
  const self = beat.performer === beat.as;
  const guessed = beat.wrong.filter((w) => w.said);
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <Kicker>
        Unmasking {beat.no} of {beat.of}
      </Kicker>
      <div className="flex items-end justify-center gap-6">
        <Actor id={beat.performer} size={16} cuff={50} pose="open" mood={open ? "laugh" : "sly"} nameSize={2.2} />
        <span className="fc-font-display mb-[7rem] text-[3rem]">was being</span>
        <span className="relative">
          {open ? (
            <Actor id={beat.as} size={16} cuff={50} flip pose="jazz" mood={self ? "glam" : "shock"} nameSize={2.2} className="animate-pop" />
          ) : (
            <span className="flex h-[20rem] w-[16rem] items-center justify-center">
              <Prop name="mask" className="animate-wobble" style={{ fontSize: "12rem" }} />
            </span>
          )}
        </span>
      </div>
      <div className="flex min-h-[7rem] flex-col items-center gap-2">
        {open && (
          <>
            <p className="fc-ribbon animate-pop text-[1.8rem]">
              {self
                ? beat.right.length
                  ? "Themselves! And they still had to act."
                  : "Themselves. Nobody recognized them. Not one person."
                : beat.right.length === 0
                  ? "Nobody got it."
                  : `${listNames(beat.right.map((id) => who(id).name))} knew. ${beat.right.length} for ${beat.right.length + beat.wrong.length}.`}
            </p>
            {guessed.length > 0 && (
              <p className="animate-fade text-[1.35rem] font-bold" style={{ animationDelay: "0.6s" }}>
                {guessed.slice(0, 3).map((w, i) => (
                  <span key={w.id}>
                    {i > 0 && " · "}
                    <Names ids={[w.id]} /> said {who(w.said!).name}
                  </span>
                ))}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function IdentityRound({ round }: { round: IdentityView }) {
  const { view } = useTv();
  const beat = round.beats.at(-1);
  if (round.step === "study") return <Study round={round} />;
  if (round.step === "perform") return <Spotlight key={round.turn} round={round} />;
  if (round.step === "match") return <Matching round={round} />;
  if (beat?.t === "unmask") return <Unmask key={view.seq} beat={beat} />;
  if (beat?.t === "scores") return <Scores deltas={beat.deltas} grudges={beat.grudges} />;
  return null;
}
