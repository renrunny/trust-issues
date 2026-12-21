/**
 * How long does a show last when nobody touches the laptop? Plays whole games
 * on the real hands-free clocks and prints the minutes, for groups that answer
 * quickly, normally and at the last second.
 *
 *   npm run length
 */
import { joinRoom, newGame, reduce } from "@/game/engine";
import { mergePacks } from "@/game/content-merge";
import { isInputStep } from "@/game/pacing";
import { seededRng } from "@/game/rng";
import type { Action, Actor, PlayerId, Settings } from "@/game/types";
import { buildView } from "@/game/view";
import { PACKS } from "../content/packs.generated";
import { makePick, playerMove } from "../tests/bot";

const content = mergePacks(PACKS);
const HOST: Actor = { kind: "host" };
const GAMES = 12;

/** Minutes for one show. `used` is how much of each clock the slowest player takes, from 0 to 1. */
function minutes(players: number, length: Settings["length"], used: number, seed: number): number {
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
    const res = reduce(s, actor, action, { now, rng, content });
    if (res.ok) s = res.state;
  };
  const viewFor = (viewer: Actor) =>
    buildView(s, viewer, { version: 1, now, presence: Object.fromEntries(ids.map((id) => [id, now])) });

  apply(HOST, { type: "settings", patch: { length, auto: true } });
  apply(HOST, { type: "start" });
  const began = now;
  while (s.stage !== "done") {
    const { seq, deadline } = s;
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
  }
  return (now - began) / 60_000;
}

for (const length of ["full", "short"] as const) {
  console.log(`\n${length === "full" ? "Full" : "Short"} show, minutes (average of ${GAMES})`);
  console.log("players   quick (40%)   normal (65%)   last second");
  for (const players of [3, 5, 8, 10]) {
    const cells = [0.4, 0.65, 1].map((used) => {
      const all = Array.from({ length: GAMES }, (_, i) => minutes(players, length, used, i + 1));
      return (all.reduce((a, b) => a + b, 0) / all.length).toFixed(1).padStart(12);
    });
    console.log(String(players).padStart(4), ...cells);
  }
}
