"use client";

/** Taking a Dive on the TV: the challenge, the live count, and the question nobody wants to ask. */

import type { Beat, DiveOutcome, DiveView } from "../types";
import { fmt, plural } from "../ui";
import { Actor, Clock, Kicker, Mini, Names, PhoneCue, sizeFor, Stamp, useLater, useTv } from "./bits";
import { BEAT_TIMING } from "./hooks";
import { HandsBeat, VowsBeat } from "./Promises";
import { Scores } from "./Scores";

const SIZES: [number, number][] = [
  [40, 5],
  [70, 4.1],
  [110, 3.3],
];

function Challenge({ text }: { text: string }) {
  return (
    <h1 className="fc-font-display leading-[1.06] text-balance" style={{ fontSize: sizeFor(text.length, SIZES, 2.8) }}>
      {text}
    </h1>
  );
}

function Dealing({ round }: { round: DiveView }) {
  const { who } = useTv();
  const name = who(round.performer).name;
  return (
    <div className="flex flex-1 items-center gap-10">
      <Actor id={round.performer} size={19} cuff={60} pose="open" mood={round.done.includes(round.performer) ? "sly" : "flat"} idle nameSize={2.6} className="shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-5">
        <div className="flex items-start gap-5">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Kicker>
              Attempt {round.turn + 1} of {round.of} · {round.seconds} seconds
            </Kicker>
            <Challenge key={round.challengeNo} text={round.challenge} />
          </div>
          <Clock size={8.5} />
        </div>
        <p className="text-[1.6rem] leading-snug font-bold">
          {name} is deciding whether to try hard or fail on purpose, and who to promise. Everyone else: will they make it?
        </p>
        <div className="flex items-center gap-4">
          <PhoneCue>Bets, please. 100 if you&apos;re right</PhoneCue>
          <ul className="flex gap-2">
            {round.participants
              .filter((id) => id !== round.performer && round.done.includes(id))
              .map((id) => (
                <li key={id} className="animate-pop">
                  <Mini id={id} size={1.6} />
                </li>
              ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function Attempt({ round }: { round: DiveView }) {
  const counting = round.target !== null;
  const ruling = round.step === "rule";
  return (
    <div className="flex flex-1 items-center gap-10">
      <Actor id={round.performer} size={19} cuff={60} pose="jazz" mood="shock" handClass={ruling ? undefined : "fc-hand-talk"} nameSize={2.6} className="shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-5">
        <Challenge text={ruling ? "Did they do it?" : round.challenge} />
        <div className="flex items-center gap-8">
          <Clock size={13} />
          {counting && (
            <div className="fc-card flex flex-col items-center px-8 py-3" role="status">
              <span className="text-mute text-[1.2rem] font-bold">The room counts</span>
              <span className="tabular text-[7rem] leading-none font-black">
                <span key={round.count} className="animate-pop inline-block">
                  {round.count}
                </span>
                <span className="text-mute text-[3.4rem]"> / {round.target}</span>
              </span>
            </div>
          )}
        </div>
        <PhoneCue>{counting ? "Everyone else: tap once for each one you hear" : "Everyone else: did they do it?"}</PhoneCue>
      </div>
    </div>
  );
}

function Accusing({ round }: { round: DiveView }) {
  const { who } = useTv();
  const judges = round.participants.filter((id) => id !== round.performer);
  return (
    <div className="flex flex-1 items-center gap-10">
      <Actor id={round.performer} size={19} cuff={60} pose="open" mood="sad" idle nameSize={2.6} className="shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-5">
        <div className="flex items-start gap-5">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Kicker>{who(round.performer).name} didn&apos;t make it</Kicker>
            <h1 className="fc-font-display animate-drop text-[4.8rem] leading-[1.02] text-balance">Honest miss, or a dive?</h1>
          </div>
          <Clock size={8.5} />
        </div>
        {round.swore && (
          <p className="text-[1.7rem] font-bold">
            They promised <Names ids={[round.swore]} /> they would really try.
          </p>
        )}
        <PhoneCue>Look them in the eye, then call it</PhoneCue>
        <ul className="flex gap-3">
          {judges.map((id) => (
            <li key={id}>
              <Mini id={id} size={2} mood={round.done.includes(id) ? "sly" : "flat"} ring={round.done.includes(id) ? "var(--color-teal)" : undefined} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const OUTCOMES: Record<DiveOutcome, { stamp: string; good: boolean; text: string }> = {
  made: { stamp: "The real thing", good: true, text: "They tried, and they did it." },
  slipped: { stamp: "Botched dive", good: false, text: "They were trying to fail, and succeeded by accident." },
  honest: { stamp: "Honest miss", good: true, text: "They really are that bad, and everybody knew it." },
  framed: { stamp: "Honest miss", good: true, text: "They really were trying. An apology is in order." },
  gotAway: { stamp: "It was a dive", good: false, text: "And they got away with it." },
  caught: { stamp: "It was a dive", good: false, text: "And nobody was fooled." },
};

function Verdict({ beat }: { beat: Extract<Beat, { t: "verdict" }> }) {
  const open = useLater(BEAT_TIMING.verdict);
  const o = OUTCOMES[beat.outcome];
  const callers = beat.calls.filter((c) => c.dive).map((c) => c.id);
  const kind = beat.calls.filter((c) => !c.dive).map((c) => c.id);
  return (
    <div className="flex flex-1 items-center justify-center gap-12">
      <Actor
        id={beat.performer}
        size={18}
        cuff={60}
        pose={!open ? "open" : beat.choice === "dive" ? "cross" : "thumb"}
        mood={!open ? "flat" : beat.choice === "dive" ? "sly" : beat.made ? "laugh" : "sad"}
        nameSize={2.4}
      />
      <div className="flex max-w-[42rem] min-w-0 flex-col items-start gap-4">
        <Kicker>{beat.made ? "Made it" : "Missed it"}</Kicker>
        <p className="text-[1.6rem] leading-snug font-bold">
          {beat.challenge}
          {beat.count !== null && ` The room counted ${beat.count} of ${beat.target}.`}
        </p>
        <div className="flex min-h-[7rem] items-center">
          {open && (
            <Stamp tone={o.good ? "teal" : "red"} size={4.4} tilt="-4deg">
              {o.stamp}
            </Stamp>
          )}
        </div>
        {open && (
          <>
            <p className="fc-font-display animate-rise text-[2.4rem] leading-tight text-balance">{o.text}</p>
            <p className="animate-rise flex flex-wrap items-center gap-x-5 gap-y-1 text-[1.4rem] font-bold" style={{ animationDelay: "0.4s" }}>
              {callers.length > 0 && (
                <span>
                  <Names ids={callers} /> called a dive.
                </span>
              )}
              {kind.length > 0 && (
                <span>
                  <Names ids={kind} /> believed them.
                </span>
              )}
            </p>
            <p className="tabular animate-rise text-[3.6rem] leading-none font-black" style={{ animationDelay: "0.6s" }}>
              {beat.pay > 0 ? `+${fmt(beat.pay)}` : beat.pay < 0 ? `\u2212${fmt(-beat.pay)}` : "0"}
              <span className="ml-3 text-[1.4rem] font-bold">{beat.pay === 0 ? "for all that" : plural(Math.abs(beat.pay), "point").replace(/^\d+ /, "")}</span>
            </p>
          </>
        )}
      </div>
    </div>
  );
}

export function DiveRound({ round }: { round: DiveView }) {
  const { view } = useTv();
  const beat = round.beats.at(-1);
  switch (round.step) {
    case "deal":
      return <Dealing key={round.turn} round={round} />;
    case "act":
    case "rule":
      return <Attempt round={round} />;
    case "accuse":
      return <Accusing round={round} />;
  }
  switch (beat?.t) {
    case "vows":
      return <VowsBeat key={view.seq} beat={beat} />;
    case "verdict":
      return <Verdict key={view.seq} beat={beat} />;
    case "hands":
      return <HandsBeat key={view.seq} beat={beat} title="And about that promise" />;
    case "scores":
      return <Scores deltas={beat.deltas} grudges={beat.grudges} />;
    default:
      return null;
  }
}
