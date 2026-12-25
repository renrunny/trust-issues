/**
 * What Polly says, and when.
 *
 * Everything here is worked out from the view alone, so a refreshed TV says
 * the same thing, and every line that can ever be spoken is known in advance
 * (see jobs.ts, which has them all recorded while the site builds).
 *
 * The lines themselves live in content/audio/host.json. Words in [brackets]
 * are stage directions for the voice and never shown.
 */

import script from "../../content/audio/host.json";
import { MEMBERS } from "@/components/cast/members";
import type { Beat, ClientView, IntroView, PlayerId } from "@/game/types";
import { isAgain } from "@/game/pacing";
import type { Reading } from "@/components/cast/Polly";
import type { Mood } from "@/components/cast/Character";
import { clipName } from "./clip";

export interface Voice {
  id: string;
  model: string;
  stability: number;
}

export const VOICE: Voice = script.voice;

export interface HostLine {
  /** As sent to the voice, stage directions included. */
  text: string;
  /** Seconds after the moment begins. */
  at: number;
  /** Already written on the screen, so it isn't captioned as well. */
  onScreen?: boolean;
  mood?: Mood;
  reading?: Reading;
}

export function speechClip(text: string, voice: Voice = VOICE): string {
  return clipName(`speech|${voice.id}|${voice.model}|${voice.stability}|${text}`);
}

/** The line as people read it. */
export function caption(text: string): string {
  return text.replace(/\[[^\]]*\]\s*/g, "").trim();
}

/** How a fill-in-the-blank or a plain question is read out. */
export function aloud(text: string): string {
  return text.replace(/_{3,}/g, "... blank ...").replace(/\s+/g, " ").trim();
}

export function memoAloud(question: string): string {
  return `The question was: ${aloud(question)}`;
}

export function categoryAloud(category: string): string {
  return `The category is: ${category}. Whose brain do you trust?`;
}

type LineKey = keyof typeof script.lines;
type CastKey = Exclude<keyof typeof script.cast, "join">;

/** Everything there is to say about somebody at one kind of moment. */
export function aliasLines(key: CastKey, alias: string): string[] {
  return [script.cast[key]].flat().map((line) => line.replaceAll("{alias}", alias));
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Kinder words for the moments when Polly would otherwise be rude about a six-year-old. */
const FOR_KIDS: Partial<Record<LineKey, string[]>> = script.kids;

/** One of the lines for this event: a different starting point in every game, then round and round. */
function pick(view: ClientView, key: LineKey, turn = view.progress.question): string {
  const lines: string[] = (view.settings.ages === "kids" && FOR_KIDS[key]) || script.lines[key];
  return lines[(hash(`${view.code}${view.gameNo}${key}`) + turn) % lines.length];
}

/** The lines in the order they were written, for a list that counts: the first time gets the first line. */
function inOrder(view: ClientView, key: LineKey, turn: number): string {
  const lines: string[] = (view.settings.ages === "kids" && FOR_KIDS[key]) || script.lines[key];
  return lines[Math.min(turn, lines.length - 1)];
}

function pickAlias(view: ClientView, key: CastKey, alias: string): string {
  const lines = aliasLines(key, alias);
  return lines[(hash(`${view.code}${view.gameNo}${key}`) + view.progress.question) % lines.length];
}

function introLine(view: ClientView, intro: IntroView): string {
  // A short show can save Fib for last, and then it still needs explaining.
  if (intro.final && intro.kind === "fib" && !intro.first) return pick(view, "intro.fib.final");
  // The new rule is the news. What the game is, everybody knows.
  if (intro.twist) return pick(view, `twist.${intro.twist}`);
  if (isAgain(intro) && !intro.first) return pick(view, "intro.again");
  if (intro.kind === "dilemma") {
    const sub = intro.sub as "pot" | "unique" | "rob";
    return pick(view, intro.first ? `intro.dilemma.${sub}.first` : `intro.dilemma.${sub}`);
  }
  if (intro.kind === "board") return "";
  return pick(view, intro.first ? `intro.${intro.kind}.first` : `intro.${intro.kind}`);
}

/** When the staged part of each reveal lands. The scenes use the same numbers (see BEAT_TIMING in src/components/timing.ts). */
export interface Landings {
  lieStamp: number;
  truthStamp: number;
  doomStamp: number;
  ratName: number;
  memoName: number;
  faceName: number;
  doorResult: number;
  drumRoll: number;
  boomBill: number;
  hideOpen: number;
  verdict: number;
}

/** Whether anybody told the room that they were in there. */
function claimed(view: ClientView, spot: number): boolean {
  return view.round?.kind === "hide" && Object.values(view.round.says ?? {}).includes(spot);
}

const VERDICT_MOOD = {
  "detector.fooled": "shock",
  "detector.honest": "sad",
  "detector.none": "deadpan",
  "detector.true": "happy",
  "detector.lie": "sly",
} as const satisfies Partial<Record<LineKey, Mood>>;

function verdictKey({ right, wrong, swore, truth }: Extract<Beat, { t: "detectorResult" }>): keyof typeof VERDICT_MOOD {
  const callers = right.length + wrong.length;
  if (callers && wrong.length * 2 > callers && swore !== null) {
    if (swore !== truth) return "detector.fooled";
    if (!right.length) return "detector.honest";
  }
  if (callers > 1 && !wrong.length && swore !== null && swore !== truth) return "detector.none";
  return truth ? "detector.true" : "detector.lie";
}

function beatLine(view: ClientView, beat: Beat, T: Landings): HostLine | null {
  const alias = (id: PlayerId) => {
    const p = view.players.find((x) => x.id === id);
    return p ? MEMBERS[p.avatar % MEMBERS.length].name : null;
  };
  const about = (key: CastKey, id: PlayerId, line: Omit<HostLine, "text">): HostLine | null => {
    const name = alias(id);
    return name ? { text: pickAlias(view, key, name), ...line } : null;
  };
  switch (beat.t) {
    case "doomed":
      if (beat.doomed.length === 0) return { text: pick(view, "doomed.none"), at: 0.3 };
      if (beat.doomed.length > 1) return { text: pick(view, "doomed.many"), at: T.doomStamp, mood: "shock" };
      return about("doomed", beat.doomed[0], { at: T.doomStamp, mood: "sad", reading: "truth" });
    case "howto":
      // A short list is a single act, and then the points don't go up on the way.
      return { text: pick(view, view.progress.acts > 1 ? "howto" : "howto.flat"), at: 0.4 };
    case "fibLie":
      return beat.pickers.length > 1 ? { text: pick(view, "fibLie.many", view.seq), at: T.lieStamp + 0.5, mood: "happy", reading: "lie" } : null;
    case "fibTruth":
      return { text: pick(view, beat.pickers.length ? "fibTruth.some" : "fibTruth.none"), at: T.truthStamp + 0.4, mood: beat.pickers.length ? "happy" : "sad", reading: "truth" };
    case "ratAlert":
      return { text: pick(view, "ratAlert"), at: 0.7, mood: "shock", reading: "lie" };
    case "ratReveal":
      return about("rat", beat.ratId, { at: T.ratName, mood: "point", reading: "lie" });
    case "readTally":
    case "scaleTally":
      return { text: pick(view, "tally"), at: 0.4 };
    case "trustAnswer":
      return { text: pick(view, "trustAnswer"), at: 0, reading: "truth" };
    case "dilemmaChoices":
      return { text: pick(view, "dilemmaChoices"), at: 0.4 };
    case "dilemmaOutcome":
      return { text: pick(view, beat.losers.length ? "dilemmaOutcome.bad" : "dilemmaOutcome.good"), at: 1.4, mood: beat.losers.length ? "shock" : "happy" };
    case "memoVotes":
      return { text: pick(view, "memoVotes"), at: 0.3, mood: "point" };
    case "memoReveal":
      if (beat.clean) return { text: pick(view, "memoReveal.clean"), at: T.memoName, mood: "sly", reading: "truth" };
      if (beat.oddId === null) return { text: pick(view, "memoReveal.gone"), at: 0.4 };
      return about("odd", beat.oddId, { at: T.memoName, mood: "point", reading: "lie" });
    case "faceTop":
      return { text: pick(view, beat.tied ? "faceTop.tied" : "faceTop"), at: 0.2, mood: "happy" };
    case "faceUnmask":
      if (beat.authors.length > 1) return { text: pick(view, "faceUnmask.many"), at: T.faceName };
      return about("author", beat.authors[0], { at: T.faceName, mood: "point", reading: "truth" });
    case "faceRest":
      return { text: pick(view, beat.items.some((x) => x.tied) ? "faceRest.tied" : "faceRest"), at: 0.2 };
    case "faceSilence":
      return { text: pick(view, "faceSilence"), at: 1, mood: "deadpan" };
    case "doorsTurn":
      // "You all ran" takes more than one, and somebody who froze didn't run.
      if (beat.stayed.length === 0) return { text: pick(view, beat.ran.length > 1 && !beat.froze.length ? "doors.empty" : "doors.alone"), at: 0.5 };
      if (beat.alarm) return { text: pick(view, "doors.alarm", view.seq), at: T.doorResult + 0.3, mood: "shock", reading: "lie" };
      return { text: pick(view, beat.over ? "doors.last" : "doors.clear", view.seq), at: T.doorResult + 0.2, mood: "happy", reading: "truth" };
    case "hotBoom":
      return { text: pick(view, "hot.boom", view.seq), at: T.boomBill, mood: "shock", reading: "lie" };
    case "hideSearch":
      return { text: pick(view, beat.found.length ? "hide.found" : claimed(view, beat.spot) ? "hide.empty" : "hide.bare", beat.no), at: T.hideOpen + 0.3, mood: beat.found.length ? "point" : "sly", reading: beat.found.length ? "truth" : "lie" };
    case "hideSafe":
      // Not everybody was found if somebody never hid. The TV has a better line for that.
      if (!beat.safe.length && beat.exposed.length) return null;
      return { text: pick(view, beat.safe.length ? "hide.safe" : "hide.none"), at: 0.3, mood: beat.safe.length ? "happy" : "sad" };
    case "giftOpen":
      return { text: pick(view, "gift.open"), at: 0.2, mood: "sly" };
    case "giftBest":
      return { text: pick(view, "gift.best"), at: 0.4, mood: "happy", reading: "lie" };
    case "sortResult":
      return { text: pick(view, "sortResult"), at: 0.2 };
    case "sortTricky":
      return { text: pick(view, "sortTricky"), at: 0.2 };
    case "detectorResult": {
      const key = verdictKey(beat);
      // The next line on the list only once this one has been used, or the same one would come round all evening.
      const before = (view.round?.beats ?? []).filter((b) => b.t === "detectorResult" && b.no < beat.no && verdictKey(b) === key).length;
      return { text: pick(view, key, before), at: T.verdict + 0.3, mood: VERDICT_MOOD[key], reading: beat.truth ? "truth" : "lie" };
    }
    case "sealed":
      return { text: pick(view, "sealed"), at: 0.8, mood: "sly" };
    case "scores":
      return { text: pick(view, "scores"), at: 0.2 };
    case "quote":
      return { text: pick(view, "quote"), at: 0.2 };
    case "bonds":
      return { text: pick(view, "bonds"), at: 0.2, mood: "sly" };
    case "award":
      return { text: inOrder(view, "award", view.beats.filter((b) => b.t === "award").length - 1), at: 0.1 };
    case "prophecyVotes":
      return { text: pick(view, "prophecyVotes"), at: 0.3 };
    case "places":
      return { text: pick(view, "places"), at: 0.2 };
    case "podium":
      return { text: pick(view, beat.place === 2 ? "podium.2" : "podium.3"), at: 0.1 };
    case "winner":
      if (beat.rows.length > 1) return { text: pick(view, "winner.many"), at: T.drumRoll, mood: "win", reading: "truth" };
      return about("wins", beat.rows[0].id, { at: T.drumRoll, mood: "win", reading: "truth" });
    default:
      return null;
  }
}

/** What Polly says as the moment on screen begins, or null to stay quiet. */
export function lineFor(view: ClientView, landings: Landings): HostLine | null {
  switch (view.stage) {
    case "prophecy":
      return { text: pick(view, "prophecy"), at: 0.6, mood: "sly" };
    case "opening":
    case "finale": {
      const beat = view.beats.at(-1);
      return beat ? beatLine(view, beat, landings) : null;
    }
    case "intro":
      // A twist folds out from under the name of the game first. No spoilers.
      return view.intro ? { text: introLine(view, view.intro), at: view.intro.twist ? 1.9 : 0.9 } : null;
    case "board": {
      const leaders = view.players.filter((p) => p.role === "player" && p.rank === 1);
      if (leaders.length !== 1 || leaders[0].score <= 0) return { text: pick(view, "scores"), at: 0.6 };
      return { text: pickAlias(view, "leads", MEMBERS[leaders[0].avatar % MEMBERS.length].name), at: 0.8, mood: "point" };
    }
    case "done":
      return { text: pick(view, view.players.some((p) => p.streak > 1) ? "done.again" : "done"), at: 1, mood: "wave" };
    case "play": {
      const r = view.round;
      if (!r) return null;
      if (r.step === "reveal") {
        const beat = r.beats.at(-1);
        return beat ? beatLine(view, beat, landings) : null;
      }
      const read = (text: string): HostLine => ({ text: aloud(text), at: 0.4, onScreen: true });
      switch (r.kind) {
        case "fib":
          if (r.step === "write") return read(r.prompt);
          return { text: pick(view, r.step === "pick" ? "fib.pick" : "fib.rat"), at: 0.5, mood: "sly" };
        case "read":
          return read(r.prompt);
        case "trust":
          return r.step === "trust" ? { text: categoryAloud(r.category), at: 0.3, onScreen: true } : read(r.question ?? "");
        case "dilemma":
          return { text: pick(view, "dilemma.choose"), at: 0.5, mood: "sly" };
        case "memo":
          return r.step === "write" ? { text: pick(view, "memo.write"), at: 0.6, mood: "sly" } : { text: memoAloud(r.question ?? ""), at: 0.4, onScreen: true };
        case "face":
          if (r.step === "write") return read(r.prompt);
          return { text: pick(view, r.step === "vote" ? "face.vote" : "face.guess"), at: 0.5, mood: "sly" };
        case "doors":
          return { text: pick(view, `doors.${r.door + 1}` as LineKey), at: 0.3, mood: "sly" };
        case "sort":
          return { text: pick(view, "sort.go"), at: 0.2, mood: "win" };
        case "hot":
          return { text: inOrder(view, "hot.go", r.lot), at: 0.2, mood: "shock" };
        case "hide":
          return { text: pick(view, r.step === "hide" ? "hide.hide" : "hide.seek"), at: 0.4, mood: "sly" };
        case "gift":
          return { text: pick(view, r.step === "pitch" ? "gift.pitch" : "gift.take"), at: 0.4, mood: "sly" };
        case "detector": {
          const player = view.players.find((p) => p.id === r.who);
          if (r.dark && !r.beats.some((b) => b.t === "detectorResult" && !b.totals)) return { text: pick(view, "detector.dark"), at: 0.4, mood: "sly" };
          if (r.again || !player) return { text: pick(view, "detector.again", r.no), at: 0.4, mood: "point" };
          return { text: pickAlias(view, "chair", MEMBERS[player.avatar % MEMBERS.length].name), at: 0.4, mood: "point" };
        }
      }
    }
  }
  return null;
}

/** Said when a long clock is nearly out. */
export function hurryLine(view: ClientView): HostLine {
  return { text: pick(view, "hurry", view.seq), at: 0, mood: "shock" };
}

/** Said when the clock is cut short, because everybody but one is done. */
export function waitingLine(view: ClientView): HostLine {
  // Only the last line on the list is still true when it's two of them.
  const text = (view.waitingFor?.length ?? 1) > 1 ? script.lines.waiting.at(-1)! : pick(view, "waiting", view.seq);
  return { text, at: 0, mood: "deadpan" };
}

export function welcomeLine(view: ClientView): HostLine {
  return { text: pick(view, view.season ? `welcome.${view.season}` : "welcome"), at: 0.2, mood: "wave" };
}

export function joinLine(avatar: number): HostLine {
  return { text: script.cast.join[avatar % script.cast.join.length], at: 0.1, mood: "wave" };
}

/** Every line in the script, for the recorder. */
export function scriptedLines(): string[] {
  const casts = (["doomed", "leads", "odd", "author", "rat", "wins", "chair"] as const).flatMap((key) => MEMBERS.flatMap((m) => aliasLines(key, m.name)));
  return [...Object.values(script.lines).flat(), ...Object.values(script.kids).flat(), ...script.cast.join, ...casts];
}
