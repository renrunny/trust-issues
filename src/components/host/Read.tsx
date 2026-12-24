"use client";

/**
 * Read the Room. First everybody shows their own answer, then everybody
 * shows what they thought the room would say. The people do the showing:
 * they stand on their answer, point at each other, or line up along a
 * scale, and the thing to hit is always gold.
 */

import type { ReactNode } from "react";
import { POINTS } from "@/game/constants";
import type { Beat, PlayerId, ReadView, RoundView } from "@/game/types";
import { memberOf, type Mood } from "@/components/cast/Character";
import { PointArt } from "@/components/quick-art";
import { Avatar, cx, fmt } from "@/components/ui";
import { after, Mini, Name, PhoneCue, sizeFor, TimedHead, useLater, useTv, vars } from "./bits";
import { Huddle, Lineup, lineupSize, Listed, numberWord, packCrowd, Plate, STAGE } from "./quick";
import { Scores } from "./Scores";

type ReadRoundView = RoundView & ReadView;
type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;

/** Seconds into each beat. */
export const READ_TIMING = {
  /** The blocks start to rise. */
  rise: 1.3,
  /** The answer turns gold, and somebody reacts. */
  verdict: 2.3,
  /** The flag hits the line. */
  flag: 1.7,
  /** The points go up over the people who earned them. */
  points: 1.9,
} as const;

function Question({ round, big }: { round: ReadRoundView; big?: boolean }) {
  const n = round.prompt.length;
  return (
    <h1
      className={cx("font-display font-extrabold", big ? "text-balance" : "text-mute truncate")}
      style={{ fontSize: big ? sizeFor(n, [[45, 4], [62, 3.5]], 3.1) : sizeFor(n, [[60, 2.3]], 2.05), lineHeight: big ? 1.1 : 1.2 }}
    >
      {round.prompt}
    </h1>
  );
}

/** The question goes small and steps back; what it turned out to mean goes big. */
function Head({ round, line, chars, aside, shown = true }: { round: ReadRoundView; line: ReactNode; /** How long the line is, when it is more than a string. */ chars?: number; aside?: ReactNode; shown?: boolean }) {
  const length = chars ?? (typeof line === "string" ? line.length : 0);
  return (
    <div>
      <Question round={round} />
      <p className="font-display flex min-h-[3.9rem] items-center gap-5 leading-none font-extrabold whitespace-nowrap" style={{ fontSize: sizeFor(length, [[40, 3.2], [48, 2.8]], 2.3) }} role="status">
        {shown && <span className="animate-pop min-w-0 truncate py-[0.1em]" style={{ transformOrigin: "0 50%" }}>{line}</span>}
        {length <= 34 && aside}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Answer step                                                         */
/* ------------------------------------------------------------------ */

function Signpost({ options }: { options: readonly string[] }) {
  const longest = Math.max(0, ...options.map((o) => o.length));
  const tall = options.length > 3 ? 4.7 : 5.6;
  return (
    <div className="relative flex h-full w-[40rem] flex-col justify-end">
      <span className="read-post" aria-hidden />
      <ol className="relative mb-[1.3rem] flex flex-col gap-[0.5rem]">
        {options.map((text, i) => (
          <li
            key={i}
            className="read-board animate-pop stagger"
            data-way={i % 2 ? "left" : undefined}
            style={{ height: `${tall}rem`, marginLeft: i % 2 ? 0 : "2.4rem", marginRight: i % 2 ? "2.4rem" : 0, fontSize: sizeFor(longest, [[14, 3], [22, 2.5], [30, 2.1]], 1.9), ...vars({ "--i": i + 1 }) }}
          >
            <span className="w-full">{text}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Answer({ round }: { round: ReadRoundView }) {
  const done = new Set(round.done);
  const mood = (id: PlayerId): Mood => (done.has(id) ? "sly" : "think");
  const ids = round.participants;
  const n = ids.length;
  return (
    <div className="flex flex-1 flex-col">
      <TimedHead>
        <Question round={round} big />
        {round.sub !== "poll" && (
          <PhoneCue size={1.8} className="mt-3">
            First your own answer. Then guess what the room says.
          </PhoneCue>
        )}
      </TimedHead>

      <div className="quick-stage flex min-h-0 flex-1 flex-col justify-end">
        {round.sub === "who" && (
          <Lineup ids={round.options} most={12.6} label="The candidates" part={(id, i) => ({ mood: mood(id), className: "animate-pop stagger", style: vars({ "--i": i }) })} />
        )}
        {round.sub === "poll" && (
          <div className="flex h-[21.4rem] items-end justify-between">
            <div className="flex w-[34rem] flex-col items-center gap-3">
              <PhoneCue size={1.7}>
                First your own answer.
                <br />
                Then guess what the room says.
              </PhoneCue>
              <Huddle ids={ids} pack={packCrowd(n, 36, 14.8, 11)} part={(id) => ({ mood: mood(id) })} className="w-full" />
            </div>
            <Signpost options={round.options} />
          </div>
        )}
        {round.sub === "scale" && (
          <>
            <Huddle ids={ids} pack={packCrowd(n, 52, 12.6, 10)} part={(id) => ({ mood: mood(id) })} className="z-0 mb-[-1.3rem]" />
            <Line low={round.low} high={round.high} />
          </>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Blocks: an answer you can stand on                                  */
/* ------------------------------------------------------------------ */

/** What the room said, in words that are true for a tie too. */
function verdict(round: ReadRoundView, counts: readonly PlayerId[][], top: readonly number[], name: (id: PlayerId) => string): string {
  const votes = counts.reduce((sum, c) => sum + c.length, 0);
  const most = Math.max(0, ...counts.map((c) => c.length));
  const label = (i: number) => (round.sub === "who" ? name(round.options[i]) : round.options[i]);
  if (votes === 0) return "Nobody said a word.";
  if (votes === 1) return "One answer. Bold turnout.";
  if (top.length === 1) {
    const i = top[0];
    const id = round.options[i];
    if (most === votes) return round.sub === "who" ? `Unanimous. Sorry, ${name(id)}.` : "Unanimous. You people never agree.";
    if (round.sub === "who") {
      if (!counts[i].includes(id)) return `It's ${name(id)}. The room has spoken.`;
      return name(id).length <= 10 ? `It's ${name(id)}. Even ${name(id)} says so.` : `It's ${name(id)}. No argument there.`;
    }
    const line = `${label(i)} wins with ${few(most)} votes.`;
    return line.length <= 44 ? line : `${numberWord(most)} of ${few(votes)}. The room has spoken.`;
  }
  if (most === 1) return round.sub === "who" ? `${numberWord(votes)} votes, ${few(votes)} suspects. Nobody's safe.` : `${numberWord(votes)} people, ${few(votes)} answers. No help at all.`;
  if (top.length === 2) {
    const line = `Dead heat: ${label(top[0])} and ${label(top[1])}.`;
    return line.length <= 42 ? line : "Dead heat. The room can't decide.";
  }
  return `A ${top.length}-way tie. Very helpful.`;
}

function few(n: number): string {
  return numberWord(n).toLowerCase();
}

const LIFT = 4.6;

function Blocks({
  round,
  counts,
  gold,
  standing,
  rising,
  part,
  tag,
}: {
  round: ReadRoundView;
  /** Votes per option: how far each block comes up. */
  counts: readonly PlayerId[][];
  gold: ReadonlySet<number>;
  /** Who is standing on each block. */
  standing: readonly PlayerId[][];
  rising?: boolean;
  part: (id: PlayerId, i: number) => { mood: Mood; over?: ReactNode; delay: number };
  /** Over everybody on one block together. */
  tag?: (i: number) => ReactNode;
}) {
  const { who } = useTv();
  const people = round.sub === "who";
  // With ten suspects there is only room for the ones that anybody named.
  const shown = round.options.map((_, i) => i).filter((i) => !people || counts[i].length + standing[i].length > 0);
  const most = Math.max(1, ...counts.map((c) => c.length));
  const width = Math.min(people ? 17 : 24, (STAGE - (shown.length - 1) * 0.9) / shown.length);
  const base = people ? (width < 10 ? 6.4 : 7.4) : 7.2;
  const crowd = Math.max(1, ...shown.map((i) => standing[i].length));
  const pack = packCrowd(crowd, width + 1, (crowd > 2 || people ? 22.6 : 23.6) - base - LIFT, 9);
  const longest = Math.max(0, ...round.options.map((o) => o.length));
  return (
    <ol className="read-shaft flex items-end justify-center gap-[0.9rem]" aria-label="How the room answered">
      {shown.map((i) => {
        const lift = (counts[i].length / most) * LIFT;
        const option = round.options[i];
        return (
          <li key={i} style={{ width: `${width}rem` }}>
            <div className={cx("relative", rising && "read-lift")} style={{ ...vars({ "--rise": `${lift}rem` }), ...after(READ_TIMING.rise) }}>
              <div className="relative z-[5] flex h-0 justify-center">{tag?.(i)}</div>
              <Huddle
                ids={standing[i]}
                pack={pack}
                part={(id, k) => {
                  const p = part(id, k);
                  return { mood: p.mood, over: p.over, className: "quick-land", style: after(p.delay) };
                }}
              />
              <div
                className="read-block"
                data-top={gold.has(i) || undefined}
                data-empty={counts[i].length === 0 || undefined}
                style={{ height: `${base + lift}rem` }}
              >
                {people ? (
                  <span className="flex flex-col items-center gap-[0.3rem] px-[0.4rem]" style={{ height: `${base}rem`, paddingTop: "0.7rem" }}>
                    <Avatar index={who(option).avatar} mood={gold.has(i) ? "shock" : "idle"} style={{ fontSize: width < 10 ? "1.7rem" : "2.1rem" }} />
                    <span className="block max-w-full truncate leading-tight font-extrabold" style={{ fontSize: width < 10 ? "1.3rem" : "1.7rem" }}>
                      <Name id={option} />
                    </span>
                  </span>
                ) : (
                  <span
                    className="flex items-center justify-center px-[0.8rem] text-center leading-[1.08] font-extrabold text-balance"
                    style={{ height: `${base}rem`, fontSize: sizeFor(longest, [[10, 2.8], [18, 2.4], [28, 2.1]], width > 20 ? 2.1 : 1.8) }}
                  >
                    {option}
                  </span>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function PollTally({ beat, round }: { beat: BeatOf<"readTally">; round: ReadRoundView }) {
  const { who } = useTv();
  const known = useLater(READ_TIMING.verdict);
  const voters = beat.counts.reduce((sum, c) => sum + c.length, 0);
  const clear = beat.top.length < beat.counts.length && beat.counts.some((c) => c.length > 1);
  const gold = new Set(known && clear ? beat.top : []);
  const order = beat.counts.flat();
  return (
    <>
      <Head round={round} shown={known} line={verdict(round, beat.counts, beat.top, (id) => who(id).name)} />
      <div className="quick-stage flex flex-1 flex-col justify-end">
        <Blocks
          round={round}
          counts={beat.counts}
          gold={gold}
          standing={beat.counts}
          rising
          part={(id) => ({
            mood: !known ? "idle" : !clear ? "deadpan" : beat.top.some((i) => beat.counts[i].includes(id)) ? "win" : "sad",
            delay: 0.15 + (order.indexOf(id) / Math.max(1, voters)) * 0.7,
          })}
        />
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Who here: everybody points                                          */
/* ------------------------------------------------------------------ */

/** Hands around one head, fanned out like spokes. `size` is the figure's. */
function Votes({ from, size, at }: { from: readonly PlayerId[]; size: number; at: (id: PlayerId) => number }) {
  const { who } = useTv();
  const k = from.length;
  const roomy = size > 9 ? 3.5 : 2.4;
  const reach = size * 0.46;
  // As far apart as they are wide, and never further round than the shoulders.
  const wide = ((roomy * 1.06) / (reach + roomy * 1.7)) * (180 / Math.PI);
  const step = k > 1 ? Math.min(wide, 112 / (k - 1)) : 0;
  const w = roomy * Math.min(1, k > 1 ? Math.max(0.62, step / wide) : 1);
  return (
    <span className="read-votes" style={{ marginBottom: `${-size * 0.1}rem` }}>
      {from.map((id, i) => {
        const p = who(id);
        return (
          <span key={id} style={{ width: `${w}rem`, marginLeft: `${-w / 2}rem`, transformOrigin: `50% calc(100% + ${reach}rem)`, transform: `rotate(${(i - (k - 1) / 2) * step}deg)` }}>
            <span className="read-poke" style={after(at(id))}>
              <Mini id={id} size={(w * 0.9) / 1.8} />
              <PointArt color={memberOf(p.avatar).limb} style={{ fontSize: `${w * 0.96}rem`, marginTop: `${w * 0.02}rem` }} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

function WhoTally({ beat, round }: { beat: BeatOf<"readTally">; round: ReadRoundView }) {
  const { who } = useTv();
  const known = useLater(READ_TIMING.verdict);
  const most = Math.max(0, ...beat.counts.map((c) => c.length));
  const clear = most > 1;
  const n = round.options.length;
  const figure = 12;
  const size = lineupSize(n, STAGE, figure);
  // One finger at a time round the room, and the ones that decide it come last.
  const queue: PlayerId[] = [];
  for (let k = 0; k < most; k++) beat.counts.forEach((c, i) => c[k] !== undefined && !(beat.top.includes(i) && k === most - 1) && queue.push(c[k]));
  beat.top.forEach((i) => beat.counts[i][most - 1] !== undefined && queue.push(beat.counts[i][most - 1]));
  const pace = Math.min(0.28, 1.25 / Math.max(1, queue.length - 1));
  const at = (id: PlayerId) => {
    const i = queue.indexOf(id);
    return 0.35 + i * pace + (i === queue.length - 1 && beat.top.length === 1 ? 0.25 : 0);
  };
  return (
    <>
      <Head round={round} shown={known} line={verdict(round, beat.counts, beat.top, (id) => who(id).name)} />
      <div className="quick-stage flex flex-1 flex-col justify-end">
        <Lineup
          ids={round.options}
          most={figure}
          part={(id, i) => {
            const votes = beat.counts[i];
            const top = known && most > 0 && beat.top.includes(i);
            return {
              mood: !known ? "deadpan" : top ? "shock" : votes.length ? "sad" : "happy",
              tone: top && clear ? "gold" : undefined,
              className: top ? "animate-shake" : undefined,
              over: <Votes from={votes} size={size} at={at} />,
            };
          }}
        />
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Who saw it coming                                                   */
/* ------------------------------------------------------------------ */

function Points({ pts, or = [], size = 1.7, each }: { pts: number; /** Not everybody got the same. */ or?: readonly number[]; size?: number; each?: boolean }) {
  return (
    <span className={cx("quick-points animate-pop", pts > 0 ? "tv-mint" : "tv-paper")} style={{ fontSize: `${size}rem` }}>
      {pts > 0 ? `+${fmt(pts)}` : "0"}
      {or.map((p) => `/${fmt(p)}`)}
      {each && " each"}
    </span>
  );
}

/** "Maya read the room", or whatever comes closest to it. */
function WinnerLine({ best, close, total }: { best: readonly PlayerId[]; close: readonly PlayerId[]; total: number }) {
  if (best.length > 0 && best.length === total && total > 2) return "Everybody read the room. Suspicious.";
  if (best.length > 3) return `${numberWord(best.length)} of you read the room.`;
  if (best.length)
    return (
      <>
        <span className="text-mint">
          <Listed ids={best} />
        </span>{" "}
        read the room.
      </>
    );
  if (close.length === 0) return "Nobody read the room.";
  if (close.length > 2) return "Nobody nailed it. Some came close.";
  return (
    <>
      <Listed ids={close} /> came closest.
    </>
  );
}

/** Room for the names in that line. */
function winnerChars(names: readonly string[]): number {
  return names.length > 3 ? 0 : names.join(" and ").length + 15;
}

function Guesses({ beat, round }: { beat: BeatOf<"readGuesses">; round: ReadRoundView }) {
  const { who } = useTv();
  const known = useLater(READ_TIMING.points);
  const tally = round.beats.find((b): b is BeatOf<"readTally"> => b.t === "readTally");
  const counts = tally?.counts ?? round.options.map(() => []);
  const top = tally?.top ?? [];
  const ids = Object.keys(beat.result);
  const clear = top.length < counts.length && counts.some((c) => c.length > 1);
  const standing = round.options.map((_, i) => ids.filter((id) => beat.guesses[id] === i));
  const best = ids.filter((id) => beat.result[id] === "top");
  const close = ids.filter((id) => beat.result[id] === "near");
  // Someone stands on gold and still didn't get the full points: only their own vote made it gold.
  const robbed = clear && ids.some((id) => top.includes(beat.guesses[id]) && beat.result[id] !== "top");
  const pts = (id: PlayerId) => (beat.result[id] === "top" ? POINTS.readTop : beat.result[id] === "near" ? POINTS.readNear : 0) * round.mult;
  const order = standing.flat();
  // A whole block that earned the same gets it said once.
  // In a big room they stand behind each other, and then every block has one tag for all of them.
  const earned = standing.map((here) => [...new Set(here.map(pts).filter((p) => p > 0))].sort((a, b) => b - a));
  const shared = standing.map((here) => (ids.length > 6 && here.length > 1) || (here.length > 2 && here.every((id) => pts(id) === pts(here[0]))));
  return (
    <>
      <Head
        round={round}
        line={known ? <WinnerLine key="won" best={best} close={close} total={ids.length} /> : "And what did you all guess?"}
        chars={winnerChars((best.length ? best : close).map((id) => who(id).name))}
        aside={known && robbed && <span className="text-mute animate-fade min-w-0 truncate font-sans text-[1.5rem] leading-tight font-bold">Your own vote doesn&apos;t count.</span>}
      />
      <div className="quick-stage flex flex-1 flex-col justify-end">
        <Blocks
          round={round}
          counts={counts}
          gold={new Set(clear ? top : [])}
          standing={standing}
          part={(id) => ({
            mood: !known ? "idle" : beat.result[id] === "top" ? "win" : beat.result[id] === "near" ? "happy" : "sad",
            over: known && pts(id) > 0 && !shared[beat.guesses[id]] && <Points pts={pts(id)} size={ids.length > 6 ? 1.35 : 1.8} />,
            delay: 0.2 + (order.indexOf(id) / Math.max(1, order.length)) * 0.9,
          })}
          tag={(i) => known && shared[i] && earned[i].length > 0 && <Points pts={earned[i][0]} or={earned[i].slice(1)} size={ids.length > 6 ? 1.5 : 2} each={standing[i].every((id) => pts(id) === earned[i][0])} />}
        />
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* One to ten                                                          */
/* ------------------------------------------------------------------ */

const CELL = STAGE / 10;

/** The numbers, and what the two ends mean. */
function Line({ low, high, children }: { low?: string; high?: string; children?: ReactNode }) {
  return (
    <div className="relative z-[1] pb-[0.5rem]">
      {children}
      <div className="read-line" role="img" aria-label={`A scale from 1, ${low ?? "low"}, to 10, ${high ?? "high"}`}>
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i}>{i + 1}</span>
        ))}
      </div>
      <div className="mt-[0.35rem] flex items-start justify-between gap-6 text-[2rem] leading-tight font-extrabold">
        <span className="text-sky">
          <span aria-hidden>← </span>
          {low}
        </span>
        <span className="text-sky text-right">
          {high}
          <span aria-hidden> →</span>
        </span>
      </div>
    </div>
  );
}

/** People standing on their number, in rows if there are more of them. */
function Standing({
  ids,
  at,
  part,
  tag,
  avg,
  height,
}: {
  ids: readonly PlayerId[];
  at: (id: PlayerId) => number;
  avg: number;
  part: (id: PlayerId) => { mood: Mood; tone?: "mint" | "coral"; delay: number };
  /** Over everybody on one number. */
  tag?: (here: readonly PlayerId[]) => ReactNode;
  /** Room above the line, in rem. */
  height: number;
}) {
  const cols = Array.from({ length: 10 }, (_, i) => ids.filter((id) => at(id) === i + 1));
  const tallest = Math.max(1, ...cols.map((c) => c.length));
  const flag = flagSide(avg, ids.map(at));
  // Nobody stands in front of the flag, so whoever is under it sets the size for everybody.
  const room = packCrowd(tallest, CELL + 1.6, height, 8);
  const pack = flag.under ? packCrowd(tallest, CELL + 1.6, height, Math.min(room.size, packCrowd(flag.under, CELL + 1.6, height - 3, 8).size)) : room;
  return (
    <div className="absolute inset-x-0 bottom-0 z-[1] flex items-end">
      {cols.map((col, i) => (
        <div key={i} style={{ width: `${CELL}rem` }}>
          <div className="relative z-[5] flex h-0 justify-center">{tag?.(col)}</div>
          <Huddle
            ids={col}
            pack={pack}
            part={(id) => {
              const p = part(id);
              // Names while everybody has a number of their own, and for whoever is being talked about.
              const named = tallest === 1 || p.tone;
              const free = i > 0 && i < 9 && !cols[i - 1].length && !cols[i + 1].length;
              return {
                mood: p.mood,
                className: "quick-land",
                style: after(p.delay),
                under: named && <Plate id={id} width={free ? CELL * 1.6 : CELL - 0.2} most={free ? 1.7 : 1.4} tone={p.tone} className="absolute! bottom-[0.1rem] w-max" style={{ minWidth: 0 }} />,
              };
            }}
          />
        </div>
      ))}
    </div>
  );
}

/** Which way the flag blows: over the shorter crowd. `under` is how many people are standing below it. */
function flagSide(avg: number, at: readonly number[]): { left: boolean; under: number } {
  const tallest = (from: number, to: number) => Math.max(0, ...at.filter((v) => v > from && v < to).map((v) => at.filter((x) => x === v).length));
  const right = tallest(avg - 0.45, avg + 1.45);
  const left = tallest(avg - 1.45, avg + 0.45);
  const goLeft = avg > 9 || (avg > 2 && left < right);
  return { left: goLeft, under: goLeft ? left : right };
}

function Flag({ avg, at, planted, height }: { avg: number; at: readonly number[]; planted?: boolean; height: number }) {
  const { left } = flagSide(avg, at);
  return (
    <span className="read-flag" data-new={!planted || undefined} data-way={left ? "left" : undefined} style={{ left: `${(avg - 0.5) * CELL}rem`, height: `${height}rem`, ...after(READ_TIMING.flag) }}>
      <span>
        <b className="tabular">{avg.toFixed(1)}</b>
      </span>
    </span>
  );
}

/** The one person who is nowhere near anybody else. */
function outlier(values: Record<PlayerId, number>): PlayerId | null {
  const ids = Object.keys(values);
  if (ids.length < 3) return null;
  const gap = (id: PlayerId) => Math.min(...ids.filter((x) => x !== id).map((x) => Math.abs(values[x] - values[id])));
  const far = ids.filter((id) => gap(id) >= 3);
  return far.length === 1 ? far[0] : null;
}

function scaleVerdict(values: Record<PlayerId, number>, odd: string | null): string {
  const all = Object.values(values);
  if (all.length === 0) return "Nobody said a word.";
  if (all.length === 1) return "One opinion. Not much of a room.";
  const low = Math.min(...all);
  const high = Math.max(...all);
  if (low === high) return `All of you said ${low}. Creepy.`;
  if (odd) return `${odd}, explain yourself.`;
  if (high - low <= 2) return "You agree. Almost worrying.";
  if (high - low >= 7) return `From ${low} to ${high}. That's a big couch.`;
  return "The room has landed.";
}

const HEADROOM = 15.4;

function ScaleTally({ beat, round }: { beat: BeatOf<"scaleTally">; round: ReadRoundView }) {
  const { who } = useTv();
  const known = useLater(READ_TIMING.verdict);
  const ids = Object.keys(beat.values);
  const odd = outlier(beat.values);
  // Along the line from left to right, and the odd one out is last.
  const order = [...ids].sort((a, b) => Number(a === odd) - Number(b === odd) || beat.values[a] - beat.values[b]);
  return (
    <>
      <Head round={round} shown={known} line={scaleVerdict(beat.values, odd && who(odd).name)} />
      <div className="quick-stage flex flex-1 flex-col justify-end">
        <Line low={round.low} high={round.high}>
          <div className="relative" style={{ height: `${HEADROOM}rem` }}>
            {ids.length > 0 && <Flag avg={beat.avg} at={Object.values(beat.values)} height={HEADROOM + 1.4} />}
            <Standing
              ids={ids}
              at={(id) => beat.values[id]}
              avg={beat.avg}
              height={HEADROOM - 0.6}
              part={(id) => ({ mood: !known ? "idle" : id === odd ? "shock" : odd ? "point" : "happy", tone: known && id === odd ? "coral" : undefined, delay: 0.15 + (order.indexOf(id) / Math.max(1, order.length)) * 0.9 })}
            />
          </div>
        </Line>
      </div>
    </>
  );
}

function scalePoints(off: number | undefined): number {
  if (off === undefined) return 0;
  return POINTS.scaleBands.find(([limit]) => off <= limit + 1e-9)?.[1] ?? 0;
}

function ScaleGuesses({ beat, round }: { beat: BeatOf<"scaleGuesses">; round: ReadRoundView }) {
  const { who } = useTv();
  const known = useLater(READ_TIMING.points);
  const ids = Object.keys(beat.guesses).sort((a, b) => beat.guesses[a] - beat.guesses[b]);
  const pts = (id: PlayerId) => scalePoints(beat.off[id]);
  const full = POINTS.scaleBands[0][1];
  const best = ids.filter((id) => pts(id) === full);
  const nearest = Math.min(99, ...ids.map((id) => beat.off[id] ?? 99));
  const close = ids.filter((id) => pts(id) > 0 && beat.off[id] === nearest);
  return (
    <>
      <Head round={round} line={known ? <WinnerLine key="won" best={best} close={close} total={ids.length} /> : "And what did you all guess?"}
        chars={winnerChars((best.length ? best : close).map((id) => who(id).name))} />
      <div className="quick-stage flex flex-1 flex-col justify-end">
        <Line low={round.low} high={round.high}>
          <div className="relative" style={{ height: `${HEADROOM}rem` }}>
            <Flag avg={beat.avg} at={Object.values(beat.guesses)} planted height={HEADROOM + 1.4} />
            <Standing
              ids={ids}
              at={(id) => beat.guesses[id]}
              avg={beat.avg}
              height={HEADROOM - 2.4}
              tag={(here) => {
                const all = [...new Set(here.map(pts).filter((p) => p > 0))].sort((a, b) => b - a);
                return known && all.length > 0 && <Points pts={all[0] * round.mult} or={all.slice(1).map((p) => p * round.mult)} size={all.length > 1 ? 1.4 : 1.7} />;
              }}
              part={(id) => ({
                mood: !known ? "idle" : pts(id) === full ? "win" : pts(id) > 0 ? "happy" : "sad",
                tone: known && best.length === 1 && best[0] === id ? "mint" : undefined,
                delay: 0.2 + (ids.indexOf(id) / Math.max(1, ids.length)) * 0.9,
              })}
            />
          </div>
        </Line>
      </div>
    </>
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
    <div key={view.seq} className="flex flex-1 flex-col">
      {beat.t === "readTally" && (round.sub === "who" ? <WhoTally beat={beat} round={round} /> : <PollTally beat={beat} round={round} />)}
      {beat.t === "readGuesses" && <Guesses beat={beat} round={round} />}
      {beat.t === "scaleTally" && <ScaleTally beat={beat} round={round} />}
      {beat.t === "scaleGuesses" && <ScaleGuesses beat={beat} round={round} />}
    </div>
  );
}
