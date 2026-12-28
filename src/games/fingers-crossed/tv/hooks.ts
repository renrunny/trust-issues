"use client";

/** What the TV is showing right now, and the sounds that go with it. */

import { useEffect, useRef } from "react";
import { isInputStep, STAGGER } from "../pacing";
import { play, type Cue } from "../sounds";
import type { Beat, ClientView } from "../types";

/* ------------------------------------------------------------------ */
/* What the room is doing                                              */
/* ------------------------------------------------------------------ */

/** The beat being presented right now, if the room is in a beat-driven moment. */
export function currentBeat(view: ClientView): Beat | null {
  if (view.stage === "opening" || view.stage === "finale") return view.beats.at(-1) ?? null;
  if (view.stage === "play" && view.round?.step === "reveal") return view.round.beats.at(-1) ?? null;
  return null;
}

/** Players who have finished the step the room is waiting on. */
export function finishedIds(view: ClientView): string[] {
  if (view.stage === "intro") return view.intro?.ready ?? [];
  if (view.stage === "play" && view.round && view.round.step !== "reveal") return view.round.done;
  return [];
}

/* ------------------------------------------------------------------ */
/* Sound                                                               */
/* ------------------------------------------------------------------ */

/**
 * When each staged reveal lands, in seconds after the beat appears. The
 * scenes use the same numbers for their animation delays, so picture and
 * sound stay together. Things that land one after another are spaced by
 * STAGGER (see pacing.ts).
 */
export const BEAT_TIMING = {
  /** The first price tag flips. */
  tagFirst: 0.9,
  /** The first pair of hands comes out. */
  handFirst: 1,
  /** KEPT or BROKEN, after the hand it belongs to. */
  handStamp: 0.55,
  /** The first vote is turned over. */
  voteFirst: 1,
  unmask: 2,
  /** Straight or dive. */
  verdict: 1.9,
  drumRoll: 1.05,
} as const;

/** When the last of `n` staggered things has landed. */
export const landed = (first: number, each: number, n: number) => first + each * Math.max(0, n - 1);

interface Snapshot {
  seq: number;
  stage: ClientView["stage"];
  input: boolean;
  finished: number;
  /** Changes whenever the TV reports on the buttons. */
  report: number;
  count: number;
}

function snapshot(view: ClientView): Snapshot {
  const r = view.round;
  return {
    seq: view.seq,
    stage: view.stage,
    input: isInputStep(view),
    finished: finishedIds(view).length,
    report: r?.kind === "button" ? (r.report?.no ?? 0) : 0,
    count: r?.kind === "dive" ? r.count : 0,
  };
}

/** [cue, seconds after the beat appears] for the moment now on screen. */
function cuesFor(view: ClientView): Array<[Cue, number]> {
  if (view.stage === "intro") return [["round", 0]];
  const beat = currentBeat(view);
  if (!beat) return view.round?.kind === "speed" ? [["bell", 0]] : [];
  const T = BEAT_TIMING;
  switch (beat.t) {
    case "tags":
      return [
        ...beat.tags.map((_, i): [Cue, number] => ["tag", T.tagFirst + i * STAGGER.tag]),
        [beat.performer ? "award" : "crickets", landed(T.tagFirst, STAGGER.tag, beat.tags.length) + 0.7],
      ];
    case "nextUp":
      return [["lie", 0.2]];
    case "paid":
      return [[beat.done ? "cash" : "ouch", 0.3]];
    case "bang":
      return [["boom", 0]];
    case "hands":
      return beat.rows.flatMap((row, i): Array<[Cue, number]> => {
        const at = T.handFirst + i * STAGGER.hand;
        return [
          ["toss", at],
          ...(row.hand === "crossed" ? [["lie", at + T.handStamp] as [Cue, number]] : row.kept ? [["safe", at + T.handStamp] as [Cue, number]] : []),
        ];
      });
    case "unmask":
      return [
        ["drum", 0],
        ["truth", T.unmask],
      ];
    case "verdict":
      return [
        [beat.made ? "truth" : "ouch", 0],
        ["drum", 0.5],
        [beat.choice === "dive" ? "lie" : "truth", T.verdict],
      ];
    case "count":
      return [
        ...beat.votes.map((v, i): [Cue, number] => [v.yes ? "safe" : v.swore ? "lie" : "toss", T.voteFirst + i * STAGGER.vote]),
        [beat.passed ? "award" : "ouch", landed(T.voteFirst, STAGGER.vote, beat.votes.length) + 0.9],
      ];
    case "payout":
      return [["cash", 0.2]];
    case "ashes":
      return [["burn", 0]];
    case "scores":
      return beat.grudges.length
        ? [
            ["score", 0],
            ["ouch", 2.2],
          ]
        : [["score", 0]];
    case "palm":
      return [["reveal", 0]];
    case "winner":
      return [
        ["drum", 0],
        ["winner", T.drumRoll],
      ];
    default:
      return [["reveal", 0]];
  }
}

/**
 * Plays the show's sound cues. Each cue fires once, when the show moves on
 * (or, inside a step, when somebody locks in). Every cue has a visual twin on
 * screen, so nothing depends on hearing it. The hub ticks the last seconds.
 */
export function useShowSound(view: ClientView, calm: boolean): void {
  const prev = useRef<Snapshot | null>(null);
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  useEffect(() => {
    const now = snapshot(view);
    const was = prev.current;
    prev.current = now;
    // The first view is not news: the page may have been opened mid-game.
    if (!was) return;

    if (now.seq === was.seq) {
      if (now.report !== was.report) play("tag");
      if (now.count > was.count) play("pop");
      if (now.finished > was.finished) play("lock");
      return;
    }

    const pending = timers.current;
    for (const t of pending) clearTimeout(t);
    pending.length = 0;

    const ended = was.input;
    if (ended) play("timeup");
    const cues = cuesFor(view);
    if (calm) {
      // Reduced motion shows the end state at once, so only the final cue matters.
      const last = cues.at(-1);
      if (last && !(ended && last[0] === "reveal")) play(last[0]);
      return;
    }
    for (const [cue, at] of cues) {
      // The "time is up" sting already covers the opening whoosh.
      if (ended && cue === "reveal" && at === 0) continue;
      if (at === 0) play(cue);
      else pending.push(setTimeout(() => play(cue), at * 1000));
    }
  }, [view, calm]);

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const t of pending) clearTimeout(t);
    };
  }, []);
}
