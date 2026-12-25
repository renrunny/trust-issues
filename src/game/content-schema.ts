/**
 * The shape of a content pack file (content/packs/*.json).
 *
 * `npm run content` checks every pack against this schema, so a typo in a
 * question is caught before the game ever runs.
 */

import { z } from "zod";
import { LIE_MAX, PITCH_MAX, SORT_COUNT } from "./constants";

const id = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "ids use lowercase letters, digits and dashes");
const short = (max: number) => z.string().trim().min(1).max(max);

export const FibSchema = z.object({
  id,
  category: short(30),
  prompt: short(190).refine((p) => p.split("____").length === 2, 'prompt needs exactly one "____" blank'),
  truth: short(LIE_MAX),
  accept: z.array(short(LIE_MAX)).optional(),
  decoys: z.array(short(LIE_MAX)).min(3),
  note: short(200).optional(),
  source: z.string().optional(),
});

export const PollSchema = z.object({
  id,
  prompt: short(140),
  options: z.array(short(44)).min(3).max(5),
});

export const WhoSchema = z.object({
  id,
  prompt: short(140),
});

export const ScaleSchema = z.object({
  id,
  prompt: short(140),
  low: short(28),
  high: short(28),
});

export const TriviaSchema = z
  .object({
    id,
    category: short(30),
    question: short(170),
    options: z.array(short(44)).length(4),
    answer: z.number().int().min(0).max(3),
    note: short(200).optional(),
    source: z.string().optional(),
  });

export const MemoSchema = z.object({
  id,
  a: short(110),
  b: short(110),
});

export const FaceSchema = z.object({
  id,
  prompt: short(130),
});

const pile = z.object({ label: short(18), emoji: short(8) });

export const SortSchema = z.object({
  id,
  title: short(44),
  left: pile,
  right: pile,
  items: z
    .array(
      z.object({
        text: short(26),
        side: z.union([z.literal(0), z.literal(1)]),
        note: short(110).optional(),
      }),
    )
    .min(SORT_COUNT + 4, `a sorting deck needs at least ${SORT_COUNT + 4} things in it`),
});

export const GiftSchema = z.object({
  id,
  name: short(44),
  emoji: short(8),
  good: z.boolean(),
});

export const PackSchema = z.object({
  pack: z.object({
    id,
    name: short(60),
    description: z.string().optional(),
    /** Who may be asked these. Left out, it means "teens". */
    ages: z.enum(["kids", "teens", "all"]).optional(),
    /** Only comes out at this time of year (see SEASONS in constants.ts). */
    season: z.enum(["christmas", "new-year", "halloween"]).optional(),
  }),
  fib: z.array(FibSchema).optional(),
  polls: z.array(PollSchema).optional(),
  who: z.array(WhoSchema).optional(),
  scales: z.array(ScaleSchema).optional(),
  trivia: z.array(TriviaSchema).optional(),
  memos: z.array(MemoSchema).optional(),
  faces: z.array(FaceSchema).optional(),
  sorts: z.array(SortSchema).optional(),
  gifts: z.array(GiftSchema).optional(),
  pitches: z.array(short(PITCH_MAX)).optional(),
});

export type Pack = z.infer<typeof PackSchema>;

/* ------------------------------------------------------------------ */
/* Secrets: quick questions about yourself, asked in the lobby         */
/* ------------------------------------------------------------------ */

const named = (max: number) => short(max).refine((t) => t.split("{name}").length === 2, "say {name} exactly once");
const secretBase = { id, ages: z.enum(["kids", "teens", "all"]), ask: short(90) };

/**
 * A question that a phone asks its owner before the show. The Lie Detector
 * turns the answer into a statement about them, or into the opposite of one.
 */
export const SecretSchema = z.discriminatedUnion("kind", [
  /** Yes or no, with a sentence for each. */
  z.object({ ...secretBase, kind: z.literal("yesno"), yes: named(110), no: named(110) }),
  /** How many. `{n}` is where the number goes. */
  z
    .object({ ...secretBase, kind: z.literal("count"), say: named(110), max: z.number().int().min(5).max(200) })
    .refine((q) => q.say.split("{n}").length === 2, "say {n} exactly once"),
  /** One of a few. `{x}` is where the answer goes. */
  z
    .object({ ...secretBase, kind: z.literal("pick"), say: named(100), options: z.array(short(26)).min(3).max(4) })
    .refine((q) => q.say.split("{x}").length === 2, "say {x} exactly once"),
]);

export const SecretsSchema = z.array(SecretSchema).min(1).superRefine((all, ctx) => {
  const seen = new Set<string>();
  for (const q of all) {
    if (seen.has(q.id)) ctx.addIssue({ code: "custom", message: `id "${q.id}" is used twice` });
    seen.add(q.id);
    if (q.kind === "pick" && new Set(q.options.map((o) => o.toLowerCase())).size !== q.options.length) ctx.addIssue({ code: "custom", message: `${q.id}: duplicate options` });
  }
});
