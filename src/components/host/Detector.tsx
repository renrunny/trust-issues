"use client";

/**
 * The Lie Detector on the TV. One person in the chair, one thing said about
 * them. While the room calls it they have half the screen to themselves; for
 * the verdict the chair rolls to the middle, and everybody who made a call
 * comes and stands on the side of the dial they believed.
 */

import { useEffect, useState, type ReactNode } from "react";
import type { Beat, PlayerId, PublicPlayer, RoundView, Statement } from "@/game/types";
import { Character, type Mood } from "@/components/cast/Character";
import { chairTakes, HotSeat, type Needle } from "@/components/chair";
import { cx, fmt } from "@/components/ui";
import { after, Clock, PhoneCue, sizeFor, Stamp, useCountUp, useLater, useTv, vars } from "./bits";
import { BEAT_TIMING } from "../timing";
import { Scores } from "./Scores";
import { fill } from "./words";
import "./detector.css";

type View = Extract<RoundView, { kind: "detector" }>;
type Result = Extract<Beat, { t: "detectorResult" }>;

const T = BEAT_TIMING;
/** How long "Lights out" has the stage before the statement takes over. */
const LIGHTS_OUT = 1.9;

/** False until `seconds` after `on` became true. With reduced motion there is nothing to wait for. */
function useSince(on: boolean, seconds: number): boolean {
  const { calm } = useTv();
  const [passed, setPassed] = useState(false);
  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => setPassed(true), seconds * 1000);
    return () => clearTimeout(timer);
  }, [on, seconds]);
  return on && (calm || passed);
}

/** Where a statement came from, said lightly. */
function source(from: Statement["from"], name: string): string {
  return from === "tonight" ? "Seen tonight" : from === "secret" ? `${name}'s private life` : "A strange fact to sell";
}

/* ------------------------------------------------------------------ */
/* What is being said                                                  */
/* ------------------------------------------------------------------ */

/**
 * The part of a sentence that turned out to be wrong, and what belongs there.
 * Null if the two have too little in common to share a sentence.
 */
export function correction(said: string, really: string): { before: string; wrong: string; right: string; after: string } | null {
  const [a, b] = [said.split(" "), really.split(" ")];
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  if (head + tail < Math.min(a.length, b.length) * 0.25) return null;
  const words = (of: string[]) => of.slice(head, of.length - tail).join(" ");
  let before = a.slice(0, head).join(" ") + (head ? " " : "");
  let after = (tail ? " " : "") + a.slice(a.length - tail).join(" ");
  let [wrong, right] = [words(a), words(b)];
  // Quotation marks and full stops that both have are nobody's lie.
  const plain = /[\p{L}\p{N}]/u;
  while (wrong && right && wrong[0] === right[0] && !plain.test(wrong[0])) [before, wrong, right] = [before + wrong[0], wrong.slice(1), right.slice(1)];
  while (wrong && right && wrong.at(-1) === right.at(-1) && !plain.test(wrong.at(-1)!)) [after, wrong, right] = [wrong.at(-1)! + after, wrong.slice(0, -1), right.slice(0, -1)];
  return { before, wrong, right, after };
}

/** A sentence of more than this many characters needs all the space it can get. */
const WORDY = 100;
/** Longer than this, and the lie and the truth don't both fit above the chair. */
const ROOM = 150;

/** How a lie gets put right on screen, and how long the sentence is once it has been. */
function correct(result: Result): { fix: ReturnType<typeof correction>; swap: boolean; length: number } {
  const { text, truth, really } = result;
  if (truth || !really) return { fix: null, swap: false, length: text.length };
  const fix = correction(text, really) ?? { before: "", wrong: text, right: really, after: "" };
  const both = text.length + fix.right.length;
  // Room for one of the two at a time: the truth takes the place of the lie.
  const swap = both > ROOM;
  return { fix, swap, length: swap ? Math.max(text.length, really.length) : both };
}

/**
 * The statement once it's settled. If it was a lie, the words that were wrong
 * are struck out as the stamp lands and leave a blank, and what was really the
 * case fills it in before anybody gets to look at the points.
 */
function Settled({ result, landed, told }: { result: Result; landed: boolean; told: boolean }) {
  const { fix, swap, length } = correct(result);
  // The size goes by the words that are up. Anything else would tell on the verdict.
  if (!landed || !fix) return <Words length={result.text.length}>{result.text}</Words>;
  return (
    <Words length={length}>
      {fix.before}
      {fix.wrong && !(swap && told) && <s className="det-wrong">{fix.wrong}</s>}
      {!swap && fix.wrong && fix.right && " "}
      {fix.right && (!swap || told) && (
        <span className="det-right">
          <span className="animate-fade" style={after(swap ? 0 : T.verdictTruth - T.verdict)}>
            {fix.right}
          </span>
        </span>
      )}
      {fix.after}
    </Words>
  );
}

function Words({ length, children }: { length: number; children: ReactNode }) {
  return (
    <p className="font-display text-center font-extrabold text-balance" style={{ fontSize: sizeFor(length, [[42, 3.4], [60, 3], [85, 2.5]], 2.1) }}>
      {children}
    </p>
  );
}

/* ------------------------------------------------------------------ */
/* Who believed what                                                   */
/* ------------------------------------------------------------------ */

/** How a crowd stands on a side of the stage 24.4rem wide: in one row or two, each with a place of their own, and lower under a lot of words. Sizes in rem. */
function lineUp(n: number, wordy: boolean): { across: number; slot: number; size: number; name: number; height: number } {
  const rows = n > 4 ? 2 : 1;
  const across = Math.ceil(n / rows);
  const slot = Math.min(11, 24.4 / across);
  const size = Math.min(rows > 1 ? 3.6 : wordy ? 6 : 7.2, (slot - 0.3) / 1.24);
  const name = across > 3 ? 1.25 : across > 2 ? 1.35 : 1.6;
  return { across, slot, size, name, height: rows * (size * 1.27 + name * 1.25) };
}

function Side({
  call,
  result,
  ids,
  head,
  each,
}: {
  call: boolean;
  result: Result;
  ids: PlayerId[];
  head: string;
  /** What everyone who is wrong puts in the chair's pocket. */
  each: number;
}) {
  const { who } = useTv();
  const paid = useLater(T.verdictPay - T.verdictSides);
  const right = call === result.truth;
  const side = call ? "true" : "lie";
  if (!ids.length) {
    if (!head) return null;
    return (
      <p className="det-side det-nobody font-display animate-fade text-balance" data-side={side} style={{ fontSize: fill(head, 18.6, 5.8, 2.6, 1.6, 1.08), ...after(0.4) }}>
        {head}
      </p>
    );
  }
  const { across, slot, size, name } = lineUp(ids.length, correct(result).length > WORDY);
  return (
    <section className="det-side" data-side={side} aria-label={call ? "Said it was true" : "Said it was a lie"}>
      <p className="animate-fade text-center leading-none" style={after(right ? 0.6 : 0.15)}>
        {!right && <span className="text-mute mb-2 block text-[1.6rem] font-bold">Said {call ? "TRUE" : "LIE"}</span>}
        <span className={cx("font-display tabular block text-[2.6rem] font-extrabold", right ? "text-mint" : "text-coral")}>{head}</span>
      </p>
      <ul className="flex flex-wrap items-end justify-center" style={{ width: `${across * slot + 0.1}rem` }}>
        {ids.map((id, i) => {
          const p = who(id);
          return (
            <li key={id} className="det-arrive relative flex flex-col items-center" style={{ width: `${slot}rem`, ...after(i * 0.07) }}>
              <Character index={p.avatar} mood={!paid ? "think" : right ? "win" : "shock"} flip={call} style={{ fontSize: `${size}rem` }} />
              <span className="max-w-full truncate px-[0.08em] leading-tight font-bold" style={{ fontSize: `${Math.max(1.15, Math.min(name, (slot - 0.3) / (0.62 * p.name.length)))}rem` }}>
                {p.name}
              </span>
              {!right && each > 0 && (
                <span className="det-token" aria-hidden style={{ ...after(T.verdictPay - T.verdictSides + i * 0.07), ...vars({ "--home": call ? "-26rem" : "26rem" }) }}>
                  {fmt(each)}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** What it says over a side: what it was worth, what became of them, or, where nobody stands, the story of the round. */
export function headline(result: Omit<Result, "t">, call: boolean, ids: readonly PlayerId[], sitter: string): string {
  const { truth, swore, right, wrong, worth } = result;
  const honest = swore === truth;
  // Somebody honest who swore that it's a lie is believed by those who doubt what it says. So this is about them, and never about "it".
  const them = /[.!?]$/.test(sitter) ? sitter : `${sitter}.`;
  if (ids.length) return call === truth ? `+${fmt(worth)}${ids.length > 1 ? " each" : ""}` : swore === null ? "Wrong" : honest ? "Too suspicious" : "Fooled";
  if (!right.length && !wrong.length) return call === truth ? "Nobody said a word." : "";
  if (call === truth) return swore === null ? "Nobody got it." : honest ? `Nobody believed ${them}` : "Nobody saw through it.";
  return swore === null ? "No oath, no victims." : honest ? `Nobody doubted ${them}` : "Nobody bought it.";
}

/* ------------------------------------------------------------------ */
/* One statement, from the first word to the last reaction             */
/* ------------------------------------------------------------------ */

function sitterMood(o: { swore?: boolean | null; fresh: boolean; sworn: boolean; result: Result | null; landed: boolean; paid: boolean }): Mood {
  if (!o.result) return o.swore === undefined ? (o.fresh ? "shock" : "think") : o.sworn ? "deadpan" : "wave";
  if (!o.landed) return "deadpan";
  const { right, wrong, swore } = o.result;
  if (!o.paid || right.length + wrong.length === 0) return "shock";
  if (swore === null) return "sad";
  return wrong.length === 0 ? "sad" : right.length === 0 ? "win" : "sly";
}

function StatementScene({ round, result }: { round: View; result: Result | null }) {
  const { view, who } = useTv();
  const p = who(round.who);
  const gone = !view.players.some((x) => x.id === round.who);
  const settling = result !== null;
  const landed = useSince(settling, T.verdict);
  const sides = useSince(settling, T.verdictSides);
  const paid = useSince(settling, T.verdictPay);
  const told = useSince(settling, T.verdictTruth);
  const fresh = !useLater(1.8);
  // The hand stays up for as long as it takes to say the words.
  const sworn = useSince(round.swore !== undefined, 1.8);

  // The scores go out just as the first statement nobody will see the outcome of comes up.
  const firstDark = round.dark && !round.beats.some((b) => b.t === "detectorResult" && !b.totals);
  // Whoever reloads the page once the calls are coming in has missed it.
  const [lit, setLit] = useState(round.done.length > 0);
  const announcing = firstDark && !lit && !settling;
  useEffect(() => {
    // Somebody who asked for less movement still wants to know why the scores are gone.
    if (!announcing) return;
    const timer = setTimeout(() => setLit(true), LIGHTS_OUT * 1000);
    return () => clearTimeout(timer);
  }, [announcing]);

  const callers = result ? result.right.length + result.wrong.length : 0;
  const bill = result === null || result.swore === null ? 0 : (result.took ?? chairTakes(round, result.wrong.length));
  const each = bill && Math.round(bill / result!.wrong.length);
  const needle: Needle = !result ? "doubt" : !landed ? "sweep" : result.truth ? "truth" : "lie";
  const lift = !paid || !callers ? 0 : bill > 0 && !result!.right.length ? 1 : result!.wrong.length === 0 ? -1 : 0;
  const [liars, believers] = result ? (result.truth ? [result.wrong, result.right] : [result.right, result.wrong]) : [[], []];
  const length = landed ? correct(result!).length : round.text.length;
  const wordy = length > WORDY;
  // The verdict ends up standing on the heads of whoever saw it coming, or on what is said where nobody did.
  const crowd = lineUp(Math.max(1, result?.right.length ?? 0), wordy);
  const small = landed && (wordy || crowd.across > 3);
  const park = result?.right.length ? crowd.height + (small ? 6.5 : 7.2) : wordy ? 14.8 : 15.8;

  return (
    <div className="det-stage" data-settling={settling || undefined} data-dark={round.dark || undefined} data-out={announcing || undefined}>
      <span className="det-cone" data-verdict={landed ? (result!.truth ? "truth" : "lie") : undefined} aria-hidden />

      {!settling && (
        <>
          <div className="det-words">
            {announcing ? (
              <div role="status">
                <h1 className="font-display animate-stamp text-[6.4rem] font-extrabold" style={vars({ "--stamp-tilt": "0deg" })}>
                  Lights out.
                </h1>
                <p className="animate-rise mt-4 text-[2.2rem] leading-snug font-bold text-balance" style={after(0.4)}>
                  Nobody sees the scores until the end.
                </p>
              </div>
            ) : (
              <>
                <p className="tv-eyebrow animate-fade truncate" style={{ fontSize: "1.6rem" }}>
                  Statement {round.no} of {round.of} <span className="text-mute">· {source(round.from, p.name)}</span>
                </p>
                <h1
                  className="font-display animate-drop mt-2 font-extrabold text-balance"
                  data-testid="detector-statement"
                  style={{ fontSize: sizeFor(round.text.length, [[34, 4.6], [52, 4], [80, 3.4], [WORDY, 2.9]], 2.3) }}
                >
                  {round.text}
                </h1>
                <div className="mt-6" role="status">
                  {round.swore === undefined ? (
                    p.connected && (
                      <p key="erm" className="tv-bubble det-oath animate-pop" data-tail="right" data-long={wordy || undefined} style={after(2)} aria-hidden>
                        Erm…
                      </p>
                    )
                  ) : (
                    <p key="oath" className="tv-bubble det-oath animate-pop" data-tail="right" data-long={wordy || undefined}>
                      <span className="sr-only">{p.name}: </span>I swear it&apos;s {round.swore ? "" : "a "}
                      <strong data-says={round.swore ? "true" : "lie"}>{round.swore ? "TRUE" : "LIE"}</strong>
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
          {!announcing && (
            <div className="det-foot animate-fade">
              <div className="flex items-center gap-5">
                <PhoneCue size={2}>True, or a lie?</PhoneCue>
                <p className="font-display text-gold tabular flex items-baseline gap-3 text-[3.2rem] leading-none font-extrabold">
                  +{fmt(round.worth)}
                  {round.double && <span className="animate-pop text-[1.8rem]" style={after(0.8)}>Double!</span>}
                </p>
              </div>
              <p className="text-mute text-[1.6rem] leading-snug font-bold">Call it wrong, and {p.name} gets paid.</p>
            </div>
          )}
          <div className="det-clock">
            <Clock size={7} />
          </div>
        </>
      )}

      {result && (
        <div className="det-verdict animate-fade" data-crowd={small || undefined} data-long={wordy || undefined} role="status">
          <p className="tv-eyebrow text-center" style={{ fontSize: "1.6rem" }}>
            {result.swore === null ? (
              <>
                {p.name} {gone ? "has left the building" : "swore to nothing"}
              </>
            ) : (
              <>
                {p.name} swore it&apos;s {result.swore ? "TRUE" : "a LIE"}
              </>
            )}
          </p>
          <Settled result={result} landed={landed} told={told} />
          {landed && <span className="sr-only">{result.truth ? "It was true." : "It was a lie."}</span>}
        </div>
      )}

      <div className="det-chair" style={vars({ "--chair-sweep": `${T.verdict}s` })}>
        <HotSeat
          sitter={gone ? undefined : p.avatar}
          mood={p.connected || settling ? sitterMood({ swore: round.swore, fresh, sworn, result, landed, paid }) : "asleep"}
          needle={needle}
          lift={lift as -1 | 0 | 1}
          squirm={!settling && round.swore === undefined && p.connected}
          wired={!settling}
          plate={<span className={cx("text-[2.1rem]", paid && bill > 0 && "det-paid")}>{p.name}</span>}
        />
        {paid && bill > 0 && (
          <span className="det-bill">
            <span className="font-display animate-pop tabular" style={after(0.55)}>
              +{fmt(bill)}
            </span>
          </span>
        )}
      </div>

      {landed && (
        // It slams down in the middle, then goes and stands over whoever saw it coming.
        <span className="det-stamp" data-side={result!.truth ? "true" : "lie"} data-parked={sides || undefined} style={sides ? { bottom: `${park}rem` } : undefined}>
          <Stamp tone={result!.truth ? "mint" : "coral"} size={small ? 3.5 : 4.4} tilt="-4deg" className="det-ink">
            {result!.truth ? "True" : "Lie"}
          </Stamp>
        </span>
      )}

      {sides && result && (
        <>
          <Side call={false} result={result} ids={liars} head={headline(result, false, liars, p.name)} each={each} />
          <Side call result={result} ids={believers} head={headline(result, true, believers, p.name)} each={each} />
        </>
      )}
    </div>
  );
}

export function DetectorRound({ round }: { round: View }) {
  const { view } = useTv();
  const beat = round.step === "reveal" ? round.beats.at(-1) : undefined;
  if (beat?.t === "scores") return <Scores key={view.seq} deltas={beat.deltas} />;
  return <StatementScene key={round.no} round={round} result={beat?.t === "detectorResult" ? beat : null} />;
}

/* ------------------------------------------------------------------ */
/* The scores along the bottom                                         */
/* ------------------------------------------------------------------ */

/**
 * A player's score in the strip under the stage. Everywhere but here it is
 * simply their score. During The Lie Detector points land statement by
 * statement, though never before the needle does, and towards the end the
 * lights go out and nobody gets to see them at all.
 */
export function RunningScore({ p }: { p: PublicPlayer }) {
  const { view, calm } = useTv();
  const r = view.stage === "play" && view.round?.kind === "detector" ? view.round : null;
  const beat = r?.step === "reveal" ? r.beats.at(-1) : undefined;
  const settled = (r?.beats ?? []).filter((b): b is Result => b.t === "detectorResult" && !!b.totals);
  const now = r ? (r.totals[p.id] ?? p.score) : p.score;
  const moving = beat?.t === "detectorResult" && !!beat.totals;
  const before = moving ? (settled.at(-2)?.totals?.[p.id] ?? p.score) : now;
  const shown = useCountUp(before, now, { calm, delay: (T.verdictPay + 0.4) * 1000, duration: 700 });
  if (!r || beat?.t === "scores") return <>{fmt(p.score)}</>;
  if (!r.dark) return <>{fmt(shown)}</>;
  return (
    <span className="det-off">
      <span className="det-off-was" aria-hidden>
        {fmt(now)}
      </span>
      <span className="det-off-now">
        <span aria-hidden>???</span>
        <span className="sr-only">hidden</span>
      </span>
    </span>
  );
}
