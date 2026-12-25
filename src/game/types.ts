/**
 * Shared types for Trust Issues.
 *
 * Two families of types live here:
 *  - `GameState` and friends: the authoritative room state. It is stored on the
 *    server only and contains every secret (real answers, who wrote what,
 *    hashed tokens).
 *  - `ClientView` and friends: what one screen is allowed to see right now.
 *    The server builds a view per viewer (see view.ts); secrets are simply
 *    never copied into it until the reveal reaches them.
 */

export type PlayerId = string;

/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */

/** A time of year with questions of its own. When each one falls is in constants.ts. */
export type SeasonId = "christmas" | "new-year" | "halloween";

/** What every piece of content has in common. */
interface ContentBase {
  id: string;
  /** Set for questions that only come out at one time of year. */
  season?: SeasonId;
}

export interface FibQ extends ContentBase {
  category: string;
  /** Sentence containing "____" where the answer goes. */
  prompt: string;
  truth: string;
  /** Other spellings of the truth that players may not submit as a "lie". */
  accept?: string[];
  /** House lies used when the room is small or someone doesn't answer. */
  decoys: string[];
  /** One-line "yes, really" shown with the truth. */
  note?: string;
  source?: string;
}

export interface PollQ extends ContentBase {
  prompt: string;
  options: string[];
}

export interface WhoQ extends ContentBase {
  /** "Who here ..." question; the players are the options. */
  prompt: string;
}

export interface ScaleQ extends ContentBase {
  prompt: string;
  /** Label for 1. */
  low: string;
  /** Label for 10. */
  high: string;
}

export interface TriviaQ extends ContentBase {
  category: string;
  question: string;
  options: string[];
  /** Index of the correct option. */
  answer: number;
  note?: string;
  source?: string;
}

/** Wrong Memo: two questions whose answers could pass for each other. Either can be the real one. */
export interface MemoQ extends ContentBase {
  a: string;
  b: string;
}

/** Straight Face: a setup that everyone writes a punchline for. */
export interface FaceQ extends ContentBase {
  prompt: string;
}

export interface SortItem {
  text: string;
  /** 0 = the left pile, 1 = the right pile. */
  side: 0 | 1;
  /** One line shown if this turns out to be one the room got wrong. */
  note?: string;
}

/** Sort Yourself Out: two piles and the things that belong in them. */
export interface SortQ extends ContentBase {
  /** Shown on the title card, e.g. "Dog breed or cheese?" */
  title: string;
  left: { label: string; emoji: string };
  right: { label: string; emoji: string };
  items: SortItem[];
}

/** White Lie Elephant: something that might be in a box. */
export interface GiftQ extends ContentBase {
  name: string;
  emoji: string;
  /** Treasure if true, junk if not. */
  good: boolean;
}

/** A quick question that a phone asks its owner in the lobby (content/secrets.json). */
export type SecretQ = { id: string; ages: Ages | "all"; ask: string } & (
  | { kind: "yesno"; yes: string; no: string }
  | { kind: "count"; say: string; max: number }
  | { kind: "pick"; say: string; options: string[] }
);

export interface ContentLibrary {
  fib: FibQ[];
  polls: PollQ[];
  who: WhoQ[];
  scales: ScaleQ[];
  trivia: TriviaQ[];
  memos: MemoQ[];
  faces: FaceQ[];
  sorts: SortQ[];
  gifts: GiftQ[];
  /** White Lie Elephant: things to say about a box when nothing comes to mind. */
  pitches: string[];
}

/** Who the show is for: "kids" is 5 and up, "teens" is 15 and up. They share no questions. */
export type Ages = "kids" | "teens";

/** Every question there is, sorted by who it is for. */
export type Library = Record<Ages, ContentLibrary>;

/* ------------------------------------------------------------------ */
/* Settings and players                                                */
/* ------------------------------------------------------------------ */

export interface Settings {
  /** Who is playing. Decides which questions there are. */
  ages: Ages;
  /** "mix": the show draws its own games from `styles`. "pick": exactly the ones in `amounts`, shuffled. */
  mode: "mix" | "pick";
  /** For a mix: how long the show is. */
  length: "short" | "full" | "long";
  /** How many rounds of a game are played in a row before the next one comes up. */
  streak: number;
  /** For a "pick" show: how many rounds of each game. */
  amounts: Partial<Record<RoundKind, number>>;
  pace: "normal" | "relaxed";
  /** Pre-game "who is doomed to finish last" prediction. Cosmetic only. */
  prophecy: boolean;
  /** Reveals, title cards and standings move on by themselves. Next still works. */
  auto: boolean;
  /** For a mix: which games may turn up in the show. */
  styles: RoundKind[];
  /** Explain a game before its first round to anyone who hasn't seen it. */
  howto: boolean;
  /** How the show ends: with The Lie Detector, or with the last game drawn (a Fib, if Fib is in). */
  ending: "detector" | "last";
  /** Now and then a round has a rule of its own. Never for a game that somebody is still learning. */
  twists: boolean;
  /** Bring out the questions that belong to the time of year. */
  festive: boolean;
  /** Which of the settings that come with the ages the host has set to something else. Those stay put when the ages change. */
  byHand: AgeKey[];
}

/** The settings that have a different default for every age group. */
export type AgeKey = "length" | "pace" | "prophecy" | "styles";

/**
 * Something that can be explained once: a game, one of the three Dilemmas
 * (each has rules of its own), or the show as a whole.
 */
export type HowtoKey = "show" | Exclude<RoundKind, "dilemma"> | `dilemma:${DilemmaKind}`;

export interface PlayerStats {
  /** Players fooled by my lies. */
  fooled: number;
  /** Times I picked a lie. */
  fellFor: number;
  /** Times I found the truth. */
  truths: number;
  /** Hearts my lies received. */
  likes: number;
  /** Room reads that scored. */
  reads: number;
  /** Trivia answers right. */
  trivia: number;
  /** Times another player bet on my brain. */
  trustedBy: number;
  /** Times I bet on my own brain. */
  selfTrust: number;
  /** Times I chose the selfish option in a dilemma. */
  betrayals: number;
  /** Times I correctly accused the Rat. */
  ratCatches: number;
  /** 1 if I escaped as the Rat. */
  ratEscapes: number;
  /** Votes my jokes received in Straight Face. */
  laughs: number;
  /** Times I found the person with the wrong memo. */
  spotted: number;
  /** Players I fooled while holding the wrong memo. */
  blended: number;
  /** Times the alarm caught me in One More Door. */
  alarms: number;
  /** Things I sorted into the right pile. */
  sorted: number;
  /** Times the Hot Goods went off in my hands. */
  booms: number;
  /** Times I was never found in Hide and Sneak. */
  hidden: number;
  /** People who took my junk in White Lie Elephant. */
  conned: number;
  /** Statements I called right in The Lie Detector. */
  calls: number;
}

export interface Player {
  id: PlayerId;
  name: string;
  avatar: number;
  /** SHA-256 of the player's secret token. The token itself is never stored. */
  tokenHash: string;
  score: number;
  role: "player" | "audience";
  joinedAt: number;
  /** Playlist index from which this player takes part (late joiners start at the next question). */
  activeFrom: number;
  /** May press the host's Next / Skip buttons from their phone. */
  remote: boolean;
  /** Removed by the host or left; kept so scores and history still resolve. */
  gone: boolean;
  /** False once they have asked to skip the how-to-play cards. */
  howto?: boolean;
  /** What this player's phone says they have already had explained. */
  knows?: HowtoKey[];
  /** What they told their phone about themselves in the lobby. The Lie Detector uses them up. */
  secrets?: { id: string; value: number }[];
  /** Secrets that have been on the TV. The room knows those, so the phone never asks again. */
  asked?: string[];
  stats: PlayerStats;
}

/* ------------------------------------------------------------------ */
/* Playlist                                                            */
/* ------------------------------------------------------------------ */

export type DilemmaKind = "pot" | "unique" | "rob";
export type ReadKind = "poll" | "who" | "scale";

interface ItemBase {
  /** Which act of the show this belongs to, counting from 1. */
  act: number;
  /** Point multiplier. */
  mult: number;
  /** This round may get a rule of its own, if everybody knows the game by then. */
  shake?: boolean;
}

/** A rule of its own for one round. See twists.ts. */
export type TwistId = "golden" | "underdog" | "noself" | "three" | "clean" | "vault" | "fuses" | "swap";

export type PlaylistItem =
  | (ItemBase & { kind: "fib"; q: FibQ; rat: boolean; final: boolean })
  | (ItemBase & { kind: "read"; sub: "poll"; q: PollQ })
  | (ItemBase & { kind: "read"; sub: "who"; q: WhoQ })
  | (ItemBase & { kind: "read"; sub: "scale"; q: ScaleQ })
  | (ItemBase & { kind: "trust"; q: TriviaQ })
  | (ItemBase & { kind: "dilemma"; sub: DilemmaKind })
  /** `real` says which of the two questions the room gets; the odd one out gets the other. */
  | (ItemBase & { kind: "memo"; q: MemoQ; real: "a" | "b" })
  | (ItemBase & { kind: "face"; q: FaceQ })
  | (ItemBase & { kind: "doors" })
  /** `q.items` is already cut down to the ones this round uses, in order. */
  | (ItemBase & { kind: "sort"; q: SortQ })
  | (ItemBase & { kind: "hot" })
  | (ItemBase & { kind: "hide" })
  /** More gifts than anyone needs: how many get dealt depends on who is in the room by then. */
  | (ItemBase & { kind: "gift"; gifts: GiftQ[]; lines: string[] })
  /** `facts` are for anyone the show knows too little about. */
  | (ItemBase & { kind: "detector"; facts: FibQ[] })
  | (ItemBase & { kind: "board"; title: string });

export type RoundKind = "fib" | "read" | "trust" | "dilemma" | "memo" | "face" | "doors" | "sort" | "hot" | "hide" | "gift" | "detector";

/* ------------------------------------------------------------------ */
/* Scoring                                                             */
/* ------------------------------------------------------------------ */

export interface DeltaPart {
  label: string;
  pts: number;
}

export interface Delta {
  total: number;
  parts: DeltaPart[];
}

export type Deltas = Record<PlayerId, Delta>;

export type StatAdds = Record<PlayerId, Partial<PlayerStats>>;

/* ------------------------------------------------------------------ */
/* Reveal beats: one screenful each                                    */
/* ------------------------------------------------------------------ */

export interface StandingRow {
  id: PlayerId;
  place: number;
  score: number;
  /** In the finale: the place they were in when the room last saw the scores. */
  was?: number;
}

export interface ProphecyVerdict {
  id: PlayerId;
  place: number;
  outcome: "fulfilled" | "escaped" | "defied";
}

export type Beat =
  // Fib
  | { t: "fibLie"; text: string; pickers: PlayerId[]; authors: PlayerId[]; house: boolean; likes: number; /** Authors who borrowed it from the house. */ borrowed?: PlayerId[] }
  | { t: "fibTruth"; text: string; pickers: PlayerId[]; note?: string }
  | { t: "fibLeft"; items: { text: string; authors: PlayerId[]; likes: number }[] }
  | { t: "ratAlert" }
  | { t: "ratReveal"; ratId: PlayerId; accusers: PlayerId[]; votes: Record<PlayerId, PlayerId>; caught: boolean }
  // Read the Room
  | { t: "readTally"; counts: PlayerId[][]; top: number[] }
  | { t: "readGuesses"; guesses: Record<PlayerId, number>; result: Record<PlayerId, "top" | "near" | "miss"> }
  | { t: "scaleTally"; values: Record<PlayerId, number>; avg: number }
  | { t: "scaleGuesses"; guesses: Record<PlayerId, number>; off: Record<PlayerId, number>; avg: number }
  // Trust Fall
  | { t: "trustAnswer"; answers: Record<PlayerId, number | null>; correct: number; note?: string }
  // Dilemma
  | { t: "dilemmaChoices"; choices: Record<PlayerId, string | null> }
  | { t: "dilemmaOutcome"; headline: string; lines: string[]; winners: PlayerId[]; losers: PlayerId[] }
  // Wrong Memo
  | { t: "memoVotes"; votes: Record<PlayerId, PlayerId> }
  | {
      t: "memoReveal";
      /** Null if the odd one out left the room before the end, or if there never was one. */
      oddId: PlayerId | null;
      /** There never was one: everybody got the same question. */
      clean?: boolean;
      /** The question they were given. */
      question: string;
      spotted: PlayerId[];
      fooled: PlayerId[];
    }
  // Straight Face. The winning joke appears first, unsigned, so the room can guess.
  | { t: "faceTop"; text: string; voters: PlayerId[]; /** Other jokes got just as many votes. */ tied?: boolean }
  | { t: "faceUnmask"; text: string; authors: PlayerId[]; guesses: Record<PlayerId, PlayerId>; right: PlayerId[] }
  | { t: "faceRest"; items: { text: string; authors: PlayerId[]; votes: number; /** Got as many votes as the one that went first, and is paid the same. */ tied?: boolean }[] }
  | { t: "faceSilence" }
  // One More Door
  | {
      t: "doorsTurn";
      door: number;
      ran: PlayerId[];
      stayed: PlayerId[];
      /** Didn't choose in time: out, with nothing. */
      froze: PlayerId[];
      /** The chance of an alarm that was rolled, in percent. */
      risk: number;
      alarm: boolean;
      /** What everyone holds or got away with after this door, before the multiplier. */
      bags: Record<PlayerId, number>;
      over: boolean;
    }
  // Sort Yourself Out
  | { t: "sortResult"; right: Record<PlayerId, number>; wrong: Record<PlayerId, number> }
  | { t: "sortTricky"; items: { text: string; side: 0 | 1; wrong: number; of: number; note?: string }[] }
  // Hot Goods
  | {
      t: "hotBoom";
      lot: number;
      victim: PlayerId;
      /** Who had thrown it to them. */
      by?: PlayerId;
      /** What the victim had made from this parcel, now gone. */
      lost: number;
      /** What everyone has so far, before the multiplier. */
      bags: Record<PlayerId, number>;
      passes: number;
      over: boolean;
    }
  // Hide and Sneak
  | { t: "hideSearch"; spot: number; no: number; of: number; seekers: PlayerId[]; found: PlayerId[] }
  | {
      t: "hideSafe";
      safe: { id: PlayerId; at: number }[];
      /** Survivors who had told the room exactly where they were. */
      honest: PlayerId[];
      /** Who sent whom to the wrong place. */
      decoys: Record<PlayerId, PlayerId[]>;
      /** Never picked a hiding place. */
      exposed: PlayerId[];
    }
  // White Lie Elephant
  | { t: "giftOpen"; gifts: { from: PlayerId; name: string; emoji: string; good: boolean; takers: PlayerId[] }[] }
  | { t: "giftBest"; from: PlayerId; name: string; emoji: string; pitch: string; takers: PlayerId[] }
  // The Lie Detector
  | {
      t: "detectorResult";
      /** Which statement this was, counting from 1. */
      no: number;
      of: number;
      who: PlayerId;
      text: string;
      truth: boolean;
      /** What is true instead, if the statement wasn't. */
      really?: string;
      /** What the person in the chair swore, or null if they said nothing. */
      swore: boolean | null;
      right: PlayerId[];
      wrong: PlayerId[];
      /** What every call was worth, multiplier included. */
      worth: number;
      /** What the wrong calls paid the chair, multiplier included. */
      took?: number;
      /** Everyone's score after this statement. Left out once the lights are off. */
      totals?: Record<PlayerId, number>;
      over: boolean;
    }
  // Any round
  | {
      t: "scores";
      deltas: Deltas;
      /** What everybody had when the round ended, because a loss that stops at zero can't be worked back. */
      before?: Record<PlayerId, number>;
    }
  /** The last round of the show: what it did to the scores stays in the envelope until the finale. */
  | { t: "sealed" }
  // Opening
  | { t: "doomed"; doomed: PlayerId[] }
  | { t: "howto" }
  // Finale
  | ({ t: "quote" } & Quote)
  | { t: "bonds"; lines: Bond[] }
  | { t: "award"; id: string; emoji: string; title: string; blurb: string; winners: PlayerId[]; value: number }
  | { t: "prophecyVotes"; votes: Record<PlayerId, PlayerId>; doomed: PlayerId[] }
  | { t: "places"; rows: StandingRow[] }
  | { t: "podium"; place: number; rows: StandingRow[] }
  | { t: "winner"; rows: StandingRow[]; verdicts: ProphecyVerdict[] };

/* ------------------------------------------------------------------ */
/* What the night will be remembered for                               */
/* ------------------------------------------------------------------ */

/** Something a player wrote that landed. */
export interface Quote {
  kind: "lie" | "joke" | "pitch";
  text: string;
  /** What it was the answer to. */
  prompt: string;
  by: PlayerId[];
  /** How many people it worked on, and out of how many. */
  n: number;
  of: number;
}

/** What one player did to another, all night long. */
export interface Bond {
  kind: BondKind;
  from: PlayerId;
  to: PlayerId;
  n: number;
}

export type BondKind =
  /** Lied to them, successfully. */
  | "fooled"
  /** Bet on their brain. */
  | "backed"
  /** Robbed them, or left them holding the parcel. */
  | "stabbed"
  /** Saw through them. */
  | "caught"
  /** Gave them a heart or a laugh. */
  | "loved";

/** Something about a player that the whole room has seen, and a version of it that isn't true. */
export interface Claim {
  who: PlayerId;
  game: RoundKind;
  yes: string;
  no: string;
  /** Claims with a key only make sense if the thing happened once. */
  key?: string;
}

export interface Night {
  claims: Claim[];
  /** Counts under "fooled:p1>p2". */
  bonds: Record<string, number>;
  /** The best of each kind for every player. */
  quotes: Quote[];
  /** Keys of claims that stopped making sense, as "p1:hide". */
  spent: string[];
  /** Everything anybody did, as short stand-ins, so that no lie about them is ever true by accident. */
  done: string[];
}

/** What one player takes home. Shown on their own phone when the show is over. */
export interface Report {
  place: number;
  of: number;
  score: number;
  awards: { emoji: string; title: string }[];
  /** A few numbers to be proud of, or not. */
  facts: { label: string; n: number }[];
  /** Who I fooled most, and who fooled me most. */
  victim?: { id: PlayerId; n: number };
  nemesis?: { id: PlayerId; n: number };
  fan?: { id: PlayerId; n: number };
  quote?: Quote;
}

/* ------------------------------------------------------------------ */
/* Round state (server only)                                           */
/* ------------------------------------------------------------------ */

interface RoundBase {
  mult: number;
  /** Players expected to act this round, frozen when the round starts. */
  participants: PlayerId[];
  beats: Beat[];
  /** Final score changes, filled in when the inputs are resolved. */
  deltas: Deltas | null;
  /** Stat counters to add alongside the deltas (for the end-of-game awards). */
  statAdds: StatAdds | null;
  /** True once `deltas` have been added to player scores. */
  applied: boolean;
  /** This round's own rule, if it has one. */
  twist?: TwistId;
  /** Who was last when an "underdog" round began. */
  underdogs?: PlayerId[];
}

export interface FibOption {
  id: string;
  text: string;
  truth: boolean;
  authors: PlayerId[];
  house: boolean;
}

export interface FibRound extends RoundBase {
  kind: "fib";
  q: FibQ;
  final: boolean;
  ratId: PlayerId | null;
  step: "write" | "pick" | "reveal" | "ratVote";
  lies: Record<PlayerId, string>;
  /** Players whose lie came from the house because they were stuck (it earns less). */
  borrowed?: Record<PlayerId, true>;
  /** Ready-made lies that stuck players have been shown to choose from. */
  offers?: Record<PlayerId, string[]>;
  options: FibOption[];
  picks: Record<PlayerId, string>;
  /** Option id, or "" for "skip". Present once the player has finished the pick step. */
  likes: Record<PlayerId, string>;
  ratVotes: Record<PlayerId, PlayerId>;
}

export interface ReadRound extends RoundBase {
  kind: "read";
  sub: ReadKind;
  q: PollQ | WhoQ | ScaleQ;
  /** For "who" rounds: the players that can be voted for, in display order. */
  optionPids: PlayerId[];
  step: "answer" | "reveal";
  answers: Record<PlayerId, { own: number; guess: number }>;
}

export interface TrustRound extends RoundBase {
  kind: "trust";
  q: TriviaQ;
  step: "trust" | "answer" | "reveal";
  trusts: Record<PlayerId, PlayerId>;
  answers: Record<PlayerId, number>;
}

export interface DilemmaRound extends RoundBase {
  kind: "dilemma";
  sub: DilemmaKind;
  /** "unique": highest number on offer. "pot": how many snatchers the pot tolerates. */
  param: number;
  step: "choose" | "reveal";
  choices: Record<PlayerId, string>;
}

export interface MemoRound extends RoundBase {
  kind: "memo";
  /** The question everyone else gets. */
  question: string;
  /** The question the odd one out gets. */
  oddQuestion: string;
  oddId: PlayerId | null;
  /** Everybody got the same question. Only ever with the "clean" twist. */
  clean?: boolean;
  step: "write" | "vote" | "reveal";
  answers: Record<PlayerId, string>;
  /** Who each player accuses. With the "clean" twist that can be NOBODY. */
  votes: Record<PlayerId, PlayerId>;
}

export interface FaceOption {
  id: string;
  text: string;
  authors: PlayerId[];
}

export interface FaceRound extends RoundBase {
  kind: "face";
  q: FaceQ;
  step: "write" | "vote" | "guess" | "reveal";
  jokes: Record<PlayerId, string>;
  options: FaceOption[];
  votes: Record<PlayerId, string>;
  /** The winning joke, once the votes are in. */
  topId: string | null;
  guesses: Record<PlayerId, PlayerId>;
}

export type DoorChoice = "stay" | "run";

export interface DoorsRound extends RoundBase {
  kind: "doors";
  step: "choose" | "reveal";
  /** 0-based door in front of the players. */
  door: number;
  /** How many people began the heist; the risk is measured against this. */
  crew: number;
  inside: PlayerId[];
  /** Loot held or already carried out, before the multiplier. */
  bags: Record<PlayerId, number>;
  choices: Record<PlayerId, DoorChoice>;
  caught: PlayerId[];
}

export interface SortRound extends RoundBase {
  kind: "sort";
  q: SortQ;
  step: "sort" | "reveal";
  /** Piles chosen so far, in item order. Answers are only ever added to. */
  answers: Record<PlayerId, number[]>;
}

/**
 * Hot Goods. The fuse is the step's ordinary clock (`GameState.deadline`), but
 * nobody is told how long it is: a view only says that one is burning.
 */
export interface HotRound extends RoundBase {
  kind: "hot";
  step: "hold" | "reveal";
  /** 0-based parcel. */
  lot: number;
  holder: PlayerId | null;
  /** Who threw it to the holder. It can't go straight back. */
  from: PlayerId | null;
  /** Milliseconds the fuse had burned when `since` was set. Pay grows with it. */
  burned: number;
  /** When the holder was last paid. */
  since: number;
  /** Throws so far with this parcel. Each throw names the one it follows, so repeats are harmless. */
  passes: number;
  /** Made from this parcel so far, before the multiplier. Lost if it goes off in your hands. */
  earned: Record<PlayerId, number>;
  /** Made from earlier parcels, blasts included. */
  banked: Record<PlayerId, number>;
  victims: PlayerId[];
  /** For every parcel that went off after a throw: who threw it, and at whom. */
  blame?: { by: PlayerId; to: PlayerId }[];
}

export interface HideRound extends RoundBase {
  kind: "hide";
  step: "hide" | "seek" | "reveal";
  /** Index into HIDE.spots. */
  hides: Record<PlayerId, number>;
  /** Where they told the room they are. */
  says: Record<PlayerId, number>;
  seeks: Record<PlayerId, number>;
}

export interface GiftRound extends RoundBase {
  kind: "gift";
  step: "pitch" | "take" | "reveal";
  /** What is really in each player's box. */
  gifts: Record<PlayerId, GiftQ>;
  /** Ready-made things to say, a few for each player. */
  lines: Record<PlayerId, string[]>;
  pitches: Record<PlayerId, string>;
  /** Whose box each player takes. */
  takes: Record<PlayerId, PlayerId>;
}

/** One thing said about the person in the chair. */
export interface Statement {
  who: PlayerId;
  text: string;
  truth: boolean;
  /** Something from tonight, something they told their phone, or a strange fact they have to sell. */
  from: "tonight" | "secret" | "fact";
  /** What is true instead, if this isn't. */
  really?: string;
  /** Counts double. */
  double: boolean;
  /** What a call is worth, before the multiplier. */
  pts: number;
  /** The Fib it was made from, so that it isn't asked again soon. */
  factId?: string;
}

/**
 * The Lie Detector, which closes the show. Everybody takes a turn in the chair
 * while the TV says something about them. They swear that it is true, or that
 * it is a lie. Everyone else calls it: right, and the points are theirs;
 * wrong, and the points go to the chair.
 */
export interface DetectorRound extends RoundBase {
  kind: "detector";
  step: "call" | "reveal";
  statements: Statement[];
  /** 0-based statement. */
  no: number;
  /** What the person in the chair has sworn. */
  swear: boolean | null;
  /** When they swore it. The room gets a moment to take it in. */
  sworeAt?: number;
  calls: Record<PlayerId, boolean>;
  /** Won so far, before the multiplier. */
  banked: Record<PlayerId, number>;
  /** Statements called right, and people fooled from the chair. */
  hits: Record<PlayerId, number>;
  fooled: Record<PlayerId, number>;
}

export type Round =
  | FibRound
  | ReadRound
  | TrustRound
  | DilemmaRound
  | MemoRound
  | FaceRound
  | DoorsRound
  | SortRound
  | HotRound
  | HideRound
  | GiftRound
  | DetectorRound;

/* ------------------------------------------------------------------ */
/* Game state (server only)                                            */
/* ------------------------------------------------------------------ */

export type Stage =
  | "lobby"
  /** Everyone predicts who finishes last. */
  | "prophecy"
  /** Opening beats: prophecy result and how to play. */
  | "opening"
  /** Title card for the current playlist item. */
  | "intro"
  /** A round is running; see `round.step`. */
  | "play"
  /** Standings between acts. */
  | "board"
  /** Awards and final standings beats. */
  | "finale"
  | "done";

export interface GameState {
  schema: 1;
  code: string;
  createdAt: number;
  /** SHA-256 of the host token. */
  hostHash: string;
  settings: Settings;
  players: Player[];
  nextPlayerNo: number;
  /** How many games this room has played (for "play again"). */
  gameNo: number;

  stage: Stage;
  /**
   * Step counter. Increases every time the room moves to a new step or reveal
   * beat. Clients send the seq they are looking at with each action, so a
   * retried or double-tapped request can never act on the wrong step.
   */
  seq: number;
  /** Epoch ms when the current step times out, or null if untimed. */
  deadline: number | null;
  /** Milliseconds left on the clock while the host has the game paused. */
  pausedLeft: number | null;

  playlist: PlaylistItem[];
  /** Index into playlist; -1 before the first item. */
  index: number;
  round: Round | null;
  /** Beats for the opening and finale stages. */
  stageBeats: Beat[];
  /** Index of the beat on screen (rounds, opening and finale all use this). */
  beat: number;
  /** Games that have been introduced in this show, so nothing is explained twice. */
  introsSeen: HowtoKey[];
  /** Players who have tapped "Got it" on the how-to card that is up. */
  ready?: PlayerId[];

  prophecy: {
    votes: Record<PlayerId, PlayerId>;
    doomed: PlayerId[];
  } | null;

  /** Content ids already used in this room, so "play again" brings fresh questions. */
  used: string[];

  /** Everything worth bringing up again before the night is over. */
  night?: Night;
  /** Scores as they were before the last round, which is all anyone gets to see until the finale. */
  sealed?: Record<PlayerId, number>;
  /** Shows won in this room, and who won the last one. */
  wins?: Record<PlayerId, number>;
  champions?: PlayerId[];
  /** How many shows in a row the champions have won. */
  streaks?: Record<PlayerId, number>;
  /** Final places, settled as the finale starts. Whoever goes home after that changes nothing. */
  final?: StandingRow[];
  /** Reactions from the phones, newest last. Never worth anything. */
  cheers?: Cheer[];
  /** Twists this show has already had. */
  twisted?: TwistId[];
  /** The clock was cut short because the room is only waiting for the last one or two. */
  hurry?: boolean;
  /** The host gave the room more time for this step, so nobody else's answer takes it away. */
  stretched?: boolean;
}

export interface Cheer {
  /** Counts up for as long as the room exists. */
  no: number;
  id: PlayerId;
  /** Index into CHEERS. */
  e: number;
  at: number;
}

/* ------------------------------------------------------------------ */
/* Actions                                                             */
/* ------------------------------------------------------------------ */

export type HostAction =
  | { type: "settings"; patch: Partial<Settings> }
  /** `tv` says which version of the show this screen can draw, so that a tab from last week isn't given one it can't. */
  | { type: "start"; tv?: number }
  | { type: "next"; seq: number }
  | { type: "skip"; seq: number }
  | { type: "extend"; seq: number }
  | { type: "pause"; seq: number }
  | { type: "resume"; seq: number }
  | { type: "kick"; pid: PlayerId }
  | { type: "remote"; pid: PlayerId; on: boolean }
  | { type: "again" }
  | { type: "abort" };

export type PlayerAction =
  /** Be a particular character, or the next free one. */
  | { type: "avatar"; index?: number }
  /** Whether to have new games explained, and what this phone has already had explained. */
  | { type: "howto"; want?: boolean; knows?: HowtoKey[] }
  /** Enough explaining. */
  | { type: "gotit"; seq: number }
  | { type: "leave" }
  | { type: "prophecy"; seq: number; target: PlayerId }
  | { type: "lie"; seq: number; text: string }
  | { type: "pick"; seq: number; option: string }
  | { type: "like"; seq: number; option: string }
  | { type: "ratVote"; seq: number; target: PlayerId }
  | { type: "read"; seq: number; own: number; guess: number }
  | { type: "trust"; seq: number; target: PlayerId }
  | { type: "answer"; seq: number; choice: number }
  | { type: "dilemma"; seq: number; choice: string }
  /** Fib: ask for ready-made lies when stuck, then take one of them. */
  | { type: "borrow"; seq: number; choice?: number }
  | { type: "memo"; seq: number; text: string }
  | { type: "memoVote"; seq: number; target: PlayerId }
  | { type: "joke"; seq: number; text: string }
  | { type: "faceVote"; seq: number; option: string }
  | { type: "faceGuess"; seq: number; target: PlayerId }
  | { type: "door"; seq: number; choice: DoorChoice }
  /** Every pile chosen so far, from the first item. Repeats are harmless. */
  | { type: "sort"; seq: number; answers: number[] }
  /** Hot Goods: `pass` is the number of throws the thrower had seen. */
  | { type: "throw"; seq: number; pass: number; target: PlayerId }
  | { type: "hide"; seq: number; at: number; say: number }
  | { type: "seek"; seq: number; spot: number }
  | { type: "pitch"; seq: number; text: string }
  | { type: "take"; seq: number; target: PlayerId }
  /** The Lie Detector: what the person in the chair swears. */
  | { type: "swear"; seq: number; truth: boolean }
  /** The Lie Detector: what everyone else thinks. */
  | { type: "call"; seq: number; truth: boolean }
  /** A reaction. Worth nothing, and shown on the TV. */
  | { type: "cheer"; e: number }
  /** The answer to one of the questions in content/secrets.json. */
  | { type: "secret"; id: string; value: number };

/** Sent by any signed-in screen when the clock it sees has run out. */
export type SharedAction = { type: "tick"; seq: number };

export type Action = HostAction | PlayerAction | SharedAction;

export type Actor = { kind: "host" } | { kind: "player"; id: PlayerId };

export type ErrorCode =
  | "forbidden"
  | "stale"
  | "invalid"
  | "too_close"
  | "not_now"
  | "need_players"
  | "full";

export type ReduceResult =
  | { ok: true; state: GameState; changed: boolean }
  | { ok: false; code: ErrorCode; message: string };

/* ------------------------------------------------------------------ */
/* Client views                                                        */
/* ------------------------------------------------------------------ */

export interface PublicPlayer {
  id: PlayerId;
  name: string;
  avatar: number;
  score: number;
  /** 1-based rank among players by score (ties share a rank). */
  rank: number;
  role: "player" | "audience";
  connected: boolean;
  remote: boolean;
  doomed: boolean;
  /** Sitting out until the next question (late joiner). */
  waiting: boolean;
  /** Wants new games explained. */
  howto: boolean;
  /** Shows won in this room, and whether that includes the last one. */
  wins: number;
  champion: boolean;
  /** Shows won in a row, for a champion. */
  streak: number;
  /** How many questions about themselves they have answered in the lobby. */
  secrets: number;
}

export interface FibView {
  kind: "fib";
  step: FibRound["step"];
  category: string;
  prompt: string;
  final: boolean;
  /** Options to pick from (pick step onward). `mine` is set only on the author's own phone. */
  options?: { id: string; text: string; mine?: boolean }[];
  /** Players who can be accused during the Rat vote. */
  suspects?: PlayerId[];
  my?: {
    /** True only on the Rat's own phone. */
    rat: boolean;
    /** The real answer. Only ever sent to the Rat. */
    truth?: string;
    lie?: string;
    borrowed?: boolean;
    /** Ready-made lies to choose from, once asked for. */
    offers?: string[];
    pick?: string;
    liked?: string;
    ratVote?: PlayerId;
  };
}

export interface ReadView {
  kind: "read";
  sub: ReadKind;
  step: ReadRound["step"];
  prompt: string;
  /** Poll: option labels. Who: player ids. Scale: empty. */
  options: string[];
  low?: string;
  high?: string;
  my?: { own?: number; guess?: number };
}

export interface TrustView {
  kind: "trust";
  step: TrustRound["step"];
  category: string;
  /** Sent from the answer step onward. */
  question?: string;
  options?: string[];
  /** Who bet on whom. Public from the answer step onward. */
  trusts?: Record<PlayerId, PlayerId>;
  my?: { trust?: PlayerId; choice?: number };
}

export interface DilemmaView {
  kind: "dilemma";
  sub: DilemmaKind;
  step: DilemmaRound["step"];
  param: number;
  my?: { choice?: string };
}

export interface MemoView {
  kind: "memo";
  step: MemoRound["step"];
  /** The real question. Absent until everyone has answered; that is the whole game. */
  question?: string;
  /** Everyone's answer, once the question is up. */
  answers?: Record<PlayerId, string>;
  my?: {
    /** The question this phone was given. */
    question: string;
    /** Told only once the real question is on the TV. */
    odd?: boolean;
    answer?: string;
    vote?: PlayerId;
  };
}

export interface FaceView {
  kind: "face";
  step: FaceRound["step"];
  prompt: string;
  /** Unsigned jokes, from the vote onward. `mine` is set only on the author's own phone. */
  options?: { id: string; text: string; mine?: boolean }[];
  my?: {
    joke?: string;
    vote?: string;
    guess?: PlayerId;
    /** True on the winner's own phone while the room guesses. */
    author?: boolean;
  };
}

export interface DoorsView {
  kind: "doors";
  step: DoorsRound["step"];
  door: number;
  crew: number;
  inside: PlayerId[];
  /** Loot held or carried out, before the multiplier. */
  bags: Record<PlayerId, number>;
  caught: PlayerId[];
  my?: { choice?: DoorChoice; inside: boolean };
}

export interface SortView {
  kind: "sort";
  step: SortRound["step"];
  title: string;
  left: SortQ["left"];
  right: SortQ["right"];
  count: number;
  /** How many things each player has sorted. */
  progress: Record<PlayerId, number>;
  my?: {
    /** What to sort. Sent to players' phones only while the round runs. */
    items?: string[];
    answers: number[];
    /** Whether each of my answers so far was right. An answer can't be changed once it is in. */
    marks: boolean[];
  };
}

export interface HotView {
  kind: "hot";
  step: HotRound["step"];
  lot: number;
  holder: PlayerId | null;
  from: PlayerId | null;
  burned: number;
  since: number;
  passes: number;
  earned: Record<PlayerId, number>;
  banked: Record<PlayerId, number>;
  my?: {
    /** Who I may throw it to. Empty unless I'm holding it. */
    targets: PlayerId[];
  };
}

export interface HideView {
  kind: "hide";
  step: HideRound["step"];
  /** How many places will be searched. */
  searches: number;
  /** What everyone claims, from the search onward. */
  says?: Record<PlayerId, number>;
  my?: { at?: number; say?: number; seek?: number };
}

export interface GiftView {
  kind: "gift";
  step: GiftRound["step"];
  /** What everyone says about their own box, once they are all in. */
  pitches?: Record<PlayerId, string>;
  my?: {
    /** What is really in my box. Sent to nobody else. */
    gift: { name: string; emoji: string; good: boolean };
    lines: string[];
    pitch?: string;
    take?: PlayerId;
  };
}

export interface DetectorView {
  kind: "detector";
  step: DetectorRound["step"];
  /** Which statement this is, counting from 1. */
  no: number;
  of: number;
  /** Who is in the chair. */
  who: PlayerId;
  text: string;
  from: Statement["from"];
  /** What a call is worth, multiplier included. */
  worth: number;
  /** Counts double. */
  double: boolean;
  /** Scores are no longer shown. */
  dark: boolean;
  /** The person in the chair has sat there before. */
  again: boolean;
  /** What the person in the chair has sworn so far. Everyone may know. */
  swore?: boolean;
  /** Everyone's score as far as the room may know. */
  totals: Record<PlayerId, number>;
  my?: {
    chair: boolean;
    /** Whether the statement is true. Sent only to the person in the chair. */
    truth?: boolean;
    /** And what is true instead, so that they know what they are hiding. */
    really?: string;
    swear?: boolean;
    call?: boolean;
  };
}

export type RoundView = (
  | FibView
  | ReadView
  | TrustView
  | DilemmaView
  | MemoView
  | FaceView
  | DoorsView
  | SortView
  | HotView
  | HideView
  | GiftView
  | DetectorView
) & {
  mult: number;
  /** This round's own rule, if it has one, and who it is kind to. */
  twist?: TwistId;
  underdogs?: PlayerId[];
  participants: PlayerId[];
  /** Participants who have finished the current input step. */
  done: PlayerId[];
  /** Reveal beats shown so far. */
  beats: Beat[];
};

export interface IntroView {
  kind: RoundKind | "board";
  sub?: ReadKind | DilemmaKind;
  title: string;
  mult: number;
  act: number;
  /** True when somebody here is new to this game: play the how-to. */
  first: boolean;
  /** What is being explained (or would be). */
  key?: HowtoKey;
  /** Who it is being explained to. */
  newTo?: PlayerId[];
  /** Which of them have tapped "Got it". */
  ready?: PlayerId[];
  final: boolean;
  /** For dilemma intros: the rule parameter, so the TV can explain the stakes. */
  param?: number;
  /** Sort Yourself Out: what is being sorted. */
  topic?: string;
  /** Set when the same game comes up several times in a row. */
  run?: { no: number; of: number };
  /** This round's own rule, if it has one, and who it is kind to. */
  twist?: TwistId;
  underdogs?: PlayerId[];
}

export interface ClientView {
  code: string;
  /** Storage version of the room; increases with every change. */
  v: number;
  seq: number;
  stage: Stage;
  /** Server clock when this view was built, to correct for device clock drift. */
  now: number;
  deadline: number | null;
  pausedLeft: number | null;
  /** A clock is running and nobody may know how long is left (Hot Goods). */
  fuse?: boolean;
  /** The clock was cut short because the room is only waiting for these players. */
  waitingFor?: PlayerId[];
  /** The TV hasn't been heard of for a while, so phones keep the next surprise to themselves. */
  tvAway?: boolean;
  /** Who the step on screen wants something from. Usually everyone, but not always. */
  due?: PlayerId[];
  /** The scores are in the envelope: what `players` says is how things stood before the last round. */
  sealed?: boolean;
  /** Reactions from the last few seconds. Sent to the TV only. */
  cheers?: Cheer[];
  /** The time of year, if there are questions for it and they are switched on. */
  season?: SeasonId;
  settings: Settings;
  players: PublicPlayer[];
  /** Those who went home during the show. What they did tonight may still come up. */
  left?: { id: PlayerId; name: string; avatar: number }[];
  /** Position in the show, counting only games (not the standings breaks). */
  progress: {
    question: number;
    of: number;
    act: number;
    mult: number;
    /** How many acts there are, and what the last game is worth. */
    acts: number;
    finale: number;
  };
  intro: IntroView | null;
  round: RoundView | null;
  /** Opening / finale beats shown so far. */
  beats: Beat[];
  /** Whether more beats follow the one on screen (drives the Next button label). */
  moreBeats: boolean;
  /** Tonight's line-up, in order of first appearance. Set while the show opens. */
  lineup?: RoundKind[];
  prophecy: { enabled: boolean; voted: PlayerId[]; myVote?: PlayerId } | null;
  /** Who is looking. */
  me: {
    kind: "host" | "player" | "audience" | "guest";
    id?: PlayerId;
    name?: string;
    /** May press host buttons. */
    canDrive: boolean;
    /** What the server thinks this phone has had explained. */
    knows?: HowtoKey[];
    /** Ids of the questions about themselves this player has answered. */
    secrets?: string[];
    /** Ids of those that have been on the TV already. */
    asked?: string[];
    /** What this player takes home, once the winner is known. */
    report?: Report;
  };
  gameNo: number;
}
