import { PackSchema } from "./content-schema";
import { sameAnswer } from "./text";
import type { Ages, ContentLibrary, Library } from "./types";

export class ContentValidationError extends Error {}

/** "89 fibs, 80 trivia, ..." for the content scripts. */
export function describeLibrary(lib: ContentLibrary): string {
  return [
    `${lib.fib.length} fibs`,
    `${lib.trivia.length} trivia`,
    `${lib.polls.length} polls`,
    `${lib.who.length} who-here`,
    `${lib.scales.length} scales`,
    `${lib.memos.length} wrong memos`,
    `${lib.faces.length} straight faces`,
    `${lib.sorts.length} sorting decks`,
    `${lib.gifts.length} boxes`,
    `${lib.pitches.length} things to say about them`,
  ].join(", ");
}

const emptyShelf = (): ContentLibrary => ({ fib: [], polls: [], who: [], scales: [], trivia: [], memos: [], faces: [], sorts: [], gifts: [], pitches: [] });

/**
 * Validates pack files and sorts them into two libraries, one for each age
 * group. A pack says who it is for with `pack.ages`.
 * Throws with a readable list of problems if anything is wrong.
 */
export function mergePacks(packs: { file: string; data: unknown }[]): Library {
  const library: Library = { kids: emptyShelf(), teens: emptyShelf() };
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
      ...(pack.memos ?? []),
      ...(pack.faces ?? []),
      ...(pack.sorts ?? []),
      ...(pack.gifts ?? []),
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
    for (const q of pack.sorts ?? []) {
      const unique = new Set(q.items.map((i) => i.text.toLowerCase()));
      if (unique.size !== q.items.length) problems.push(`${file}: ${q.id}: the same thing appears twice`);
      for (const side of [0, 1]) {
        if (q.items.filter((i) => i.side === side).length < 8) problems.push(`${file}: ${q.id}: each pile needs at least 8 things`);
      }
    }
    const ages = pack.pack.ages ?? "teens";
    if (pack.pack.season && pack.pitches?.length) problems.push(`${file}: a pack for one time of year can't have pitches`);
    const shelves: Ages[] = ages === "all" ? ["kids", "teens"] : [ages];
    const { season } = pack.pack;
    const dated = <T extends object>(items: T[] | undefined): T[] => (season ? (items ?? []).map((q) => ({ ...q, season })) : (items ?? []));
    for (const shelf of shelves) {
      const lib = library[shelf];
      lib.fib.push(...dated(pack.fib));
      lib.polls.push(...dated(pack.polls));
      lib.who.push(...dated(pack.who));
      lib.scales.push(...dated(pack.scales));
      lib.trivia.push(...dated(pack.trivia));
      lib.memos.push(...dated(pack.memos));
      lib.faces.push(...dated(pack.faces));
      lib.sorts.push(...dated(pack.sorts));
      lib.gifts.push(...dated(pack.gifts));
      lib.pitches.push(...(pack.pitches ?? []));
    }
  }

  if (problems.length) {
    throw new ContentValidationError(`Content problems:\n  - ${problems.join("\n  - ")}`);
  }
  return library;
}
