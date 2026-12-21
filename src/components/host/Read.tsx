"use client";

/** Read the Room: an honest answer, a guess at the room, then the tally and who read it best. */

import type { ReactNode } from "react";
import { POINTS } from "@/game/constants";
import type { Beat, PlayerId, ReadView, RoundView } from "@/game/types";
import { cx, fmt } from "@/components/ui";
import { Actor, after, Letter, LETTERS, Mini, Name, sizeFor, Tag, TimedHead, useTv, vars } from "./bits";
import { Scores } from "./Scores";

type ReadRoundView = RoundView & ReadView;
type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;

function questionSize(length: number, big: boolean): string {
  return big ? sizeFor(length, [[45, 4], [75, 3.3], [105, 2.8]], 2.5) : sizeFor(length, [[70, 2.3], [110, 2]], 1.75);
}

function Question({ round, big }: { round: ReadRoundView; big?: boolean }) {
  return (
    <h1 className="font-display font-extrabold text-pretty" style={{ fontSize: questionSize(round.prompt.length, !!big), lineHeight: 1.12 }}>
      {round.prompt}
    </h1>
  );
}

function TwoSteps() {
  return (
    <ol className="flex flex-wrap items-center gap-4 text-[1.8rem] font-extrabold">
      <li className="tv-cue">
        <span className="tv-letter text-[1.3rem]" aria-hidden>
          1
        </span>
        <span>
          <span className="sr-only">1. </span>Your honest answer.
        </span>
      </li>
      <li className="tv-cue">
        <span className="tv-letter text-[1.3rem]" aria-hidden>
          2
        </span>
        <span>
          <span className="sr-only">2. </span>What will the room say?
        </span>
      </li>
      <li className="text-mute text-[1.35rem] font-bold">
        <span aria-hidden>📱 </span>Both on your phone.
      </li>
    </ol>
  );
}

/** The 1 to 10 ruler. `children` render above it (avatars at their ratings). */
function Ruler({ low, high, cell = 4.6, children }: { low?: string; high?: string; cell?: number; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      {children}
      <div className="tv-ruler" role="img" aria-label={`A scale from 1, ${low ?? "low"}, to 10, ${high ?? "high"}`}>
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className="tv-ruler-cell" style={{ height: `${cell}rem`, fontSize: `${cell * 0.6}rem` }}>
            {i + 1}
          </span>
        ))}
      </div>
      <div className="flex items-start justify-between gap-6 text-[1.8rem] leading-tight font-extrabold">
        <span className="text-sky">
          <span aria-hidden>← </span>
          {low}
        </span>
        <span className="text-gold text-right">
          {high}
          <span aria-hidden> →</span>
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Answer step                                                         */
/* ------------------------------------------------------------------ */

function Answer({ round }: { round: ReadRoundView }) {
  const n = round.options.length;
  const longest = Math.max(0, ...round.options.map((o) => o.length));
  return (
    <div className="flex flex-1 flex-col gap-5">
      <TimedHead>
        <p className="tv-eyebrow">
          {round.sub === "who" ? "Who here…" : round.sub === "scale" ? "On a scale of 1 to 10" : "The room decides"}
        </p>
        <div className="mt-2">
          <Question round={round} big />
        </div>
      </TimedHead>

      <div className="flex flex-1 flex-col justify-center">
        {round.sub === "poll" && (
          <ol className="grid grid-cols-2 gap-x-4 gap-y-3" style={{ fontSize: sizeFor(longest, [[16, 2.6], [28, 2.2]], 1.9) }}>
            {round.options.map((text, i) => (
              <li key={i} className={cx("tv-tile animate-pop stagger min-h-[4.6rem]", n % 2 === 1 && i === n - 1 && "col-span-2 mx-auto w-[calc(50%-0.5rem)]")} style={vars({ "--i": i })}>
                <Letter i={i} />
                <span className="min-w-0">{text}</span>
              </li>
            ))}
          </ol>
        )}
        {round.sub === "who" && (
          <ul className="flex flex-wrap items-start justify-center gap-x-8 gap-y-4" aria-label="The candidates">
            {round.options.map((id, i) => (
              <li key={id} className="animate-pop stagger" style={vars({ "--i": i })}>
                <Actor id={id} mood={i % 2 ? "deadpan" : "idle"} size={n > 6 ? 5.4 : 8} nameSize={n > 6 ? 1.35 : 1.8} />
              </li>
            ))}
          </ul>
        )}
        {round.sub === "scale" && <Ruler low={round.low} high={round.high} cell={5.4} />}
      </div>

      <TwoSteps />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Poll and "who here" reveals                                         */
/* ------------------------------------------------------------------ */

function optionLabel(round: ReadRoundView, index: number, who: (id: PlayerId) => { name: string }): string {
  const raw = round.options[index];
  if (raw === undefined) return "?";
  return round.sub === "who" ? who(raw).name : raw;
}

function Tally({ beat, round }: { beat: BeatOf<"readTally">; round: ReadRoundView }) {
  const n = round.options.length;
  const most = Math.max(1, ...beat.counts.map((c) => c.length));
  const dense = n > 6;
  const crowd = round.participants.length > 6;
  const mini = dense ? 1.15 : crowd ? 1.3 : n > 4 ? 1.5 : 1.8;
  // Room kept free after every bar for its count and the crown, so bar lengths stay honest.
  const tail = dense ? "15rem" : "18.5rem";
  const labelWidth = round.sub === "who" ? (dense ? "15rem" : "20rem") : "24rem";
  const longest = Math.max(0, ...round.options.map((o) => o.length));
  return (
    <ol className="flex flex-1 flex-col justify-center" style={{ gap: dense ? "0.2rem" : "0.7rem" }} aria-label="How the room answered">
      {round.options.map((option, i) => {
        const voters = beat.counts[i] ?? [];
        const top = beat.top.includes(i);
        const width = (voters.length / most) * 100;
        return (
          <li key={i} className="flex items-center gap-4">
            <div
              className={cx("flex shrink-0 items-center gap-3 font-extrabold", top ? "text-gold" : "")}
              style={{ width: labelWidth, fontSize: round.sub === "who" ? (dense ? "1.3rem" : "1.7rem") : sizeFor(longest, [[18, 2], [30, 1.7]], 1.45), lineHeight: 1.12 }}
            >
              {round.sub === "who" ? (
                <Tag id={option} />
              ) : (
                <>
                  <Letter i={i} />
                  <span className="min-w-0" style={{ overflowWrap: "anywhere" }}>
                    {option}
                  </span>
                </>
              )}
            </div>
            <div className="relative flex min-w-0 flex-1 items-center" style={{ minHeight: `${mini * 1.8 + 0.5}rem` }}>
              {/* The bar grows; the voters sit on it once it has. */}
              <div
                className="flex shrink-0 items-center"
                style={{
                  width: `calc((100% - ${tail}) * ${width / 100})`,
                  minWidth: voters.length ? `${voters.length * (mini * 1.8 + 0.25) + 0.5}rem` : "0.5rem",
                }}
              >
                <div className="relative flex w-full items-center">
                  <span
                    className={cx("tv-grow absolute inset-0 rounded-[0.8rem]", top ? "bg-gold" : voters.length ? "bg-violet/70" : "bg-white/15")}
                    style={after(0.15 + i * 0.07)}
                    aria-hidden
                  />
                  <span className="relative flex items-center gap-[0.25rem] px-[0.25rem] py-[0.25rem]">
                    {voters.map((id, k) => (
                      <Mini key={id} id={id} size={mini} mood={top ? "happy" : "idle"} className="animate-pop" style={after(0.9 + i * 0.07 + k * 0.06)} />
                    ))}
                    {voters.length === 0 && <span style={{ height: `${mini * 1.8}rem` }} />}
                  </span>
                </div>
              </div>
              <span className={cx("font-display tabular ml-3 shrink-0 font-extrabold", top ? "text-gold" : "text-mute")} style={{ fontSize: dense ? "1.5rem" : "2.2rem" }}>
                {voters.length}
              </span>
              {top && (
                <span className="pill tv-gold animate-pop ml-3 shrink-0" style={{ fontSize: dense ? "1.25rem" : "1.5rem", ...after(1.3) }}>
                  <span aria-hidden>👑</span> TOP ANSWER
                </span>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

const GROUPS = [
  { key: "top", title: "Nailed it", emoji: "🎯", tone: "text-mint", pts: POINTS.readTop, mood: "win" },
  { key: "near", title: "Close", emoji: "🤏", tone: "text-gold", pts: POINTS.readNear, mood: "happy" },
  { key: "miss", title: "Way off", emoji: "🙈", tone: "text-mute", pts: 0, mood: "sad" },
] as const;

function Guesses({ beat, round }: { beat: BeatOf<"readGuesses">; round: ReadRoundView }) {
  const { who } = useTv();
  const ids = Object.keys(beat.result);
  const tally = round.beats.find((b): b is BeatOf<"readTally"> => b.t === "readTally");
  const topLabels = tally ? tally.top.map((i) => optionLabel(round, i, who)) : [];
  return (
    <div className="flex flex-1 flex-col justify-center gap-3">
      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
        <h2 className="font-display animate-drop text-[3rem] font-extrabold">Who read the room?</h2>
        {topLabels.length > 0 && (
          <p className="text-mute animate-fade text-[1.6rem] font-bold">
            The room said: <span className="text-gold">{topLabels.join(" / ")}</span>
          </p>
        )}
      </div>
      <div className="flex items-stretch gap-4">
        {GROUPS.map((g, gi) => {
          const members = ids.filter((id) => beat.result[id] === g.key);
          return (
            <section
              key={g.key}
              className="card animate-rise stagger flex min-w-[17rem] flex-col gap-3 p-4"
              style={{ flex: `${Math.max(1, Math.min(members.length, 6))} 1 0`, ...vars({ "--i": gi * 3 }) }}
              aria-label={g.title}
            >
              <h3 className={cx("font-display flex items-baseline gap-2 text-[2.1rem] font-extrabold", g.tone)}>
                <span aria-hidden>{g.emoji}</span>
                {g.title}
                {g.pts > 0 && members.length > 0 && <span className="text-[1.5rem]">+{fmt(g.pts * round.mult)}</span>}
              </h3>
              {members.length === 0 ? (
                <p className="text-mute text-[1.4rem]">Nobody.</p>
              ) : (
                <ul className="grid gap-x-4 gap-y-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(14.5rem, 100%), 1fr))" }}>
                  {members.map((id) => (
                    <li key={id} className="flex min-w-0 items-center gap-2">
                      <Mini id={id} size={1.9} mood={g.mood} />
                      <span className="flex min-w-0 flex-col leading-tight">
                        <span className="truncate text-[1.45rem] font-bold">
                          <Name id={id} />
                        </span>
                        <span className="text-mute truncate text-[1.25rem]">
                          {round.sub === "poll" && <span className="text-paper font-extrabold">{LETTERS[beat.guesses[id]]} </span>}
                          {optionLabel(round, beat.guesses[id], who)}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
      <p className="text-mute animate-fade text-[1.3rem]" style={after(0.9)}>
        Each guess is checked against everyone else&apos;s answers, so your own vote never helps you.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Scale reveals                                                       */
/* ------------------------------------------------------------------ */

/** Marker under the ruler showing where the room's average landed. */
function Average({ avg }: { avg: number }) {
  const at = ((avg - 0.5) / 10) * 100;
  return (
    <div className="relative h-[4.2rem]">
      <span
        aria-hidden
        className="bg-gold animate-drop absolute top-0 h-[1.3rem] w-[0.4rem] -translate-x-1/2 rounded-full"
        style={{ left: `${at}%`, ...after(0.9) }}
      />
      <p
        className="pill tv-gold animate-pop absolute top-[1.5rem] -translate-x-1/2 text-[1.7rem]"
        style={{ left: `clamp(9rem, ${at}%, calc(100% - 9rem))`, ...after(1) }}
      >
        Room average <span className="font-display tabular">{avg.toFixed(1)}</span>
      </p>
    </div>
  );
}

function ScaleTally({ beat, round }: { beat: BeatOf<"scaleTally">; round: ReadRoundView }) {
  const ids = Object.keys(beat.values);
  const tallest = Math.max(1, ...Array.from({ length: 10 }, (_, i) => ids.filter((id) => beat.values[id] === i + 1).length));
  const mini = tallest > 6 ? 1.2 : tallest > 3 ? 1.5 : 1.9;
  return (
    <div className="flex flex-1 flex-col justify-center">
      <Ruler low={round.low} high={round.high} cell={3.4}>
        <div className="tv-ruler items-end" aria-label="Where everyone landed">
          {Array.from({ length: 10 }, (_, i) => {
            const here = ids.filter((id) => beat.values[id] === i + 1);
            return (
              <div key={i} className="flex flex-wrap-reverse items-end justify-center gap-[0.3rem]" style={{ minHeight: `${mini * 1.8}rem` }}>
                {here.map((id, k) => (
                  <Mini key={id} id={id} size={mini} className="animate-drop" style={after(0.2 + i * 0.05 + k * 0.08)} />
                ))}
              </div>
            );
          })}
        </div>
      </Ruler>
      <Average avg={beat.avg} />
    </div>
  );
}

function band(off: number): { label: string; pts: number; tone: string } {
  const hit = POINTS.scaleBands.find(([limit]) => off <= limit + 1e-9);
  if (!hit) return { label: "Way off", pts: 0, tone: "text-mute" };
  const [limit, pts] = hit;
  if (limit <= 0.5) return { label: "Nailed it", pts, tone: "text-mint" };
  if (limit <= 1) return { label: "Close", pts, tone: "text-mint" };
  return { label: "In the area", pts, tone: "text-gold" };
}

function ScaleGuesses({ beat, round }: { beat: BeatOf<"scaleGuesses">; round: ReadRoundView }) {
  const ids = Object.keys(beat.guesses).sort((a, b) => (beat.off[a] ?? 99) - (beat.off[b] ?? 99));
  const n = ids.length;
  const two = n > 5;
  return (
    <div className="flex flex-1 flex-col justify-center gap-3">
      <div className="flex flex-wrap items-baseline gap-x-5">
        <h2 className="font-display animate-drop text-[3rem] font-extrabold">Who read the room?</h2>
        <p className="animate-fade text-[1.8rem] font-bold">
          Room average <span className="font-display text-gold tabular text-[2.4rem] font-extrabold">{beat.avg.toFixed(1)}</span>
        </p>
      </div>
      <ol className={cx("grid gap-x-5", two ? "grid-cols-2" : "grid-cols-1")} style={{ gap: n > 8 ? "0.35rem 1.25rem" : "0.6rem 1.25rem" }}>
        {ids.map((id, i) => {
          const off = beat.off[id];
          const b = off === undefined ? null : band(off);
          return (
            <li
              key={id}
              className="tv-line animate-rise stagger gap-3 px-4"
              data-top={i === 0 && !!b && b.pts > 0}
              style={{ fontSize: two ? "1.35rem" : n > 4 ? "1.6rem" : "1.8rem", paddingBlock: n > 8 ? "0.15rem" : "0.35rem", ...vars({ "--i": i }) }}
            >
              <Tag id={id} mood={!b || b.pts === 0 ? "sad" : i === 0 ? "win" : "happy"} className="min-w-0 flex-1" />
              <span className="text-mute shrink-0 whitespace-nowrap">
                guessed <strong className="font-display text-paper tabular text-[1.3em] font-extrabold">{beat.guesses[id]}</strong>
              </span>
              {b && off !== undefined && (
                <>
                  <span className="pill shrink-0 text-[max(1.25rem,0.8em)]">off by {off.toFixed(1)}</span>
                  <span className={cx("w-[9.5em] shrink-0 text-right font-extrabold whitespace-nowrap", b.tone)}>
                    {b.label}
                    {b.pts > 0 && <span className="font-display"> +{fmt(b.pts * round.mult)}</span>}
                  </span>
                </>
              )}
            </li>
          );
        })}
      </ol>
      <p className="text-mute animate-fade text-[1.3rem]" style={after(0.9)}>
        Each guess is measured against everyone else&apos;s ratings, so your own rating never helps you.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function ReadRound({ round }: { round: ReadRoundView }) {
  const { view } = useTv();
  if (round.step === "answer") return <Answer round={round} />;
  const beat = round.beats.at(-1);
  if (!beat) return null;
  if (beat.t === "scores") return <Scores key={view.seq} deltas={beat.deltas} />;
  return (
    <div className="flex flex-1 flex-col gap-3">
      <Question round={round} />
      {beat.t === "readTally" && <Tally key={view.seq} beat={beat} round={round} />}
      {beat.t === "readGuesses" && <Guesses key={view.seq} beat={beat} round={round} />}
      {beat.t === "scaleTally" && <ScaleTally key={view.seq} beat={beat} round={round} />}
      {beat.t === "scaleGuesses" && <ScaleGuesses key={view.seq} beat={beat} round={round} />}
    </div>
  );
}
