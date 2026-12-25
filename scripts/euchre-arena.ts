/**
 * Whole games of Euchre between two kinds of computer player, to see who wins
 * and whether they call like people do.
 *
 *   npx tsx scripts/euchre-arena.ts --games 400 --a sharp --b normal
 *   npx tsx scripts/euchre-arena.ts --games 200 --rules '{"stick":false}' --seed 7
 *
 * Games come in pairs with the very same cards, and the teams change chairs in
 * between, so that neither side can be lucky with the deal. The margin of error
 * is worked out over pairs for the same reason.
 *
 * People, for comparison (World of Card Games, 129,164 hands): from the
 * dealer's left, 5, 17, 5 and 30% of hands are ordered up in round one, and
 * 18, 11, 6 and 8% named in round two. The makers are euchred in 15 to 25%.
 */
import { seededRng, type Rng } from "@/game/rng";
import { chooseMove, type Skill } from "@/games/euchre/bot";
import { advance, apply, awaiting, DEFAULT_RULES, newGame, teamOf, type Game, type HandResult, type HouseRules, type Seat } from "@/games/euchre/engine";
import { viewFor } from "@/games/euchre/view";

const options = new Map<string, string>();
for (let i = 2; i < process.argv.length; i += 2) options.set(process.argv[i].replace(/^--/, ""), process.argv[i + 1]);
const GAMES = Number(options.get("games") ?? 400);
const SEED = Number(options.get("seed") ?? 1);
const RULES: HouseRules = { ...DEFAULT_RULES, ...JSON.parse(options.get("rules") ?? "{}") };
const SIDES = [options.get("a") ?? "sharp", options.get("b") ?? "normal"] as Skill[];

/** What one kind of player did, over all games. */
interface Tally {
  wins: number;
  points: number;
  /** Hands called, by place from the dealer's left: round one, then round two. */
  calls: number[];
  /** ...and how many of those were euchred. */
  set: number[];
  marches: number;
  loners: number;
  sweeps: number;
  loneSets: number;
  /** Milliseconds, for each kind of decision. */
  clock: Record<string, { n: number; sum: number; worst: number }>;
}

const places = (): number[] => new Array(8).fill(0);
const tally = (): Tally => ({ wins: 0, points: 0, calls: places(), set: places(), marches: 0, loners: 0, sweeps: 0, loneSets: 0, clock: {} });
const sides = [tally(), tally()];
let hands = 0;
let thrown = 0;
/** Points per hand, for the table of chances in bot.ts: "dealers 1", "others 2" and so on. */
const swings = new Map<string, number>();

/** Plays one game. `chairs` says which side sits in seats 0 and 2. */
function play(seed: number, chairs: 0 | 1): 0 | 1 {
  const cards = seededRng(seed);
  const thoughts: Rng = seededRng(seed * 7919 + chairs);
  const game: Game = newGame(RULES, cards);
  const sideOf = (seat: Seat) => (teamOf(seat) ^ chairs) as 0 | 1;
  while (game.phase !== "over") {
    const seat = awaiting(game);
    if (seat === null) {
      if (game.phase === "thrown") {
        hands++;
        thrown++;
      } else if (game.phase === "result" && game.result) {
        hands++;
        const { maker, team, points } = game.result;
        count(game, game.result, sides[sideOf(maker)]);
        sides[(team ^ chairs) as 0 | 1].points += points;
      }
      advance(game, cards);
      continue;
    }
    const side = sideOf(seat);
    const view = viewFor(game, seat);
    const from = performance.now();
    const move = chooseMove(view, thoughts, SIDES[side]);
    const took = performance.now() - from;
    const clock = (sides[side].clock[game.phase] ??= { n: 0, sum: 0, worst: 0 });
    clock.n++;
    clock.sum += took;
    clock.worst = Math.max(clock.worst, took);
    if (!move) throw new Error(`No move in ${game.phase}.`);
    apply(game, seat, move);
  }
  return (game.winner! ^ chairs) as 0 | 1;
}

function count(game: Game, result: HandResult, makers: Tally): void {
  const call = game.calls.at(-1)!;
  const place = ((result.maker - game.dealer + 3) & 3) + (call.round === 1 ? 0 : 4);
  makers.calls[place]++;
  if (result.kind === "euchre") makers.set[place]++;
  if (result.kind === "march") makers.marches++;
  if (result.alone) makers.loners++;
  if (result.kind === "loner") makers.sweeps++;
  if (result.alone && result.kind === "euchre") makers.loneSets++;
  const key = `${teamOf(game.dealer) === result.team ? "dealers" : "others"} ${result.points}`;
  swings.set(key, (swings.get(key) ?? 0) + 1);
}

const pairs: number[] = [];
for (let i = 0; i < GAMES / 2; i++) {
  let won = 0;
  for (const chairs of [0, 1] as const) {
    const winner = play(SEED * 100_003 + i, chairs);
    sides[winner].wins++;
    if (winner === 0) won++;
  }
  pairs.push(won / 2);
}

const percent = (n: number, of: number, digits = 1) => `${((100 * n) / (of || 1)).toFixed(digits)}%`;
/** Eight numbers, one for each place in round one and then in round two. */
const byPlace = (all: readonly string[]) => `round one ${all.slice(0, 4).map((x) => x.padStart(4)).join(" ")}   round two ${all.slice(4).map((x) => x.padStart(4)).join(" ")}`;
const sum = (all: readonly number[]) => all.reduce((a, b) => a + b, 0);
const games = pairs.length * 2;
const rate = sum(pairs) / pairs.length;
const spread = Math.sqrt(sum(pairs.map((p) => (p - rate) ** 2)) / Math.max(1, pairs.length - 1) / pairs.length);

const lead = (sides[0].points - sides[1].points) / hands;

console.log(`${SIDES[0]} against ${SIDES[1]}, ${games} games to ${RULES.target}, ${(hands / games).toFixed(1)} hands a game, ${percent(thrown, hands)} of them thrown in`);
console.log(`${SIDES[0]} wins ${percent(rate, 1)} of games, give or take ${percent(1.96 * spread, 1)}; ${lead.toFixed(3)} points a hand ahead`);
for (const [i, side] of sides.entries()) {
  const made = sum(side.calls);
  const clocks = Object.entries(side.clock);
  const all = clocks.reduce((a, [, c]) => ({ n: a.n + c.n, sum: a.sum + c.sum, worst: Math.max(a.worst, c.worst) }), { n: 0, sum: 0, worst: 0 });
  console.log(`\n${SIDES[i]} (${"ab"[i]}), by place from the dealer's left`);
  // Every place is this side's in half of the hands.
  console.log(`  calls:    ${byPlace(side.calls.map((n) => percent(n, hands / 2, 0)))}`);
  console.log(`  euchred:  ${byPlace(side.calls.map((n, place) => (n ? percent(side.set[place], n, 0) : "-")))}`);
  console.log(`  of ${made} calls: euchred ${percent(sum(side.set), made)}, all five together ${percent(side.marches, made)}, alone ${percent(side.loners, made)}`);
  console.log(`  of ${side.loners} loners: all five ${percent(side.sweeps, side.loners, 0)}, euchred ${percent(side.loneSets, side.loners, 0)}`);
  const each = clocks.map(([phase, c]) => `${phase} ${(c.sum / c.n).toFixed(1)}, ${c.worst.toFixed(0)}`);
  console.log(`  a decision takes ${(all.sum / all.n).toFixed(1)} ms, at worst ${all.worst.toFixed(0)} (${each.join("; ")})`);
}
const often = [...swings].sort().map(([key, n]) => `${key}: ${(n / hands).toFixed(3)}`);
console.log(`\nhow often a team gets this many points for a hand: ${often.join("  ")}`);
