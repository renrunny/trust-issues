/**
 * What the host can choose before a show: who it is for, how it is put
 * together, and what comes out of that (how many rounds, how many minutes).
 *
 * Safe to import from both the server and the browser. The running order
 * itself is drawn in playlist.ts, on the server only.
 */

import { PICK_MAX, ROUNDS_MAX, STREAK_MAX } from "./constants";
import { ALL_STYLES, paceFactor, stylesOf } from "./pacing";
import type { AgeKey, Ages, RoundKind, Settings } from "./types";

/** What changes along with the ages. Everything here can still be changed by hand afterwards. */
type AgeDefaults = Pick<Settings, AgeKey>;
const AGE_KEYS: readonly AgeKey[] = ["length", "pace", "prophecy", "styles"];

export const AGE_DEFAULTS: Record<Ages, AgeDefaults> = {
  teens: { length: "full", pace: "normal", prophecy: true, styles: ALL_STYLES.slice() },
  kids: {
    length: "short",
    // Half as much time again, for small thumbs and for being read to.
    pace: "relaxed",
    // Voting on who will come last is funnier when nobody is six.
    prophecy: false,
    // Out of the hat: the two games where everything hangs on typing something
    // clever, and the one about robbing each other. One tap puts them back.
    styles: ALL_STYLES.filter((k) => k !== "memo" && k !== "face" && k !== "dilemma"),
  },
};

export const DEFAULT_SETTINGS: Settings = {
  ages: "teens",
  mode: "mix",
  streak: 1,
  amounts: {},
  auto: true,
  howto: true,
  ending: "detector",
  twists: true,
  festive: true,
  byHand: [],
  ...AGE_DEFAULTS.teens,
};

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Whether a setting is something else than what comes with the ages. */
const isOwn = (s: Settings, key: AgeKey) => !same(s[key], AGE_DEFAULTS[s.ages][key]);

/**
 * Settings with every gap filled in: a room saved before a setting existed gets
 * its default. Except for the closing act and the twists. A TV that was open
 * before those existed can't draw them, and its room keeps the show it knows.
 */
export function withDefaults(settings: Partial<Settings>): Settings {
  const s: Settings = {
    ...DEFAULT_SETTINGS,
    ending: "last",
    twists: false,
    ...settings,
    styles: stylesOf(settings),
    streak: clampStreak(settings.streak ?? 1),
    amounts: cleanAmounts(settings.amounts ?? {}),
  };
  return { ...s, byHand: settings.byHand ?? AGE_KEYS.filter((key) => isOwn(s, key)) };
}

export function clampStreak(n: number): number {
  return Math.min(STREAK_MAX, Math.max(1, Math.round(n) || 1));
}

/** Only real games, only sensible numbers, and no more rounds in all than a night can hold. */
export function cleanAmounts(amounts: Partial<Record<RoundKind, number>>): Partial<Record<RoundKind, number>> {
  const out: Partial<Record<RoundKind, number>> = {};
  let left: number = ROUNDS_MAX;
  for (const kind of ALL_STYLES) {
    const n = Math.min(left, PICK_MAX, Math.max(0, Math.floor(amounts[kind] ?? 0)));
    if (n > 0) out[kind] = n;
    left -= n;
  }
  return out;
}

/** Where "I'll choose" starts from: one round of everything that was in the hat. */
export function oneOfEach(styles: readonly RoundKind[]): Partial<Record<RoundKind, number>> {
  return Object.fromEntries(styles.map((k) => [k, 1]));
}

/**
 * Settings for another age group. What the host set by hand stays as it is,
 * there and back again. Everything else takes the new group's default.
 */
function changeAges(settings: Settings, ages: Ages): Settings {
  const kept = Object.fromEntries(settings.byHand.map((key) => [key, settings[key]]));
  const next: Settings = { ...settings, ...structuredClone(AGE_DEFAULTS[ages]), ...kept, ages };
  // A list that is still the one the host was handed to start from goes along with the hat.
  if (same(settings.amounts, cleanAmounts(oneOfEach(settings.styles)))) next.amounts = oneOfEach(next.styles);
  return next;
}

/**
 * Settings with one change made to them. The server decides with this, and the
 * settings screen uses it to show a change before the server has answered.
 */
export function patchSettings(settings: Partial<Settings>, patch: Partial<Settings>): Settings {
  const before = withDefaults(settings);
  // First, because new ages bring settings of their own along. Anything else in the same patch still wins.
  const s = patch.ages && patch.ages !== before.ages ? changeAges(before, patch.ages) : before;
  const next = withDefaults({ ...s, ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) });
  next.byHand = AGE_KEYS.filter((key) => (patch[key] === undefined ? s.byHand.includes(key) : isOwn(next, key)));
  // Something to start from, the first time.
  if (patch.mode === "pick" && !patch.amounts && !amountTotal(next.amounts)) next.amounts = oneOfEach(next.styles);
  return next;
}

/* ------------------------------------------------------------------ */
/* How big a show is                                                   */
/* ------------------------------------------------------------------ */

/** Rounds in a show that draws its own games. Rounds in a row can round this up or down a little. */
export const SHOW_ROUNDS: Record<Settings["length"], number> = { short: 6, full: 14, long: 28 };

/** The Lie Detector comes on top of whatever else is played, and only ever once. */
export function closes(s: Pick<Settings, "ending">): boolean {
  return s.ending === "detector";
}

/**
 * How many times a game is drawn from the hat, not counting The Lie Detector.
 * Playing each one several times in a row means fewer different games, not a
 * longer night. There are always at least two, or it wouldn't be a mix.
 */
export function drawsFor(length: Settings["length"], streak: number, ending: Settings["ending"] = "last"): number {
  return Math.max(2, Math.round((SHOW_ROUNDS[length] - (ending === "detector" ? 1 : 0)) / streak));
}

export function amountTotal(amounts: Settings["amounts"]): number {
  return Object.values(amounts).reduce((sum, n) => sum + (n ?? 0), 0);
}

export function roundsOf(s: Settings): number {
  const drawn = s.mode === "pick" ? amountTotal(s.amounts) : drawsFor(s.length, s.streak, s.ending) * s.streak;
  return drawn && drawn + (closes(s) ? 1 : 0);
}

/** How many acts a show has: enough to tell a story that long, and never a break in the middle of a run. */
export function actsFor(rounds: number, blocks: number): number {
  return Math.min(Math.max(1, blocks), rounds <= 4 ? 1 : rounds <= 9 ? 2 : rounds <= 21 ? 3 : 4);
}

/** The same for a show that hasn't been drawn up yet. */
export function actsOf(s: Settings): number {
  const blocks = s.mode === "pick" ? Object.values(s.amounts).reduce((sum, n) => sum + Math.ceil((n ?? 0) / s.streak), 0) : drawsFor(s.length, s.streak, s.ending);
  return actsFor(roundsOf(s), blocks + (closes(s) ? 1 : 0));
}

/**
 * Seconds one round takes, title card to scores, for a group that uses about
 * two thirds of each clock. Measured with `npm run length`.
 */
const ROUND_SECONDS: Record<RoundKind, number> = {
  fib: 125,
  read: 60,
  trust: 55,
  dilemma: 65,
  memo: 95,
  face: 115,
  doors: 75,
  sort: 60,
  hot: 75,
  hide: 90,
  gift: 95,
  // Eight statements for four players.
  detector: 160,
};
/** The opening and the finale. */
const FRAME_SECONDS = 95;
/** Voting on who comes last, and hearing about it. */
const PROPHECY_SECONDS = 25;
/** Standings between two acts. */
const BOARD_SECONDS = 9;

/** About how long one round of a game takes, to print next to it: "2 min", or "1½ min". */
export function roundMinutes(kind: RoundKind, relaxed: boolean): string {
  const halves = Math.max(2, Math.round((ROUND_SECONDS[kind] * paceFactor({ pace: relaxed ? "relaxed" : "normal" })) / 30));
  return `${Math.floor(halves / 2)}${halves % 2 ? "½" : ""} min`;
}

/** Roughly how long the show lasts, in minutes. */
export function showMinutes(settings: Settings): number {
  const rounds = roundsOf(settings);
  if (!rounds) return 0;
  let seconds = FRAME_SECONDS + (settings.prophecy ? PROPHECY_SECONDS : 0) + (actsOf(settings) - 1) * BOARD_SECONDS;
  if (settings.mode === "pick") {
    for (const kind of ALL_STYLES) seconds += (settings.amounts[kind] ?? 0) * ROUND_SECONDS[kind];
  } else {
    // The mix isn't known yet, so this is an average of what is in the hat.
    const each = settings.styles.reduce((sum, k) => sum + ROUND_SECONDS[k], 0) / settings.styles.length;
    seconds += (rounds - (closes(settings) ? 1 : 0)) * each;
  }
  if (closes(settings)) seconds += ROUND_SECONDS.detector;
  return Math.max(1, Math.round((seconds * paceFactor(settings)) / 60));
}
