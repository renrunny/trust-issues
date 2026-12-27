/**
 * Every sentence that is put together from a subject, names and numbers. For
 * the screens. Each has to be true in every case: with one, with everybody,
 * with a tie, with nobody. tests/games/nine-cats.test.ts tries them all.
 *
 * `me` is whose phone it is: it says "You" there. Leave it out for a line that
 * is the same for everybody.
 */

import type { PlayerId } from "@/hub/contract";
import type { Outcome } from "./engine";

type Name = (id: PlayerId) => string;
/** What a claim is made of. */
export interface Claim {
  have: string;
  unit: string;
}

/** "cat(s)" and "[party|parties] this year" with the right ending for `n`. */
export function unitOf(unit: string, n: number): string {
  return unit.replace("(s)", n === 1 ? "" : "s").replace(/\[([^|\]]*)\|([^\]]*)\]/, (_, one: string, many: string) => (n === 1 ? one : many));
}

/** What stands above the number: "Between us we've had at least". */
export const claimStart = ({ have }: Claim): string => `Between us ${have} at least`;
/** "Between us we've had at least 9 cats". */
export const claimLine = (c: Claim, n: number): string => `${claimStart(c)} ${n} ${unitOf(c.unit, n)}`;

function list(all: readonly string[]): string {
  return all.length <= 1 ? (all[0] ?? "Nobody") : `${all.slice(0, -1).join(", ")} and ${all[all.length - 1]}`;
}

/** "Bo", "You and Bo", "Ana, Bo and Cy". */
function who(ids: readonly PlayerId[], name: Name, me?: PlayerId, you = "You"): string {
  return list([...(me !== undefined && ids.includes(me) ? [you] : []), ...ids.filter((id) => id !== me).map(name)]);
}
/** Two people, or you. */
const plural = (ids: readonly PlayerId[], me?: PlayerId): boolean => ids.length !== 1 || ids[0] === me;

/** While the numbers come in. It is a tell, too: who takes this long has something to count. Null when nobody is missing. */
export function countingLine(ids: readonly PlayerId[], name: Name, me?: PlayerId): string | null {
  const others = ids.filter((id) => id !== me);
  if (!others.length) return null;
  return others.length > 3 ? `${others.length} people are still counting.` : `${list(others.map(name))} ${others.length === 1 ? "is" : "are"} still counting.`;
}

/** Fewer than two numbers: the game waits. */
export function patienceLine(ids: readonly PlayerId[], name: Name, me?: PlayerId): string {
  const others = ids.filter((id) => id !== me);
  return others.length === 1 ? `Waiting for ${name(others[0])}. No rush.` : "Waiting for somebody else to have a number. No rush.";
}

/** Under the claim. Null when everybody is in it. */
export function withoutLine(ids: readonly PlayerId[], name: Name, me?: PlayerId): string | null {
  return !ids.length ? null : ids.length > 3 ? `Without ${ids.length} of us` : `Without ${who(ids, name, me, "you")}`;
}

/** Who stopped it. */
export function callLine({ callers, claim }: Pick<Outcome, "callers" | "claim">, name: Name, me?: PlayerId): string {
  if (!callers.length) return `${claim}, and nobody said a word.`;
  return `${who(callers, name, me)} said no way to ${claim}${callers.length > 1 ? ", together" : ""}.`;
}

/** Once the total stands. */
export function verdictLine({ callers, verdict, total, claim }: Pick<Outcome, "callers" | "verdict" | "total" | "claim">, name: Name, me?: PlayerId): string {
  if (verdict === "asleep") return "That was too high, and nobody said so.";
  if (verdict === "true") return "Nobody said a word, and nobody had to.";
  const were = `${who(callers, name, me)} ${plural(callers, me) ? "were" : "was"}`;
  if (verdict === "on-time") return `${were} right, and right on time.`;
  if (verdict === "right") return `${were} right, a little late.`;
  return total === claim ? `At least ${claim}. Exactly ${claim}. ${were} wrong.` : `${were} wrong. It was true all along.`;
}

/** Who gets what. `out`: somebody was left out of this one. */
export function gainLine({ gained }: Pick<Outcome, "gained">, name: Name, me?: PlayerId, out = false): string {
  const won = Object.keys(gained).filter((id) => gained[id] > 0);
  if (!won.length) return "Nobody gets anything.";
  const n = gained[won[0]];
  if (won.length > 3) return won.length === Object.keys(gained).length && !out ? `${n} each for everybody.` : `${n} each for ${won.length} of us.`;
  return `${n} ${won.length > 1 ? "each " : ""}for ${who(won, name, me, "you")}.`;
}

/** The thumb that was a moment too slow. Null if there was none. */
export function beatenLine({ beaten }: Pick<Outcome, "beaten">, name: Name, me?: PlayerId): string | null {
  const next = beaten[0];
  if (!next) return null;
  const by = Math.max(0.1, Math.round(next.by * 10) / 10);
  return `${next.id === me ? "You were" : `${name(next.id)} was`} ${by.toFixed(1)} seconds behind.`;
}

export interface Spotlight {
  /** "Joe", "Joe and Carol", "5 of us", "Nobody". */
  who: string;
  /** "3" or "3 each". */
  number: string;
  line: string;
  /** One more true thing about that number, or null. */
  aside: string | null;
}

/** The highest number, and what its owner owes the rest of us. */
export function spotlight({ rows, most, total }: Pick<Outcome, "rows" | "most" | "total">, name: Name, me?: PlayerId): Spotlight {
  if (!most.length) return { who: "Nobody", number: "0", line: "Not one of us. Nothing to explain.", aside: null };
  const n = rows[rows.length - 1].n;
  const them = most.length > 3 ? `${most.length} of us` : who(most, name, me);
  if (most.length === rows.length) return { who: them, number: `${n} each`, line: "The same number. Somebody explain that.", aside: null };
  const line = `${them} ${plural(most, me) ? "have" : "has"} some explaining to do.`;
  if (most.length > 1) return { who: them, number: `${n} each`, line, aside: null };
  const from = who(most, name, me, "you");
  const aside = n === total ? (n === 1 ? `The only one comes from ${from}.` : `All ${n} come from ${from}.`) : n * 2 > total ? `That's more than half of all ${total}.` : null;
  return { who: them, number: String(n), line, aside };
}
