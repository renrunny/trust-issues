/** What is on the shelf. Safe to import from anywhere: it holds no rules and no answers. */

import type { GameMeta, Options, OptionValue } from "@/hub/contract";
import { metaFor, playable } from "@/hub/facts";
import { METAS } from "./registry.generated";

export const TRUST_ISSUES = "trust-issues";

const sorted = [...METAS].sort((a, b) => (a.order ?? 1000) - (b.order ?? 1000) || a.title.localeCompare(b.title));

export function gameMeta(id: string | null | undefined): GameMeta | null {
  return sorted.find((m) => m.id === id) ?? null;
}

/** Drafts are for development only. */
export function shelf(drafts = process.env.NODE_ENV !== "production"): GameMeta[] {
  return sorted.filter((m) => m.status === "ready" || drafts);
}

/** What a room can choose from, with the numbers that hold there: games for a TV, or games for phones alone. */
export function shelfFor(pocket: boolean, drafts?: boolean): GameMeta[] {
  return shelf(drafts).flatMap((m) => (playable(m, pocket) ? [metaFor(m, pocket)] : []));
}

export function defaultOptions(meta: GameMeta): Options {
  return Object.fromEntries((meta.options ?? []).map((o) => [o.key, o.default]));
}

/** Whether `value` is something the host could have picked for this option. */
export function validOption(meta: GameMeta, key: string, value: OptionValue): boolean {
  const spec = meta.options?.find((o) => o.key === key);
  if (!spec) return false;
  return spec.type === "toggle" ? typeof value === "boolean" : spec.choices.some((c) => c.value === value);
}

/** Saved choices with the gaps filled in and anything unknown dropped. */
export function fullOptions(meta: GameMeta, saved: Options | undefined): Options {
  const out = defaultOptions(meta);
  for (const [key, value] of Object.entries(saved ?? {})) if (validOption(meta, key, value)) out[key] = value;
  return out;
}
