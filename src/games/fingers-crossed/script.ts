/**
 * What Miss Direction says, and when.
 *
 * Everything here is worked out from the view alone, so a TV that is switched
 * on again says the same thing. The lines themselves live in content/host.json.
 * Words in [brackets] are stage directions for a voice, and never shown: for
 * now she talks in captions only.
 */

import { memberOf } from "./cast/cast";
import type { Mood, Pose } from "./cast/Hand";
import script from "./content/host.json";
import { STAGGER } from "./pacing";
import type { Beat, IntroView, PlayerId, ShowView } from "./types";

export interface HostLine {
  /** As written, stage directions included. */
  text: string;
  /** Seconds after the moment begins. */
  at: number;
  /** Already written on the screen, so it isn't captioned as well. */
  onScreen?: boolean;
  mood?: Mood;
  pose?: Pose;
}

/** The line as people read it. */
export function caption(text: string): string {
  return text.replace(/\[[^\]]*\]\s*/g, "").trim();
}

/* How the things on the cards are read out. */
export const dareAloud = (text: string) => `The dare. ${text}`;
export const situationAloud = (text: string) => `Everybody gets the same question. ${text}`;
export const challengeAloud = (text: string) => `${text} [excited] Go!`;

type LineKey = keyof typeof script.lines;
type CastKey = keyof typeof script.cast;

export function aliasLine(key: CastKey, alias: string): string {
  return script.cast[key].replaceAll("{alias}", alias);
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** One of the lines for this event: a different starting point in every game, then round and round. */
function pick(view: ShowView, key: LineKey, turn = view.progress.game): string {
  const lines: string[] = script.lines[key];
  return lines[(hash(`${view.night}${key}`) + turn) % lines.length];
}

function introLine(view: ShowView, intro: IntroView): string {
  return pick(view, intro.first ? `intro.${intro.kind}.first` : `intro.${intro.kind}`);
}

/** When the staged part of each reveal lands. The scenes use the same numbers (see BEAT_TIMING in hooks.ts). */
export interface Landings {
  tagFirst: number;
  handFirst: number;
  voteFirst: number;
  unmask: number;
  verdict: number;
  drumRoll: number;
}

function about(view: ShowView, key: CastKey, id: PlayerId, line: Omit<HostLine, "text">): HostLine | null {
  const p = view.players.find((x) => x.id === id);
  return p ? { text: aliasLine(key, memberOf(p.hand).name), ...line } : null;
}

function beatLine(view: ShowView, beat: Beat, T: Landings): HostLine | null {
  const after = (first: number, each: number, n: number) => first + each * Math.max(0, n - 1) + 0.9;
  switch (beat.t) {
    case "cast":
      return { text: pick(view, "cast"), at: 0.5, pose: "jazz", mood: "laugh" };
    case "rule":
      return { text: pick(view, "rule"), at: 0.4, pose: "point", mood: "sly" };
    case "book":
      return { text: pick(view, "book"), at: 0.4, mood: "sly" };
    case "tags":
      if (!beat.performer) return { text: pick(view, "price.nobody"), at: after(T.tagFirst, STAGGER.tag, beat.tags.length), mood: "flat" };
      return about(view, "hired", beat.performer, { at: after(T.tagFirst, STAGGER.tag, beat.tags.length), pose: "point", mood: "laugh" });
    case "nextUp":
      return beat.performer ? { text: pick(view, "price.next"), at: 0.4, mood: "shock" } : { text: pick(view, "price.nobody"), at: 0.5, mood: "flat" };
    case "paid":
      return { text: pick(view, beat.done ? "price.done" : "price.undone", view.seq), at: 0.7, mood: beat.done ? "laugh" : "flat", pose: beat.done ? "thumb" : "open" };
    case "vows": {
      if (beat.kind === "dive") return { text: pick(view, beat.rows.length ? "vows.dive" : "vows.dive.silent", view.seq), at: 0.4, mood: "sly" };
      return { text: pick(view, beat.rows.length ? "vows.button" : "vows.silent"), at: 0.4, pose: "pinky", mood: "sly" };
    }
    case "hands": {
      // One hand after a dive: the verdict has already said it all.
      if (beat.rows.length === 1) return null;
      const broken = beat.rows.some((row) => row.kept === false);
      return { text: pick(view, broken ? "hands.broken" : beat.count ? "hands.guilty" : "hands.clean"), at: 0.1, pose: broken ? "cross" : "jazz", mood: broken ? "shock" : "glam" };
    }
    case "unmask":
      return { text: pick(view, "unmask", beat.no), at: 0.3, pose: "point" };
    case "verdict":
      return { text: pick(view, `dive.${beat.outcome}`), at: T.verdict + 0.3, mood: beat.outcome === "made" ? "laugh" : "shock" };
    case "count":
      return {
        text: pick(view, beat.passed ? "cut.passed" : beat.left > 0 ? "cut.failed" : "cut.over"),
        at: after(T.voteFirst, STAGGER.vote, beat.votes.length),
        mood: beat.passed ? "laugh" : "angry",
      };
    case "payout":
      return { text: pick(view, "payout"), at: 0.6, mood: "sly" };
    case "ashes":
      return { text: pick(view, "ashes"), at: 0.8, mood: "sad" };
    case "scores":
      return beat.grudges.length ? { text: pick(view, "scores.grudge"), at: 1.2, mood: "sly" } : { text: pick(view, "scores"), at: 0.2 };
    case "palm":
      return about(view, "palm", beat.palm.id, { at: 0.3, pose: "point", mood: "sly" });
    case "winner": {
      const winners = beat.rows.filter((r) => r.place === 1);
      if (winners.length > 1) return { text: pick(view, "winner.many"), at: T.drumRoll, mood: "laugh", pose: "jazz" };
      return about(view, "wins", winners[0].id, { at: T.drumRoll, mood: "laugh", pose: "jazz" });
    }
    default:
      return null;
  }
}

/** What Miss Direction says as the moment on screen begins, or null to stay quiet. */
export function lineFor(view: ShowView, landings: Landings): HostLine | null {
  switch (view.stage) {
    case "opening":
    case "finale": {
      const beat = view.beats.at(-1);
      return beat ? beatLine(view, beat, landings) : null;
    }
    case "intro":
      return view.intro ? { text: introLine(view, view.intro), at: 1, pose: "jazz", mood: "laugh" } : null;
    case "play": {
      const r = view.round;
      if (!r) return null;
      if (r.step === "reveal") {
        const beat = r.beats.at(-1);
        return beat ? beatLine(view, beat, landings) : null;
      }
      switch (r.kind) {
        case "speed":
          return { text: scriptLine(r.step === "meet" ? "speed.meet" : `speed.${r.step}`, r.step === "meet" && r.bell === r.bells - 1 ? 2 : r.bell), at: 0.3, mood: "sly" };
        case "price":
          return r.step === "bid" ? { text: dareAloud(r.dare), at: 0.4, onScreen: true } : { text: pick(view, "price.perform", r.auction), at: 0.6, mood: "sly" };
        case "button":
          return { text: pick(view, r.step === "vow" ? "button.vow" : "button.hold"), at: 0.4, mood: "sly", pose: r.step === "vow" ? "pinky" : "open" };
        case "identity":
          if (r.step === "study") return { text: pick(view, "identity.study"), at: 0.4, mood: "sly" };
          if (r.step === "match") return { text: pick(view, "identity.match"), at: 0.4, pose: "point" };
          if (r.turn === 0) return { text: situationAloud(r.situation), at: 0.3, onScreen: true };
          return r.performer ? about(view, "spotlight", r.performer, { at: 0.2, pose: "point" }) : null;
        case "dive":
          if (r.step === "deal") return about(view, "up", r.performer, { at: 0.4, pose: "point", mood: "sly" });
          if (r.step === "act") return { text: challengeAloud(r.challenge), at: 0, onScreen: true };
          return r.step === "accuse" ? { text: pick(view, "accuse", r.turn), at: 0.4, mood: "sly" } : null;
        case "cut":
          return r.step === "offer" ? about(view, "drives", r.driver, { at: 0.4, pose: "point", mood: "sly" }) : { text: pick(view, "cut.vote", r.deal), at: 0.4 };
      }
    }
  }
  return null;
}

/** A particular line out of several, for steps that come round in a fixed order. */
function scriptLine(key: LineKey, at: number): string {
  const lines: string[] = script.lines[key];
  return lines[at % lines.length];
}

/** While the fuse burns: is there a thumb on a button? Never how many, never whose. */
export function reportLine(view: ShowView): HostLine | null {
  const r = view.round;
  if (r?.kind !== "button" || !r.report) return null;
  return { text: pick(view, r.report.thumb ? "report.thumb" : "report.none", r.report.no), at: 0, mood: r.report.thumb ? "shock" : "sly" };
}

/** Said when a long clock is nearly out. */
export function hurryLine(view: ShowView): HostLine {
  return { text: pick(view, "hurry", view.seq), at: 0 };
}

/** Said when the night is over and the palms are all up. */
export function goodNightLine(view: ShowView): HostLine {
  return { text: pick(view, "done"), at: 1, mood: "glam", pose: "open" };
}
