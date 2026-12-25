/**
 * Balance study: thousands of whole games played by simple bots, straight
 * against the rules engine, to answer the questions a scoring system has to
 * survive. Does seat order matter? Can you win by staying silent, by always
 * betting on yourself, by always backstabbing? How often does the leader going
 * into the final question still lose?
 *
 *   npm run balance            (about a minute)
 *   npm run balance -- 200     (fewer games per line, quicker and noisier)
 *
 * The bots: "random" taps at random. "abstain" never answers. "skilled" spots
 * the true answer 60% of the time, knows 70% of the trivia and bets on itself.
 * "truthonly" only has the truth-spotting. "selfbet" always bets on its own
 * brain. "snatch" always backstabs. "nolie" never writes a lie. "stayer" always
 * opens one more door and "runner" always leaves at the first. "masher" hits
 * the same pile every time in the sorting race, and "sorter" gets 85% right.
 * "clutcher" never lets go of a parcel and "flincher" throws it on at once,
 * where everyone else holds on for a few seconds. "honest" always says where it
 * is hiding, and "fibber" never does.
 *
 *   npm run balance -- 200 1/4     (the first quarter of the lines, to run four at once)
 *   npm run balance -- 200 1/1 "everyone random"     (only the lines that say so)
 */
import { joinRoom, newGame, reduce } from "@/game/engine";
import { seededRng } from "@/game/rng";
import { buildView } from "@/game/view";
import type { Action, Actor, ClientView, GameState, PlayerId, Settings } from "@/game/types";
import { mergePacks } from "@/game/content-merge";
import { PACKS } from "../content/packs.generated";
import { hostMove, makePick, playerMove } from "../tests/bot";

const library = mergePacks(PACKS as never);
type Strat = "random" | "abstain" | "skilled" | "selfbet" | "snatch" | "nolie" | "truthonly" | "stayer" | "runner" | "masher" | "sorter" | "clutcher" | "flincher" | "honest" | "fibber";

function move(strat: Strat, view: ClientView, s: GameState, id: PlayerId, rand: () => number): Action | null {
  const pick = makePick(rand);
  if (strat === "abstain") return view.stage === "prophecy" ? playerMove(view, pick) : null;
  const base = playerMove(view, pick);
  if (!base) return null;
  const r = s.round;
  if (strat === "nolie" && base.type === "lie") return null;
  if ((strat === "skilled" || strat === "truthonly") && r) {
    if (base.type === "pick" && r.kind === "fib" && rand() < 0.6) {
      const t = r.options.find((o) => (o as { truth?: boolean; kind?: string }).truth || (o as { kind?: string }).kind === "truth");
      if (t) return { ...base, option: t.id };
    }
    if (strat === "skilled" && base.type === "answer" && r.kind === "trust" && rand() < 0.7) return { ...base, choice: r.q.answer };
    if (strat === "skilled" && base.type === "trust") return { ...base, target: id };
  }
  if (base.type === "door" && (strat === "stayer" || strat === "runner")) return { ...base, choice: strat === "stayer" ? "stay" : "run" };
  if (base.type === "sort" && strat === "masher") return { ...base, answers: base.answers.map(() => 0) };
  if (base.type === "sort" && strat === "sorter" && r?.kind === "sort") {
    const done = r.answers[id] ?? [];
    return { ...base, answers: base.answers.map((_, i) => done[i] ?? (rand() < 0.85 ? r.q.items[i].side : 1 - r.q.items[i].side)) };
  }
  // Half a second passes per lap, so this is a mean hold of about three seconds.
  if (base.type === "throw" && (strat === "clutcher" || (strat !== "flincher" && rand() > 0.16))) return null;
  if (base.type === "hide" && strat === "honest") return { ...base, say: base.at };
  if (base.type === "hide" && strat === "fibber" && base.say === base.at) return { ...base, say: (base.at + 1 + Math.floor(rand() * 5)) % 6 };
  if (strat === "selfbet" && base.type === "trust") return { ...base, target: id };
  if (strat === "snatch" && base.type === "dilemma" && r?.kind === "dilemma") {
    if (r.sub === "pot") return { ...base, choice: "snatch" };
    if (r.sub === "rob") {
      const targets = r.participants.filter((p) => p !== id);
      return { ...base, choice: pick(targets) };
    }
  }
  return base;
}

function play(strats: Strat[], length: Settings["length"], seed: number) {
  const rng = seededRng(seed);
  let now = 1_000_000;
  let s = newGame("TEST", "h", now);
  const ids: PlayerId[] = [];
  for (let i = 0; i < strats.length; i++) {
    const res = joinRoom(s, { name: `P${i}`, tokenHash: `t${i}`, now, presence: {} });
    if (!res.ok) throw new Error("join");
    s = res.state;
    ids.push(res.playerId);
  }
  const ctx = () => ({ now, rng, library });
  const apply = (actor: Actor, action: Action) => {
    const res = reduce(s, actor, action, ctx());
    if (res.ok) s = res.state;
    return res.ok;
  };
  apply({ kind: "host" }, { type: "settings", patch: { length } });
  const presence = () => Object.fromEntries(ids.map((id) => [id, now]));
  const byKind: Record<string, number> = {};
  let beforeFinal: Record<string, number> | null = null;
  let lastScores = Object.fromEntries(ids.map((id) => [id, 0]));
  let guard = 0;
  while (s.stage !== "done") {
    if (guard++ > 3000) throw new Error("stuck " + s.stage);
    now += 500;
    const hv = buildView(s, { kind: "host" }, { version: 1, now, presence: presence() });
    const hm = hostMove(hv);
    const kindBefore = s.round?.kind;
    const idxBefore = (s as { index?: number }).index;
    if (hm) {
      apply({ kind: "host" }, hm);
    } else {
      let any = false;
      for (let i = 0; i < ids.length; i++) {
        const v = buildView(s, { kind: "player", id: ids[i] }, { version: 1, now, presence: presence() });
        const m = move(strats[i], v, s, ids[i], rng);
        if (m && apply({ kind: "player", id: ids[i] }, m)) any = true;
      }
      if (!any && !(hv.fuse && s.deadline !== null && now < s.deadline)) {
        if (s.deadline === null) throw new Error("no deadline " + s.stage + " " + s.round?.kind + " " + s.round?.step);
        now = s.deadline + 1;
        apply({ kind: "host" }, { type: "tick", seq: s.seq });
      }
    }
    // attribute score changes to the round kind in play
    const scores = Object.fromEntries(s.players.map((p) => [p.id, p.score]));
    let delta = 0;
    for (const id of ids) delta += Math.abs(scores[id] - lastScores[id]);
    if (delta && kindBefore) byKind[kindBefore] = (byKind[kindBefore] ?? 0) + delta;
    const total = (s as { playlist?: unknown[] }).playlist?.length ?? 0;
    if (beforeFinal === null && typeof idxBefore === "number" && total && (s as { index: number }).index === total - 1 && s.stage === "intro") beforeFinal = { ...scores };
    lastScores = scores;
  }
  const final = Object.fromEntries(s.players.map((p) => [p.id, p.score]));
  return { ids, final, beforeFinal, byKind };
}

const GAMES = Number(process.argv[2]) || 700;

const [part, parts] = (process.argv[3] ?? "1/1").split("/").map(Number);
const only = process.argv[4] ?? "";
let studyNo = 0;

function study(label: string, strats: Strat[], length: Settings["length"], games = GAMES) {
  if (!label.includes(only) || studyNo++ % parts !== part - 1) return;
  const n = strats.length;
  const wins = new Array(n).fill(0);
  const sum = new Array(n).fill(0);
  let leaderHeld = 0;
  let leaderKnown = 0;
  let ties = 0;
  const kinds: Record<string, number> = {};
  let spread = 0;
  let comeback = 0;
  for (let g = 0; g < games; g++) {
    const r = play(strats, length, g * 13 + 5);
    const scores = r.ids.map((id) => r.final[id]);
    const top = Math.max(...scores);
    const winners = scores.map((x, i) => (x === top ? i : -1)).filter((i) => i >= 0);
    if (winners.length > 1) ties++;
    for (const w of winners) wins[w] += 1 / winners.length;
    scores.forEach((x, i) => (sum[i] += x));
    spread += top - Math.min(...scores);
    for (const [k, v] of Object.entries(r.byKind)) kinds[k] = (kinds[k] ?? 0) + v;
    if (r.beforeFinal) {
      const b = r.ids.map((id) => r.beforeFinal![id]);
      const bt = Math.max(...b);
      const leaders = b.map((x, i) => (x === bt ? i : -1)).filter((i) => i >= 0);
      if (leaders.length === 1) {
        leaderKnown++;
        if (winners.includes(leaders[0])) leaderHeld++;
        // was the eventual winner in the bottom half before the final?
        const sorted = [...b].sort((x, y) => y - x);
        const median = sorted[Math.floor(n / 2)];
        if (winners.length === 1 && b[winners[0]] <= median) comeback++;
      }
    }
  }
  const totalKinds = Object.values(kinds).reduce((a, b) => a + b, 0) || 1;
  console.log(
    `${label} [${length}, ${n}p, ${games} games]\n` +
      `  win% by seat: ${wins.map((w) => ((100 * w) / games).toFixed(1)).join("  ")}\n` +
      `  mean score:   ${sum.map((x) => Math.round(x / games)).join("  ")}\n` +
      `  strategies:   ${strats.join(" ")}\n` +
      `  leader before the final question went on to win: ${((100 * leaderHeld) / (leaderKnown || 1)).toFixed(0)}%   winner came from the bottom half: ${((100 * comeback) / (leaderKnown || 1)).toFixed(0)}%   ties for first: ${((100 * ties) / games).toFixed(1)}%   mean first-to-last gap: ${Math.round(spread / games)}\n` +
      `  share of points moved by round: ${Object.entries(kinds).map(([k, v]) => `${k} ${((100 * v) / totalKinds).toFixed(0)}%`).join("  ")}\n`,
  );
}

const R = (n: number): Strat[] => new Array(n).fill("random");
study("everyone random", R(3), "short");
study("everyone random", R(5), "short");
study("everyone random", R(5), "full");
study("everyone random", R(4), "full");
study("seat 1 always says where it is hiding", ["honest", ...R(3)], "full");
study("seat 1 never says where it is hiding", ["fibber", ...R(3)], "full");
study("seat 1 never lets go of a parcel", ["clutcher", ...R(3)], "full");
study("everyone random", R(4), "long");
study("everyone random", R(8), "full");
study("everyone random", R(10), "full");
study("seat 1 never answers", ["abstain", ...R(4)], "full");
study("seat 1 never writes a lie", ["nolie", ...R(4)], "full");
study("seat 1 always bets on itself", ["selfbet", ...R(4)], "full");
study("seat 1 always backstabs", ["snatch", ...R(4)], "full");
study("seat 1 always opens one more door", ["stayer", ...R(4)], "full");
study("seat 1 always runs at the first door", ["runner", ...R(4)], "full");
study("seat 1 mashes one pile in the race", ["masher", ...R(4)], "full");
study("seat 1 sorts well", ["sorter", ...R(4)], "full");
study("seat 1 never lets go of a parcel", ["clutcher", ...R(4)], "full");
study("seat 1 throws every parcel straight on", ["flincher", ...R(4)], "full");
study("seat 1 always says where it is hiding", ["honest", ...R(4)], "full");
study("seat 1 never says where it is hiding", ["fibber", ...R(4)], "full");
study("everyone always backstabs", new Array(5).fill("snatch"), "full");
study("seat 1 is good at spotting the truth", ["truthonly", ...R(4)], "full");
study("seat 1 is good at everything", ["skilled", ...R(4)], "full");
study("seat 1 is good at everything", ["skilled", ...R(4)], "long");
study("seat 1 is good at everything", ["skilled", ...R(7)], "full");
