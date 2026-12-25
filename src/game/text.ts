/** Text clean-up and comparison for names and typed answers. */

import { LIE_MAX, NAME_MAX } from "./constants";

/** Strip control characters and collapse whitespace. */
function tidy(raw: string): string {
  return raw
    .normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202f\ufeff]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Display form of a player name, or "" if nothing usable was typed. */
export function cleanName(raw: string): string {
  const t = tidy(raw).replace(/[<>]/g, "");
  return Array.from(t).slice(0, NAME_MAX).join("").trim();
}

/**
 * Display form of a typed answer. Everything is upper-cased so the real answer
 * and the lies look identical on screen; capitalisation can't give the game away.
 */
export function cleanAnswer(raw: string): string {
  const t = tidy(raw)
    .replace(/[<>]/g, "")
    .replace(/[.!?,;:]+$/g, "")
    .trim();
  return Array.from(t).slice(0, LIE_MAX).join("").trim().toUpperCase();
}

/**
 * Display form of a joke or a Wrong Memo answer. Unlike a lie, it keeps its
 * own capitals and punctuation, because half of a punchline is punctuation.
 */
export function cleanLine(raw: string, max: number): string {
  const t = Array.from(tidy(raw).replace(/[<>]/g, "")).slice(0, max).join("").trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

const NUMBER_WORDS: Record<string, string> = {
  zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7",
  eight: "8", nine: "9", ten: "10", eleven: "11", twelve: "12", thirteen: "13", fourteen: "14",
  fifteen: "15", sixteen: "16", seventeen: "17", eighteen: "18", nineteen: "19", twenty: "20",
  thirty: "30", forty: "40", fifty: "50", sixty: "60", seventy: "70", eighty: "80", ninety: "90",
  hundred: "100", thousand: "1000", million: "1000000", dozen: "12",
};

/** Canonical form used to decide whether two answers are "the same". */
export function normalize(raw: string): string {
  let t = raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/(\d),(?=\d{3})/g, "$1")
    .replace(/[^a-z0-9. ]+/g, " ")
    .replace(/\.(?!\d)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  t = t
    .split(" ")
    .map((w) => NUMBER_WORDS[w] ?? w)
    .join(" ");
  t = t.replace(/^(a|an|the|some|his|her|their|its|your|my) /, "");
  return t.trim();
}

function singular(word: string): string {
  if (word.length > 4 && word.endsWith("ies")) return word.slice(0, -3) + "y";
  if (word.length > 3 && word.endsWith("es") && /(s|x|z|ch|sh)es$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

function stem(norm: string): string {
  return norm.split(" ").map(singular).join(" ");
}

export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = cur;
  }
  return prev[b.length];
}

/** True if two answers should be treated as one (same words, plural or not). */
export function sameAnswer(a: string, b: string): boolean {
  const na = stem(normalize(a));
  const nb = stem(normalize(b));
  return na.length > 0 && na === nb;
}

/**
 * True if a typed "lie" is really the truth: an exact match, a plural, a
 * number written another way, or a small typo of it.
 */
export function tooCloseToTruth(candidate: string, truths: readonly string[]): boolean {
  const c = stem(normalize(candidate));
  if (!c) return false;
  for (const truth of truths) {
    const t = stem(normalize(truth));
    if (!t) continue;
    if (c === t) return true;
    // Pure numbers must match exactly; "12" is a fine lie when the truth is "13".
    if (/^[\d. ]+$/.test(c) || /^[\d. ]+$/.test(t)) continue;
    const len = Math.max(c.length, t.length);
    const allowed = len >= 10 ? 2 : len >= 5 ? 1 : 0;
    if (allowed > 0 && editDistance(c, t) <= allowed) return true;
  }
  return false;
}

/** One period is enough, whoever brought it: a player called "Rob Jr.", or a joke that ends in one of its own. */
export function onePeriod(text: string): string {
  return text.replace(/(^|[^.])([.!?…])(”?)\.(?=\s|$)/g, "$1$2$3");
}
