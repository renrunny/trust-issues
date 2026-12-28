/**
 * Ship, Captain, Crew: the chances. Small enough to be worked out exactly, once,
 * the first time somebody asks.
 */

import { boarding, cargoAt, DICE, FULL_CARGO, missing, ROLLS, type Role } from "./dice";

const FACES = [1, 2, 3, 4, 5, 6];

/** How likely each final cargo is, by its size. Place 0 is for no crew. */
export type Chances = number[];

/** What can lie there after a roll: how many are aboard, and the cargo if all three are. */
interface Landing {
  aboard: number;
  cargo: [number, number] | null;
  chance: number;
}

/** Everything that can come of rolling with so many aboard. */
function landings(aboard: number): Landing[] {
  const free = DICE - aboard;
  const roles: (Role | null)[] = [...(["ship", "captain", "crew"] as const).slice(0, aboard), ...Array<null>(free).fill(null)];
  const found = new Map<string, Landing>();
  for (let n = 0; n < 6 ** free; n++) {
    // The dice that lie there already show a one, which brings nobody.
    const dice = roles.map((role, i) => (role ? 1 : 1 + (Math.floor(n / 6 ** (i - aboard)) % 6)));
    const now = boarding(dice, roles);
    const cargo = missing(now) ? null : (cargoAt(now).map((i) => dice[i]).sort((a, b) => b - a) as [number, number]);
    const landing: Landing = { aboard: now.filter(Boolean).length, cargo, chance: 0 };
    const key = `${landing.aboard}${cargo ?? ""}`;
    if (!found.has(key)) found.set(key, landing);
    found.get(key)!.chance += 1 / 6 ** free;
  }
  return [...found.values()];
}

const LANDINGS = new Map<number, Landing[]>();
function landingsFrom(aboard: number): Landing[] {
  if (!LANDINGS.has(aboard)) LANDINGS.set(aboard, landings(aboard));
  return LANDINGS.get(aboard)!;
}

/** Which of two cargo dice to keep: both is stopping. */
export type Keep = "both" | "high" | "low" | "none";

/** The best that can be done with this cargo and so many rolls left, if a final cargo is worth `worth(cargo)`. */
export function bestKeep(high: number, low: number, left: number, worth: (cargo: number) => number): { keep: Keep; value: number } {
  let best: { keep: Keep; value: number } = { keep: "both", value: worth(high + low) };
  if (left === 0) return best;
  const then = (a: number, b: number) => bestKeep(Math.max(a, b), Math.min(a, b), left - 1, worth).value;
  const mean = (values: number[]) => values.reduce((sum, x) => sum + x, 0) / values.length;
  const rolls: [Keep, number][] = [
    ["high", mean(FACES.map((a) => then(high, a)))],
    ["low", mean(FACES.map((a) => then(low, a)))],
    ["none", mean(FACES.flatMap((a) => FACES.map((b) => then(a, b))))],
  ];
  // Only for something that is really better: nobody rolls on for nothing.
  for (const [keep, value] of rolls) if (value > best.value + 1e-9) best = { keep, value };
  return best;
}

/** How somebody ends up who always goes for the biggest cargo on average. */
function chancesFrom(aboard: number, cargo: [number, number] | null, left: number): Chances {
  const out: Chances = Array<number>(FULL_CARGO + 1).fill(0);
  const add = (more: Chances, chance: number) => more.forEach((x, i) => (out[i] += x * chance));
  if (cargo) {
    const [high, low] = cargo;
    const { keep } = bestKeep(high, low, left, (x) => x);
    if (keep === "both") out[high + low] = 1;
    else if (keep === "none") for (const a of FACES) for (const b of FACES) add(chancesFrom(3, [Math.max(a, b), Math.min(a, b)], left - 1), 1 / 36);
    else for (const a of FACES) add(chancesFrom(3, [Math.max(a, keep === "high" ? high : low), Math.min(a, keep === "high" ? high : low)], left - 1), 1 / 6);
  } else if (left === 0) out[0] = 1;
  else for (const x of landingsFrom(aboard)) add(chancesFrom(x.aboard, x.cargo, left - 1), x.chance);
  return out;
}

let opponent: Chances | null = null;
/** How a round ends for anybody whose dice you can't see. */
export const anybody = (): Chances => (opponent ??= chancesFrom(0, null, ROLLS));

/**
 * What a final cargo is worth against so many others: the chance of taking the
 * pot, and a fair share of it if it stays because of a tie.
 */
export function potChance(cargo: number, others: number): number {
  const less = anybody().slice(0, cargo).reduce((sum, x) => sum + x, 0);
  const alone = less ** others;
  return alone + ((less + anybody()[cargo]) ** others - alone) / (others + 1);
}

/** Rolling some of the cargo again, once: the chance of more than now, and of less. */
export function onceMore(kept: number[], now: number): { better: number; worse: number } {
  const start = kept.reduce((sum, x) => sum + x, 0);
  const sums = kept.length === 1 ? FACES.map((a) => start + a) : FACES.flatMap((a) => FACES.map((b) => a + b));
  return { better: sums.filter((x) => x > now).length / sums.length, worse: sums.filter((x) => x < now).length / sums.length };
}
