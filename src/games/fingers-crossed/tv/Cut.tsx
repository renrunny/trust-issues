"use client";

/** Cut Me In on the TV: the money in stacks, moving as the driver's sliders do, and one vote at a time. */

import type { Beat, CutView, PlayerId } from "../types";
import { STAGGER } from "../pacing";
import { cx, fmt } from "../ui";
import { Prop } from "../props";
import { Actor, Clock, Kicker, Names, PhoneCue, Stamp, useLater, useTv, vars } from "./bits";
import { BEAT_TIMING, landed } from "./hooks";
import { Scores } from "./Scores";

type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;

const NOTE = 25;

/** A stack of notes, one per 25 points. */
function Stack({ amount, pot, width, height }: { amount: number; pot: number; width: number; height: number }) {
  const notes = Math.round(amount / NOTE);
  const tall = Math.max(0.3, (amount / Math.max(1, pot)) * height);
  return (
    <span className="flex items-end" style={{ height: `${height}rem`, width: `${width}rem` }} aria-hidden>
      <span
        className="fc-stack-bar block w-full rounded-[0.5rem] border-[0.18rem] border-ink"
        style={{
          height: `${tall}rem`,
          background: notes ? `repeating-linear-gradient(180deg, #86cf86 0 ${(tall / notes) * 0.7}rem, #4c9f58 0 ${tall / notes}rem)` : "var(--color-cream)",
        }}
      />
    </span>
  );
}

function Shares({ round, live }: { round: CutView; live: boolean }) {
  const n = round.participants.length;
  const full = n > 8;
  const size = n <= 4 ? 7.6 : n <= 6 ? 6 : full ? 4.2 : 4.8;
  const others = round.participants.filter((id) => id !== round.driver);
  const order: PlayerId[] = [round.driver, ...others];
  return (
    <ul className={cx("flex items-end justify-center", full ? "gap-2" : n > 6 ? "gap-5" : "gap-8")}>
      {order.map((id) => {
        const driving = id === round.driver;
        const amount = round.cuts[id] ?? 0;
        const demand = round.demands[id];
        return (
          <li key={id} className={cx("flex flex-col items-center", full && "min-w-0 flex-1")}>
            <span className="mb-1 flex h-[2.6rem] items-end">
              {!driving && demand !== undefined && <span className={cx("fc-plate whitespace-nowrap", n <= 6 ? "text-[1.2rem]" : "px-2 text-[1rem]", amount < demand && "fc-text-red-deep")}>wants {fmt(demand)}</span>}
              {driving && <span className="fc-pill fc-gold text-[1.15rem]">Driving</span>}
            </span>
            <span className="tabular leading-tight font-black" style={{ fontSize: full ? "2rem" : "2.5rem" }}>{fmt(amount)}</span>
            <span className="flex items-end gap-1">
              <Stack amount={amount} pot={round.pot} width={size * 0.55} height={9.5} />
              <Actor
                id={id}
                size={size}
                cuff={30}
                pose={driving ? "point" : round.done.includes(id) && !live ? "fist" : round.sworn.includes(id) ? "pinky" : "open"}
                mood={driving ? "glam" : amount === 0 ? "angry" : demand !== undefined && amount < demand ? "flat" : "grin"}
                idle
                nameSize={n <= 4 ? 1.5 : full ? 1.1 : 1.25}
              />
            </span>
            <span className="mt-1 h-[1.6rem] text-[1.1rem] font-bold whitespace-nowrap">{round.sworn.includes(id) ? (full ? "promised" : "promised a yes") : ""}</span>
          </li>
        );
      })}
    </ul>
  );
}

function Dealing({ round }: { round: CutView }) {
  const { who } = useTv();
  const offer = round.step === "offer";
  const driver = who(round.driver).name;
  const voters = round.participants.length - 1;
  return (
    <div className="flex flex-1 flex-col justify-between gap-2">
      <div className="flex items-start gap-6">
        <Prop name="cash" style={{ fontSize: "6.4rem" }} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Kicker>
            Deal {round.deal + 1} of {round.deals} · {fmt(round.pot)} points
          </Kicker>
          <h1 className="fc-font-display animate-drop text-[3.8rem] leading-none text-balance">{offer ? `${driver} is cutting the money` : `Do we have a deal, ${driver}?`}</h1>
          <p className="text-[1.4rem] font-bold">
            {round.need} of {voters} have to vote yes.{" "}
            {round.deal + 1 < round.deals ? "If they don't, a quarter of it burns and somebody else drives." : "If they don't, all of it burns. This is the last chance."}
          </p>
        </div>
        <Clock size={8.5} />
      </div>
      <Shares round={round} live={offer} />
      <div className="flex justify-center">
        <PhoneCue>{offer ? "Demand more. Promise your vote. Shout" : "Yes or no. Not voting is a no"}</PhoneCue>
      </div>
    </div>
  );
}

function Count({ beat }: { beat: BeatOf<"count"> }) {
  const { who, calm } = useTv();
  const n = beat.votes.length;
  const size = n <= 3 ? 13 : n <= 5 ? 10.5 : 7;
  const over = useLater(landed(BEAT_TIMING.voteFirst, STAGGER.vote, n) + 0.9);
  const grudge = beat.grudges[0];
  return (
    <div className="flex flex-1 flex-col items-center justify-between gap-3 text-center">
      <div className="flex flex-col items-center gap-1">
        <Kicker>
          {who(beat.driver).name} needs {beat.need}
        </Kicker>
        <h1 className="fc-font-display animate-drop text-[4rem] leading-none">Hands up for the deal</h1>
      </div>
      <ul className="flex items-end justify-center gap-9">
        {beat.votes.map((vote, i) => {
          const at = calm ? 0 : BEAT_TIMING.voteFirst + i * STAGGER.vote;
          return (
            <li key={vote.id} className="relative">
              <Actor id={vote.id} size={size} cuff={60} pose={vote.yes ? "thumb" : vote.swore ? "cross" : "fist"} mood={vote.yes ? "grin" : vote.swore ? "sly" : "angry"} handClass="fc-hand-up" handStyle={{ animationDelay: `${at}s` }} note={<span className="mt-1 block h-[1.7rem] text-[1.2rem] font-bold whitespace-nowrap">{vote.swore ? "promised a yes" : ""}</span>} />
              <span className="absolute right-[-1rem] bottom-[6rem]">
                <Stamp tone={vote.yes ? "teal" : "red"} size={2.4} at={at + 0.4}>
                  {vote.yes ? "Yes" : vote.swore ? "No. Liar" : "No"}
                </Stamp>
              </span>
            </li>
          );
        })}
      </ul>
      <div className="flex min-h-[5.6rem] flex-col items-center justify-center gap-2">
        {over && (
          <>
            <p className="fc-ribbon animate-pop text-[1.9rem]" style={beat.passed ? undefined : { background: "var(--color-red)", color: "#fff" }}>
              {beat.passed ? "We have a deal." : beat.left > 0 ? `No deal. ${fmt(beat.pot - beat.left)} points go up in smoke. ${fmt(beat.left)} left.` : "No deal. That was the last one."}
            </p>
            {grudge && (
              <p className="animate-rise flex items-center gap-2 text-[1.35rem] font-bold">
                <Prop name="grudge" style={{ fontSize: "2rem" }} />
                <Names ids={beat.grudges.map((g) => g.against)} /> broke a promise to {who(grudge.holder).name}.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Payout({ beat }: { beat: BeatOf<"payout"> }) {
  const n = beat.cuts.length;
  const size = n <= 4 ? 10 : n <= 6 ? 8 : 6;
  const top = Math.max(1, beat.cuts[0]?.amount ?? 1);
  return (
    <div className="flex flex-1 flex-col items-center justify-between gap-4 text-center">
      <h1 className="fc-font-display animate-drop text-[4.4rem] leading-none">Pay them out</h1>
      <ul className={cx("flex items-end justify-center", n <= 4 ? "gap-10" : n <= 6 ? "gap-6" : "gap-2")}>
        {beat.cuts.map(({ id, amount }, i) => (
          <li key={id} className="animate-rise flex flex-col items-center" style={{ animationDelay: `${0.3 + i * 0.35}s` }}>
            <span className={cx("tabular leading-tight font-black", n <= 6 ? "text-[3rem]" : "text-[2.1rem]")}>{fmt(amount)}</span>
            <span className="flex items-end gap-1">
              <Stack amount={amount} pot={top} width={size * (n <= 6 ? 0.5 : 0.35)} height={12} />
              <Actor id={id} size={size} cuff={40} pose={amount ? "jazz" : "fist"} mood={amount === top ? "laugh" : amount ? "grin" : "angry"} idle />
            </span>
          </li>
        ))}
      </ul>
      <p className="fc-ribbon text-[1.7rem]">
        <Names ids={[beat.driver]} /> got a deal through this room. Remarkable.
      </p>
    </div>
  );
}

function Ashes() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
      <span className="relative flex items-end justify-center" aria-hidden>
        <Prop name="cash" className="grayscale" style={{ fontSize: "15rem" }} />
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="fc-smoke absolute bottom-[9rem] size-[4.5rem] rounded-full bg-white/40" style={{ left: `${2 + i * 2.4}rem`, ...vars({ "--i": i }) }} />
        ))}
      </span>
      <h1 className="fc-font-display animate-rise text-[5rem] leading-none">All of it. Gone.</h1>
      <p className="text-[1.8rem] font-bold">Nobody gets anything. You did this together, which is sort of nice.</p>
    </div>
  );
}

export function CutRound({ round }: { round: CutView }) {
  const { view } = useTv();
  const beat = round.beats.at(-1);
  if (round.step !== "reveal") return <Dealing key={round.deal} round={round} />;
  switch (beat?.t) {
    case "count":
      return <Count key={view.seq} beat={beat} />;
    case "payout":
      return <Payout key={view.seq} beat={beat} />;
    case "ashes":
      return <Ashes />;
    case "scores":
      return <Scores deltas={beat.deltas} grudges={beat.grudges} />;
    default:
      return null;
  }
}
