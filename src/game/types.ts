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

export interface FibQ {
  id: string;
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

export interface PollQ {
  id: string;
  prompt: string;
  options: string[];
}

export interface WhoQ {
  id: string;
  /** "Who here ..." question; the players are the options. */
  prompt: string;
}

export interface ScaleQ {
  id: string;
  prompt: string;
  /** Label for 1. */
  low: string;
  /** Label for 10. */
  high: string;
}

export interface TriviaQ {
  id: string;
  category: string;
  question: string;
  options: string[];
  /** Index of the correct option. */
  answer: number;
  note?: string;
  source?: string;
}

/** Wrong Memo: two questions whose answers could pass for each other. Either can be the real one. */
export interface MemoQ {
  id: string;
  a: string;
  b: string;
}

/** Straight Face: a setup that everyone writes a punchline for. */
export interface FaceQ {
  id: string;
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
export interface SortQ {
  id: string;
  /** Shown on the title card, e.g. "Dog breed or cheese?" */
  title: string;
  left: { label: string; emoji: string };
  right: { label: string; emoji: string };
  items: SortItem[];
}

export interface ContentLibrary {
  fib: FibQ[];
  polls: PollQ[];
  who: WhoQ[];
  scales: ScaleQ[];
  trivia: TriviaQ[];
  memos: MemoQ[];
  faces: FaceQ[];
  sorts: SortQ[];
}

/* ------------------------------------------------------------------ */
/* Settings and players                                                */
/* ------------------------------------------------------------------ */

export interface Settings {
  length: "short" | "full";
  pace: "normal" | "relaxed";
  /** Pre-game "who is doomed to finish last" prediction. Cosmetic only. */
  prophecy: boolean;
  /** Reveals, title cards and standings move on by themselves. Next still works. */
  auto: boolean;
  /** Which games may turn up in the show. */
  styles: RoundKind[];
}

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
  stats: PlayerStats;
}

/* ------------------------------------------------------------------ */
/* Playlist                                                            */
/* ------------------------------------------------------------------ */

export type DilemmaKind = "pot" | "unique" | "rob";
export type ReadKind = "poll" | "who" | "scale";

interface ItemBase {
  /** 1, 2 or 3: which act of the show this belongs to. */
  act: number;
  /** Point multiplier. */
  mult: number;
}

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
  | (ItemBase & { kind: "board"; title: string });

export type RoundKind = "fib" | "read" | "trust" | "dilemma" | "memo" | "face" | "doors" | "sort";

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
      /** Null if the odd one out left the room before the end. */
      oddId: PlayerId | null;
      /** The question they were given. */
      question: string;
      spotted: PlayerId[];
      fooled: PlayerId[];
    }
  // Straight Face. The winning joke appears first, unsigned, so the room can guess.
  | { t: "faceTop"; text: string; voters: PlayerId[] }
  | { t: "faceUnmask"; text: string; authors: PlayerId[]; guesses: Record<PlayerId, PlayerId>; right: PlayerId[] }
  | { t: "faceRest"; items: { text: string; authors: PlayerId[]; votes: number }[] }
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
  // Any round
  | { t: "scores"; deltas: Deltas }
  // Opening
  | { t: "doomed"; doomed: PlayerId[] }
  | { t: "howto" }
  // Finale
  | { t: "award"; id: string; emoji: string; title: string; blurb: string; winners: PlayerId[]; value: number }
  | { t: "prophecyVotes"; votes: Record<PlayerId, PlayerId>; doomed: PlayerId[] }
  | { t: "places"; rows: StandingRow[] }
  | { t: "podium"; place: number; rows: StandingRow[] }
  | { t: "winner"; rows: StandingRow[]; verdicts: ProphecyVerdict[] };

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
  step: "write" | "vote" | "reveal";
  answers: Record<PlayerId, string>;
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

export type Round = FibRound | ReadRound | TrustRound | DilemmaRound | MemoRound | FaceRound | DoorsRound | SortRound;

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
  /** Round kinds whose how-to card this room has already seen. */
  introsSeen: RoundKind[];

  prophecy: {
    votes: Record<PlayerId, PlayerId>;
    doomed: PlayerId[];
  } | null;

  /** Content ids already used in this room, so "play again" brings fresh questions. */
  used: string[];
}

/* ------------------------------------------------------------------ */
/* Actions                                                             */
/* ------------------------------------------------------------------ */

export type HostAction =
  | { type: "settings"; patch: Partial<Settings> }
  | { type: "start"; exclude?: string[] }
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
  | { type: "avatar" }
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
  /** Fib: take a ready-made lie when stuck. */
  | { type: "borrow"; seq: number }
  | { type: "memo"; seq: number; text: string }
  | { type: "memoVote"; seq: number; target: PlayerId }
  | { type: "joke"; seq: number; text: string }
  | { type: "faceVote"; seq: number; option: string }
  | { type: "faceGuess"; seq: number; target: PlayerId }
  | { type: "door"; seq: number; choice: DoorChoice }
  /** Every pile chosen so far, from the first item. Repeats are harmless. */
  | { type: "sort"; seq: number; answers: number[] };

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

export type RoundView = (FibView | ReadView | TrustView | DilemmaView | MemoView | FaceView | DoorsView | SortView) & {
  mult: number;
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
  /** True the first time this room meets this round kind: show the how-to. */
  first: boolean;
  final: boolean;
  /** For dilemma intros: the rule parameter, so the TV can explain the stakes. */
  param?: number;
  /** Sort Yourself Out: what is being sorted. */
  topic?: string;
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
  settings: Settings;
  players: PublicPlayer[];
  /** Position in the show, counting only games (not the standings breaks). */
  progress: { question: number; of: number; act: number; mult: number };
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
  };
  /** Content ids used so far; the host screen remembers these to avoid repeats next game. */
  used?: string[];
  gameNo: number;
}
