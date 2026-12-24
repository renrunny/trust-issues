import { z } from "zod";
import { AVATAR_COUNT, CHEERS, HIDE, JOKE_MAX, LIE_MAX, MEMO_MAX, NAME_MAX, PICK_MAX, PITCH_MAX, SORT_COUNT, STREAK_MAX } from "@/game/constants";
import { ALL_STYLES } from "@/game/pacing";

const seq = z.number().int().min(0).max(1_000_000);
const pid = z.string().regex(/^p\d{1,4}$/);
const avatar = z.number().int().min(0).max(AVATAR_COUNT - 1);
const spot = z.number().int().min(0).max(HIDE.spots.length - 1);
const style = z.enum(ALL_STYLES as [string, ...string[]]);
const howtoKey = z.enum(["show", "fib", "read", "trust", "dilemma:pot", "dilemma:unique", "dilemma:rob", "memo", "face", "doors", "sort", "hot", "hide", "gift", "detector"]);

/** Everything a client may send as an action. Anything else is rejected before it reaches the rules engine. */
export const ActionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("settings"),
    patch: z
      .object({
        ages: z.enum(["kids", "teens"]).optional(),
        mode: z.enum(["mix", "pick"]).optional(),
        length: z.enum(["short", "full", "long"]).optional(),
        streak: z.number().int().min(1).max(STREAK_MAX).optional(),
        amounts: z.partialRecord(style, z.number().int().min(0).max(PICK_MAX)).optional(),
        pace: z.enum(["normal", "relaxed"]).optional(),
        prophecy: z.boolean().optional(),
        auto: z.boolean().optional(),
        howto: z.boolean().optional(),
        ending: z.enum(["detector", "last"]).optional(),
        twists: z.boolean().optional(),
        festive: z.boolean().optional(),
        styles: z.array(style).max(ALL_STYLES.length).optional(),
      })
      .strict(),
  }),
  z.object({ type: z.literal("start") }),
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
  z.object({ type: z.literal("avatar"), index: avatar.optional() }),
  z.object({ type: z.literal("howto"), want: z.boolean().optional(), knows: z.array(howtoKey).max(20).optional() }),
  z.object({ type: z.literal("gotit"), seq }),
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
  z.object({ type: z.literal("borrow"), seq, choice: z.number().int().min(0).max(9).optional() }),
  z.object({ type: z.literal("memo"), seq, text: z.string().min(1).max(MEMO_MAX * 4) }),
  z.object({ type: z.literal("memoVote"), seq, target: pid }),
  z.object({ type: z.literal("joke"), seq, text: z.string().min(1).max(JOKE_MAX * 4) }),
  z.object({ type: z.literal("faceVote"), seq, option: z.string().regex(/^[a-z]$/) }),
  z.object({ type: z.literal("faceGuess"), seq, target: pid }),
  z.object({ type: z.literal("door"), seq, choice: z.enum(["stay", "run"]) }),
  z.object({ type: z.literal("sort"), seq, answers: z.array(z.number().int().min(0).max(1)).max(SORT_COUNT) }),
  z.object({ type: z.literal("throw"), seq, pass: z.number().int().min(0).max(10_000), target: pid }),
  z.object({ type: z.literal("hide"), seq, at: spot, say: spot }),
  z.object({ type: z.literal("seek"), seq, spot }),
  z.object({ type: z.literal("pitch"), seq, text: z.string().min(1).max(PITCH_MAX * 4) }),
  z.object({ type: z.literal("take"), seq, target: pid }),
  z.object({ type: z.literal("swear"), seq, truth: z.boolean() }),
  z.object({ type: z.literal("call"), seq, truth: z.boolean() }),
  z.object({ type: z.literal("cheer"), e: z.number().int().min(0).max(CHEERS.length - 1) }),
  z.object({ type: z.literal("secret"), id: z.string().min(1).max(64), value: z.number().int().min(0).max(999) }),
]);

export const JoinSchema = z.object({ name: z.string().min(1).max(NAME_MAX * 4), avatar: avatar.optional() });

export const ActBodySchema = z.object({ action: ActionSchema });
