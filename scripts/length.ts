/**
 * How long does a show last when nobody touches the laptop? Plays whole games
 * on the real hands-free clocks and prints the minutes, for groups that answer
 * quickly, normally and at the last second.
 *
 *   npm run length
 */
import { joinRoom, newGame, reduce } from "@/game/engine";
import { mergePacks } from "@/game/content-merge";
import { ALL_STYLES, isInputStep } from "@/game/pacing";
import { seededRng } from "@/game/rng";
import { showMinutes } from "@/game/settings";
import type { Action, Actor, PlayerId, RoundKind, Settings } from "@/game/types";
import { buildView } from "@/game/view";
import { PACKS } from "../content/packs.generated";
import { makePick, playerMove } from "../tests/bot";

const library = mergePacks(PACKS);
const HOST: Actor = { kind: "host" };
const GAMES = 12;

/** Plays one show. `used` is how much of each clock the slowest player takes, from 0 to 1. */
function play(players: number, patch: Partial<Settings>, used: number, seed: number) {
  const rng = seededRng(seed);
  let now = 1_000_000;
  let s = newGame("TEST", "h", now);
  const ids: PlayerId[] = [];
  for (let i = 0; i < players; i++) {
    const res = joinRoom(s, { name: `P${i}`, tokenHash: `t${i}`, now, presence: {} });
    if (!res.ok) throw new Error(res.message);
    s = res.state;
    ids.push(res.playerId);
  }
  const apply = (actor: Actor, action: Action) => {
    const res = reduce(s, actor, action, { now, rng, library });
    if (res.ok) s = res.state;
  };
  const viewFor = (viewer: Actor) =>
    buildView(s, viewer, { version: 1, now, presence: Object.fromEntries(ids.map((id) => [id, now])) });

  apply(HOST, { type: "settings", patch: { ...patch, auto: true } });
  const promised = showMinutes(s.settings);
  apply(HOST, { type: "start" });
  const began = now;
  /** Seconds spent on each round of each game, and on everything around them. */
  const spent: Partial<Record<RoundKind, number[]>> = {};
  let around = 0;
  let index = -1;
  while (s.stage !== "done") {
    const { seq, deadline } = s;
    const from = now;
    const item = s.stage === "intro" || s.stage === "play" ? s.playlist[s.index] : undefined;
    const fresh = s.index !== index;
    index = s.index;
    if (deadline === null) throw new Error(`No clock on ${s.stage}: a hands-free show would stop here.`);
    if (isInputStep(viewFor(HOST)) && used < 1) {
      now += (deadline - now) * used;
      // Some steps take several taps per phone, so go round until the step moves on.
      for (let lap = 0; lap < 12 && s.seq === seq; lap++) {
        for (const id of ids) {
          const move = playerMove(viewFor({ kind: "player", id }), makePick(rng));
          if (move) apply({ kind: "player", id }, move);
        }
      }
    }
    if (s.seq === seq) {
      now = deadline + 1;
      apply(HOST, { type: "tick", seq });
    }
    if (s.seq === seq) throw new Error(`Stuck on ${s.stage}.`);
    const seconds = (now - from) / 1000;
    if (item && item.kind !== "board") {
      const rounds = (spent[item.kind] ??= []);
      if (fresh || !rounds.length) rounds.push(0);
      rounds[rounds.length - 1] += seconds;
    } else around += seconds;
  }
  return { minutes: (now - began) / 60_000, promised, spent, around };
}

const mean = (all: readonly number[]) => all.reduce((a, b) => a + b, 0) / all.length;

function table(label: string, patch: Partial<Settings>) {
  console.log(`\n${label}, minutes (average of ${GAMES})`);
  console.log("players   quick (40%)   normal (65%)   last second   the lobby says");
  for (const players of [3, 5, 8]) {
    const runs = [0.4, 0.65, 1].map((used) => Array.from({ length: GAMES }, (_, i) => play(players, patch, used, i + 1)));
    console.log(String(players).padStart(4), ...runs.map((r) => mean(r.map((x) => x.minutes)).toFixed(1).padStart(12)), String(runs[0][0].promised).padStart(12));
  }
}

table("Short show", { length: "short" });
table("Full show", { length: "full" });
table("Long show", { length: "long" });
table("Full show, three rounds in a row", { length: "full", streak: 3 });
table("Short show for 5 and up", { ages: "kids" });
table("Ten Fibs and five Hot Potatoes", { mode: "pick", amounts: { fib: 10, hot: 5 } });

console.log("\nSeconds one round takes (4 players, 65% of each clock), for ROUND_SECONDS in src/game/settings.ts");
const all: Partial<Record<RoundKind, number[]>> = {};
for (let seed = 1; seed <= GAMES * 2; seed++) {
  for (const [kind, secs] of Object.entries(play(4, { length: "full" }, 0.65, seed).spent)) (all[kind as RoundKind] ??= []).push(...secs);
}
console.log([...ALL_STYLES, "detector" as const].map((k) => `  ${k}: ${Math.round(mean(all[k] ?? [0]))}`).join("\n"));
console.log(`  around the games: ${Math.round(mean(Array.from({ length: GAMES }, (_, i) => play(4, { length: "full" }, 0.65, i + 1).around)))}`);
