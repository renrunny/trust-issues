/**
 * How long each moment stays on the TV when the show runs itself.
 *
 * Input steps have their own clocks (TIMERS in constants.ts). This file covers
 * everything the room only watches: title cards, reveals, scores, standings.
 * The server uses it to set the clock and the TV uses it to draw the clock, so
 * the two always agree. Every value is longer than the longest animation in
 * that moment, plus time to read what is on screen and laugh at it.
 */

import { RELAXED_FACTOR, TIMERS } from "./constants";
import type { Beat, ClientView, DilemmaKind, HowtoKey, IntroView, RoundKind, Settings } from "./types";

export const ALL_STYLES: readonly RoundKind[] = ["fib", "read", "trust", "dilemma", "memo", "face", "doors", "sort", "hot", "hide", "gift"];

/** Rooms saved before a setting existed get its default. */
export function isAuto(settings: Partial<Settings>): boolean {
  return settings.auto !== false;
}

/** Whether games get explained to people who are new to them. */
export function explains(settings: Partial<Settings>): boolean {
  return settings.howto !== false;
}

/** What to call a game when remembering that it has been explained. */
export function howtoKey(item: { kind: RoundKind; sub?: string }): HowtoKey {
  return item.kind === "dilemma" ? `dilemma:${item.sub as DilemmaKind}` : item.kind;
}

export function stylesOf(settings: Partial<Settings>): RoundKind[] {
  const chosen = ALL_STYLES.filter((k) => settings.styles?.includes(k));
  return chosen.length ? chosen : ALL_STYLES.slice();
}

export function paceFactor(settings: Partial<Settings>): number {
  return settings.pace === "relaxed" ? RELAXED_FACTOR : 1;
}

/** Extra seconds to read a text aloud across a room: about 16 characters a second. */
function reading(...texts: (string | undefined)[]): number {
  const chars = texts.reduce((n, t) => n + (t?.length ?? 0), 0);
  return chars / 16;
}

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

/** Seconds a beat stays on screen at normal pace. */
export function beatSeconds(beat: Beat): number {
  switch (beat.t) {
    case "fibLie":
      return clamp(5 + reading(beat.text), 6, 8);
    case "fibTruth":
      return clamp(5.5 + reading(beat.text, beat.note), 7, 14);
    case "fibLeft":
      return clamp(3 + beat.items.length * 1.3, 5, 12);
    case "ratAlert":
      return 8;
    case "ratReveal":
      return 9;
    case "readTally":
    case "scaleTally":
      return 7;
    case "readGuesses":
    case "scaleGuesses":
      return 7;
    case "trustAnswer":
      return clamp(6 + reading(beat.note), 8, 14);
    case "dilemmaChoices":
      return 7;
    case "dilemmaOutcome":
      return clamp(4 + reading(beat.headline, ...beat.lines), 7, 13);
    case "memoVotes":
      return 6;
    case "memoReveal":
      return clamp(7 + reading(beat.question), 9, 13);
    case "faceTop":
      return clamp(4 + reading(beat.text), 6, 9);
    case "faceUnmask":
      return 8;
    case "faceRest":
      return clamp(3 + beat.items.length * 1.7, 5, 14);
    case "faceSilence":
      return 5;
    case "doorsTurn":
      // Quick while the tension builds, longer when it ends.
      return beat.over ? 8 : 6.5;
    case "sortResult":
      return 8;
    case "sortTricky":
      return clamp(3 + reading(...beat.items.flatMap((i) => [i.text, i.note])), 6, 14);
    case "hotBoom":
      return 7.5;
    case "hideSearch":
      return 5.5;
    case "hideSafe":
      return clamp(4 + beat.safe.length * 0.9 + (beat.honest.length ? 1.5 : 0), 5, 10);
    case "giftOpen":
      // With every box goes what was said about it, and who fell for that.
      return clamp(5.7 + beat.gifts.length * 1.1, 8, 15);
    case "giftBest":
      return clamp(5 + reading(beat.name, beat.pitch), 7, 10);
    case "detectorResult":
      // The needle takes its time, and then the points have to fly home.
      return clamp(6.2 + reading(beat.really), 8.2, 12.2);
    case "sealed":
      return 7;
    case "scores":
      return 7;
    case "doomed":
      return beat.doomed.length ? 8 : 5;
    case "howto":
      return 13;
    case "quote":
      return clamp(5 + reading(beat.prompt, beat.text), 8, 15);
    case "bonds":
      return clamp(3.5 + beat.lines.length * 2.2, 5.5, 11);
    case "award":
      return 7;
    case "prophecyVotes":
      return 8;
    case "places":
      return 6;
    case "podium":
      // Second place is also where the room works out who has won.
      return beat.place === 2 ? 8 : 6;
    case "winner":
      return 18;
  }
}

/**
 * Seconds for a title card: long enough for the host to finish the sentence.
 * `again` is for the second round in a row, when everybody knows what's coming.
 */
export function introSeconds(first: boolean, again = false): number {
  return first ? TIMERS.introFirst : again ? TIMERS.introAgain : TIMERS.introAuto;
}

/* ------------------------------------------------------------------ */
/* The same questions, asked of what a screen can see                  */
/* ------------------------------------------------------------------ */

/** Another round of the game that was just played. The last game of the night always gets its full entrance. */
export function isAgain(intro: Pick<IntroView, "run" | "final">): boolean {
  return !!intro.run && intro.run.no > 1 && !intro.final;
}

/** True while the room waits for phones. */
export function isInputStep(view: ClientView): boolean {
  if (view.stage === "prophecy") return true;
  return view.stage === "play" && !!view.round && view.round.step !== "reveal";
}

/** Full length in seconds of the clock that is running now, for rings and bars. */
export function stepSeconds(view: ClientView): number | null {
  const base = baseSeconds(view);
  return base === null ? null : base * paceFactor(view.settings);
}

function baseSeconds(view: ClientView): number | null {
  switch (view.stage) {
    case "prophecy":
      return TIMERS.prophecy;
    case "intro":
      return view.intro && view.intro.kind !== "board" ? introSeconds(view.intro.first, isAgain(view.intro)) : null;
    case "board":
      return TIMERS.board;
    case "opening":
    case "finale": {
      const beat = view.beats.at(-1);
      return beat ? beatSeconds(beat) : null;
    }
    case "play": {
      const r = view.round;
      if (!r) return null;
      if (r.step === "reveal") {
        const beat = r.beats.at(-1);
        return beat ? beatSeconds(beat) : null;
      }
      switch (r.kind) {
        case "fib":
          return r.step === "write" ? TIMERS.write : r.step === "pick" ? TIMERS.pick : TIMERS.ratVote;
        case "read":
          return r.sub === "scale" ? TIMERS.scale : TIMERS.read;
        case "trust":
          return r.step === "trust" ? TIMERS.trust : view.settings.ages === "kids" ? TIMERS.answerKids : TIMERS.answer;
        case "dilemma":
          return TIMERS.dilemma;
        case "memo":
          return r.step === "write" ? TIMERS.memoWrite : TIMERS.memoVote;
        case "face":
          return r.step === "write" ? TIMERS.jokeWrite : r.step === "vote" ? TIMERS.jokeVote : TIMERS.faceGuess;
        case "doors":
          return TIMERS.door;
        case "sort":
          return TIMERS.sort;
        case "hot":
          // Nobody gets to see this one.
          return null;
        case "hide":
          return r.step === "hide" ? TIMERS.hide : TIMERS.seek;
        case "gift":
          return r.step === "pitch" ? TIMERS.pitch : TIMERS.take;
        case "detector":
          return TIMERS.call;
      }
    }
  }
  return null;
}
