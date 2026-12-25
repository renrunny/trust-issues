/**
 * A tiny harness that plays Trust Issues against the rules engine directly,
 * with a fake clock and a seeded random source, so whole games can be run and
 * inspected in milliseconds.
 */

import { hotTargets, joinRoom, newGame, reduce, stillWaiting, type Ctx } from "@/game/engine";
import { seededRng, type Rng } from "@/game/rng";
import type {
  Action,
  Actor,
  Ages,
  ContentLibrary,
  GameState,
  Library,
  PlayerId,
  ReduceResult,
  RoundKind,
  Settings,
} from "@/game/types";

export function testContent(): ContentLibrary {
  const fib = Array.from({ length: 8 }, (_, i) => ({
    id: `fib-${i}`,
    category: "Test",
    prompt: `Fact number ${i} is ____.`,
    truth: `Truth${i}`,
    accept: [`Verity${i}`],
    decoys: [`House A${i}`, `House B${i}`, `House C${i}`, `House D${i}`],
    note: "Really.",
  }));
  const trivia = Array.from({ length: 10 }, (_, i) => ({
    id: `tf-${i}`,
    category: `Cat ${i}`,
    question: `Question ${i}?`,
    options: ["Alpha", "Bravo", "Charlie", "Delta"],
    answer: i % 4,
  }));
  const polls = Array.from({ length: 5 }, (_, i) => ({ id: `poll-${i}`, prompt: `Poll ${i}?`, options: ["One", "Two", "Three", "Four"] }));
  const who = Array.from({ length: 5 }, (_, i) => ({ id: `who-${i}`, prompt: `Who here ${i}?` }));
  const scales = Array.from({ length: 5 }, (_, i) => ({ id: `scale-${i}`, prompt: `Scale ${i}?`, low: "Low", high: "High" }));
  const memos = Array.from({ length: 5 }, (_, i) => ({ id: `memo-${i}`, a: `Memo ${i}, version A?`, b: `Memo ${i}, version B?` }));
  const faces = Array.from({ length: 5 }, (_, i) => ({ id: `face-${i}`, prompt: `Setup ${i}:` }));
  const sorts = Array.from({ length: 4 }, (_, i) => ({
    id: `sort-${i}`,
    title: `Sort ${i}?`,
    left: { label: "Lefty", emoji: "⬅️" },
    right: { label: "Righty", emoji: "➡️" },
    items: Array.from({ length: 22 }, (_, k) => ({ text: `Thing ${i}-${k}`, side: (k % 2) as 0 | 1 })),
  }));
  const gifts = Array.from({ length: 28 }, (_, i) => ({ id: `gift-${i}`, name: `${i % 2 ? "Treasure" : "Junk"} ${i}`, emoji: "🎁", good: i % 2 === 1 }));
  const pitches = Array.from({ length: 24 }, (_, i) => `You want this, reason ${i}`);
  return { fib, trivia, polls, who, scales, memos, faces, sorts, gifts, pitches };
}

/** The same made-up questions on both shelves, with ids that say which shelf they came from. */
export function testLibrary(): Library {
  const kids = JSON.parse(JSON.stringify(testContent()).replaceAll('"id":"', '"id":"kids-')) as ContentLibrary;
  return { teens: testContent(), kids };
}

/** A show made of nothing but what is in the hat, every round by the ordinary rules. */
export const PLAIN = { ending: "last", twists: false } as const satisfies Partial<Settings>;

export const HOST: Actor = { kind: "host" };
export const as = (id: PlayerId): Actor => ({ kind: "player", id });

export class Sim {
  state: GameState;
  now = 1_000_000;
  rng: Rng;
  library: Library;
  /** What the server would say has been played before, passed to `start`. */
  seen: Record<string, number> = {};
  /** Phones that have gone quiet. */
  asleep = new Set<PlayerId>();

  constructor(players: number | string[], opts: { seed?: number; settings?: Partial<Settings>; library?: Library } = {}) {
    this.rng = seededRng(opts.seed ?? 1);
    this.library = opts.library ?? testLibrary();
    this.state = newGame("TEST", "host-hash", this.now);
    const names = typeof players === "number" ? Array.from({ length: players }, (_, i) => `P${i + 1}`) : players;
    for (const name of names) this.join(name);
    if (opts.settings) this.host({ type: "settings", patch: opts.settings });
  }

  /** The questions for the ages this room is set to. */
  get content(): ContentLibrary {
    return this.library[(this.state.settings.ages ?? "teens") as Ages];
  }

  get ctx(): Ctx {
    return { now: this.now, rng: this.rng, library: this.library, seen: this.seen, awake: (id) => !this.asleep.has(id) };
  }

  join(name: string, presence: Record<string, number> = this.allPresent()): PlayerId {
    const res = joinRoom(this.state, { name, tokenHash: `hash-${name}-${this.state.nextPlayerNo}`, now: this.now, presence });
    if (!res.ok) throw new Error(res.message);
    this.state = res.state;
    return res.playerId;
  }

  allPresent(): Record<string, number> {
    return Object.fromEntries(this.state.players.map((p) => [p.id, this.now]));
  }

  /** Applies an action and returns the raw result without throwing. */
  try(actor: Actor, action: Action): ReduceResult {
    const res = reduce(this.state, actor, action, this.ctx);
    if (res.ok) this.state = res.state;
    return res;
  }

  /** Applies an action that must succeed. */
  do(actor: Actor, action: Action): void {
    const res = this.try(actor, action);
    if (!res.ok) throw new Error(`${action.type} failed: ${res.code} ${res.message}`);
  }

  host(action: Action): void {
    this.do(HOST, action);
  }

  next(): void {
    this.host({ type: "next", seq: this.state.seq });
  }

  wait(ms: number): void {
    this.now += ms;
  }

  /** Lets the clock run out on the current step. */
  timeout(): void {
    if (this.state.deadline === null) throw new Error("no deadline to time out");
    this.now = this.state.deadline + 1;
    this.host({ type: "tick", seq: this.state.seq });
  }

  ids(): PlayerId[] {
    return this.state.players.filter((p) => p.role === "player" && !p.gone).map((p) => p.id);
  }

  score(id: PlayerId): number {
    return this.state.players.find((p) => p.id === id)!.score;
  }

  start(): void {
    this.host({ type: "start" });
  }

  /** Gets through the prophecy and the opening to the first round's title card. */
  toFirstIntro(prophecyTarget?: PlayerId): void {
    this.start();
    if (this.state.stage === "prophecy") {
      for (const id of this.ids()) {
        this.do(as(id), { type: "prophecy", seq: this.state.seq, target: prophecyTarget ?? id });
      }
    }
    while (this.state.stage === "opening") this.next();
  }

  /** Starts a show made of one kind of game and opens its first input step. */
  openOnly(kind: RoundKind): void {
    this.host({ type: "settings", patch: { styles: [kind], prophecy: false, twists: false } });
    this.toFirstIntro();
    this.next();
  }

  /** Plays on until the title card of playlist item `index` is up. */
  playUpTo(index: number): void {
    let guard = 0;
    while (this.state.index < index || this.state.stage !== "intro") {
      if (guard++ > 500 || this.state.stage === "done") throw new Error(`never reached item ${index}`);
      if (this.state.stage === "intro" || this.state.stage === "play") this.playRound();
      else this.next();
    }
  }

  /**
   * Has every participant give the default answer for whatever input step is
   * open. `choose` can override individual answers.
   */
  answerAll(choose: (id: PlayerId, index: number) => Partial<Record<string, unknown>> | undefined = () => undefined): void {
    const r = this.state.round;
    if (this.state.stage !== "play" || !r) throw new Error(`no round input open (stage ${this.state.stage})`);
    if (r.kind === "hot") return this.burn();
    const startSeq = this.state.seq;
    const participants = r.participants.filter((id) => this.ids().includes(id));
    participants.forEach((id, i) => {
      if (this.state.seq !== startSeq) return;
      const o = choose(id, i) ?? {};
      const seq = this.state.seq;
      const cur = this.state.round!;
      if (cur.kind === "fib" && cur.step === "write") {
        this.do(as(id), { type: "lie", seq, text: (o.text as string) ?? `Lie from ${id}` });
      } else if (cur.kind === "fib" && cur.step === "pick") {
        const mine = (opt: { authors: string[] }) => opt.authors.includes(id);
        const wanted = (o.option as string) ?? cur.options.find((opt) => !mine(opt))!.id;
        this.do(as(id), { type: "pick", seq, option: wanted });
        this.do(as(id), { type: "like", seq, option: (o.like as string) ?? "" });
      } else if (cur.kind === "fib" && cur.step === "ratVote") {
        const target = (o.target as string) ?? participants.find((p) => p !== id)!;
        this.do(as(id), { type: "ratVote", seq, target });
      } else if (cur.kind === "read") {
        const base = cur.sub === "scale" ? 5 : 0;
        this.do(as(id), { type: "read", seq, own: (o.own as number) ?? base, guess: (o.guess as number) ?? base });
      } else if (cur.kind === "trust" && cur.step === "trust") {
        const self = cur.twist === "noself" ? participants.find((p) => p !== id)! : id;
        this.do(as(id), { type: "trust", seq, target: (o.target as string) ?? self });
      } else if (cur.kind === "trust" && cur.step === "answer") {
        this.do(as(id), { type: "answer", seq, choice: (o.choice as number) ?? cur.q.answer });
      } else if (cur.kind === "dilemma") {
        const fallback = cur.sub === "pot" ? "share" : cur.sub === "unique" ? String((i % cur.param) + 1) : "home";
        this.do(as(id), { type: "dilemma", seq, choice: (o.choice as string) ?? fallback });
      } else if (cur.kind === "memo" && cur.step === "write") {
        this.do(as(id), { type: "memo", seq, text: (o.text as string) ?? `Answer from ${id}` });
      } else if (cur.kind === "memo" && cur.step === "vote") {
        this.do(as(id), { type: "memoVote", seq, target: (o.target as string) ?? participants.find((p) => p !== id)! });
      } else if (cur.kind === "face" && cur.step === "write") {
        this.do(as(id), { type: "joke", seq, text: (o.text as string) ?? `Joke from ${id}` });
      } else if (cur.kind === "face" && cur.step === "vote") {
        const wanted = (o.option as string) ?? cur.options.find((opt) => !opt.authors.includes(id))!.id;
        this.do(as(id), { type: "faceVote", seq, option: wanted });
      } else if (cur.kind === "face" && cur.step === "guess") {
        this.do(as(id), { type: "faceGuess", seq, target: (o.target as string) ?? participants.find((p) => p !== id)! });
      } else if (cur.kind === "doors" && cur.inside.includes(id)) {
        this.do(as(id), { type: "door", seq, choice: (o.choice as "stay" | "run") ?? "stay" });
      } else if (cur.kind === "sort") {
        this.do(as(id), { type: "sort", seq, answers: (o.answers as number[]) ?? cur.q.items.map((it) => it.side) });
      } else if (cur.kind === "hide" && cur.step === "hide") {
        const at = (o.at as number) ?? i % 6;
        this.do(as(id), { type: "hide", seq, at, say: (o.say as number) ?? at });
      } else if (cur.kind === "hide" && cur.step === "seek") {
        this.do(as(id), { type: "seek", seq, spot: (o.spot as number) ?? (cur.hides[id] === 0 ? 1 : 0) });
      } else if (cur.kind === "gift" && cur.step === "pitch") {
        this.do(as(id), { type: "pitch", seq, text: (o.text as string) ?? `Pitch from ${id}` });
      } else if (cur.kind === "gift" && cur.step === "take") {
        this.do(as(id), { type: "take", seq, target: (o.target as string) ?? participants[(i + 1) % participants.length] });
      } else if (cur.kind === "detector") {
        const st = cur.statements[cur.no];
        const truth = (o.truth as boolean) ?? true;
        this.do(as(id), { type: st.who === id ? "swear" : "call", seq, truth });
      }
    });
    // Everybody is in, but the room still gets a moment to hear the oath.
    if (this.state.seq === startSeq && r.kind === "detector" && !stillWaiting(this.state).length) this.timeout();
  }

  /** Lets a parcel burn: a throw every couple of seconds until it goes off. */
  burn(): void {
    const seq = this.state.seq;
    while (this.state.seq === seq && this.state.round?.kind === "hot") {
      const r = this.state.round;
      this.wait(2000);
      if (this.now >= this.state.deadline!) {
        this.host({ type: "tick", seq });
        return;
      }
      const targets = hotTargets(this.state, r, (id) => !this.asleep.has(id));
      if (r.holder && targets.length) this.do(as(r.holder), { type: "throw", seq, pass: r.passes, target: targets[r.passes % targets.length] });
    }
  }

  /** Plays the current round (from its title card) all the way through its reveal. */
  playRound(): void {
    if (this.state.stage === "intro") this.next();
    while (this.state.stage === "play") {
      const { seq, round: r } = this.state;
      if (r!.step === "reveal") this.next();
      else this.answerAll();
      if (this.state.stage === "play" && this.state.seq === seq) throw new Error(`stuck in ${r!.kind} ${r!.step}`);
    }
  }

  /** Plays everything that is left, to the final results screen. */
  playToEnd(): void {
    let guard = 0;
    while (this.state.stage !== "done") {
      if (guard++ > 2000) throw new Error(`stuck in stage ${this.state.stage}`);
      if (this.state.stage === "lobby") this.toFirstIntro();
      else if (this.state.stage === "prophecy") this.next();
      else if (this.state.stage === "intro" || this.state.stage === "play") this.playRound();
      else this.next();
    }
  }
}
