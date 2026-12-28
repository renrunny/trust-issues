/** The shapes shared by the rules and both screens. */

export type PlayerId = string;

export type GameKind = "speed" | "price" | "button" | "identity" | "dive" | "cut";
/** What can be explained. */
export type HowtoKey = "show" | GameKind;
/** Games in which people make promises. */
export type VowKind = "button" | "dive" | "cut";

export type Stage = "opening" | "intro" | "play" | "finale";

export interface Settings {
  /** Tonight's games. They are always played in the order of GAME_ORDER. */
  games: GameKind[];
  /** Say how each game works the first time it comes up. */
  howto: boolean;
  /** Dares that involve phoning somebody. */
  calls: boolean;
}

/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */

export interface Question {
  id: string;
  text: string;
  /** Something for the listener to pry with. */
  nosy: string;
}

export interface Dare {
  id: string;
  text: string;
  /** Needs a phone call. */
  call?: boolean;
  /** Goes on in the background: it counts as done once it has begun. */
  slow?: boolean;
}

export interface Situation {
  id: string;
  text: string;
}

export interface Challenge {
  id: string;
  text: string;
  deck: "words" | "body";
  seconds: number;
  /** Counted out loud by the room: the performer needs this many. Without it, the room rules yes or no. */
  target?: number;
}

export interface Content {
  questions: Question[];
  dares: Dare[];
  situations: Situation[];
  challenges: Challenge[];
}

/* ------------------------------------------------------------------ */
/* People                                                              */
/* ------------------------------------------------------------------ */

export interface Stats {
  /** Promises made and kept. */
  kept: number;
  broken: number;
  /** Promises made to you that were broken. */
  jilted: number;
  /** People who read you wrong in Speed Lying. */
  fooled: number;
  /** Lies you were told in Speed Lying, and how many you believed. */
  heard: number;
  believed: number;
  read: number;
  dares: number;
  backedOut: number;
  spotted: number;
  presses: number;
  impressions: number;
  nailed: number;
  dives: number;
  gotAway: number;
  framed: number;
  deals: number;
  /** Points taken with a Grudge. */
  revenge: number;
}

export interface Player {
  id: PlayerId;
  name: string;
  /** Which hand they play. */
  hand: number;
  score: number;
  role: "player" | "audience";
  /** First game they take part in. */
  activeFrom: number;
  gone: boolean;
  stats: Stats;
  /** Lowest price they have named tonight. */
  lowest: { price: number; dare: string } | null;
}

export interface Vow {
  id: number;
  from: PlayerId;
  to: PlayerId;
  kind: VowKind;
  /** Index of the game in the running order. */
  game: number;
  kept: boolean | null;
}

export interface Grudge {
  id: number;
  holder: PlayerId;
  against: PlayerId;
  /** Index of the game it came from. */
  game: number;
  /** Index of the game it has been set to go off in. Secret until it does. */
  armed: number | null;
  spent: boolean;
}

/* ------------------------------------------------------------------ */
/* Points and moments                                                  */
/* ------------------------------------------------------------------ */

export interface Line {
  label: string;
  points: number;
}

export interface Delta {
  total: number;
  lines: Line[];
}

export interface GrudgeHit {
  holder: PlayerId;
  against: PlayerId;
  points: number;
}

export interface BookCell {
  who: PlayerId;
  judge: PlayerId;
  bell: number;
  lie: boolean;
  /** What the judge thought: true, a lie, or no answer. */
  said: "truth" | "lie" | null;
  /** The judge says the order wasn't followed, so nobody scores. */
  disputed: boolean;
}

export type HandState = "open" | "crossed";

export interface HandRow {
  id: PlayerId;
  hand: HandState;
  /** Who they swore to, if anyone. */
  to: PlayerId | null;
  kept: boolean | null;
}

export interface Palm {
  id: PlayerId;
  place: number;
  score: number;
  /** An award title nobody else has tonight. */
  title: string;
  /** Promises. */
  heart: string;
  /** Lies believed. */
  head: string;
  /** Lowest price. */
  life: string;
  fortune: string;
}

export interface Place {
  id: PlayerId;
  score: number;
  place: number;
}

export type DiveOutcome = "made" | "honest" | "framed" | "gotAway" | "caught" | "slipped";

export type Beat =
  | { t: "cast" }
  | { t: "rule" }
  /** "Say it out loud": everything that has just been sworn. */
  | { t: "vows"; kind: VowKind; rows: { from: PlayerId; to: PlayerId }[]; silent: PlayerId[] }
  | { t: "book"; cells: BookCell[]; pairs: [PlayerId, PlayerId][] }
  | {
      t: "tags";
      dare: string;
      tags: { id: PlayerId; price: number | null }[];
      performer: PlayerId | null;
      pay: number;
      spotters: PlayerId[];
    }
  | { t: "nextUp"; dare: string; quitter: PlayerId; performer: PlayerId | null; pay: number }
  | { t: "paid"; dare: string; performer: PlayerId; done: boolean; pay: number }
  | { t: "bang"; count: number; players: number }
  | { t: "hands"; rows: HandRow[]; count: number; grudges: { holder: PlayerId; against: PlayerId }[] }
  | { t: "unmask"; performer: PlayerId; as: PlayerId; right: PlayerId[]; wrong: { id: PlayerId; said: PlayerId | null }[]; no: number; of: number }
  | {
      t: "verdict";
      performer: PlayerId;
      challenge: string;
      made: boolean;
      count: number | null;
      target: number | null;
      choice: "straight" | "dive";
      calls: { id: PlayerId; dive: boolean }[];
      outcome: DiveOutcome;
      pay: number;
      to: PlayerId | null;
      no: number;
      of: number;
    }
  | {
      t: "count";
      driver: PlayerId;
      votes: { id: PlayerId; yes: boolean; swore: boolean }[];
      yes: number;
      need: number;
      passed: boolean;
      pot: number;
      /** What is left for the next driver, or 0 when that was the last chance. */
      left: number;
      deal: number;
      grudges: { holder: PlayerId; against: PlayerId }[];
    }
  | { t: "payout"; cuts: { id: PlayerId; amount: number }[]; driver: PlayerId }
  | { t: "ashes" }
  | { t: "scores"; deltas: Record<PlayerId, Delta>; grudges: GrudgeHit[] }
  | { t: "palm"; palm: Palm }
  | { t: "winner"; rows: Place[]; palms: Palm[] };

/* ------------------------------------------------------------------ */
/* Rounds                                                              */
/* ------------------------------------------------------------------ */

export interface Card {
  question: Question;
  lie: boolean;
  swaps: number;
}

interface RoundBase {
  participants: PlayerId[];
  /** Phones that have said "ready" in the step that is open. */
  ready: PlayerId[];
  beats: Beat[];
  points: Record<PlayerId, Line[]>;
  tally: Record<PlayerId, Partial<Stats>>;
  applied: boolean;
}

export interface SpeedRound extends RoundBase {
  kind: "speed";
  step: "meet" | "first" | "second" | "bell" | "reveal";
  bell: number;
  bells: number;
  /** Who faces whom, for every bell. A pair with null is the spare player. */
  table: [PlayerId, PlayerId | null][][];
  cards: Record<PlayerId, Card>;
  /** answerer -> judge -> what they thought */
  verdicts: Record<PlayerId, Record<PlayerId, "truth" | "lie">>;
  /** answerer -> judge who objected */
  disputes: Record<PlayerId, PlayerId[]>;
  book: BookCell[];
}

export interface PriceRound extends RoundBase {
  kind: "price";
  step: "bid" | "perform" | "reveal";
  auction: number;
  dare: Dare;
  /** The last performer can't be hired twice in a row. */
  resting: PlayerId | null;
  bids: Record<PlayerId, number | null>;
  guesses: Record<PlayerId, PlayerId>;
  /** Everyone who named a price, cheapest first. */
  queue: { id: PlayerId; price: number }[];
  performer: PlayerId | null;
  pay: number;
  judged: Record<PlayerId, boolean>;
}

export interface ButtonRound extends RoundBase {
  kind: "button";
  step: "vow" | "hold" | "reveal";
  /** undefined: not decided yet. null: swears to nobody. */
  vows: Record<PlayerId, PlayerId | null>;
  pressed: Record<PlayerId, boolean>;
  /** Phones that have done something. Only they are in on the pot. */
  touched: PlayerId[];
  /** What is left of the fuse in seconds, after the stretch that is burning now. Never leaves the server. */
  fuse: number;
  report: { no: number; thumb: boolean } | null;
}

export interface IdentityRound extends RoundBase {
  kind: "identity";
  step: "study" | "perform" | "match" | "reveal";
  situation: Situation;
  roles: Record<PlayerId, PlayerId>;
  order: PlayerId[];
  turn: number;
  /** guesser -> performer -> who they were being */
  guesses: Record<PlayerId, Record<PlayerId, PlayerId>>;
}

export interface DiveRound extends RoundBase {
  kind: "dive";
  step: "deal" | "act" | "rule" | "accuse" | "reveal";
  order: PlayerId[];
  turn: number;
  challenge: Challenge;
  /** Goes up when the challenge is swapped. It is part of the step's name, so that a late bet can't land on the wrong one. */
  challengeNo: number;
  rerolled: boolean;
  choice: "straight" | "dive" | null;
  vows: Record<PlayerId, PlayerId | null>;
  bets: Record<PlayerId, boolean>;
  counts: Record<PlayerId, number>;
  judged: Record<PlayerId, boolean>;
  calls: Record<PlayerId, boolean>;
}

export interface CutRound extends RoundBase {
  kind: "cut";
  step: "offer" | "vote" | "reveal";
  pot: number;
  deal: number;
  driver: PlayerId;
  drove: PlayerId[];
  cuts: Record<PlayerId, number>;
  demands: Record<PlayerId, number>;
  vows: Record<PlayerId, PlayerId | null>;
  votes: Record<PlayerId, boolean>;
}

export type Round = SpeedRound | PriceRound | ButtonRound | IdentityRound | DiveRound | CutRound;

export interface GameState {
  settings: Settings;
  /** In the order they sat down. */
  players: Player[];
  /** For everything that should come out the same whenever it is worked out again. */
  salt: number;
  stage: Stage;
  /** Goes up at every new moment. */
  seq: number;
  /** How long the open step lasts, in seconds. */
  seconds: number;
  playlist: GameKind[];
  index: number;
  round: Round | null;
  stageBeats: Beat[];
  beat: number;
  introsSeen: HowtoKey[];
  introReady: PlayerId[];
  vows: Vow[];
  grudges: Grudge[];
  nextNo: number;
  /** What is still to be dealt tonight, freshest first. */
  decks: Content;
}

/* ------------------------------------------------------------------ */
/* Actions                                                             */
/* ------------------------------------------------------------------ */

export type Move =
  /** "I'm ready", "Got it", "I'm done", "Lock it in": whatever the step means by it. */
  | { type: "ready" }
  | { type: "grudge"; id: number; on: boolean }
  /* Speed Lying */
  | { type: "swap" }
  | { type: "call"; who: PlayerId; lie: boolean }
  | { type: "dispute"; who: PlayerId; on: boolean }
  /* Everyone Has a Price */
  | { type: "bid"; price: number | null }
  | { type: "spot"; target: PlayerId }
  | { type: "quit" }
  /* Did they do it? Price and Taking a Dive */
  | { type: "judge"; yes: boolean }
  /* Promises */
  | { type: "vow"; to: PlayerId | null }
  | { type: "press"; on: boolean }
  /* Identity Theft */
  | { type: "who"; performer: PlayerId; as: PlayerId }
  /* Taking a Dive */
  | { type: "reroll" }
  | { type: "deal"; choice: "straight" | "dive" }
  | { type: "bet"; make: boolean }
  | { type: "count"; n: number }
  | { type: "accuse"; dive: boolean }
  /* Cut Me In */
  | { type: "cut"; cuts: Record<PlayerId, number> }
  | { type: "demand"; amount: number }
  | { type: "vote"; yes: boolean };

/* ------------------------------------------------------------------ */
/* What a screen receives                                              */
/* ------------------------------------------------------------------ */

export interface PublicPlayer {
  id: PlayerId;
  name: string;
  hand: number;
  score: number;
  rank: number;
  role: "player" | "audience";
  connected: boolean;
  /** Joined mid-game: plays from the next one. */
  waiting: boolean;
  /** Unspent Grudges they hold. Everybody saw them being handed out. */
  grudges: number;
}

export interface IntroView {
  kind: GameKind;
  /** It comes with an explanation. */
  first: boolean;
  /** Players who could set a Grudge to go off in this game. */
  strikers: PlayerId[];
  ready: PlayerId[];
  final: boolean;
}

interface RoundViewBase {
  participants: PlayerId[];
  /** Who has finished the step that is open. */
  done: PlayerId[];
  beats: Beat[];
}

export interface SpeedView extends RoundViewBase {
  kind: "speed";
  step: SpeedRound["step"];
  bell: number;
  bells: number;
  pairs: [PlayerId, PlayerId][];
  spare: { id: PlayerId; watches: [PlayerId, PlayerId] } | null;
  my?: {
    partner: PlayerId | null;
    /** Watching somebody else's pair this time. */
    watching: [PlayerId, PlayerId] | null;
    role: "answer" | "listen" | "rest";
    /** Who I'm listening to. */
    subject: PlayerId | null;
    card?: { text: string; lie: boolean; canSwap: boolean };
    nosy?: string;
    said?: "truth" | "lie";
    results?: { who: PlayerId; lie: boolean; said: "truth" | "lie" | null; disputed: boolean }[];
    /** How my own story went down. */
    own?: { judge: PlayerId; lie: boolean; said: "truth" | "lie" | null };
  };
}

export interface PriceView extends RoundViewBase {
  kind: "price";
  step: PriceRound["step"];
  auction: number;
  of: number;
  dare: string;
  slow: boolean;
  resting: PlayerId | null;
  performer: PlayerId | null;
  pay: number;
  my?: { bid?: number | null; guess?: PlayerId; judged?: boolean };
}

export interface ButtonView extends RoundViewBase {
  kind: "button";
  step: ButtonRound["step"];
  pot: number;
  report: { no: number; thumb: boolean } | null;
  my?: { vow?: PlayerId | null; pressed: boolean; touched: boolean };
}

export interface IdentityView extends RoundViewBase {
  kind: "identity";
  step: IdentityRound["step"];
  situation: string;
  order: PlayerId[];
  turn: number;
  performer: PlayerId | null;
  my?: { as: PlayerId; guesses: Record<PlayerId, PlayerId> };
}

export interface DiveView extends RoundViewBase {
  kind: "dive";
  step: DiveRound["step"];
  turn: number;
  of: number;
  performer: PlayerId;
  challenge: string;
  challengeNo: number;
  target: number | null;
  seconds: number;
  /** The room's count so far. */
  count: number;
  /** Who the performer swore to. null: nobody. undefined: not said yet. */
  swore?: PlayerId | null;
  my?: {
    choice?: "straight" | "dive" | null;
    canReroll?: boolean;
    vow?: PlayerId | null;
    bet?: boolean;
    count?: number;
    judged?: boolean;
    call?: boolean;
  };
}

export interface CutView extends RoundViewBase {
  kind: "cut";
  step: CutRound["step"];
  pot: number;
  deal: number;
  deals: number;
  driver: PlayerId;
  need: number;
  cuts: Record<PlayerId, number>;
  demands: Record<PlayerId, number>;
  sworn: PlayerId[];
  my?: { vow?: boolean; vote?: boolean };
}

export type RoundView = SpeedView | PriceView | ButtonView | IdentityView | DiveView | CutView;

/** Named as in the show's first version, where it was everything a screen knew. The hub now knows the rest. */
export interface ClientView {
  stage: Stage;
  seq: number;
  players: PublicPlayer[];
  me: {
    kind: "tv" | "player" | "audience";
    id?: PlayerId;
    grudges: { id: number; against: PlayerId; armed: boolean }[];
  };
  progress: { game: number; of: number };
  playlist: GameKind[];
  intro: IntroView | null;
  /** Moments of the opening and the finale that have been shown so far. */
  beats: Beat[];
  moreBeats: boolean;
  round: RoundView | null;
}

/** What the TV's scenes work with. `night` is different for every game played, so that she doesn't repeat herself. */
export interface ShowView extends ClientView {
  night: string;
}
