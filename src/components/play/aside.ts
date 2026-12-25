/**
 * What one phone says while the room watches the TV.
 *
 * For every beat this gives a short list of frames: what to say, how this
 * player's character takes it, who else is in the picture, and from how many
 * seconds into the beat. The first frame is for the moment in which the TV
 * holds its breath. It gives nothing away, because phones lie face up on a
 * couch: it is the same on every phone, whoever the answer is about.
 *
 * Pure: a view in, words out. Nothing in here knows more than the view does.
 */

import { hidingPlaces, HOT, POINTS } from "@/game/constants";
import { scoreDilemma, scoreMemo, scoreTrust } from "@/game/scoring";
import { onePeriod } from "@/game/text";
import type { Beat, ClientView, Delta, PlayerId, PublicPlayer, RoundView } from "@/game/types";
import type { Mood } from "@/components/cast/Character";
import { fmt, listNames, signed } from "@/components/ui";
import { BEAT_TIMING as T, fallenAt, HOLD, placeAt } from "../timing";

export interface Sticker {
  text: string;
  tone: "good" | "bad" | "mint" | "plain";
}

export interface Aside {
  /** Seconds into the beat from which this may be on a phone. */
  at: number;
  title: string;
  sub?: string;
  mood: Mood;
  /** Points, or a count, slapped onto the picture. */
  sticker?: Sticker;
  /** Who else is in the picture. */
  with?: { ids: PlayerId[]; mood: Mood };
  /** They won, and the TV has said so. */
  crowned?: boolean;
}

type BeatOf<K extends Beat["t"]> = Extract<Beat, { t: K }>;
type RoundOf<K extends RoundView["kind"]> = Extract<RoundView, { kind: K }>;

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;

/** Points as a sticker. Nothing for nothing. */
export function points(pts: number | undefined): Sticker | undefined {
  return pts ? { text: signed(pts), tone: pts > 0 ? "good" : "bad" } : undefined;
}

/** A name stays on one line: "Grandma Jo" is one person, not a Grandma and a Jo. */
const whole = (name: string) => name.replaceAll(" ", "\u00a0");

/** The names a line needs, for one phone. */
function speaker(view: ClientView, me: PublicPlayer) {
  const name = (id: PlayerId) => (id === me.id ? "you" : whole(view.players.find((p) => p.id === id)?.name ?? "Somebody"));
  /** "Maya", "Maya and Sam", "Maya, Sam and 2 others" */
  const names = (ids: readonly PlayerId[], most = 3) => {
    if (ids.length <= most) return listNames(ids.map(name));
    const shown = ids.slice(0, most - 1).map(name);
    return `${shown.join(", ")} and ${ids.length - shown.length} others`;
  };
  const others = (ids: readonly PlayerId[]) => ids.filter((id) => id !== me.id);
  /** "You and Maya", "You, Maya and Sam" */
  const withYou = (ids: readonly PlayerId[]) => names([me.id, ...others(ids)], 4).replace(/^y/, "Y");
  return { name, names, others, withYou };
}

/** "A gold bar" in the middle of a sentence. Names keep their capital: "Grandma's casserole". */
export const mid = (thing: string) => (/^[A-Z][A-Z]|^\S+['’]s\b/.test(thing) ? thing : thing.charAt(0).toLowerCase() + thing.slice(1));

/** Some of those names bring their own full stop: "an alarm clock set for 4 a.m." */
const stop = (line: string) => (/[.!?…]$/.test(line) ? line : `${line}.`);

/** Some moments come round again and again in one game. They don't have to say the same thing every time. */
const vary = (turn: number, ...lines: [string, ...string[]]) => lines[turn % lines.length];

const was = (ids: readonly unknown[]) => (ids.length === 1 ? "was" : "were");

/* ------------------------------------------------------------------ */
/* The night so far                                                    */
/* ------------------------------------------------------------------ */

/** Everybody with a seat, with the points that the room knows they have. */
function playersOf(view: ClientView): PublicPlayer[] {
  const r = view.round;
  // The Lie Detector pays by the statement, and adds it all up only at the very end.
  const totals = view.stage === "play" && r?.kind === "detector" ? r.totals : null;
  return view.players.filter((p) => p.role === "player").map((p) => (totals ? { ...p, score: totals[p.id] ?? p.score } : p));
}

/** This player's place, by the points that the room knows about. */
export function placeNow(view: ClientView, id: PlayerId): number {
  const seats = playersOf(view);
  return rankIn(new Map(seats.map((p) => [p.id, p.score])), id);
}

/** How far to the next person up, or how far ahead of the next one down. Null if there is nobody to compare with. */
export function gapLine(view: ClientView, me: PublicPlayer): string | null {
  const line = gapTo(view, me);
  return line && onePeriod(line);
}

function gapTo(view: ClientView, me: PublicPlayer): string | null {
  const seats = playersOf(view);
  const mine = seats.find((p) => p.id === me.id)?.score ?? me.score;
  const others = seats.filter((p) => p.id !== me.id);
  const level = others.filter((p) => p.score === mine);
  const up = others.filter((p) => p.score > mine).sort((a, b) => a.score - b.score)[0];
  const down = others.filter((p) => p.score < mine).sort((a, b) => b.score - a.score)[0];
  if (up) return `${fmt(up.score - mine)} behind ${whole(up.name)}.`;
  if (level.length) return `Neck and neck with ${listNames(level.slice(0, 2).map((p) => whole(p.name)))}.`;
  if (down) return `${fmt(mine - down.score)} ahead of ${whole(down.name)}.`;
  return null;
}

/* ------------------------------------------------------------------ */
/* One round's scores, as a story                                      */
/* ------------------------------------------------------------------ */

export interface RoundStory {
  title: string;
  sub: string | null;
  mood: Mood;
  /** Places before and after. */
  from: number;
  to: number;
}

export const rankIn = (scores: ReadonlyMap<PlayerId, number>, id: PlayerId) => 1 + [...scores.values()].filter((x) => x > (scores.get(id) ?? 0)).length;

/**
 * Everybody's points before the round. The beat says so. In a show that was
 * already on when it learned to, somebody at zero after a loss may have had
 * anything up to that: they are left out, except in the first round.
 */
export function scoresBefore(view: ClientView, beat: BeatOf<"scores">): Map<PlayerId, number> {
  const old = new Map<PlayerId, number>();
  for (const p of playersOf(view)) {
    const total = beat.deltas[p.id]?.total ?? 0;
    const was = beat.before?.[p.id];
    if (was !== undefined) old.set(p.id, was);
    else if (p.score > 0 || total >= 0) old.set(p.id, Math.max(0, p.score - total));
    else if (view.progress.question <= 1) old.set(p.id, 0);
  }
  return old;
}

export function roundStory(view: ClientView, me: PublicPlayer, beat: BeatOf<"scores">): RoundStory {
  const story = storyOf(view, me, beat);
  return { ...story, title: onePeriod(story.title), sub: story.sub && onePeriod(story.sub) };
}

function storyOf(view: ClientView, me: PublicPlayer, beat: BeatOf<"scores">): RoundStory {
  const { names } = speaker(view, me);
  const seats = playersOf(view);
  const mine: Delta | undefined = beat.deltas[me.id];
  const total = mine?.total ?? 0;
  const old = scoresBefore(view, beat);
  const now = new Map(seats.map((p) => [p.id, p.score]));
  const from = rankIn(old, me.id);
  const to = rankIn(now, me.id);
  const had = (id: PlayerId) => old.get(id) ?? 0;
  const before = had(me.id);
  // Somebody lost all they had, and it may have been more than this player's: then nothing about who was in front.
  const unsure = seats.some((p) => !old.has(p.id) && (p.id === me.id || -(beat.deltas[p.id]?.total ?? 0) > before));
  const first = old.size === seats.length && [...old.values()].every((x) => x === 0);
  const passed = seats.filter((p) => p.id !== me.id && had(p.id) >= before && had(p.id) > 0 && now.get(p.id)! < me.score).map((p) => p.id);
  const passedBy = seats.filter((p) => p.id !== me.id && had(p.id) <= before && now.get(p.id)! > me.score).map((p) => p.id);
  const most = Math.max(...Object.values(beat.deltas).map((d) => d.total));
  const best = total > 0 && total === most;
  const alone = [...now.values()].filter((x) => x === me.score).length === 1;
  const gap = gapLine(view, me);
  const story = { from, to };

  if (first) {
    if (!total) {
      const { question, of } = view.progress;
      if (seats.every((p) => p.score === 0)) return { ...story, title: "Nothing for anybody.", sub: "At least it's fair.", mood: "deadpan" };
      return { ...story, title: "Nothing yet.", sub: question * 2 <= of ? "It's a long show." : gap, mood: "deadpan" };
    }
    if (total < 0) return { ...story, title: "Saved by the zero.", sub: "You can't go any lower than that.", mood: "shock" };
    return to === 1 && alone
      ? { ...story, title: "First on the board.", sub: gap, mood: "win" }
      : { ...story, title: best ? "Tied for the best start." : "You're on the board.", sub: gap, mood: "happy" };
  }
  if (to === 1 && from > 1) return { ...story, title: alone ? "You took the lead." : "Level at the top.", sub: passed.length ? `You went past ${names(passed)}.` : gap, mood: "win" };
  if (to < from) return { ...story, title: `Up to ${ordinal(to)}.`, sub: passed.length ? `You went past ${names(passed)}.` : gap, mood: best ? "win" : "happy" };
  if (to > from) return { ...story, title: from === 1 && !unsure ? "There goes the lead." : `Down to ${ordinal(to)}.`, sub: passedBy.length ? `${names(passedBy)} went past you.` : gap, mood: total < 0 ? "shock" : "sad" };
  if (total < 0) return { ...story, title: "That one cost you.", sub: gap, mood: "shock" };
  if (!total) return { ...story, title: to > 1 ? "Nothing this time." : unsure ? "Nothing, and yet: first." : "Nothing. Still first.", sub: gap, mood: to === 1 ? "sly" : "sad" };
  if (to === 1) return { ...story, title: unsure ? "Look who's in front." : "Still in front.", sub: gap, mood: "win" };
  const good = total * 2 >= most;
  return { ...story, title: best ? "Best of the round." : good ? "Not a bad round." : "Every bit helps.", sub: gap, mood: best ? "win" : "happy" };
}

/** 1 -> "1st", 2 -> "2nd", 11 -> "11th" */
function ordinal(n: number): string {
  const teens = n % 100;
  if (teens >= 11 && teens <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

/* ------------------------------------------------------------------ */
/* Beat by beat                                                        */
/* ------------------------------------------------------------------ */

/** An earlier beat of the same reveal. */
function earlier<K extends Beat["t"]>(r: RoundView, t: K): BeatOf<K> | undefined {
  return r.beats.findLast((b): b is BeatOf<K> => b.t === t);
}

function fibLie(view: ClientView, me: PublicPlayer, beat: BeatOf<"fibLie">): Aside[] {
  const { names, others } = speaker(view, me);
  const wait: Aside = { at: 0, title: "Who fell for this one?", mood: "think" };
  const at = T.lieAuthor;
  const victims = others(beat.pickers);
  const everyone = view.round!.participants.length - beat.authors.length;
  const turn = view.round!.beats.length - 1;

  if (beat.authors.includes(me.id)) {
    const n = victims.length;
    const partner = others(beat.authors);
    const sub = partner.length
      ? `${names(partner)} wrote the exact same lie. Worrying.`
      : beat.borrowed?.includes(me.id)
        ? "Polly wrote it. You just signed it."
        : beat.likes > 0
          ? `${beat.likes === 1 ? "Somebody even liked" : `${beat.likes} people even liked`} it.`
          : n >= everyone && n > 1
            ? "Every single one of them."
            : n === 1
              ? vary(turn, "Look innocent.", "Don't smile. They're watching.", "And they looked so clever.")
              : "They looked right at it and said yes.";
    return [wait, { at, title: `You fooled ${n > 2 ? people(n) : names(victims)}.`, sub, mood: "sly", with: { ids: victims, mood: "shock" }, sticker: { text: `${n} fooled`, tone: "good" } }];
  }
  if (beat.pickers.includes(me.id)) {
    // The same for the Rat, whose pick is only for show. Their phone has to keep up the act.
    const too = victims.length ? `So did ${names(victims, 2)}.` : "Nobody else did.";
    if (beat.house) return [wait, { at, title: "You fell for that one.", sub: victims.length ? `${too} Nobody here even wrote it.` : "Nobody here even wrote it.", mood: "shock", with: { ids: victims, mood: "shock" } }];
    return [wait, { at, title: `${names(beat.authors)} got you.`, sub: `${vary(turn, "You believed it.", "You swallowed it whole.", "Hook, line and sinker.")} ${too}`, mood: "shock", with: { ids: beat.authors, mood: "sly" } }];
  }
  const by = beat.house ? "The house" : names(beat.authors);
  if (view.round?.kind === "fib" && !view.round.my?.pick) return [wait, { at, title: `${by} fooled ${names(victims, 2)}.`, sub: "You never picked one. That's one way to be safe.", mood: "deadpan", with: { ids: victims, mood: "shock" } }];
  return [
    wait,
    {
      at,
      title: vary(turn, "You didn't fall for it.", "You saw right through it.", "Not you. Not this time."),
      sub: victims.length + 1 >= everyone && victims.length > 1 ? `Everybody else did. Well done, ${by === "The house" ? "house" : by}.` : `${by} fooled ${names(victims)}.`,
      mood: "sly",
      with: { ids: victims, mood: "shock" },
    },
  ];
}

/** The ones nobody picked are on the TV, and theirs isn't one of them. */
function bought(view: ClientView, me: PublicPlayer, r: RoundOf<"fib">): Aside[] {
  const { names, others } = speaker(view, me);
  const victims = r.beats.flatMap((b) => (b.t === "fibLie" && b.authors.includes(me.id) ? others(b.pickers) : []));
  const all = earlier(r, "fibLeft")?.items.length ?? 0;
  return victims.length ? [{ at: HOLD.left + all * HOLD.leftEach, title: "Yours isn't up there.", sub: `Because ${names(victims)} bought it.`, mood: "sly", with: { ids: victims, mood: "deadpan" } }] : [];
}

function fibTruth(view: ClientView, me: PublicPlayer, r: RoundOf<"fib">, beat: BeatOf<"fibTruth">): Aside[] {
  const { names, others } = speaker(view, me);
  const wait: Aside = { at: 0, title: "And the truth is…", mood: "think" };
  const at = T.truthStamp + 0.4;
  const right = others(beat.pickers);
  if (beat.pickers.includes(me.id)) {
    return [
      wait,
      {
        at,
        title: right.length ? "You found the truth." : "Only you found it.",
        sub: right.length ? `So did ${names(right)}.` : "Everybody else walked right past it.",
        mood: "win",
        with: { ids: right, mood: "happy" },
        // The Rat knew all along, and isn't paid for it.
        sticker: r.my?.rat ? undefined : points(POINTS.fibTruth * r.mult),
      },
    ];
  }
  if (!r.my?.pick) return [wait, { at, title: "You never picked one.", sub: "The truth went on without you.", mood: "deadpan" }];
  const fell = r.beats.findLast((b): b is BeatOf<"fibLie"> => b.t === "fibLie" && b.pickers.includes(me.id));
  const authors = fell?.authors ?? [];
  const sub = right.length ? `${names(right)} knew better.` : "Nobody found it. Nobody at all.";
  return [
    wait,
    {
      at,
      title: authors.length ? `You believed ${names(authors, 2)}.` : "You believed the house.",
      sub,
      mood: "sad",
      with: right.length ? { ids: right, mood: "win" } : undefined,
    },
  ];
}

function ratReveal(view: ClientView, me: PublicPlayer, r: RoundOf<"fib">, beat: BeatOf<"ratReveal">): Aside[] {
  const { names, name, others } = speaker(view, me);
  const wait: Aside = { at: 0, title: "And the Rat is…", mood: "think" };
  const at = T.ratStamp + 0.2;
  if (beat.ratId === me.id) {
    const wrote = r.my?.lie !== undefined;
    return [
      wait,
      beat.caught
        ? { at, title: "They caught you.", sub: `${names(beat.accusers)} saw right through you.`, mood: "shock", with: { ids: beat.accusers, mood: "point" } }
        : {
            at,
            title: "You got away with it.",
            sub: beat.accusers.length ? `Only ${names(beat.accusers)} knew.` : "Nobody suspected a thing.",
            mood: "win",
            with: { ids: Object.keys(beat.votes).filter((id) => !beat.accusers.includes(id)), mood: "shock" },
            sticker: wrote ? points(POINTS.ratEscape * r.mult) : undefined,
          },
    ];
  }
  if (beat.accusers.includes(me.id)) {
    return [
      wait,
      {
        at,
        title: "You smelled a rat.",
        sub: beat.accusers.length === 1 ? `Nobody else thought it was ${name(beat.ratId)}.` : `${name(beat.ratId)}. You were sure of it.`,
        mood: "win",
        with: { ids: [beat.ratId], mood: "shock" },
        sticker: points(POINTS.ratCatch * r.mult),
      },
    ];
  }
  const pointedAtMe = others(Object.keys(beat.votes).filter((v) => beat.votes[v] === me.id));
  if (pointedAtMe.length) {
    return [wait, { at, title: `${names(pointedAtMe, 2)} thought it was you.`, sub: `It was ${name(beat.ratId)}. You're owed an apology.`, mood: "deadpan", with: { ids: pointedAtMe, mood: "point" } }];
  }
  const accused = beat.votes[me.id];
  if (accused && accused !== beat.ratId) {
    return [wait, { at, title: `You accused ${name(accused)}.`, sub: `${name(accused)} did nothing. It was ${name(beat.ratId)}.`, mood: "shock", with: { ids: [accused], mood: "sad" } }];
  }
  return [wait, { at, title: `It was ${name(beat.ratId)}.`, sub: "Remember that face.", mood: "shock", with: { ids: [beat.ratId], mood: "sly" } }];
}

function readTally(view: ClientView, me: PublicPlayer, r: RoundOf<"read">, beat: BeatOf<"readTally">): Aside[] {
  const { names, others } = speaker(view, me);
  const at = HOLD.tally;
  if (r.sub === "who") {
    const wait: Aside = { at: 0, title: "Who did they pick?", mood: "think" };
    const spot = r.options.indexOf(me.id);
    const voters = beat.counts[spot] ?? [];
    const fans = others(voters);
    if (!voters.length) return [wait, { at, title: "Nobody picked you.", sub: "Could be good. Could be bad.", mood: "deadpan" }];
    if (!fans.length) return [wait, { at, title: "Only you picked you.", sub: "At least you're honest.", mood: "sly" }];
    const top = beat.top.length === 1 && beat.top[0] === spot;
    return [
      wait,
      { at, title: top ? "The room picked you." : `${names(fans, 2)} picked you.`, sub: top ? `${names(fans)} had you in mind right away.` : "Take it up with them.", mood: "shock", with: { ids: fans, mood: "point" } },
    ];
  }
  const wait: Aside = { at: 0, title: "What did everybody say?", mood: "think" };
  const mine = beat.counts.findIndex((ids) => ids.includes(me.id));
  if (mine < 0) return [wait, { at, title: "You kept that to yourself.", sub: "No answer is also an answer.", mood: "deadpan" }];
  const same = others(beat.counts[mine]);
  const said = r.options[mine];
  if (!same.length) return [wait, { at, title: "Just you, then.", sub: said ? `Nobody else said “${said}”.` : "Nobody else said that.", mood: "shock" }];
  const all = same.length + 1 === beat.counts.flat().length;
  return [wait, { at, title: all ? "For once, you all agree." : `${names(same, 2)} ${same.length === 1 ? "agrees" : "agree"} with you.`, sub: said ? `“${said}”` : undefined, mood: "happy", with: { ids: same, mood: "happy" } }];
}

function readGuesses(view: ClientView, me: PublicPlayer, r: RoundOf<"read">, beat: BeatOf<"readGuesses">): Aside[] {
  const { names, name, others } = speaker(view, me);
  const wait: Aside = { at: 0, title: "Who saw that coming?", mood: "think" };
  const at = HOLD.guesses;
  const result = beat.result[me.id];
  if (result === undefined) return [wait, { at, title: "You didn't guess.", sub: "So you weren't wrong, either.", mood: "deadpan" }];
  const guess = beat.guesses[me.id];
  const label = r.sub === "who" ? name(r.options[guess] ?? "") : r.options[guess];
  if (result === "top") {
    const also = others(Object.keys(beat.result).filter((id) => beat.result[id] === "top"));
    return [
      wait,
      { at, title: also.length ? "You read the room." : "Only you read the room.", sub: also.length ? `So did ${names(also)}.` : "Nobody else got it quite right.", mood: "win", with: { ids: also, mood: "happy" }, sticker: points(POINTS.readTop * r.mult) },
    ];
  }
  // With no two of the others agreeing there is no top answer, and any answer that somebody gave is close enough.
  const theirs = earlier(r, "readTally")?.counts.map((ids) => others(ids).length) ?? [];
  if (result === "near" && Math.max(0, ...theirs) === 1) return [wait, { at, title: "Close enough.", sub: "No two of them agreed on anything.", mood: "happy", sticker: points(POINTS.readNear * r.mult) }];
  if (result === "near") return [wait, { at, title: "Close.", sub: label ? `${r.sub === "who" ? label.replace(/^y/, "Y") : `“${label}”`} ${label === "you" ? "were" : "was"} only the runner-up.` : "That was only the runner-up.", mood: "happy", sticker: points(POINTS.readNear * r.mult) }];
  return [wait, { at, title: "You misread them.", sub: label ? (r.sub === "who" ? `You thought they'd pick ${label}.` : `You thought they'd say “${label}”.`) : "How long have you known these people?", mood: "sad" }];
}

function scaleTally(view: ClientView, me: PublicPlayer, beat: BeatOf<"scaleTally">): Aside[] {
  const { names, others } = speaker(view, me);
  const wait: Aside = { at: 0, title: "Where does the room land?", mood: "think" };
  const at = HOLD.scale;
  const mine = beat.values[me.id];
  if (mine === undefined) return [wait, { at, title: "You sat on the fence.", sub: `The room says ${beat.avg.toFixed(1)}.`, mood: "deadpan" }];
  const rest = others(Object.keys(beat.values)).map((id) => beat.values[id]);
  const same = others(Object.keys(beat.values).filter((id) => beat.values[id] === mine));
  if (Math.abs(mine - beat.avg) <= 0.5) return [wait, { at, title: "Perfectly average.", sub: `You said ${mine}. So did the room, more or less.`, mood: "deadpan" }];
  if (rest.length && rest.every((x) => x < mine)) return [wait, { at, title: "Nobody went higher.", sub: `You said ${mine}. The room says ${beat.avg.toFixed(1)}.`, mood: "shock" }];
  if (rest.length && rest.every((x) => x > mine)) return [wait, { at, title: "Nobody went lower.", sub: `You said ${mine}. The room says ${beat.avg.toFixed(1)}.`, mood: "shock" }];
  return [wait, { at, title: `You said ${mine}.`, sub: same.length ? `So did ${names(same)}. The room says ${beat.avg.toFixed(1)}.` : `The room says ${beat.avg.toFixed(1)}.`, mood: "sly", with: { ids: same, mood: "happy" } }];
}

function scaleGuesses(me: PublicPlayer, r: RoundOf<"read">, beat: BeatOf<"scaleGuesses">): Aside[] {
  const wait: Aside = { at: 0, title: "Who guessed it?", mood: "think" };
  const at = HOLD.guesses;
  const off = beat.off[me.id];
  if (off === undefined) return [wait, { at, title: "You didn't guess.", sub: "So you weren't wrong, either.", mood: "deadpan" }];
  // Exactly as the server worked it out: the distance to everybody else, before rounding.
  const values = earlier(r, "scaleTally")?.values ?? {};
  const rest = Object.keys(values).filter((id) => id !== me.id).map((id) => values[id]);
  const distance = rest.length ? Math.abs(beat.guesses[me.id] - rest.reduce((a, b) => a + b, 0) / rest.length) : off;
  const band = POINTS.scaleBands.find(([limit]) => distance <= limit + 1e-9);
  const best = off <= Math.min(...Object.values(beat.off));
  const sticker = points((band?.[1] ?? 0) * r.mult);
  if (off < 0.05) return [wait, { at, title: "Spot on.", sub: "Slightly unsettling.", mood: "win", sticker }];
  if (band && best) return [wait, { at, title: "Nobody got closer.", sub: `Only ${off.toFixed(1)} away from the others.`, mood: "win", sticker }];
  if (band) return [wait, { at, title: "Close enough to pay.", sub: `${off.toFixed(1)} away from the others.`, mood: "happy", sticker }];
  return [wait, { at, title: "Not even close.", sub: `${off.toFixed(1)} away from the others.`, mood: "sad" }];
}

function trustAnswer(view: ClientView, me: PublicPlayer, r: RoundOf<"trust">, beat: BeatOf<"trustAnswer">): Aside[] {
  const { names, name } = speaker(view, me);
  // First the answer, then who falls and who gets caught.
  const wait: Aside[] = [
    { at: 0, title: "And the answer is…", mood: "think" },
    { at: T.trustAnswer + 0.4, title: "And now the bets.", mood: "think" },
  ];
  const trusts = r.trusts ?? {};
  // They fall one group after another, and nobody's phone says which one is next.
  const at = fallenAt(new Set(r.participants.map((p) => trusts[p] ?? p)).size);
  const answers = Object.fromEntries(Object.entries(beat.answers).filter((e): e is [string, number] => e[1] !== null));
  const bet = trusts[me.id] ?? me.id;
  const alone = bet === me.id;
  const backers = r.participants.filter((p) => p !== me.id && trusts[p] === me.id);
  const answered = answers[me.id] !== undefined;
  const right = answers[me.id] === beat.correct;
  const betRight = answers[bet] === beat.correct;
  const made = scoreTrust({ mult: r.mult, participants: r.participants, trusts, answers, correct: beat.correct, nameOf: name, noSelf: r.twist === "noself" }).deltas[me.id]?.total;
  const sticker = points(made);

  if (right && backers.length) {
    return [...wait, { at, title: `${names(backers, 2)} bet on you.`, sub: `You were right. ${backers.length === 1 ? "They owe" : backers.length === 2 ? "They both owe" : "They all owe"} you one.`, mood: "win", with: { ids: backers, mood: "win" }, sticker }];
  }
  if (right && !alone) {
    return [
      ...wait,
      betRight
        ? { at, title: "You were both right.", sub: `Betting on ${name(bet)} paid off too.`, mood: "win", with: { ids: [bet], mood: "win" }, sticker }
        : { at, title: "You were right.", sub: `Shame you bet on ${name(bet)}.`, mood: "happy", with: { ids: [bet], mood: "sad" }, sticker },
    ];
  }
  if (right) return [...wait, { at, title: "You knew it.", sub: "Nobody bet on you. Their loss.", mood: "win", sticker }];
  if (backers.length) {
    return [...wait, { at, title: `${names(backers, 2)} trusted you.`, sub: !alone && betRight ? `Bad idea. Betting on ${name(bet)} was a better one.` : !answered ? "You said nothing at all." : "You were wrong. Avoid eye contact.", mood: "shock", with: { ids: backers, mood: "sad" }, sticker }];
  }
  if (!alone && betRight) return [...wait, { at, title: `${name(bet)} saved you.`, sub: `You ${answered ? "were wrong" : "said nothing"}. Good thing you bet on somebody else.`, mood: "happy", with: { ids: [bet], mood: "win" }, sticker }];
  if (!alone) return [...wait, { at, title: `${name(bet)} let you down.`, sub: answered ? "To be fair, you were wrong too." : "To be fair, you didn't answer either way.", mood: "sad", with: { ids: [bet], mood: "shock" } }];
  if (!answered) return [...wait, { at, title: "You didn't answer.", sub: "Nobody has to know. Everybody knows.", mood: "deadpan" }];
  return [...wait, { at, title: "Not this time.", sub: r.twist === "noself" ? "You were wrong." : "You bet on yourself, and you were wrong.", mood: "sad" }];
}

function dilemmaChoices(view: ClientView, me: PublicPlayer, r: RoundOf<"dilemma">, beat: BeatOf<"dilemmaChoices">): Aside[] {
  const { names, name, others } = speaker(view, me);
  const at = HOLD.choices;
  const wait: Aside = { at: 0, title: "Now everybody can see.", mood: "think" };
  const mine = beat.choices[me.id];
  const chose = (what: string) => others(Object.keys(beat.choices).filter((id) => beat.choices[id] === what));
  if (mine === null || mine === undefined) return [wait, { at, title: "You couldn't decide.", sub: "So you get nothing.", mood: "deadpan" }];
  if (r.sub === "pot") {
    const thieves = chose("snatch");
    if (mine === "snatch") {
      return [wait, thieves.length ? { at, title: "You weren't the only one.", sub: `${names(thieves)} went for it too.`, mood: "shock", with: { ids: thieves, mood: "shock" } } : { at, title: "Only you snatched.", sub: chose("share").length ? `${names(chose("share"))} shared. Look at ${chose("share").length === 1 ? "that face" : "those faces"}.` : "Nobody else touched it.", mood: "sly", with: { ids: chose("share"), mood: "shock" } }];
    }
    return [wait, thieves.length ? { at, title: "You shared.", sub: `${names(thieves)} did not.`, mood: "shock", with: { ids: thieves, mood: "sly" } } : { at, title: chose("share").length ? "Nobody snatched." : "Only you shared.", sub: chose("share").length ? "Not one of you. Nobody saw that coming." : "Lonely, but nice.", mood: "happy", with: { ids: chose("share"), mood: "happy" } }];
  }
  if (r.sub === "unique") {
    const same = chose(mine);
    return [wait, same.length ? { at, title: `You weren't the only ${mine}.`, sub: `${names(same)} had the same idea.`, mood: "shock", with: { ids: same, mood: "shock" } } : { at, title: `Only you said ${mine}.`, sub: "All by yourself. That's the idea.", mood: "sly" }];
  }
  const thieves = chose(me.id);
  if (thieves.length) return [wait, { at, title: `${names(thieves, 2)} went for your pocket.`, sub: mine === "home" ? "And you were home." : `You were busy at ${name(mine)}'s place.`, mood: "shock", with: { ids: thieves, mood: "sly" } }];
  if (mine === "home") return [wait, { at, title: "You stayed home.", sub: "Nobody came by.", mood: "happy" }];
  return [wait, { at, title: `You went for ${name(mine)}.`, sub: "Nobody touched yours.", mood: "sly", with: { ids: [mine], mood: "shock" } }];
}

function dilemmaOutcome(view: ClientView, me: PublicPlayer, r: RoundOf<"dilemma">): Aside[] {
  const { names, name, others, withYou } = speaker(view, me);
  const at = r.sub === "unique" ? HOLD.outcomeLone : HOLD.outcome;
  const wait: Aside = { at: 0, title: "So who gets what?", mood: "think" };
  const raw = earlier(r, "dilemmaChoices")?.choices ?? {};
  const choices = Object.fromEntries(Object.entries(raw).filter((e): e is [string, string] => e[1] !== null));
  const made = scoreDilemma({ mult: r.mult, sub: r.sub, param: r.param, participants: r.participants, choices, nameOf: name }).deltas[me.id]?.total ?? 0;
  const sticker = points(made);
  const mine = choices[me.id];
  const chose = (what: string) => others(Object.keys(choices).filter((id) => choices[id] === what));
  if (mine === undefined && r.sub !== "rob") return [wait, { at, title: "Nothing for you.", sub: "You have to be in it to win it.", mood: "deadpan" }];
  if (r.sub === "pot") {
    const thieves = chose("snatch");
    const sharers = chose("share");
    const all = thieves.length + (mine === "snatch" ? 1 : 0);
    if (!all) return [wait, { at, title: "Sharing worked.", sub: "Don't get used to it.", mood: "win", with: { ids: sharers, mood: "happy" }, sticker }];
    if (all > r.param) {
      return [wait, mine === "snatch" ? { at, title: "Too many hands.", sub: `${withYou(thieves)} broke it.`, mood: "shock", with: { ids: thieves, mood: "shock" }, sticker } : { at, title: "Being nice paid off.", sub: `${names(thieves)} got greedy.`, mood: "win", with: { ids: thieves, mood: "sad" }, sticker }];
    }
    return [wait, mine === "snatch" ? { at, title: "You got away with it.", sub: sharers.length ? `${names(sharers)} got crumbs.` : undefined, mood: "sly", with: { ids: sharers, mood: "sad" }, sticker } : { at, title: `${names(thieves)} took the pot.`, sub: "You get crumbs, for being nice.", mood: "sad", with: { ids: thieves, mood: "sly" }, sticker }];
  }
  if (r.sub === "unique") {
    const same = chose(mine);
    if (same.length) return [wait, { at, title: `You crashed on ${mine}.`, sub: `So did ${names(same)}.`, mood: "sad", with: { ids: same, mood: "sad" } }];
    const counts = new Map<string, number>();
    for (const c of Object.values(choices)) counts.set(c, (counts.get(c) ?? 0) + 1);
    const top = Math.max(...[...counts].filter(([, n]) => n === 1).map(([c]) => Number(c)));
    return [wait, Number(mine) === top ? { at, title: "You're the lone wolf.", sub: `Nobody else dared say ${mine}.`, mood: "win", sticker } : { at, title: "Alone, but outbid.", sub: `Somebody went higher than ${mine}.`, mood: "happy", sticker }];
  }
  const thieves = chose(me.id);
  if (thieves.length === 1) {
    const [thief] = thieves;
    const out = mine !== undefined && mine !== "home";
    const sub = !out ? "Check your other pocket." : chose(mine).length ? `And you got caught at ${name(mine)}'s place. Not your night.` : `While you were robbing ${name(mine)}. Poetry.`;
    return [wait, { at, title: `${name(thief)} robbed you.`, sub, mood: "shock", with: { ids: [thief], mood: "sly" }, sticker }];
  }
  if (thieves.length > 1) return [wait, { at, title: "Your alarm went off.", sub: `${names(thieves)} got caught at your place.`, mood: made > 0 ? "win" : "happy", with: { ids: thieves, mood: "shock" }, sticker }];
  if (mine === undefined) return [wait, { at, title: "Nothing for you.", sub: "You have to be in it to win it.", mood: "deadpan" }];
  if (mine === "home") return [wait, { at, title: "A quiet night in.", sub: "Boring. Paid, though.", mood: "happy", sticker }];
  const rivals = chose(mine);
  if (rivals.length) return [wait, { at, title: `Caught at ${name(mine)}'s place.`, sub: `${names(rivals)} had the same idea.`, mood: "shock", with: { ids: rivals, mood: "shock" }, sticker }];
  return [wait, { at, title: `You robbed ${name(mine)}.`, sub: "Clean getaway. Don't wave it around.", mood: "sly", with: { ids: [mine], mood: "sad" }, sticker }];
}

function memoVotes(view: ClientView, me: PublicPlayer, beat: BeatOf<"memoVotes">): Aside[] {
  const { names, others } = speaker(view, me);
  // True of the odd one out and of everybody else, so it tells nobody which of the two this phone belongs to.
  const wait: Aside = { at: 0, title: "Who's pointing at whom?", mood: "think" };
  const at = HOLD.votes;
  const at0 = others(Object.keys(beat.votes).filter((v) => beat.votes[v] === me.id));
  if (!at0.length) return [wait, { at, title: "Nobody suspects you.", sub: "Keep it that way.", mood: "deadpan" }];
  return [wait, { at, title: `${names(at0, 2)} ${at0.length === 1 ? "suspects" : "suspect"} you.`, sub: "Say something. Anything.", mood: "shock", with: { ids: at0, mood: "point" } }];
}

function memoReveal(view: ClientView, me: PublicPlayer, r: RoundOf<"memo">, beat: BeatOf<"memoReveal">): Aside[] {
  const { names, name } = speaker(view, me);
  const wait: Aside = { at: 0, title: "And the odd one out is…", mood: "think" };
  const at = T.memoStamp + 0.3;
  const votes = earlier(r, "memoVotes")?.votes ?? {};
  if (beat.clean) {
    if (beat.spotted.includes(me.id)) return [wait, { at, title: "You said so.", sub: beat.spotted.length === 1 ? "Nobody else did." : "No wrong memo. None at all.", mood: "win", sticker: points(POINTS.memoSpot * r.mult) }];
    const innocent = votes[me.id];
    return [wait, { at, title: innocent ? `${name(innocent)} was innocent.` : "It was nobody.", sub: innocent ? "So was everybody. You owe someone an apology." : "You were all asked the same thing.", mood: innocent ? "shock" : "deadpan", with: innocent ? { ids: [innocent], mood: "sad" } : undefined }];
  }
  if (beat.oddId === null) return [wait, { at, title: "Gone.", sub: "The odd one out has left the building.", mood: "deadpan" }];
  if (beat.oddId === me.id) {
    const answered = r.my?.answer !== undefined;
    const made = scoreMemo({ mult: r.mult, participants: r.participants, oddId: me.id, answered: () => answered, votes }).deltas[me.id]?.total;
    if (beat.spotted.length && !beat.fooled.length) return [wait, { at, title: "They all knew.", sub: "You had a different question the whole time.", mood: "shock", with: { ids: beat.spotted, mood: "point" } }];
    return [
      wait,
      { at, title: beat.spotted.length ? "You nearly got away with it." : "Nobody saw it.", sub: beat.spotted.length ? `You fooled ${names(beat.fooled)}.` : "A different question, and you got away with it.", mood: beat.spotted.length ? "sly" : "win", with: { ids: beat.fooled, mood: "shock" }, sticker: points(made) },
    ];
  }
  const odd = name(beat.oddId);
  if (beat.spotted.includes(me.id)) return [wait, { at, title: `You caught ${odd}.`, sub: beat.spotted.length === 1 ? "Nobody else did." : "That answer never made sense.", mood: "win", with: { ids: [beat.oddId], mood: "shock" }, sticker: points(POINTS.memoSpot * r.mult) }];
  const blamed = votes[me.id];
  if (blamed && blamed !== me.id) return [wait, { at, title: `You blamed ${name(blamed)}.`, sub: `It was ${odd} all along.`, mood: "shock", with: { ids: [beat.oddId], mood: "sly" } }];
  return [wait, { at, title: `It was ${odd}.`, sub: "Answering a different question the whole time.", mood: "shock", with: { ids: [beat.oddId], mood: "sly" } }];
}

function faceUnmask(view: ClientView, me: PublicPlayer, r: RoundOf<"face">, beat: BeatOf<"faceUnmask">): Aside[] {
  const { names, others } = speaker(view, me);
  const wait: Aside = { at: 0, title: "And it was written by…", mood: "deadpan" };
  const at = T.faceStamp + 0.2;
  if (beat.authors.includes(me.id)) {
    const missed = others(Object.keys(beat.guesses)).filter((id) => !beat.right.includes(id));
    return [
      wait,
      beat.right.length
        ? { at, title: "Funniest in the room.", sub: `But ${names(beat.right)} knew it was you.`, mood: "win", with: { ids: beat.right, mood: "point" } }
        : { at, title: "Funniest in the room.", sub: "And nobody knew it was you. What a face.", mood: "win", with: { ids: missed, mood: "shock" } },
    ];
  }
  if (beat.right.includes(me.id)) {
    return [wait, { at, title: `You knew it was ${names(beat.authors)}.`, sub: beat.right.length === 1 ? "Nobody else did." : "It had their name all over it.", mood: "win", with: { ids: beat.authors, mood: "shock" }, sticker: points(POINTS.faceSpot * r.mult) }];
  }
  const guess = beat.guesses[me.id];
  if (guess) return [wait, { at, title: `You thought it was ${names([guess])}.`, sub: `${names(beat.authors)} didn't even blink.`, mood: "shock", with: { ids: beat.authors, mood: "deadpan" } }];
  return [wait, { at, title: `It was ${names(beat.authors)}.`, sub: "With that face.", mood: "happy", with: { ids: beat.authors, mood: "sly" } }];
}

function faceRest(view: ClientView, me: PublicPlayer, beat: BeatOf<"faceRest">): Aside[] {
  const wait: Aside = { at: 0, title: "And the rest…", mood: "deadpan" };
  const at = beat.items.findIndex((x) => x.authors.includes(me.id));
  const mine = beat.items[at];
  if (!mine) {
    const funniest = view.round?.beats.some((b) => b.t === "faceUnmask" && b.authors.includes(me.id));
    return funniest ? [wait, { at: 0.6, title: "Yours isn't one of them.", sub: "Yours was the funny one.", mood: "sly" }] : [wait];
  }
  return [
    wait,
    mine.votes > 0
      ? { at: at * 0.45 + 0.6, title: mine.votes === 1 ? "One person laughed at yours." : `${mine.votes} people laughed at yours.`, sub: `“${mine.text}”`, mood: "happy", sticker: { text: `${mine.votes} ♥`, tone: "good" } }
      : { at: at * 0.45 + 0.6, title: "No votes for yours.", sub: "Ahead of its time, clearly.", mood: "sad" },
  ];
}

function doorsTurn(view: ClientView, me: PublicPlayer, r: RoundOf<"doors">, beat: BeatOf<"doorsTurn">): Aside[] {
  const { names, others } = speaker(view, me);
  const at = T.doorResult + 0.2;
  const bag = (beat.bags[me.id] ?? 0) * r.mult;
  const inside = others(beat.stayed);
  /** Who ran is for the TV to say. */
  const wait: Aside = { at: 0, title: "Listen…", sub: "Is that an alarm?", mood: "think" };
  if (beat.stayed.includes(me.id)) {
    const before = r.beats.filter((b): b is BeatOf<"doorsTurn"> => b.t === "doorsTurn").at(-2)?.bags[me.id];
    if (beat.alarm) return [wait, { at, title: "The alarm got you.", sub: before ? `There goes ${fmt(before * r.mult)}.` : "Empty-handed.", mood: "shock", with: { ids: inside, mood: "shock" }, sticker: { text: "Caught", tone: "bad" } }];
    if (beat.over) return [wait, { at, title: "You got all of it.", sub: "Every door, and not a sound.", mood: "win", with: { ids: inside, mood: "win" }, sticker: { text: fmt(bag), tone: "good" } }];
    return [wait, { at, title: "Not a sound.", sub: beat.ran.length ? `${names(beat.ran)} ran for nothing.` : inside.length ? `You're still in there. So ${inside.length === 1 ? "is" : "are"} ${names(inside)}.` : "Just you in there now.", mood: "win", with: beat.ran.length ? { ids: beat.ran, mood: "sad" } : { ids: inside, mood: "happy" }, sticker: { text: fmt(bag), tone: "good" } }];
  }
  if (beat.ran.includes(me.id)) {
    if (beat.alarm) return [wait, { at, title: "Just in time.", sub: `${names(inside)} didn't make it.`, mood: "win", with: { ids: inside, mood: "shock" }, sticker: { text: fmt(bag), tone: "good" } }];
    return [wait, { at, title: `Out, with ${fmt(bag)}.`, sub: inside.length ? `${names(inside)} got more.${beat.over ? "" : " For now."}` : "And nobody left inside.", mood: inside.length ? "deadpan" : "happy", with: { ids: inside, mood: "sly" } }];
  }
  if (beat.froze.includes(me.id)) return [wait, { at, title: "You froze.", sub: "So you left with nothing. Decide faster next time.", mood: "sad" }];
  if (beat.alarm) return [wait, { at, title: `${names(inside)} got caught.`, sub: bag > 0 ? `You're on the couch with ${fmt(bag)}.` : "You know the feeling.", mood: bag > 0 ? "sly" : "happy", with: { ids: inside, mood: "shock" } }];
  if (beat.over) return [wait, { at, title: inside.length ? `${names(inside, 2)} got all of it.` : "Everybody's out.", sub: bag > 0 ? `You have ${fmt(bag)}. Also nice.` : "Lucky them.", mood: "deadpan", with: { ids: inside, mood: "win" } }];
  return [wait, { at, title: "Still quiet in there.", sub: bag > 0 ? `Should you have stayed? You have ${fmt(bag)}.` : "Lucky them.", mood: "deadpan", with: { ids: inside, mood: "sly" } }];
}

function sortResult(view: ClientView, me: PublicPlayer, r: RoundOf<"sort">, beat: BeatOf<"sortResult">): Aside[] {
  const { names, others } = speaker(view, me);
  const wait: Aside = { at: 0, title: "Counting…", mood: "think" };
  const at = HOLD.sorted;
  const net = (id: PlayerId) => Math.max(0, (beat.right[id] ?? 0) * POINTS.sortRight - (beat.wrong[id] ?? 0) * POINTS.sortWrong);
  const right = beat.right[me.id] ?? 0;
  const wrong = beat.wrong[me.id] ?? 0;
  if (!right && !wrong) return [wait, { at, title: "You sorted nothing.", sub: "Not one thing. Bold.", mood: "deadpan" }];
  const rest = others(Object.keys(beat.right));
  const ahead = rest.filter((id) => net(id) > net(me.id));
  const level = rest.filter((id) => net(id) === net(me.id));
  const sticker = points(net(me.id) * r.mult);
  const tally = wrong ? `${right} right, ${wrong} wrong.` : `${right} right. None wrong.`;
  if (!ahead.length && net(me.id) > 0) return [wait, { at, title: level.length ? `Level with ${names(level, 2)}.` : "Tidiest in the room.", sub: tally, mood: "win", with: { ids: level, mood: "win" }, sticker }];
  if (wrong > right) return [wait, { at, title: "More wrong than right.", sub: tally, mood: "sad", sticker }];
  const best = ahead.sort((a, b) => net(b) - net(a))[0];
  return [wait, { at, title: wrong ? "A decent mess." : "Neat and tidy.", sub: best ? `${tally} ${names([best])} did better.` : tally, mood: "happy", with: best ? { ids: [best], mood: "sly" } : undefined, sticker }];
}

function hotBoom(view: ClientView, me: PublicPlayer, r: RoundOf<"hot">, beat: BeatOf<"hotBoom">): Aside[] {
  const { name } = speaker(view, me);
  const bang: Aside = { at: 0, title: "BOOM.", mood: "shock" };
  const at = T.boomBill;
  const bag = Math.round(beat.bags[me.id] ?? 0) * r.mult;
  const put = bag > 0 ? `You have ${fmt(bag)} put away.` : "You have nothing put away.";
  if (beat.victim === me.id) {
    return [bang, { at, title: "It went off in your hands.", sub: beat.by ? `${name(beat.by)} threw it to you. Remember that.` : "Nobody even threw it to you.", mood: "shock", with: beat.by ? { ids: [beat.by], mood: "sly" } : undefined, sticker: points(-HOT.blast * r.mult) }];
  }
  if (beat.by === me.id) return [bang, { at, title: `You threw it to ${name(beat.victim)}.`, sub: `Perfect timing. ${put}`, mood: "sly", with: { ids: [beat.victim], mood: "shock" } }];
  return [bang, { at, title: "Not you.", sub: `${name(beat.victim)} was holding it. ${put}`, mood: "happy", with: { ids: [beat.victim], mood: "shock" } }];
}

function hideSearch(view: ClientView, me: PublicPlayer, r: RoundOf<"hide">, beat: BeatOf<"hideSearch">): Aside[] {
  const { names, others } = speaker(view, me);
  const place = hidingPlaces(view.settings.ages)[beat.spot];
  // Whoever is in there has to sit still, and so does their phone.
  const wait: Aside = { at: 0, title: `Who's ${place?.in ?? "in there"}?`, mood: "think" };
  const at = T.hideOpen + 0.3;
  if (beat.found.includes(me.id)) return [wait, { at, title: "Found you.", sub: `${names(others(beat.seekers))} looked straight at you.`, mood: "shock", with: { ids: others(beat.seekers), mood: "point" } }];
  const found = others(beat.found);
  if (beat.seekers.includes(me.id)) {
    if (found.length) return [wait, { at, title: `You found ${names(found)}.`, sub: "Terrible hiding place.", mood: "win", with: { ids: found, mood: "shock" }, sticker: points(POINTS.hideFind * Math.min(found.length, POINTS.hideFindMax) * r.mult) }];
    const liars = others(Object.keys(r.says ?? {}).filter((id) => r.says![id] === beat.spot));
    return [wait, { at, title: "Nobody there.", sub: liars.length ? `${names(liars)} told you they'd be in there.` : "You looked very sure, too.", mood: "shock", with: { ids: liars, mood: "sly" } }];
  }
  const gone = r.beats.some((b) => b.t === "hideSearch" && b.found.includes(me.id));
  if (gone) return [wait, { at, title: found.length ? `${names(found)} got found too.` : "Nobody in there.", sub: found.length ? "Good. Company." : "You should have picked that one.", mood: found.length ? "happy" : "sad", with: { ids: found, mood: "shock" } }];
  if (r.my?.at === undefined) return [wait, { at, title: found.length ? `${names(found)} ${was(found)} in there.` : "Nobody in there.", sub: "You never hid. Brave.", mood: "deadpan", with: { ids: found, mood: "shock" } }];
  return [wait, { at, title: "They haven't found you.", sub: found.length ? `${names(found)} ${was(found)} less lucky.` : beat.no < beat.of ? "Don't breathe." : "And that was the last place.", mood: "sly", with: { ids: found, mood: "shock" } }];
}

function hideSafe(view: ClientView, me: PublicPlayer, r: RoundOf<"hide">, beat: BeatOf<"hideSafe">): Aside[] {
  const { names } = speaker(view, me);
  const spot = beat.safe.findIndex((s) => s.id === me.id);
  const wait: Aside = { at: 0, title: "Come out, come out…", mood: "think" };
  const at = HOLD.hideSafe + HOLD.hideSafeEach * (spot >= 0 ? spot : beat.safe.length);
  const sent = beat.decoys[me.id] ?? [];
  const place = hidingPlaces(view.settings.ages)[beat.safe[spot]?.at ?? -1];
  const honest = beat.honest.includes(me.id);
  const made = (spot >= 0 ? POINTS.hideSafe : 0) + (honest ? POINTS.hideHonest : 0) + POINTS.hideDecoy * Math.min(sent.length, POINTS.hideDecoyMax);
  const sticker = points(made * r.mult);
  if (honest) return [wait, { at, title: "You told them where you were.", sub: "And you still got away with it. Magnificent.", mood: "win", sticker }];
  if (spot >= 0) return [wait, { at, title: "They never found you.", sub: sent.length ? `You sent ${names(sent)} the wrong way.` : place ? `You were ${place.in} the whole time.` : undefined, mood: "win", with: { ids: sent, mood: "shock" }, sticker }];
  if (sent.length) return [wait, { at, title: "They found you, but…", sub: `You sent ${names(sent)} the wrong way.`, mood: "sly", with: { ids: sent, mood: "shock" }, sticker }];
  if (beat.exposed.includes(me.id)) return [wait, { at, title: "You never hid.", sub: "You just stood there.", mood: "deadpan" }];
  const safe = beat.safe.map((s) => s.id);
  return [wait, { at, title: safe.length ? "They got away." : "Nobody got away.", sub: safe.length ? `${names(safe)}, that is. Not you.` : "At least you weren't the only one.", mood: "sad", with: { ids: safe, mood: "win" } }];
}

function giftOpen(view: ClientView, me: PublicPlayer, r: RoundOf<"gift">, beat: BeatOf<"giftOpen">): Aside[] {
  const { names, name } = speaker(view, me);
  const out: Aside[] = [{ at: 0, title: "Here come the boxes…", mood: "think" }];
  beat.gifts.forEach((g, i) => {
    const at = T.giftFirst + i * T.giftEach + 0.5;
    if (g.takers.includes(me.id)) {
      out.push(
        g.good
          ? { at, title: stop(`You got ${mid(g.name)}`), sub: `${name(g.from)} was hoping to keep it.`, mood: "win", with: { ids: [g.from], mood: "sad" }, sticker: points(POINTS.giftGood * r.mult) }
          : { at, title: stop(`You got ${mid(g.name)}`), sub: `${name(g.from)} sold you that with a straight face.`, mood: "shock", with: { ids: [g.from], mood: "sly" }, sticker: points(-POINTS.giftJunk * r.mult) },
      );
    } else if (g.from === me.id) {
      const n = g.takers.length;
      out.push(
        n
          ? { at, title: g.good ? stop(`You gave away ${mid(g.name)}`) : `${names(g.takers, 2)} took your junk.`, sub: g.good ? `To ${names(g.takers)}. Generous.` : stop(`May they enjoy ${mid(g.name)}`), mood: g.good ? "sad" : "sly", with: { ids: g.takers, mood: g.good ? "win" : "shock" } }
          : { at, title: "Nobody took your box.", sub: g.good ? stop(`Their loss. It was ${mid(g.name)}`) : stop(`So it's all yours: ${mid(g.name)}`), mood: g.good ? "happy" : "sad" },
      );
    }
  });
  return out;
}

function giftBest(view: ClientView, me: PublicPlayer, beat: BeatOf<"giftBest">): Aside[] {
  const { names, name, others } = speaker(view, me);
  const wait: Aside = { at: 0, title: "The best sale…", mood: "think" };
  const at = HOLD.giftBest;
  if (beat.from === me.id) return [wait, { at, title: "They believed every word.", sub: stop(`${names(beat.takers)} ${was(beat.takers)} sold on ${mid(beat.name)}`), mood: "win", with: { ids: beat.takers, mood: "sad" }, sticker: { text: `${beat.takers.length} sold`, tone: "good" } }];
  if (beat.takers.includes(me.id)) {
    const too = others(beat.takers);
    return [wait, { at, title: "You believed that.", sub: too.length ? `So did ${names(too)}. Really.` : "You really did.", mood: "shock", with: { ids: [beat.from], mood: "sly" } }];
  }
  return [wait, { at, title: "You didn't fall for it.", sub: `Never buy a car from ${name(beat.from)}.`, mood: "sly", with: { ids: [beat.from], mood: "sly" } }];
}

function detectorResult(view: ClientView, me: PublicPlayer, beat: BeatOf<"detectorResult">): Aside[] {
  const { names, name, others } = speaker(view, me);
  const wait: Aside = { at: 0, title: "The needle is moving…", mood: "think" };
  // Not before the points have gone home on the TV: they say it all.
  const at = T.verdictPay;
  if (beat.who === me.id) {
    if (beat.swore === null) return [wait, { at, title: "You said nothing.", sub: "No oath, no points.", mood: "deadpan" }];
    const fooled = others(beat.wrong);
    const honest = beat.swore === beat.truth;
    if (!fooled.length && !beat.right.length) return [wait, { at, title: "Nobody said a word.", sub: "You had them speechless. It pays nothing.", mood: "deadpan" }];
    if (!fooled.length && honest) return [wait, { at, title: "They believed you.", sub: "Which is lovely, and pays nothing.", mood: "sad", with: { ids: others(beat.right), mood: "happy" } }];
    if (!fooled.length) return [wait, { at, title: "Nobody bought it.", sub: vary(beat.no, "They know you too well.", "Work on that face."), mood: "sad", with: { ids: beat.right, mood: "point" } }];
    const sticker = points(beat.took);
    // The best way to be paid here: say something true that nobody will have.
    if (honest) return [wait, { at, title: beat.right.length ? `${names(fooled, 2)} didn't believe you.` : "Nobody believed you.", sub: "You told the truth, and it paid.", mood: "win", with: { ids: fooled, mood: "shock" }, sticker }];
    return [wait, { at, title: `You fooled ${names(fooled, 2)}.`, sub: beat.right.length ? `${names(beat.right)} saw it.` : "Everybody. The whole couch.", mood: "sly", with: { ids: fooled, mood: "shock" }, sticker }];
  }
  // What a call says about somebody depends on what they swore, not on what was true.
  const lied = beat.swore === null ? null : beat.swore !== beat.truth;
  if (beat.right.includes(me.id)) return [wait, { at, title: vary(beat.no, "You called it.", "Nothing gets past you.", "You saw it coming."), sub: beat.right.length === 1 && beat.wrong.length ? "You were the only one." : lied === null ? "And they never said a word." : lied ? `${name(beat.who)} can't fool you.` : `You believed ${name(beat.who)}. Good call.`, mood: "win", with: { ids: [beat.who], mood: beat.wrong.length ? "deadpan" : "shock" }, sticker: points(beat.worth) }];
  if (beat.wrong.includes(me.id) && lied === null) return [wait, { at, title: "You called it wrong.", sub: beat.truth ? "It was true." : "It was a lie.", mood: "shock" }];
  if (beat.wrong.includes(me.id)) return [wait, { at, title: `You ${lied ? "believed" : "doubted"} ${name(beat.who)}.`, sub: !lied ? vary(beat.no, "They were telling the truth.", "For once, they were honest.", "They meant it. Awkward.") : vary(beat.no, "With that face?", "They looked so honest.", "They didn't even blink."), mood: "shock", with: { ids: [beat.who], mood: "sly" } }];
  return [wait, { at, title: "You didn't call it.", sub: "The machine waits for nobody.", mood: "deadpan" }];
}

function doomed(view: ClientView, me: PublicPlayer, beat: BeatOf<"doomed">): Aside[] {
  const { names, others } = speaker(view, me);
  if (!beat.doomed.length) return [{ at: 0, title: "The prophecy is in…", mood: "think" }, { at: T.doomStamp, title: "Nobody is doomed.", sub: "This room can't agree on anything.", mood: "happy" }];
  const wait: Aside = { at: 0, title: "The prophecy is in…", mood: "think" };
  const at = T.doomStamp + 0.3;
  const rest = others(beat.doomed);
  if (beat.doomed.includes(me.id)) return [wait, { at, title: rest.length ? `You're doomed. So is ${names(rest)}.` : "You're doomed.", sub: "They say you'll finish last. Prove them wrong.", mood: "shock", with: { ids: rest, mood: "shock" }, sticker: { text: "Doomed", tone: "bad" } }];
  return [wait, { at, title: `Poor ${names(rest)}.`, sub: "Doomed to finish last. You're fine. Probably.", mood: "sly", with: { ids: rest, mood: "shock" } }];
}

function bonds(view: ClientView, me: PublicPlayer, beat: BeatOf<"bonds">): Aside[] {
  const { name } = speaker(view, me);
  const out: Aside[] = [{ at: 0, title: "Who did what to whom.", mood: "sly" }];
  const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
  beat.lines.forEach((b, i) => {
    const at = HOLD.bondFirst + i * HOLD.bondEach;
    if (b.from === me.id) {
      const said = {
        fooled: [`You fooled ${name(b.to)}.`, "sly", "sad"],
        backed: [`You believed in ${name(b.to)}.`, "happy", "happy"],
        stabbed: [`You did ${name(b.to)} dirty.`, "sly", "shock"],
        caught: [`You saw through ${name(b.to)}.`, "sly", "shock"],
        loved: [`You laughed with ${name(b.to)}.`, "happy", "happy"],
      } as const;
      const [title, mood, theirs] = said[b.kind];
      out.push({ at, title, sub: `${times(b.n).replace(/^./, (c) => c.toUpperCase())} tonight.`, mood, with: { ids: [b.to], mood: theirs } });
    } else if (b.to === me.id) {
      const said = {
        fooled: [`${name(b.from)} fooled you.`, "sad", "sly"],
        backed: [`${name(b.from)} believed in you.`, "happy", "happy"],
        stabbed: [`${name(b.from)} did you dirty.`, "shock", "sly"],
        caught: [`${name(b.from)} saw through you.`, "shock", "sly"],
        loved: [`${name(b.from)} thinks you're funny.`, "happy", "happy"],
      } as const;
      const [title, mood, theirs] = said[b.kind];
      out.push({ at, title, sub: `${times(b.n).replace(/^./, (c) => c.toUpperCase())} tonight.`, mood, with: { ids: [b.from], mood: theirs } });
    }
  });
  return out;
}

function quote(view: ClientView, me: PublicPlayer, beat: BeatOf<"quote">): Aside[] {
  const { names } = speaker(view, me);
  const wait: Aside = { at: 0, title: "The line of the night.", mood: "think" };
  const what = { lie: "lie", joke: "joke", pitch: "sales pitch" }[beat.kind];
  if (beat.by.includes(me.id)) return [wait, { at: HOLD.quote, title: "You wrote that.", sub: `Best ${what} of the night. It got ${beat.n} of ${beat.of}.`, mood: "win", sticker: { text: `${beat.n} of ${beat.of}`, tone: "good" } }];
  return [wait, { at: HOLD.quote, title: `${names(beat.by)} wrote that.`, sub: `Best ${what} of the night. You may be jealous.`, mood: "happy", with: { ids: beat.by, mood: "win" } }];
}

function awarded(view: ClientView, me: PublicPlayer, beat: BeatOf<"award">): Aside[] {
  const { names, others } = speaker(view, me);
  const wait: Aside = { at: 0, title: "And it goes to…", mood: "think" };
  const at = T.drumRoll + 0.3;
  const rest = others(beat.winners);
  if (beat.winners.includes(me.id)) return [wait, { at, title: `${beat.title}. That's you.`, sub: rest.length ? `Shared with ${names(rest)}. Awkward.` : "Speech. Speech.", mood: "win", with: { ids: rest, mood: "win" }, sticker: { text: beat.emoji, tone: "plain" } }];
  return [wait, { at, title: `${names(rest)} got it.`, sub: "Clap like you mean it.", mood: "deadpan", with: { ids: rest, mood: "win" } }];
}

function prophecyVotes(view: ClientView, me: PublicPlayer, beat: BeatOf<"prophecyVotes">): Aside[] {
  const { names, name, others } = speaker(view, me);
  const wait: Aside = { at: 0, title: "Remember the prophecy?", mood: "think" };
  const at = HOLD.prophecy;
  const against = others(Object.keys(beat.votes).filter((v) => beat.votes[v] === me.id));
  if (beat.doomed.includes(me.id)) return [wait, { at, title: "They said you'd come last.", sub: against.length ? `${names(against)} did, to be exact.` : "Everybody did.", mood: "deadpan", with: { ids: against, mood: "point" } }];
  if (against.length) return [wait, { at, title: `${names(against, 2)} bet against you.`, sub: "Remember that at the end.", mood: "deadpan", with: { ids: against, mood: "point" } }];
  const mine = beat.votes[me.id];
  if (mine === me.id) return [wait, { at, title: "You doomed yourself.", sub: "Low expectations. Very wise.", mood: "sly" }];
  if (mine) return [wait, { at, title: `You doomed ${name(mine)}.`, sub: "Let's see how that went.", mood: "sly", with: { ids: [mine], mood: "deadpan" } }];
  return [wait];
}

type Unveiling = BeatOf<"places"> | BeatOf<"podium"> | BeatOf<"winner">;

const unveils = (b: Beat): b is Unveiling => b.t === "places" || b.t === "podium" || b.t === "winner";

/** The envelope, from the bottom up: still waiting, just announced, or already on the wall. */
function unveiling(view: ClientView, me: PublicPlayer, beat: Unveiling): Aside[] {
  const { names, withYou } = speaker(view, me);
  const rows = view.beats.filter(unveils).flatMap((b) => b.rows);
  const mine = rows.find((row) => row.id === me.id);
  const last = Math.max(...rows.map((row) => row.place));

  if (mine && beat.rows.includes(mine)) {
    const at = rowShownAt(beat, me.id);
    const level = beat.rows.filter((row) => row.id !== me.id && row.place === mine.place).map((row) => row.id);
    if (beat.t === "winner") {
      const verdict = beat.verdicts.find((v) => v.id === me.id);
      return [
        { at: 0, title: "Here it comes…", mood: "think" },
        { at, title: level.length ? "You won. Together." : "You won!", mood: "win", crowned: true, with: { ids: level, mood: "win" } },
        { at: HOLD.champion, title: level.length ? "You won. Together." : "You won!", sub: level.length ? `${withYou(level)}. ${fmt(mine.score)} points each.` : `${fmt(mine.score)} points. Trust nobody who says it was luck.`, mood: "win", crowned: true, with: { ids: level, mood: "win" } },
        ...(verdict ? [{ at: verdictAt(beat, me.id), title: "Doomed, they said.", sub: "And you won the whole thing.", mood: "win", crowned: true } as const] : []),
      ];
    }
    const sub = mine.place === last && last > 1 ? "Somebody has to hold everybody else up." : beat.t === "places" ? "Off the podium. You'll want a rematch." : mine.place === 2 ? "So close it hurts." : "On the podium. Nobody can take that away.";
    return [
      { at: 0, title: beat.t === "places" ? "From the bottom up…" : "Hold your breath…", mood: "think" },
      { at, title: `You finished ${ordinal(mine.place)}.`, sub, mood: mine.place <= 3 && mine.place !== last ? "happy" : "sad", with: { ids: level, mood: "happy" }, sticker: { text: fmt(mine.score), tone: "good" } },
    ];
  }

  if (mine) {
    const done = `You finished ${ordinal(mine.place)}.`;
    const sticker: Sticker = { text: fmt(mine.score), tone: "good" };
    if (beat.t !== "winner") return [{ at: 0, title: done, sub: "Now watch the others sweat.", mood: "sly", sticker }];
    const verdict = beat.verdicts.find((v) => v.id === me.id);
    const winners = beat.rows.map((row) => row.id);
    const won = { title: `${names(winners, 2)} won.`, mood: "happy", with: { ids: winners, mood: "win" } } as const;
    return [
      { at: 0, title: done, sub: "One name left in the envelope.", mood: "think", sticker },
      { ...won, at: T.drumRoll + 0.25 },
      { ...won, at: HOLD.champion, sub: beat.rows[0].score > mine.score ? `You were ${fmt(beat.rows[0].score - mine.score)} away.` : "Level on points, too. The tie-break is cruel." },
      ...(verdict
        ? [
            verdict.outcome === "fulfilled"
              ? ({ at: verdictAt(beat, me.id), title: "The prophecy came true.", sub: "Last, just as they said. Take a bow.", mood: "sad" } as const)
              : ({ at: verdictAt(beat, me.id), title: "So much for the prophecy.", sub: `They said last. You finished ${ordinal(mine.place)}.`, mood: "sly" } as const),
          ]
        : []),
    ];
  }

  if (beat.t === "places") {
    return [
      { at: 0, title: "From the bottom up…", mood: "think" },
      { at: Math.max(...beat.rows.map((row) => rowShownAt(beat, row.id))) + 0.3, title: "You're not on that list.", sub: "So you're on the podium.", mood: "shock" },
    ];
  }
  if (beat.t === "podium") {
    const open = Math.min(...rows.map((row) => row.place)) - 1;
    return [
      { at: 0, title: "Hold your breath…", mood: "think" },
      open <= 1
        ? { at: T.drumRoll + 0.4, title: "There's only one place left.", sub: "Act surprised.", mood: "shock" }
        : { at: T.drumRoll + 0.4, title: "Still not you.", sub: "That's good. That's very good.", mood: "sly" },
    ];
  }
  return [{ at: 0, title: "Here it comes…", mood: "think" }];
}

/** Seconds into a beat at which the TV has put this row on the wall. */
export function rowShownAt(beat: Beat, id: PlayerId): number {
  if (beat.t === "places") {
    const n = beat.rows.length;
    const i = beat.rows.findIndex((r) => r.id === id);
    return placeAt(Math.max(0, i), n) + 0.25;
  }
  return T.drumRoll + 0.25;
}

/** What became of the doomed comes after the winner, one after the other. */
const verdictAt = (beat: BeatOf<"winner">, id: PlayerId) => T.verdicts + 0.9 + 0.5 * beat.verdicts.findIndex((v) => v.id === id);

/**
 * How long, in seconds, the TV keeps to itself something that the view already
 * says about this player: their place, their score, or their doom.
 */
export function heldBack(view: ClientView, me: PublicPlayer): number {
  const beat = view.stage === "play" ? view.round?.beats.at(-1) : view.stage === "opening" || view.stage === "finale" ? view.beats.at(-1) : undefined;
  if (!beat) return 0;
  if (beat.t === "doomed") return T.doomStamp + 0.3;
  if (beat.t === "detectorResult") return HOLD.paid;
  if (beat.t === "scores") return HOLD.scores;
  if (!unveils(beat) || !beat.rows.some((row) => row.id === me.id)) return 0;
  return beat.t === "winner" ? HOLD.champion : rowShownAt(beat, me.id);
}

/** The frames for the beat on the TV, in order. The first is always for at once. */
export function asidesFor(view: ClientView, me: PublicPlayer, beat: Beat): Aside[] {
  return framesFor(view, me, beat).map((f) => ({ ...f, title: onePeriod(f.title), ...(f.sub ? { sub: onePeriod(f.sub) } : {}) }));
}

function framesFor(view: ClientView, me: PublicPlayer, beat: Beat): Aside[] {
  const r = view.round;
  const plain = (title: string, sub?: string, mood: Mood = "idle"): Aside[] => [{ at: 0, title, sub, mood }];
  switch (beat.t) {
    case "howto":
      return plain("Here's what's on tonight.", view.lineup?.length ? view.lineup.length === 1 ? "One game. Trust nobody in it." : `${view.lineup.length} games. Trust nobody in any of them.` : undefined, "sly");
    case "doomed":
      return doomed(view, me, beat);
    case "quote":
      return quote(view, me, beat);
    case "bonds":
      return bonds(view, me, beat);
    case "award":
      return awarded(view, me, beat);
    case "prophecyVotes":
      return prophecyVotes(view, me, beat);
    case "places":
    case "podium":
    case "winner":
      return unveiling(view, me, beat);
    case "sealed": {
      const gap = gapLine(view, me);
      if (playersOf(view).every((p) => p.score === 0)) return plain("The envelope is sealed.", "Last we saw, nobody had a point.", "deadpan");
      return plain("The envelope is sealed.", `Last we saw, you were ${ordinal(placeNow(view, me.id))}. ${gap ?? ""}`.trim(), "deadpan");
    }
    case "fibLie":
      return fibLie(view, me, beat);
    case "fibLeft": {
      const spot = beat.items.findIndex((x) => x.authors.includes(me.id));
      const mine = beat.items[spot];
      const wait: Aside = { at: 0, title: "The ones nobody picked…", mood: "deadpan" };
      return mine ? [wait, { at: HOLD.left + spot * HOLD.leftEach, title: "Nobody fell for yours.", sub: mine.likes ? `${mine.likes === 1 ? "Somebody liked" : `${mine.likes} people liked`} it, though.` : "A fine lie, for some other room.", mood: "sad" }] : [wait, ...(view.round?.kind === "fib" ? bought(view, me, view.round) : [])];
    }
    // The same on every phone, the Rat's included.
    case "ratAlert":
      return plain("There's a Rat in here.", "Somebody knew the answer all along. Look around.", "shock");
    case "faceTop":
      return plain("Who wrote that?", "Don't look at anybody. Especially not if it was you.", "deadpan");
    case "faceSilence":
      return plain("Not one laugh.", "Tough room. You're in it.", "deadpan");
    case "faceRest":
      return faceRest(view, me, beat);
    case "memoVotes":
      return memoVotes(view, me, beat);
    case "detectorResult":
      return detectorResult(view, me, beat);
    case "giftBest":
      return giftBest(view, me, beat);
    default:
      break;
  }
  switch (r?.kind) {
    case "fib":
      if (beat.t === "fibTruth") return fibTruth(view, me, r, beat);
      if (beat.t === "ratReveal") return ratReveal(view, me, r, beat);
      break;
    case "read":
      if (beat.t === "readTally") return readTally(view, me, r, beat);
      if (beat.t === "readGuesses") return readGuesses(view, me, r, beat);
      if (beat.t === "scaleTally") return scaleTally(view, me, beat);
      if (beat.t === "scaleGuesses") return scaleGuesses(me, r, beat);
      break;
    case "trust":
      if (beat.t === "trustAnswer") return trustAnswer(view, me, r, beat);
      break;
    case "dilemma":
      if (beat.t === "dilemmaChoices") return dilemmaChoices(view, me, r, beat);
      if (beat.t === "dilemmaOutcome") return dilemmaOutcome(view, me, r);
      break;
    case "memo":
      if (beat.t === "memoReveal") return memoReveal(view, me, r, beat);
      break;
    case "face":
      if (beat.t === "faceUnmask") return faceUnmask(view, me, r, beat);
      break;
    case "doors":
      if (beat.t === "doorsTurn") return doorsTurn(view, me, r, beat);
      break;
    case "sort":
      if (beat.t === "sortResult") return sortResult(view, me, r, beat);
      if (beat.t === "sortTricky") {
        const wrong = earlier(r, "sortResult")?.wrong[me.id] ?? 0;
        // The view doesn't say who missed what, unless everybody missed it.
        const all = beat.items.filter((x) => x.wrong === x.of && x.of === r.participants.length);
        if (all.length) return plain(all.length === 1 ? "One of these got everybody." : "Some of these got everybody.", "Yes, you too.", "shock");
        return plain("These caught people out.", wrong ? `You got ${wrong} wrong. Any of yours up there?` : "Not you, though. You got none wrong.", wrong ? "think" : "sly");
      }
      break;
    case "hot":
      if (beat.t === "hotBoom") return hotBoom(view, me, r, beat);
      break;
    case "hide":
      if (beat.t === "hideSearch") return hideSearch(view, me, r, beat);
      if (beat.t === "hideSafe") return hideSafe(view, me, r, beat);
      break;
    case "gift":
      if (beat.t === "giftOpen") return giftOpen(view, me, r, beat);
      break;
    default:
      break;
  }
  return plain("Eyes on the TV");
}
