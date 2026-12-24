/**
 * The Lie Detector: what is said about the person in the chair.
 *
 * Every statement comes from one of three places: something from tonight that
 * the whole room saw, something the player told their own phone in the lobby,
 * or, for anyone the show knows too little about, a strange fact that they
 * have to sell. Half of the time, more or less, it isn't true.
 */

import secretsFile from "../../content/secrets.json";
import { DETECTOR } from "./constants";
import { pickOne, randInt, shuffle, type Rng } from "./rng";
import type { Ages, Claim, DetectorRound, FibQ, GameState, Player, PlayerId, SecretQ, Statement } from "./types";

/** Every question a phone can ask its owner. Not secret: only the answers are. */
export const SECRETS = secretsFile as SecretQ[];

export function secretsFor(ages: Ages): SecretQ[] {
  return SECRETS.filter((q) => q.ages === "all" || q.ages === ages);
}

/** Whether `value` is an answer to this question. */
export function isAnswer(q: SecretQ, value: number): boolean {
  if (!Number.isInteger(value) || value < 0) return false;
  return value <= (q.kind === "yesno" ? 1 : q.kind === "count" ? q.max : q.options.length - 1);
}

/** The answer as a statement about them, or a believable version that isn't true. */
export function secretText(q: SecretQ, value: number, name: string, truth: boolean, rng: Rng): string {
  if (q.kind === "yesno") return ((value === 1) === truth ? q.yes : q.no).replace("{name}", name);
  if (q.kind === "pick") {
    const options = q.options.map((_, i) => i).filter((i) => (i === value) === truth);
    return q.say.replace("{name}", name).replace("{x}", q.options[pickOne(options, rng)]);
  }
  let n = value;
  if (!truth) {
    // Close enough to believe, far enough off to argue about.
    const step = Math.max(2, Math.round(value * 0.5));
    const around = [value + step, value + step + 1, value + 2 * step, value - step, value - step - 1].filter((x) => x >= 0 && x <= q.max && x !== value);
    n = around.length ? pickOne(around, rng) : value === 0 ? 1 : 0;
  }
  return q.say.replace("{name}", name).replace("{n}", String(n));
}

/** How often everybody sits in the chair. */
export function lapsFor(players: number): number {
  return players <= DETECTOR.twiceUpTo ? 2 : 1;
}

const fill = (q: FibQ, answer: string) => q.prompt.replace(/_{3,}/, answer);

/**
 * Draws up the whole interrogation. Whoever leads goes first and whoever is
 * last goes last, so the last word belongs to the one who needs it most.
 * Secrets that get used are used up.
 */
export function drawStatements(s: GameState, participants: readonly PlayerId[], facts: readonly FibQ[], mult: number, rng: Rng): Statement[] {
  const laps = lapsFor(participants.length);
  const seats = shuffle(participants, rng)
    .map((id) => s.players.find((p) => p.id === id))
    .filter((p): p is Player => !!p)
    .sort((a, b) => b.score - a.score);
  const ages: Ages = s.settings.ages ?? "teens";
  const total = laps * seats.length;
  const stake = (DETECTOR.stakes[mult] ?? 100) * (laps > 1 ? 1 : DETECTOR.onceOnly);

  // About as many truths as lies, but never so exactly that the last ones can be worked out.
  const truths = Math.min(total - 1, Math.max(1, Math.floor(total / 2) + randInt(rng, 3) - 1));
  const verdicts = shuffle(Array.from({ length: total }, (_, i) => i < truths), rng);

  const claims = shuffle(s.night?.claims ?? [], rng);
  const spare = shuffle(facts.filter((q) => Math.max(...[q.truth, ...q.decoys].map((a) => fill(q, a).length)) <= DETECTOR.textMax), rng);
  const usedGames = new Set<string>();

  /** The two kinds of thing the show can know about somebody. */
  const fromTonight = (p: Player, truth: boolean): Omit<Statement, "pts" | "double"> | null => {
    const mine = claims.filter((c) => c.who === p.id);
    // Not the same sort of thing twice, as long as there is a choice.
    const chosen: Claim | undefined = mine.find((c) => !usedGames.has(c.game)) ?? mine[0];
    if (!chosen) return null;
    claims.splice(claims.indexOf(chosen), 1);
    usedGames.add(chosen.game);
    return { who: p.id, text: truth ? chosen.yes : chosen.no, truth, from: "tonight", ...(truth ? {} : { really: chosen.yes }) };
  };
  const fromSecrets = (p: Player, truth: boolean): Omit<Statement, "pts" | "double"> | null => {
    for (const told of shuffle(p.secrets ?? [], rng)) {
      const q = secretsFor(ages).find((x) => x.id === told.id);
      p.secrets = p.secrets!.filter((x) => x !== told && x.id !== told.id);
      if (!q || !isAnswer(q, told.value)) continue;
      const really = truth ? {} : { really: secretText(q, told.value, p.name, true, rng) };
      return { who: p.id, text: secretText(q, told.value, p.name, truth, rng), truth, from: "secret", ...really };
    }
    return null;
  };
  const fromFacts = (p: Player, truth: boolean): Omit<Statement, "pts" | "double"> | null => {
    const q = spare.pop();
    return q ? { who: p.id, text: fill(q, truth ? q.truth : pickOne(q.decoys, rng)), truth, from: "fact", factId: q.id, ...(truth ? {} : { really: fill(q, q.truth) }) } : null;
  };

  const out: Statement[] = [];
  for (let lap = 0; lap < laps; lap++) {
    seats.forEach((p, i) => {
      const truth = verdicts[lap * seats.length + i];
      // Two turns: first what they told their phone, then what the room has seen. One turn: a bit of both.
      const secretFirst = laps > 1 ? lap === 0 : rng() < 0.5;
      const sources = secretFirst ? [fromSecrets, fromTonight, fromFacts] : [fromTonight, fromSecrets, fromFacts];
      for (const source of sources) {
        const st = source(p, truth);
        if (st) {
          // The second time round counts double. With only one time round, the last few do.
          const double = laps > 1 ? lap === laps - 1 : i >= seats.length - DETECTOR.darkFor;
          out.push({ ...st, double, pts: stake * (double ? 2 : 1) });
          break;
        }
      }
    });
  }
  return out;
}

/** From which statement on (0-based) nobody gets to see the scores. */
export function darkFrom(r: Pick<DetectorRound, "statements">): number {
  return Math.max(1, r.statements.length - DETECTOR.darkFor);
}
