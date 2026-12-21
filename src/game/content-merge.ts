import { PackSchema } from "./content-schema";
import { sameAnswer } from "./text";
import type { ContentLibrary } from "./types";

export class ContentValidationError extends Error {}

/**
 * Validates pack files and merges them into one library.
 * Throws with a readable list of problems if anything is wrong.
 */
export function mergePacks(packs: { file: string; data: unknown }[]): ContentLibrary {
  const lib: ContentLibrary = { fib: [], polls: [], who: [], scales: [], trivia: [] };
  const problems: string[] = [];
  const seen = new Map<string, string>();

  for (const { file, data } of packs) {
    const parsed = PackSchema.safeParse(data);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        problems.push(`${file}: ${issue.path.join(".") || "(root)"}: ${issue.message}`);
      }
      continue;
    }
    const pack = parsed.data;
    const all = [
      ...(pack.fib ?? []),
      ...(pack.polls ?? []),
      ...(pack.who ?? []),
      ...(pack.scales ?? []),
      ...(pack.trivia ?? []),
    ];
    for (const item of all) {
      const before = seen.get(item.id);
      if (before) problems.push(`${file}: id "${item.id}" is already used in ${before}`);
      seen.set(item.id, file);
    }
    for (const q of pack.fib ?? []) {
      const truths = [q.truth, ...(q.accept ?? [])];
      for (const d of q.decoys) {
        if (truths.some((t) => sameAnswer(t, d))) problems.push(`${file}: ${q.id}: decoy "${d}" is the same as the truth`);
      }
      const unique = new Set(q.decoys.map((d) => d.toLowerCase()));
      if (unique.size !== q.decoys.length) problems.push(`${file}: ${q.id}: duplicate decoys`);
    }
    for (const q of pack.trivia ?? []) {
      const unique = new Set(q.options.map((o) => o.toLowerCase()));
      if (unique.size !== q.options.length) problems.push(`${file}: ${q.id}: duplicate options`);
    }
    lib.fib.push(...(pack.fib ?? []));
    lib.polls.push(...(pack.polls ?? []));
    lib.who.push(...(pack.who ?? []));
    lib.scales.push(...(pack.scales ?? []));
    lib.trivia.push(...(pack.trivia ?? []));
  }

  if (problems.length) {
    throw new ContentValidationError(`Content problems:\n  - ${problems.join("\n  - ")}`);
  }
  return lib;
}
