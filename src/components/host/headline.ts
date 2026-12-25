/**
 * What the scores mean, in one line: the headline over the standings after
 * every round. Worked out from the numbers alone, so it can be tested, and so
 * that a refreshed TV prints the same thing.
 *
 * Every line has to be true. Where the numbers can't settle something (see
 * `known`), the headline talks about something else.
 */

import { onePeriod } from "@/game/text";
import type { Deltas, PlayerId, PublicPlayer } from "@/game/types";

export interface Standing {
  id: PlayerId;
  name: string;
  score: number;
  /** What this round did to the score, as announced. */
  gained: number;
  before: number;
  /**
   * False when `before` is only the most it can have been: a score never goes
   * below zero, so somebody who lost 300 and has nothing now had 300 or less.
   */
  known: boolean;
  doomed: boolean;
  champion: boolean;
}

type Seat = Pick<PublicPlayer, "id" | "name" | "score" | "doomed" | "champion">;

/**
 * Everyone's score before and after a round whose points are in already.
 * `past` is what this screen last saw them on, if it was there to see it; it
 * only counts if it adds up.
 */
export function standings(players: readonly Seat[], deltas: Deltas, past?: ReadonlyMap<PlayerId, number>): Standing[] {
  return players.map(({ id, name, score, doomed, champion }) => {
    const gained = deltas[id]?.total ?? 0;
    const seen = past?.get(id);
    const sure = seen !== undefined && Math.max(0, seen + gained) === score;
    return { id, name, score, gained, before: sure ? seen : Math.max(0, score - gained), known: sure || score > 0 || gained >= 0, doomed, champion };
  });
}

/** Everyone's place when `score` says how they stand. Ties share one, like everywhere else in the show. */
export function placesBy(rows: readonly Standing[], score: (r: Standing) => number): Map<PlayerId, number> {
  return new Map(rows.map((r) => [r.id, 1 + rows.filter((o) => score(o) > score(r)).length]));
}

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const count = (n: number) => WORDS[n] ?? n.toLocaleString("en-US");
const upper = (text: string) => text[0].toUpperCase() + text.slice(1);
const points = (n: number) => `${count(n)} ${n === 1 ? "point" : "points"}`;
const both = (a: Standing, b: Standing) => `${a.name} and ${b.name}`;

/** Close enough to shout about: a few points in the hundred, whatever the size of the scores. */
const isClose = (gap: number, top: number) => gap > 0 && gap <= Math.max(100, top * 0.05);

export interface HeadlineOptions {
  /** Picks the wording. The same number always picks the same words. */
  seed: number;
  /** Nobody gets teased for being last when the room is full of six-year-olds. */
  kids?: boolean;
}

export function headline(rows: readonly Standing[], { seed, kids = false }: HeadlineOptions): string {
  // Somebody will call themselves "Rob!", and then the sentence is over already.
  const say = (...lines: string[]) => onePeriod(upper(lines[Math.abs(Math.trunc(seed)) % lines.length]));
  if (!rows.length) return "The scores.";

  const top = Math.max(...rows.map((r) => r.score));
  const bottom = Math.min(...rows.map((r) => r.score));
  const leaders = rows.filter((r) => r.score === top);
  const lasts = rows.filter((r) => r.score === bottom);
  const allKnown = rows.every((r) => r.known);

  /* ---- rounds in which nothing went right ---- */

  if (rows.every((r) => r.gained === 0)) {
    if (top === 0) return say("Still not a single point on the board.", "Nobody scored. The board is still empty.");
    return say("Nobody scored. Not one of you.", "A whole round, and not a single point.", "Zero points. All of you. That takes teamwork.");
  }
  if (top === 0) return say("Nobody has a single point left.", "Everybody is on zero. Every last one of you.");
  if (rows.every((r) => r.gained <= 0)) return say("Nobody gained a thing that round.", "That round paid nobody at all.");

  /* ---- everyone, or several, at the top ---- */

  if (leaders.length === rows.length) return say("Everybody is level. How did you manage that?", `All level, on ${points(top)} each. Suspicious.`);

  const topBefore = Math.max(...rows.filter((r) => r.known).map((r) => r.before), 0);
  // Somebody whose old score isn't certain can only spoil this if they might have been the one in front.
  const leadKnown = rows.every((r) => r.known || r.before < topBefore);
  const ledBefore = rows.filter((r) => r.known && r.before === topBefore);
  const levelBefore = allKnown && rows.every((r) => r.before === rows[0].before);

  if (leaders.length > 1) {
    const [a, b] = leaders;
    const same = leadKnown && !levelBefore && ledBefore.length === leaders.length && leaders.every((r) => ledBefore.includes(r));
    if (leaders.length > 2) {
      const many = count(leaders.length);
      return same ? say(`Still ${many} of you tied at the top.`) : say(`${many} of you are tied for first place.`, `It's crowded at the top. ${upper(many)} of you are level.`);
    }
    if (same) return say(`${both(a, b)} are still dead level.`, `Still nothing between ${both(a, b)}.`);
    return say(`${both(a, b)} are tied at the top.`, `Dead level at the top: ${both(a, b)}.`, `${both(a, b)} have to share first place.`);
  }

  /* ---- one leader ---- */

  const lead = leaders[0];
  const secondScore = Math.max(...rows.filter((r) => r !== lead).map((r) => r.score));
  const seconds = rows.filter((r) => r.score === secondScore);
  const gap = top - secondScore;
  const close = isClose(gap, top);

  if (levelBefore) {
    return kids
      ? say(`${lead.name} is off to a flying start.`, `First to the front: ${lead.name}.`)
      : say(`First blood to ${lead.name}.`, `${lead.name} is off to a flying start.`, `First to the front: ${lead.name}.`);
  }

  if (!leadKnown) return close ? say(`${lead.name} leads by ${points(gap)}.`) : say(`${lead.name} is in front.`, `At the top: ${lead.name}.`);

  const bottomBefore = Math.min(...rows.map((r) => r.before));
  const lastBefore = allKnown ? rows.filter((r) => r.before === bottomBefore) : [];

  if (!ledBefore.includes(lead)) {
    if (rows.length > 2 && lastBefore.length === 1 && lastBefore[0] === lead) {
      return say(`From last place to first: ${lead.name}.`, `${lead.name} was last a minute ago. Look now.`);
    }
    if (lead.doomed) return say(`${lead.name} takes the lead. So much for the prophecy.`, `Doomed, are they? ${lead.name} is in front.`);
    if (lead.champion) return say(`The champion is back in front: ${lead.name}.`, `${lead.name} takes the lead. Again. You remember last time.`);
    if (close) return say(`${lead.name} takes the lead by ${points(gap)}.`, `${lead.name} is in front. By ${points(gap)}.`);
    return say(`${lead.name} takes the lead.`, `There's a new name at the top: ${lead.name}.`, `${lead.name} is in front now.`);
  }
  if (ledBefore.length > 1) return say(`${lead.name} breaks the tie.`, `${lead.name} pulls clear at the top.`);

  /* ---- the leader stays, so the story is somewhere else ---- */

  const last = lasts.length === 1 ? lasts[0] : null;
  const fell = last && allKnown && !lastBefore.includes(last) ? last : null;
  if (fell?.doomed && !kids) return say(`${fell.name} falls to last. The prophecy stirs.`, `${fell.name} is last. The prophecy clears its throat.`);
  const freed = allKnown && lastBefore.length === 1 && !lasts.includes(lastBefore[0]) ? lastBefore[0] : null;
  if (freed?.doomed) return say(`${freed.name} climbs out of last place. The prophecy wobbles.`, `${freed.name} isn't last anymore. Awkward for the prophecy.`);

  if (close) {
    if (seconds.length > 1) return say(`${points(gap)} between first and second.`, `Only ${points(gap)} in it at the top.`);
    return say(`${points(gap)} between first and second.`, `${seconds[0].name} is ${points(gap)} behind ${lead.name}.`, `Only ${points(gap)} in it at the top.`);
  }

  const now = placesBy(rows, (r) => r.score);
  const then = placesBy(rows, (r) => r.before);
  const climbs = allKnown ? rows.map((r) => ({ r, up: then.get(r.id)! - now.get(r.id)! })).sort((a, b) => b.up - a.up) : [];
  if (climbs.length && climbs[0].up >= 3 && climbs[0].up > climbs[1].up) {
    const { r, up } = climbs[0];
    return say(`${r.name} climbs ${count(up)} places in one go.`, `Up ${count(up)} places: ${r.name}.`);
  }

  const earners = [...rows].sort((a, b) => b.gained - a.gained);
  const [best, next] = earners;
  if (best.gained >= Math.max(1, next.gained) * 2) {
    if (best === lead) return say(`${points(best.gained)} more for ${lead.name}. As if that was needed.`, `${lead.name} leads, and takes ${points(best.gained)} more.`);
    return say(`${best.name} made ${points(best.gained)} in one round.`, `${points(best.gained)} for ${best.name}. In one round.`);
  }

  if (fell && !kids) return say(`${fell.name} slips to last place.`, `Somebody has to be last. It's ${fell.name}.`);
  if (freed) return say(`${freed.name} is out of last place.`, `${freed.name} leaves last place to somebody else.`);

  if (top > secondScore * 2) return say(`${lead.name} has more than twice anybody else's score.`, `${lead.name} is running away with it.`);

  if (allKnown) {
    const gapBefore = topBefore - Math.max(...rows.filter((r) => r !== lead).map((r) => r.before));
    if (gap > gapBefore) return say(`${lead.name} pulls further ahead.`, `${lead.name} leads by ${points(gap)}. Somebody do something.`);
    if (gap < gapBefore) return say(`${lead.name} still leads. By less than before.`, `They're catching up with ${lead.name}.`);
  }
  return say(`${lead.name} stays in front.`, `Still ${lead.name} at the top.`, `Nobody has caught ${lead.name} yet.`);
}
