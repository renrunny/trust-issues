"use client";

/** Everyone Has a Price on the TV: the dare, the tags, and whoever turned out to be cheapest. */

import type { ReactNode } from "react";
import type { Beat, PlayerId, PriceView } from "../types";
import { STAGGER } from "../pacing";
import { fmt } from "../ui";
import { Actor, Clock, Kicker, Mini, Names, PhoneCue, sizeFor, Stamp, useLater, useTv, vars } from "./bits";
import { BEAT_TIMING, landed } from "./hooks";
import { Scores } from "./Scores";

type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;

function Dare({ text, small }: { text: string; small?: boolean }) {
  const steps: [number, number][] = small
    ? [
        [50, 2.9],
        [90, 2.4],
      ]
    : [
        [50, 4.3],
        [80, 3.7],
        [120, 3.1],
      ];
  return (
    <h1 className="fc-font-display leading-[1.08] text-balance" style={{ fontSize: sizeFor(text.length, steps, small ? 2 : 2.6) }}>
      {text}
    </h1>
  );
}

function PriceTag({ children, win, size, i }: { children: ReactNode; win?: boolean; size: number; i: number }) {
  return (
    <span className="fc-tag-swing" style={{ fontSize: `${size}rem`, ...vars({ "--i": i }) }}>
      <span className="fc-price-tag tabular" data-win={win || undefined}>
        {children}
      </span>
    </span>
  );
}

const widthFor = (n: number) => (n <= 4 ? 10.5 : n <= 6 ? 8 : 6.2);

function Bidding({ round }: { round: PriceView }) {
  const n = round.participants.length;
  const size = widthFor(n);
  return (
    <div className="flex flex-1 flex-col justify-between gap-3">
      <div className="flex items-start gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Kicker>
            Dare {round.auction + 1} of {round.of} · What would you do it for?
          </Kicker>
          <Dare text={round.dare} />
        </div>
        <Clock size={8.5} />
      </div>
      <ul className="flex items-end justify-center gap-6">
        {round.participants.map((id, i) => (
          <li key={id} className="flex flex-col items-center gap-2">
            <PriceTag i={i} size={size * 0.16}>
              {id === round.resting ? "Resting" : round.done.includes(id) ? "Ready" : "?"}
            </PriceTag>
            <Actor id={id} size={size} cuff={30} pose={round.done.includes(id) ? "fist" : "open"} mood={round.done.includes(id) ? "sly" : "flat"} idle />
          </li>
        ))}
      </ul>
      <div className="flex justify-center">
        <PhoneCue>Name your price, then guess who is cheapest. The lowest price does the dare.</PhoneCue>
      </div>
    </div>
  );
}

function Tags({ beat }: { beat: BeatOf<"tags"> }) {
  const { who, calm } = useTv();
  const n = beat.tags.length;
  const size = widthFor(n);
  const over = useLater(landed(BEAT_TIMING.tagFirst, STAGGER.tag, n) + 0.7);
  return (
    <div className="flex flex-1 flex-col justify-between gap-3">
      <div className="flex flex-col gap-1">
        <Kicker>Tags up, dearest first</Kicker>
        <Dare text={beat.dare} small />
      </div>
      <ul className="flex items-end justify-center gap-6">
        {beat.tags.map((tag, i) => {
          const at = calm ? 0 : BEAT_TIMING.tagFirst + i * STAGGER.tag;
          const win = tag.id === beat.performer;
          return (
            <li key={tag.id} className="flex flex-col items-center gap-2">
              <span className="animate-flip block" style={{ animationDelay: `${at}s` }}>
                <PriceTag i={i} size={size * (tag.price === null ? 0.16 : 0.21)} win={win}>
                  {tag.price === null ? "No way" : fmt(tag.price)}
                </PriceTag>
              </span>
              <Actor id={tag.id} size={size} cuff={30} pose={over && win ? "jazz" : "open"} mood={!over ? "flat" : win ? "shock" : tag.price === null ? "sly" : "laugh"} />
            </li>
          );
        })}
      </ul>
      <div className="flex min-h-[5.4rem] flex-col items-center justify-center gap-2 text-center">
        {over &&
          (beat.performer ? (
            <>
              <p className="fc-ribbon animate-pop text-[1.9rem]">
                {who(beat.performer).name} would do it for {fmt(beat.tags.find((t) => t.id === beat.performer)?.price ?? 0)}, and gets paid {fmt(beat.pay)}. Off you go.
              </p>
              {beat.spotters.length > 0 && (
                <p className="text-[1.3rem] font-bold">
                  <Names ids={beat.spotters} /> saw that coming. 150 each.
                </p>
              )}
            </>
          ) : (
            <p className="fc-ribbon animate-pop text-[1.9rem]">Nobody would do it for any price. Good for you. Boring, but good.</p>
          ))}
      </div>
    </div>
  );
}

function Performing({ round }: { round: PriceView }) {
  const judges = round.participants.filter((id) => id !== round.performer);
  return (
    <div className="flex flex-1 items-center gap-10">
      {round.performer && <Actor id={round.performer} size={20} cuff={60} pose="jazz" mood="shock" idle nameSize={2.6} className="shrink-0" />}
      <div className="flex min-w-0 flex-1 flex-col gap-5">
        <div className="flex items-start gap-5">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Kicker>For {fmt(round.pay)} points</Kicker>
            <Dare text={round.dare} />
          </div>
          <Clock size={8.5} />
        </div>
        <PhoneCue>{round.slow ? "Everyone else: tap Done once it has begun" : "Everyone else: did they do it?"}</PhoneCue>
        <ul className="flex flex-wrap gap-3">
          {judges.map((id) => (
            <li key={id}>
              <Mini id={id} size={2} mood={round.done.includes(id) ? "grin" : "flat"} ring={round.done.includes(id) ? "var(--color-teal)" : undefined} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Verdict({ id, title, text, pay, good }: { id: PlayerId; title: string; text: string; pay: number; good: boolean }) {
  return (
    <div className="flex flex-1 items-center justify-center gap-12">
      <Actor id={id} size={18} cuff={60} pose={good ? "thumb" : "fist"} mood={good ? "laugh" : "sad"} nameSize={2.4} className="animate-pop" />
      <div className="flex max-w-[40rem] flex-col items-start gap-5">
        <Stamp tone={good ? "teal" : "red"} size={4.6} at={0.3} tilt="-4deg">
          {title}
        </Stamp>
        <p className="fc-font-display text-[2.7rem] leading-tight text-balance">{text}</p>
        <p className="tabular text-[4.4rem] leading-none font-black">{pay > 0 ? `+${fmt(pay)}` : pay < 0 ? `\u2212${fmt(-pay)}` : "0"}</p>
      </div>
    </div>
  );
}

export function PriceRound({ round }: { round: PriceView }) {
  const { who, view } = useTv();
  const beat = round.beats.at(-1);
  if (round.step === "bid") return <Bidding key={round.auction} round={round} />;
  if (round.step === "perform") return <Performing round={round} />;
  switch (beat?.t) {
    case "tags":
      return <Tags key={view.seq} beat={beat} />;
    case "nextUp":
      return (
        <Verdict
          key={view.seq}
          id={beat.quitter}
          good={false}
          title="Backed out"
          pay={-200}
          text={beat.performer ? `So it falls to ${who(beat.performer).name}, next cheapest, for ${fmt(beat.pay)}.` : "And there's nobody left to ask."}
        />
      );
    case "paid":
      return (
        <Verdict
          key={view.seq}
          id={beat.performer}
          good={beat.done}
          title={beat.done ? "Paid" : "Not paid"}
          pay={beat.pay}
          text={beat.done ? `${who(beat.performer).name} did it. We all saw it. We can't unsee it.` : `The room says that doesn't count, ${who(beat.performer).name}.`}
        />
      );
    case "scores":
      return <Scores deltas={beat.deltas} grudges={beat.grudges} />;
    default:
      return null;
  }
}
