import { z } from "zod";
import { AVATAR_COUNT, CHEERS, HIDE, JOKE_MAX, LIE_MAX, MEMO_MAX, NAME_MAX, NOBODY, PICK_MAX, PITCH_MAX, SORT_COUNT, STREAK_MAX } from "@/game/constants";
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
  z.object({ type: z.literal("start"), tv: z.number().int().optional() }),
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
  z.object({ type: z.literal("memoVote"), seq, target: pid.or(z.literal(NOBODY)) }),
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

/* ------------------------------------------------------------------ */
/* The hub                                                             */
/* ------------------------------------------------------------------ */

const gameId = z.string().regex(/^[a-z][a-z0-9-]{1,23}$/);
const seatId = z.string().regex(/^[pb]\d{1,4}$/);
const stepLabel = z.string().max(120);
const profileId = z.string().regex(/^[A-Za-z0-9_-]{8,40}$/);
const personName = z.string().min(1).max(NAME_MAX * 4);

const HubActionSchema = z.discriminatedUnion("do", [
  z.object({ do: z.literal("open"), game: gameId }),
  z.object({ do: z.literal("shelf") }),
  z.object({ do: z.literal("option"), key: z.string().max(40), value: z.union([z.string().max(60), z.number(), z.boolean()]) }),
  z.object({ do: z.literal("swap"), a: seatId, b: seatId }),
  z.object({ do: z.literal("shuffle") }),
  z.object({ do: z.literal("order"), ids: z.array(pid).max(40) }),
  z.object({ do: z.literal("bots"), count: z.number().int().min(0).max(12) }),
  z.object({ do: z.literal("start") }),
  z.object({ do: z.literal("again") }),
  z.object({ do: z.literal("pause") }),
  z.object({ do: z.literal("resume") }),
  z.object({ do: z.literal("skip"), step: stepLabel }),
  z.object({ do: z.literal("extend"), step: stepLabel }),
  z.object({ do: z.literal("pace"), pace: z.enum(["normal", "relaxed"]) }),
  z.object({ do: z.literal("lead"), pid }),
  z.object({ do: z.literal("kick"), pid }),
  z.object({ do: z.literal("vote"), game: gameId.nullable() }),
  z.object({ do: z.literal("sit"), pid: pid.optional(), out: z.boolean() }),
  z.object({ do: z.literal("avatar"), avatar }),
  z.object({ do: z.literal("leave") }),
  z.object({ do: z.literal("carryOn"), step: stepLabel }),
  z.object({ do: z.literal("tick"), due: z.number().finite().optional() }),
  z.object({ do: z.literal("howtos"), want: z.boolean(), knows: z.array(howtoKey).max(20) }),
]);

export const CreateSchema = z.object({
  game: gameId.optional(),
  /** No TV: the room is played on phones alone. */
  pocket: z.boolean().optional(),
  /** The phone that opens it plays too, and gets the first seat. */
  first: z.object({ name: personName, avatar: avatar.optional() }).optional(),
});

export const JoinSchema = z.object({
  name: personName,
  avatar: avatar.optional(),
  /** "That's me": somebody from the house that is signed in on the TV. */
  profile: profileId.optional(),
  /** Their other phone is awake, and they are sure. */
  takeOver: z.boolean().optional(),
  /** New here, and wants to be remembered by the house. */
  keep: z.boolean().optional(),
  /** Made up by the phone, the same for every try. If an answer got lost, the next try finds the seat it made. */
  attempt: z.string().regex(/^[a-z0-9]{16,40}$/).optional(),
});

/**
 * One request to a room is one of three things: an action in Trust Issues, a
 * move in the game that is on (the game checks its shape), or something asked
 * of the hub itself.
 */
export const ActBodySchema = z.union([
  z.object({ action: ActionSchema }),
  z.object({ hub: HubActionSchema, at: z.number().int().min(0).max(1_000_000).optional(), tag: z.string().max(24).optional() }),
  z.object({ move: z.unknown(), step: stepLabel, tag: z.string().max(24).optional() }).refine((b) => b.move !== undefined),
]);

const houseName = z.string().min(1).max(120);
const passphrase = z.string().min(1).max(200);

export const HouseSchema = z.discriminatedUnion("do", [
  z.object({ do: z.literal("create"), name: houseName, pass: passphrase, room: z.string().max(8).optional() }),
  z.object({ do: z.literal("enter"), name: houseName, pass: passphrase, room: z.string().max(8).optional() }),
  z.object({ do: z.literal("leave"), room: z.string().max(8).optional() }),
  z.object({ do: z.literal("add"), name: personName, avatar }),
  z.object({ do: z.literal("edit"), id: profileId, name: personName, avatar }),
  z.object({ do: z.literal("remove"), id: profileId }),
  z.object({ do: z.literal("pass"), pass: passphrase }),
  z.object({ do: z.literal("erase"), pass: passphrase }),
]);
