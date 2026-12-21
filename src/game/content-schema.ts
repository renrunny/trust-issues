/**
 * The shape of a content pack file (content/packs/*.json).
 *
 * `npm run content` checks every pack against this schema, so a typo in a
 * question is caught before the game ever runs.
 */

import { z } from "zod";
import { LIE_MAX } from "./constants";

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

export const PackSchema = z.object({
  pack: z.object({
    id,
    name: short(60),
    description: z.string().optional(),
  }),
  fib: z.array(FibSchema).optional(),
  polls: z.array(PollSchema).optional(),
  who: z.array(WhoSchema).optional(),
  scales: z.array(ScaleSchema).optional(),
  trivia: z.array(TriviaSchema).optional(),
});

export type Pack = z.infer<typeof PackSchema>;
