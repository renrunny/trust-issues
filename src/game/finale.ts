/** Final standings, tie-breaks, awards and the prophecy verdict. */

import type { Beat, GameState, Player, PlayerId, PlayerStats, ProphecyVerdict, StandingRow } from "./types";

/**
 * Ranking order: score, then most players fooled, then most correct reads and
 * answers. Players still level after all three share the place.
 */
function rankKey(p: Player): [number, number, number] {
  return [p.score, p.stats.fooled, p.stats.reads + p.stats.trivia + p.stats.truths];
}

function compare(a: Player, b: Player): number {
  const ka = rankKey(a);
  const kb = rankKey(b);
  for (let i = 0; i < ka.length; i++) {
    if (ka[i] !== kb[i]) return kb[i] - ka[i];
  }
  return 0;
}

export function standings(s: GameState): StandingRow[] {
  const players = s.players.filter((p) => p.role === "player" && !p.gone);
  const sorted = players.slice().sort((a, b) => compare(a, b) || a.joinedAt - b.joinedAt || a.id.localeCompare(b.id));
  const rows: StandingRow[] = [];
  sorted.forEach((p, i) => {
    const tiedWithPrev = i > 0 && compare(sorted[i - 1], p) === 0;
    rows.push({ id: p.id, score: p.score, place: tiedWithPrev ? rows[i - 1].place : i + 1 });
  });
  return rows;
}

/** Rank by score alone, for the running scoreboard (ties share a rank). */
export function scoreRanks(s: GameState): Record<PlayerId, number> {
  const players = s.players.filter((p) => p.role === "player" && !p.gone);
  const sorted = players.slice().sort((a, b) => b.score - a.score);
  const ranks: Record<PlayerId, number> = {};
  sorted.forEach((p, i) => {
    ranks[p.id] = i > 0 && sorted[i - 1].score === p.score ? ranks[sorted[i - 1].id] : i + 1;
  });
  return ranks;
}

interface AwardDef {
  id: string;
  emoji: string;
  title: string;
  stat: keyof PlayerStats;
  blurb: (n: number) => string;
}

const AWARDS: AwardDef[] = [
  { id: "silver", emoji: "🐍", title: "Silver Tongue", stat: "fooled", blurb: (n) => `Fooled people ${n} ${n === 1 ? "time" : "times"}. Never buy a car from them.` },
  { id: "mark", emoji: "🎯", title: "Easy Mark", stat: "fellFor", blurb: (n) => `Fell for ${n} ${n === 1 ? "lie" : "lies"}. Bless their trusting heart.` },
  { id: "favorite", emoji: "❤️", title: "Crowd Favorite", stat: "likes", blurb: (n) => `Collected ${n} ${n === 1 ? "heart" : "hearts"} for their beautiful nonsense.` },
  { id: "reader", emoji: "🔮", title: "Mind Reader", stat: "reads", blurb: (n) => `Read the room ${n} ${n === 1 ? "time" : "times"}. Slightly unsettling.` },
  { id: "pillar", emoji: "🤝", title: "Most Trusted", stat: "trustedBy", blurb: (n) => `The room bet on their brain ${n} ${n === 1 ? "time" : "times"}.` },
  { id: "knife", emoji: "🗡️", title: "Backstabber", stat: "betrayals", blurb: () => "Chose violence when it counted." },
  { id: "brain", emoji: "🧠", title: "Big Brain", stat: "trivia", blurb: (n) => `Got ${n} trivia ${n === 1 ? "answer" : "answers"} right.` },
];

const MAX_AWARDS = 4;

export function buildFinaleBeats(s: GameState): Beat[] {
  const beats: Beat[] = [];
  const players = s.players.filter((p) => p.role === "player" && !p.gone);
  const rows = standings(s);

  // Awards: the first few categories with a clear winner (or a small tie).
  let given = 0;
  const awarded = new Map<PlayerId, number>();
  for (const def of AWARDS) {
    if (given >= MAX_AWARDS) break;
    const best = Math.max(0, ...players.map((p) => p.stats[def.stat]));
    if (best <= 0) continue;
    const winners = players.filter((p) => p.stats[def.stat] === best).map((p) => p.id);
    if (winners.length > 2) continue;
    // Spread the awards around: skip a category whose only winner already holds two.
    if (winners.every((w) => (awarded.get(w) ?? 0) >= 2)) continue;
    for (const w of winners) awarded.set(w, (awarded.get(w) ?? 0) + 1);
    beats.push({ t: "award", id: def.id, emoji: def.emoji, title: def.title, blurb: def.blurb(best), winners, value: best });
    given++;
  }

  const doomed = (s.prophecy?.doomed ?? []).filter((id) => players.some((p) => p.id === id));
  if (s.prophecy && doomed.length > 0) {
    const votes: Record<PlayerId, PlayerId> = {};
    for (const [voter, target] of Object.entries(s.prophecy.votes)) {
      if (players.some((p) => p.id === voter)) votes[voter] = target;
    }
    beats.push({ t: "prophecyVotes", votes, doomed });
  }

  const lastPlace = Math.max(0, ...rows.map((r) => r.place));
  const verdicts: ProphecyVerdict[] = doomed.map((id) => {
    const place = rows.find((r) => r.id === id)?.place ?? lastPlace;
    const outcome: ProphecyVerdict["outcome"] =
      place === 1 ? "defied" : place === lastPlace && rows.length > 1 ? "fulfilled" : "escaped";
    return { id, place, outcome };
  });

  const rest = rows.filter((r) => r.place > 3);
  if (rest.length) beats.push({ t: "places", rows: rest });
  for (const place of [3, 2]) {
    const here = rows.filter((r) => r.place === place);
    if (here.length) beats.push({ t: "podium", place, rows: here });
  }
  beats.push({ t: "winner", rows: rows.filter((r) => r.place === 1), verdicts });
  return beats;
}
