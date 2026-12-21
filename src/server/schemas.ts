import { z } from "zod";
import { LIE_MAX, NAME_MAX } from "@/game/constants";

const seq = z.number().int().min(0).max(1_000_000);
const pid = z.string().regex(/^p\d{1,4}$/);

/** Everything a client may send as an action. Anything else is rejected before it reaches the rules engine. */
export const ActionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("settings"),
    patch: z
      .object({
        length: z.enum(["short", "full"]).optional(),
        pace: z.enum(["normal", "relaxed"]).optional(),
        prophecy: z.boolean().optional(),
      })
      .strict(),
  }),
  z.object({ type: z.literal("start"), exclude: z.array(z.string().max(80)).max(1000).optional() }),
  z.object({ type: z.literal("next"), seq }),
  z.object({ type: z.literal("skip"), seq }),
  z.object({ type: z.literal("extend"), seq }),
  z.object({ type: z.literal("pause"), seq }),
  z.object({ type: z.literal("resume"), seq }),
  z.object({ type: z.literal("kick"), pid }),
  z.object({ type: z.literal("remote"), pid, on: z.boolean() }),
  z.object({ type: z.literal("again") }),
  z.object({ type: z.literal("abort") }),
  z.object({ type: z.literal("tick"), seq }),
  z.object({ type: z.literal("avatar") }),
  z.object({ type: z.literal("leave") }),
  z.object({ type: z.literal("prophecy"), seq, target: pid }),
  z.object({ type: z.literal("lie"), seq, text: z.string().min(1).max(LIE_MAX * 4) }),
  z.object({ type: z.literal("pick"), seq, option: z.string().regex(/^[a-z]$/) }),
  z.object({ type: z.literal("like"), seq, option: z.string().regex(/^[a-z]?$/) }),
  z.object({ type: z.literal("ratVote"), seq, target: pid }),
  z.object({ type: z.literal("read"), seq, own: z.number().int().min(0).max(20), guess: z.number().int().min(0).max(20) }),
  z.object({ type: z.literal("trust"), seq, target: pid }),
  z.object({ type: z.literal("answer"), seq, choice: z.number().int().min(0).max(9) }),
  z.object({ type: z.literal("dilemma"), seq, choice: z.string().min(1).max(8) }),
]);

export const JoinSchema = z.object({ name: z.string().min(1).max(NAME_MAX * 4) });

export const ActBodySchema = z.object({ action: ActionSchema });
