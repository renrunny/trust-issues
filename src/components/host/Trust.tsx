"use client";

/**
 * Trust Fall. The bets are people leaning backwards towards the arms of
 * whoever they picked. The answer decides who gets caught.
 */

import type { ReactNode } from "react";
import { POINTS } from "@/game/constants";
import type { Beat, PlayerId, RoundView, TrustView } from "@/game/types";
import { Character, type Mood } from "@/components/cast/Character";
import { catching, falling } from "@/components/quick-art";
import { cx, fmt } from "@/components/ui";
import { after, Letter, Mini, PhoneCue, sizeFor, TimedHead, useLater, useTv, vars } from "./bits";
import { BEAT_TIMING } from "./hooks";
import { Lineup, numberWord, packRows } from "./quick";
import { Scores } from "./Scores";

type TrustRoundView = RoundView & TrustView;
type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;

/** Seconds into the reveal. The answer itself is BEAT_TIMING.trustAnswer. */
export const TRUST_TIMING = {
  /** Everybody lets go. */
  fall: BEAT_TIMING.trustFall,
  /** From one pair of arms to the next. */
  pace: 0.5,
} as const;

/** One pair of arms, and whoever is falling into it. Nobody falls into the arms of somebody who only trusts themselves. */
interface Group {
  id: PlayerId;
  backers: PlayerId[];
  left: PlayerId[];
  right: PlayerId[];
  /** Room to the left of the feet of whoever is catching, and altogether, in figures. */
  before: number;
  width: number;
}

/** How far the first one stands from the arms, and the next one from the first, in figures. */
const REACH = 1.1;
const NEXT = 0.7;

function side(k: number): number {
  return k > 0 ? REACH + (k - 1) * NEXT + 0.46 : 0.62;
}

function groupsOf(round: TrustRoundView): Group[] {
  const trusts = round.trusts ?? {};
  const backers = new Map<PlayerId, PlayerId[]>();
  for (const p of round.participants) {
    const target = trusts[p] ?? p;
    if (target !== p) backers.set(target, [...(backers.get(target) ?? []), p]);
  }
  const groups = [...backers.entries()].sort((a, b) => b[1].length - a[1].length);
  const alone = round.participants.filter((p) => !backers.has(p) && (trusts[p] ?? p) === p);
  return [...groups, ...alone.map((id): [PlayerId, PlayerId[]] => [id, []])].map(([id, list]) => {
    const left = list.filter((_, i) => i % 2 === 0);
    const right = list.filter((_, i) => i % 2 === 1);
    if (!list.length) {
      // On their own they need no arms, only room for their name. In a crowd there isn't any.
      const half = round.participants.length > 6 ? side(0) : 0.86;
      return { id, backers: list, left, right, before: half, width: half * 2 };
    }
    return { id, backers: list, left, right, before: side(left.length), width: side(left.length) + side(right.length) };
  });
}

/* ------------------------------------------------------------------ */
/* The falling                                                         */
/* ------------------------------------------------------------------ */

type Fate = "lean" | "caught" | "dropped";

function Figure({ id, mood, x, dress, still, fate = null, way = 1, order = 0, at = 0 }: {
  id: PlayerId;
  mood: Mood;
  /** Where the feet are, in figures from the feet of whoever is catching. */
  x: number;
  dress?: typeof catching;
  still?: boolean;
  fate?: Fate | null;
  way?: 1 | -1;
  order?: number;
  at?: number;
}) {
  const { who } = useTv();
  const p = who(id);
  return (
    <span className="trust-figure" style={{ left: `${x - 0.62}em`, zIndex: fate ? 3 - order : 2 }}>
      <span className="trust-body" data-fate={fate ?? undefined} style={{ ...vars({ "--way": way, "--k": order }), ...after(at) }}>
        <Character index={p.avatar} mood={p.connected || mood !== "idle" ? mood : "asleep"} costume={dress} still={still} flip={way < 0} />
      </span>
      <span className="sr-only">{p.name}</span>
    </span>
  );
}

/** A caption in two halves, so that it can break in the middle when the arms are close together. */
type Caption = [string, string];

function captions(g: Group, round: TrustRoundView, name: (id: PlayerId) => string, beat?: BeatOf<"trustAnswer">): { before: Caption; after: Caption } {
  const me = name(g.id);
  // In a crowd the picture says who is falling, and the plate only says into whose arms.
  if (round.participants.length > 6) return { before: [me, ""], after: [me, ""] };
  const right = !!beat && beat.answers[g.id] === beat.correct;
  const silent = !!beat && (beat.answers[g.id] ?? null) === null;
  if (g.backers.length === 0)
    return {
      before: [me, round.twist === "noself" ? "didn't pick" : "trusts no one"],
      after: [me, right ? "knew it" : silent ? "never answered" : "didn't know"],
    };
  const all = g.backers.map(name);
  const listed = all.length < 3 ? all.join(" and ") : `${numberWord(all.length)} people`;
  return {
    before: [listed, `${all.length === 1 ? "trusts" : "trust"} ${me}`],
    after: [`${me} ${right ? "caught" : "dropped"}`, all.length < 3 ? listed : listed.toLowerCase()],
  };
}

/** One group. Without a beat they are still leaning; with one, `at` is when they let go. */
function Fall({ g, round, beat, at = 0, split, type }: { g: Group; round: TrustRoundView; beat?: BeatOf<"trustAnswer">; at?: number; /** Captions on two lines. */ split: boolean; type: number }) {
  const { who } = useTv();
  const over = useLater(beat ? at + 0.5 : 0);
  const known = !!beat && over;
  const right = !!beat && beat.answers[g.id] === beat.correct;
  const fate: Fate = !beat ? "lean" : right ? "caught" : "dropped";
  const alone = g.backers.length === 0;
  // Backing yourself pays the same as being caught. In "No Egos" these are the ones who never picked anybody.
  const paid = known && right && !(alone && round.twist === "noself");
  const lean = (id: PlayerId, k: number, way: 1 | -1) => (
    <Figure key={id} id={id} mood={!known || right ? "win" : "shock"} dress={falling} still x={g.before - way * (REACH + k * NEXT)} fate={fate} way={way} order={k} at={at + k * 0.09} />
  );
  const words = captions(g, round, (id) => who(id).name, beat);
  const [first, second] = known ? words.after : words.before;
  return (
    <li className="trust-group" style={{ width: `${g.width}em` }}>
      <span className="trust-floor">
        {g.left.map((id, k) => lean(id, k, 1))}
        {g.right.map((id, k) => lean(id, k, -1))}
        <Figure
          id={g.id}
          x={g.before}
          dress={alone ? falling : right || !known ? catching : undefined}
          mood={!known ? (alone ? "sly" : "idle") : right ? "win" : "shock"}
        />
        {paid && (
          <span className="trust-paid" style={alone ? { left: `${g.before}em`, bottom: "1.16em" } : { left: `${g.before - REACH * 0.95}em` }}>
            <span className="quick-points tv-mint animate-pop" style={{ bottom: 0, fontSize: `${Math.min(1.9, type + 0.3)}rem` }}>
              +{fmt(POINTS.trustPaid * round.mult)}
            </span>
          </span>
        )}
      </span>
      <span className="trust-caption">
        <span key={known ? "after" : "before"} className={cx("tv-placard quick-plate", known && "animate-pop")} data-tone={known ? (right ? "mint" : "coral") : undefined} style={{ fontSize: `${type}rem` }}>
          <span className={cx("truncate", split && "block")}>{first}</span>
          {second && <span className={cx("truncate", split && "block")}> {second}</span>}
        </span>
      </span>
    </li>
  );
}

/** Everybody who bet on somebody, in the air. */
function Web({ round, height, most, beat }: { round: TrustRoundView; height: number; most: number; beat?: BeatOf<"trustAnswer"> }) {
  const { who } = useTv();
  const groups = groupsOf(round);
  const texts = groups.map((g) => captions(g, round, (id) => who(id).name, beat));
  /** The type at which every caption fits its group, on one line or on two. */
  const fits = (size: number, split: boolean) =>
    Math.min(
      1.9,
      ...groups.map((g, i) => {
        const longest = Math.max(...[texts[i].before, texts[i].after].map(([a, b]) => (split ? Math.max(a.length, b.length) : `${a} ${b}`.trim().length)));
        return (g.width * size - 1.3) / (longest * 0.61);
      }),
    );
  const one = packRows(groups, height, 2.2, most);
  const split = round.participants.length <= 6 && fits(one.size, false) < 1.4;
  const { rows, size } = split ? packRows(groups, height, 3.6, most) : one;
  const type = Math.max(1.25, Math.min(split ? 1.45 : 1.9, fits(size, split)));
  return (
    <div className="quick-stage flex flex-col justify-end gap-[0.3rem]" style={{ height: `${height}rem` }}>
      {rows.map((row, r) => (
        <ul key={r} className="trust-row" style={{ fontSize: `${size}rem` }} aria-label="Who is counting on whom">
          {row.map((g) => (
            <Fall key={g.id} g={g} round={round} beat={beat} at={TRUST_TIMING.fall + groups.indexOf(g) * pace(groups.length)} split={split} type={type} />
          ))}
        </ul>
      ))}
    </div>
  );
}

function pace(groups: number): number {
  return Math.min(TRUST_TIMING.pace, 2 / groups);
}

/* ------------------------------------------------------------------ */
/* Steps                                                               */
/* ------------------------------------------------------------------ */

function BetStep({ round }: { round: TrustRoundView }) {
  const done = new Set(round.done);
  const n = round.category.length;
  return (
    <div className="flex flex-1 flex-col">
      <TimedHead>
        <p className="tv-eyebrow" style={{ fontSize: "1.8rem" }}>
          The next question is about
        </p>
        <h1 className="font-display text-gold animate-pop leading-none font-extrabold whitespace-nowrap" style={{ fontSize: sizeFor(n, [[8, 9.5], [12, 8.4], [16, 7]], 6), transformOrigin: "0 50%" }}>
          {round.category}
        </h1>
      </TimedHead>
      <div className="mt-4 flex items-center gap-6">
        <p className="font-display text-[3.2rem] leading-none font-extrabold whitespace-nowrap">Whose brain do you trust?</p>
        <PhoneCue size={1.8}>{round.twist === "noself" ? "No Egos: not your own." : "Your own counts too."}</PhoneCue>
      </div>
      <div className="quick-stage flex flex-1 flex-col justify-end">
        <Lineup
          ids={round.participants}
          most={n <= 12 ? 9.2 : 10.6}
          label="The brains on offer"
          part={(id, i) => ({ mood: done.has(id) ? "sly" : "think", className: "animate-pop stagger", style: vars({ "--i": i }) })}
        />
      </div>
    </div>
  );
}

function Question({ round, small }: { round: TrustRoundView; small?: boolean }) {
  const q = round.question ?? "";
  return (
    <h1 className={cx("font-display font-extrabold text-pretty", small && "text-mute")} style={{ fontSize: small ? sizeFor(q.length, [[70, 2.3]], 2) : sizeFor(q.length, [[38, 3.2], [60, 2.8], [85, 2.7]], 2.5), lineHeight: 1.12 }}>
      {q}
    </h1>
  );
}

function Options({ round, beat, low }: { round: TrustRoundView; beat?: BeatOf<"trustAnswer">; low?: boolean }) {
  const landed = useLater(beat ? BEAT_TIMING.trustAnswer : 0);
  const options = round.options ?? [];
  const longest = Math.max(0, ...options.map((o) => o.length));
  return (
    <ol className="grid grid-cols-2 gap-x-3 gap-y-2" style={{ fontSize: low ? sizeFor(longest, [[24, 1.9]], 1.65) : sizeFor(longest, [[18, 2.3], [28, 2]], 1.8) }}>
      {options.map((text, i) => {
        const correct = beat?.correct === i;
        const chose = beat ? Object.keys(beat.answers).filter((id) => beat.answers[id] === i) : [];
        return (
          <li
            key={i}
            className={cx("tv-tile", !beat && "animate-pop stagger", correct && "tv-turn-mint")}
            style={{ height: low ? "3.2rem" : "3.9rem", ...(beat ? after(BEAT_TIMING.trustAnswer) : vars({ "--i": i })) }}
          >
            {/* Wrong answers step back, but the faces on them stay bright. */}
            <span className={cx("flex min-w-0 flex-1 items-center gap-[0.6em]", beat && !correct && "tv-step-back")} style={beat ? after(BEAT_TIMING.trustAnswer) : undefined}>
              <Letter i={i} />
              <span className="min-w-0 flex-1 truncate">{text}</span>
            </span>
            {chose.length > 0 && (
              <span className="flex shrink-0 items-center">
                {chose.map((id, k) => (
                  <Mini key={id} id={id} size={1.3} mood={!landed ? "think" : correct ? "win" : "sad"} style={{ marginLeft: k && chose.length > 4 ? "-0.9rem" : "0.2rem" }} />
                ))}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function AnswerStep({ round }: { round: TrustRoundView }) {
  const crowd = round.participants.length > 6;
  return (
    <div className="flex flex-1 flex-col">
      <TimedHead clock={6}>
        <p className="tv-eyebrow">{round.category}. Answer on your phone, no conferring.</p>
        <Question round={round} />
      </TimedHead>
      <div className="mt-3">
        <Options round={round} low={crowd} />
      </div>
      <div className="mt-auto">
        <Web round={round} height={crowd ? 15.4 : 13.4} most={9} />
      </div>
    </div>
  );
}

/** The one thing everybody will be talking about. */
function Headline({ round, beat }: { round: TrustRoundView; beat: BeatOf<"trustAnswer"> }): ReactNode {
  const { who } = useTv();
  const groups = groupsOf(round);
  const bets = groups.filter((g) => g.backers.length > 0);
  const right = (id: PlayerId) => beat.answers[id] === beat.correct;
  const knew = round.participants.filter(right).length;
  if (bets.length === 0 && round.twist === "noself") return "Nobody trusted anybody. Noted.";
  if (bets.length === 0) return knew === 0 ? "You all trusted yourselves. Oops." : knew === round.participants.length ? "You all trusted yourselves. Fair." : "You all trusted only yourselves.";
  const dropped = bets.filter((g) => !right(g.id));
  if (dropped.length === 0) return bets.length === 1 ? "Caught. Trust is alive." : "Nobody hit the floor. Beautiful.";
  const worst = dropped[0];
  const down = dropped.reduce((sum, g) => sum + g.backers.length, 0);
  const name = who(worst.id).name;
  if (dropped.length === 1 || worst.backers.length > (dropped[1]?.backers.length ?? 0)) {
    const silent = beat.answers[worst.id] === null || beat.answers[worst.id] === undefined;
    if (silent) return `${name} never even answered.`;
    return worst.backers.length === 1 ? `${name} had one job.` : `${name} let ${numberWord(worst.backers.length).toLowerCase()} people down.`;
  }
  return knew === 0 && bets.length === groups.length ? "Nobody knew. Everybody fell." : `${numberWord(down)} people hit the floor.`;
}

function AnswerBeat({ round, beat }: { round: TrustRoundView; beat: BeatOf<"trustAnswer"> }) {
  const groups = groupsOf(round).length;
  const falling = useLater(TRUST_TIMING.fall - 0.15);
  const over = useLater(TRUST_TIMING.fall + (groups - 1) * pace(groups) + 0.9);
  const answer = round.options?.[beat.correct] ?? "";
  return (
    <div className="flex flex-1 flex-col">
      <div className="h-[12.4rem]">
        {!falling ? (
          <>
            <Question round={round} small />
            <div className="mt-2">
              <Options round={round} beat={beat} low />
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-5">
              <p className="trust-answer font-display animate-pop" style={{ fontSize: sizeFor(answer.length, [[14, 3], [24, 2.4]], 2) }}>
                <span aria-hidden>✓ </span>
                {answer}
              </p>
              {beat.note && (
                <p className="text-paper/85 animate-fade min-w-0 flex-1 leading-snug font-bold text-pretty" style={{ fontSize: beat.note.length > 90 ? "1.5rem" : "1.7rem" }}>
                  {beat.note}
                </p>
              )}
            </div>
            <p className="font-display mt-3 h-[4rem] text-[3.4rem] leading-none font-extrabold whitespace-nowrap" role="status">
              {over && (
                <span className="animate-pop block truncate py-[0.1em]" style={{ transformOrigin: "0 50%" }}>
                  <Headline round={round} beat={beat} />
                </span>
              )}
            </p>
          </>
        )}
      </div>
      <div className="mt-auto">
        <Web round={round} height={18.4} most={11} beat={beat} />
      </div>
    </div>
  );
}

export function TrustRound({ round }: { round: TrustRoundView }) {
  const { view } = useTv();
  if (round.step === "trust") return <BetStep round={round} />;
  if (round.step === "answer") return <AnswerStep round={round} />;
  const beat = round.beats.at(-1);
  if (!beat) return null;
  if (beat.t === "scores") return <Scores key={view.seq} deltas={beat.deltas} />;
  if (beat.t === "trustAnswer") return <AnswerBeat key={view.seq} round={round} beat={beat} />;
  return null;
}
