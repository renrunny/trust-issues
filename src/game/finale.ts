/** Final standings, tie-breaks, awards and the prophecy verdict. */

import { bondsOf, quoteOfTheNight, tellingBonds } from "./night";
import { seededRng, shuffle } from "./rng";
import type { Beat, BondKind, GameState, Player, PlayerId, PlayerStats, ProphecyVerdict, Quote, Report, StandingRow } from "./types";

/** A counter, or 0 for rooms saved before that counter existed. */
const stat = (p: Player, key: keyof PlayerStats): number => p.stats[key] ?? 0;

/**
 * Ranking order: score, then most players fooled, then most correct reads,
 * answers and accusations. Players still level after all three share the place.
 */
function rankKey(p: Player): [number, number, number] {
  return [
    p.score,
    stat(p, "fooled") + stat(p, "blended"),
    stat(p, "reads") + stat(p, "trivia") + stat(p, "truths") + stat(p, "spotted") + stat(p, "calls"),
  ];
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

/** The places as they were read out, even if somebody has gone home since. */
export function finalStandings(s: GameState): StandingRow[] {
  return isOver(s) && s.final ? s.final : standings(s);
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

const times = (n: number) => `${n} ${n === 1 ? "time" : "times"}`;

const AWARDS: AwardDef[] = [
  { id: "silver", emoji: "🐍", title: "Silver Tongue", stat: "fooled", blurb: (n) => `Fooled people ${times(n)}. Never buy a car from them.` },
  { id: "comic", emoji: "🎤", title: "Class Clown", stat: "laughs", blurb: (n) => `Got ${n} ${n === 1 ? "laugh" : "laughs"}. Insufferable for the rest of the evening.` },
  { id: "greedy", emoji: "🚨", title: "One Door Too Many", stat: "alarms", blurb: (n) => (n === 1 ? "Could have left. Did not leave." : `Set off the alarm ${times(n)}. Learned nothing.`) },
  { id: "mark", emoji: "🎯", title: "Easy Mark", stat: "fellFor", blurb: (n) => `Fell for ${n} ${n === 1 ? "lie" : "lies"}. Bless their trusting heart.` },
  { id: "favorite", emoji: "❤️", title: "Crowd Favorite", stat: "likes", blurb: (n) => `Collected ${n} ${n === 1 ? "heart" : "hearts"} for their beautiful nonsense.` },
  { id: "chameleon", emoji: "🦎", title: "Blended Right In", stat: "blended", blurb: (n) => `Had the wrong memo and fooled ${n} ${n === 1 ? "person" : "people"} anyway.` },
  { id: "reader", emoji: "🔮", title: "Mind Reader", stat: "reads", blurb: (n) => `Read the room ${times(n)}. Slightly unsettling.` },
  { id: "hands", emoji: "🏎️", title: "Fastest Thumbs", stat: "sorted", blurb: (n) => `Sorted ${n} things correctly under pressure.` },
  { id: "pillar", emoji: "🤝", title: "Most Trusted", stat: "trustedBy", blurb: (n) => `The room bet on their brain ${times(n)}.` },
  { id: "knife", emoji: "🗡️", title: "Backstabber", stat: "betrayals", blurb: () => "Chose violence when it counted." },
  { id: "brain", emoji: "🧠", title: "Big Brain", stat: "trivia", blurb: (n) => `Got ${n} trivia ${n === 1 ? "answer" : "answers"} right.` },
  { id: "butter", emoji: "💥", title: "Butterfingers", stat: "booms", blurb: (n) => (n === 1 ? "Held on for one second too long." : `Went off like a firework ${times(n)}.`) },
  { id: "ghost", emoji: "👻", title: "Never Found", stat: "hidden", blurb: (n) => (n === 1 ? "Nobody looked. Nobody wondered. Impressive." : `Hid ${times(n)}. Found never.`) },
  { id: "sales", emoji: "🎁", title: "Salesperson of the Year", stat: "conned", blurb: (n) => `Got ${n} ${n === 1 ? "person" : "people"} to carry home their junk.` },
  { id: "polygraph", emoji: "📈", title: "Human Polygraph", stat: "calls", blurb: (n) => `Called ${n} ${n === 1 ? "statement" : "statements"} right. Do not play poker with them.` },
];

const MAX_AWARDS = 3;

/**
 * The finale: what the night will be remembered for, a few awards, whether the
 * room was right about who would lose, and then the envelope, from the bottom up.
 */
export function buildFinaleBeats(s: GameState): Beat[] {
  const beats: Beat[] = [];
  const quote = quoteOfTheNight(s);
  if (quote) beats.push({ t: "quote", ...quote });
  const bonds = tellingBonds(s);
  if (bonds.length) beats.push({ t: "bonds", lines: bonds });

  const players = s.players.filter((p) => p.role === "player" && !p.gone);
  const { sealed } = s;
  const rows = standings(s).map((row, _, all): StandingRow => {
    if (!sealed) return row;
    const mine = sealed[row.id] ?? 0;
    return { ...row, was: 1 + all.filter((r) => (sealed[r.id] ?? 0) > mine).length };
  });

  // Awards: a few categories with a clear winner (or a small tie), different ones every show.
  // Worked out from the show itself, so that the ceremony can't change if it is built twice.
  const categories = shuffle(AWARDS, seededRng(s.createdAt + s.gameNo * 7919 + s.playlist.length));
  let given = 0;
  const awarded = new Map<PlayerId, number>();
  for (const def of categories) {
    if (given >= MAX_AWARDS) break;
    const best = Math.max(0, ...players.map((p) => stat(p, def.stat)));
    if (best <= 0) continue;
    const winners = players.filter((p) => stat(p, def.stat) === best).map((p) => p.id);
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

/* ------------------------------------------------------------------ */
/* What is left of the show when it is over                             */
/* ------------------------------------------------------------------ */

const isOver = (s: GameState) => s.stage === "finale" || s.stage === "done";

const awardsOf = (s: GameState, id: PlayerId) => s.stageBeats.flatMap((b) => (b.t === "award" && b.winners.includes(id) ? [{ emoji: b.emoji, title: b.title }] : []));

export interface ShowResult {
  gameNo: number;
  /** Best first. Players who are level share a place. */
  players: { id: PlayerId; name: string; avatar: number; place: number; score: number; awards: { emoji: string; title: string }[] }[];
  /** The line of the night, if anybody wrote one that worked. */
  quote: (Quote & { names: string[] }) | null;
}

/**
 * How the show ended, for whoever keeps the records. Null until the finale
 * starts, and the same every time it is asked for after that.
 */
export function showResult(s: GameState): ShowResult | null {
  if (!isOver(s)) return null;
  const find = (id: PlayerId) => s.players.find((p) => p.id === id);
  const quote = quoteOfTheNight(s);
  return {
    gameNo: s.gameNo,
    players: finalStandings(s).map(({ id, place, score }) => ({ id, name: find(id)!.name, avatar: find(id)!.avatar, place, score, awards: awardsOf(s, id) })),
    quote: quote && { ...quote, names: quote.by.map((id) => find(id)?.name ?? "Someone") },
  };
}

/** Numbers for the phone's report card, most telling first. */
const FACTS: { stat: keyof PlayerStats; label: string; one: string }[] = [
  { stat: "fooled", label: "people fooled", one: "person fooled" },
  { stat: "fellFor", label: "lies believed", one: "lie believed" },
  { stat: "laughs", label: "laughs", one: "laugh" },
  { stat: "calls", label: "faces read right", one: "face read right" },
  { stat: "reads", label: "minds read", one: "mind read" },
  { stat: "conned", label: "buyers swindled", one: "buyer swindled" },
  { stat: "truths", label: "truths found", one: "truth found" },
  { stat: "alarms", label: "alarms set off", one: "alarm set off" },
  { stat: "spotted", label: "impostors spotted", one: "impostor spotted" },
  { stat: "booms", label: "parcels dropped", one: "parcel dropped" },
  { stat: "hidden", label: "times never found", one: "time never found" },
  { stat: "betrayals", label: "betrayals", one: "betrayal" },
  { stat: "trivia", label: "trivia answers", one: "trivia answer" },
  { stat: "sorted", label: "things sorted", one: "thing sorted" },
];
const FACTS_SHOWN = 4;

/** One player's own report card. Null until the show is over. */
export function reportFor(s: GameState, id: PlayerId): Report | null {
  const me = s.players.find((p) => p.id === id);
  const rows = finalStandings(s);
  const mine = rows.find((r) => r.id === id);
  if (!isOver(s) || !me || !mine) return null;
  const here = new Set(rows.map((r) => r.id));
  const bonds = bondsOf(s.night).filter((b) => here.has(b.from) && here.has(b.to));
  const most = (kind: BondKind, side: "from" | "to") => {
    const best = bonds.filter((b) => b.kind === kind && b[side] === id).sort((a, b) => b.n - a.n)[0];
    return best && { id: side === "from" ? best.to : best.from, n: best.n };
  };
  const victim = most("fooled", "from");
  const nemesis = most("fooled", "to");
  const fan = most("loved", "to");
  const quotes = (s.night?.quotes ?? []).filter((q) => q.by[0] === id).sort((a, b) => b.n / b.of - a.n / a.of || b.n - a.n);
  return {
    place: mine.place,
    of: rows.length,
    score: mine.score,
    awards: awardsOf(s, id),
    facts: FACTS.flatMap(({ stat: key, label, one }) => (stat(me, key) > 0 ? [{ label: stat(me, key) === 1 ? one : label, n: stat(me, key) }] : [])).slice(0, FACTS_SHOWN),
    ...(victim ? { victim } : {}),
    ...(nemesis ? { nemesis } : {}),
    ...(fan ? { fan } : {}),
    ...(quotes[0] ? { quote: quotes[0] } : {}),
  };
}
