"use client";

import { useMemo } from "react";
import type { PlayerId, TvProps } from "@/hub/contract";
import { Avatar, cx, ems } from "@/hub/kit";
import { At, easeOut, fx, Gain, Line, NameTag, place, ramp, Say, SCENE, Scene, useBeats, useMusic } from "@/party";
import { BirdArt, type BirdPose } from "./Bird";
import { Board, Strip, Title } from "./Board";
import { Figure, fistAt, Fists, seatFor, type Act } from "./Cast";
import { DeskBack, DeskFront, Piece, pop, unfold, unwrap, type Notes } from "./Desk";
import { Encore } from "./Encore";
import { useEruption, useHeld, useSince } from "./held";
import { AGAIN_LINE, curtainLine, heardLine, HOW, LAST_LINE, liveLine, nudgeLine, outcomeLines, playLine, saidLine, SONG_LINE, thanksLine, timesLine, VOICE_LINE } from "./lines";
import { useStagehands, type Goal } from "./motion";
import { Noise } from "./Noise";
import { Bench, Crate, DESK, Podium, SignHalf, Tag } from "./props";
import type { View } from "./rules";
import { swing } from "./swing";
import { beside, current, FIGURE, isDark, mistakes, PERCH, places, SEAT, type Spot } from "./stage";
import { COUNT, ERUPTION, playTimes, RELAY_COUNT, revealTimes, SECONDS, type Tapped } from "./timing";
import { lengths, playVoice } from "./voices";
import { HOLE } from "./world";
import "./woodpecker.css";

const unit = (n: number) => `${n / 16}rem`;
/** The list of what they thought it was: as wide as this (units), and not longer than three lines, because their heads are right below. */
const LIST = { width: 726, gap: 5, lines: 3, more: 140 } as const;

/* ------------------------------------------------------------------ */
/* What the TV plays                                                   */
/* ------------------------------------------------------------------ */

/** Everything the TV knocks and sings, one note at a time. On its own, so that a note doesn't draw the whole stage again. */
function Soundtrack({ view, table }: TvProps<View>) {
  const play = view.play ?? view.reveal?.play ?? null;
  const times = play ? playTimes(play) : null;
  const tune = play?.tune;
  const long = tune ? lengths(tune) : [];
  useBeats(
    table,
    times ? (tune ? times.tune : times.taps) : [],
    (i) => {
      const tap = tune ? tune[i].tap : i;
      const part = play?.parts?.find((p) => tap >= p.from && tap < p.to);
      // Looked up now and not before: somebody may have said a moment ago that their phone is silent.
      if (part?.on === "phone") return;
      if (!tune) return fx.knock();
      const by = part?.by ?? view.performer;
      const voice = by ? view.voices[by] : undefined;
      if (voice) playVoice(voice, tune[i].note, 0, long[i]);
    },
    `${table.step}:${view.phase}:${view.locked}`,
  );
  return null;
}

/* ------------------------------------------------------------------ */
/* Small movements                                                     */
/* ------------------------------------------------------------------ */

/** The height of somebody who jumps so that they land on every one of `at`. */
function stomp(at: readonly number[], t: number): number {
  const i = current(at, t);
  const next = at[i + 1];
  if (next === undefined) return 0;
  const long = Math.min(0.4, i < 0 ? 0.4 : next - at[i]);
  const k = ramp(t, next - long, next);
  return 4 * k * (1 - k) * Math.min(38, long * 95);
}

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

/** As large as it can be on one line. */
const fitting = (text: string, size = 2.2) => Math.max(1.6, Math.min(size, 66 / ems(text)));

/** In as few lines as fit into this many units, broken where the widest is narrowest. CSS would balance them too, but leave the bubble as wide as before. */
function folded(text: string, room: number, size: number): string[] {
  const words = text.split(" ");
  const wide = (line: string) => ems(line) * size * 16;
  const cut = (from: number, lines: number): string[] =>
    lines === 1 || from >= words.length - 1
      ? [words.slice(from).join(" ")]
      : Array.from({ length: words.length - from - 1 }, (_, i) => [words.slice(from, from + i + 1).join(" "), ...cut(from + i + 1, lines - 1)]).reduce((a, b) => (Math.max(...b.map(wide)) < Math.max(...a.map(wide)) ? b : a));
  const all = [1, 2, 3].map((n) => cut(0, n));
  return all.find((lines) => lines.every((l) => wide(l) <= room)) ?? all[2];
}

/** How many of these fit on the list. */
function fitted(wrong: ReturnType<typeof mistakes>): number {
  let line = 1;
  let x = 0;
  for (const [i, { title, who }] of wrong.entries()) {
    const wide = 52 + 10 * Math.min(2, who.length - 1) + ems(title) * 23.5;
    if (x > 0 && x + wide > LIST.width) {
      // "and 2 more" needs room as well.
      if (line === LIST.lines) return x + LIST.more <= LIST.width ? i : i - 1;
      line++;
      x = 0;
    }
    x += wide + LIST.gap;
  }
  return wrong.length;
}

/* ------------------------------------------------------------------ */
/* The stage                                                           */
/* ------------------------------------------------------------------ */

/** Ten pairs of eyes in the pines, from left to right. */
const EYES = [
  [196, 252, 1],
  [286, 330, 0.85],
  [512, 262, 0.95],
  [604, 196, 0.8],
  [690, 274, 1.05],
  [786, 214, 0.9],
  [880, 268, 1],
  [972, 190, 0.8],
  [1064, 262, 1.05],
  [1156, 206, 0.9],
] as const;

function Eyes({ shut }: { shut: number }) {
  return (
    <svg className="party-paint" viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} style={{ zIndex: 1 }} aria-hidden>
      {EYES.map(([x, y, k], i) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${k})`}>
          {i < shut ? (
            <path d="M-30 2q12 10 24 0M6 2q12 10 24 0" fill="none" stroke="#33565b" strokeWidth="5" strokeLinecap="round" />
          ) : (
            <g className="woodpecker-eyes" style={{ animationDelay: `${-i * 1.37}s` }}>
              <ellipse cx="-18" rx="14" ry="17" fill="#f6e7c8" />
              <ellipse cx="18" rx="14" ry="17" fill="#f6e7c8" />
              <g className="woodpecker-pupils" style={{ animationDelay: `${-i * 0.9}s` }}>
                <circle cx="-18" cy="3" r="6.5" fill="#22143f" />
                <circle cx="18" cy="3" r="6.5" fill="#22143f" />
              </g>
            </g>
          )}
        </g>
      ))}
    </svg>
  );
}

const Bird = ({ pose, eye }: { pose: BirdPose; eye?: "half" | "open" | "shut" }) => (
  <svg viewBox="-70 -150 160 160" className="woodpecker-bird" style={{ left: unit(-70), top: unit(-150), width: unit(160), height: unit(160) }} aria-hidden>
    <BirdArt pose={pose} eye={eye} />
  </svg>
);

/** The number the performer was so sure of. Once it has `cracked`, only the left half of it is still up there. */
function NumberSign({ text, cracked, calm }: { text: string; cracked: boolean; calm: boolean }) {
  return (
    <>
      {(["l", "r"] as const).map((side) => (
        <svg key={side} data-m={`half:${side}`} viewBox="-100 -70 200 140" className={cx("woodpecker-piece", cracked && side === "r" && "woodpecker-lost")} data-fades={calm ? "" : undefined} style={{ left: unit(-100), top: unit(-70), width: unit(200), height: unit(140), transformOrigin: "10% 90%" }} aria-hidden>
          <HalfSign side={side} text={text} cracked={cracked} />
        </svg>
      ))}
    </>
  );
}

function HalfSign({ side, text, cracked, id = side }: { side: "l" | "r"; text: string; cracked: boolean; /** The right half is there twice, and a clip path that is hidden clips everything. */ id?: string }) {
  return (
    <>
      <clipPath id={`woodpecker-half-${id}`}>
        <path d={side === "l" ? "M-100 -70H-4V-64L6 -36L-10 -14L8 8L-8 30L4 64V70H-100z" : "M100 -70H-4V-64L6 -36L-10 -14L8 8L-8 30L4 64V70H100z"} />
      </clipPath>
      <SignHalf side={side} cracked={cracked} />
      {/* The one on top has all of it for as long as it holds, so that nobody sees the crack coming. */}
      <text y="33" clipPath={cracked ? `url(#woodpecker-half-${id})` : undefined} opacity={cracked || side === "r" ? 1 : 0} textAnchor="middle" fill="#22143f" fontSize={text.length > 2 ? 74 : 96} fontWeight={800} fontFamily="var(--ff-display), var(--ff-body), sans-serif">
        {text}
      </text>
    </>
  );
}

/** Where the other half of the sign breaks off, where it comes to rest against the table, and how long it falls. */
const SHARD = { from: { x: SEAT.x + 48, y: 176 }, to: { x: 378, y: 445, turn: 80 }, fall: 0.35 } as const;

/** Its way down, `s` seconds after the crack: it lands, bounces once and stays there. */
function tumble(s: number): { dx: number; dy: number; turn: number } {
  const { from, to, fall } = SHARD;
  const k = ramp(s, 0, fall);
  const hop = ramp(s, fall, fall + 0.22);
  return { dx: (from.x - to.x) * (1 - k), dy: (from.y - to.y) * (1 - k * k) - 40 * hop * (1 - hop), turn: -to.turn * (1 - k) };
}

function Stage({ view, table }: TvProps<View>) {
  const { phase, locked, pass, performer, last, begun, reveal, count, quiet } = view;
  const { calm } = table;
  const key = `${table.step}:${phase}`;
  const seats = table.seats.map((s) => s.id).join(" ");
  const ids = useMemo(() => seats.split(" "), [seats]);
  const who = performer ? table.who(performer) : null;
  const name = who?.name ?? "";
  const { shot, at } = places(view, ids);
  const others = ids.filter((id) => id !== performer);

  /* ---- what is being played, also in the second after it broke off ---- */
  const held = useHeld(key, view.play);
  const board = useHeld(`${view.turn?.n ?? 0}:${last?.n ?? 0}`, view.board);
  /** Two rows of them: names, planks and points have to share the same few inches. */
  const crowd = ids.length > 6;
  /** Too many wrong answers for a bubble each: they go on a list, where the words of the song were. */
  const many = useHeld("many", reveal && ids.length > 4 && Object.keys(reveal.instead).length > 2);
  const listed = crowd || !!many;
  const stand = held?.stand ?? reveal?.play?.stand ?? false;
  const sounding: (Tapped & { parts?: { by: PlayerId; from: number; to: number }[] }) | null = locked ? null : (view.play ?? reveal?.play ?? null);
  const times = sounding ? playTimes(sounding) : null;
  const rev = reveal ? revealTimes(reveal.play) : null;

  const loud = !!performer && !quiet.includes(performer);

  /* ---- the performer's first tap, and the first note the room hears ---- */
  const began = useSince(table, key, phase === "live" && !!begun);
  const boom = useEruption(view, table, began, (what) => (what === "cloth" ? fx.whoosh(0, 0.4, 0.2) : fx.pop(0, 0.3)));

  /* ---- one moment at a time ---- */
  const marks: [string, number][] = [];
  const poppers = shot === "round" ? ids.slice().sort((a, b) => at[a].x - at[b].x) : [];
  if (!locked) {
    if (phase === "curtain") marks.push(["sits", 1], ["how", 1.6], ["crack", 1.9]);
    if (phase === "live" && !begun) marks.push(["piano", 0.05], ["nudge", SECONDS.nudge]);
    if (phase === "replay" || (phase === "relay" && pass === 1)) marks.push(["signs", 0.12]);
    if (phase === "count") marks.push(["said", COUNT.said], ["raise", COUNT.said + 0.15], ["heard", COUNT.heard], ["split", COUNT.heard + 0.4], ["after", COUNT.heard + 1.5]);
    if (rev) marks.push(["alone", rev.alone], ["title", rev.title], ["words", rev.words], ["faces", rev.faces], ["twin", rev.faces + 0.5], ["line", rev.line], ["points", rev.points]);
    if (phase === "last") {
      // One after the other: the piano rolls off, the log drops, the bird takes its place, the instruments turn up.
      marks.push(["log", 0.45], ["lands", 0.8], ["bird", 0.8], ["tick", 2.6], ["tick", 3], ["tick", 3.4], ["wings", 3.9]);
      poppers.forEach((id, i) => marks.push([`noise:${id}`, 1.4 + i * Math.min(0.12, 0.9 / poppers.length)]));
    }
    if (phase === "relay" && pass === 2) marks.push(["heard", RELAY_COUNT.heard], ["gone", RELAY_COUNT.gone]);
    if (sounding?.parts && times) {
      sounding.parts.forEach((p) => marks.push([`part:${p.by}`, times.taps[p.from] - 0.3]));
      marks.push(["part:", times.end - 0.3]);
    }
    marks.sort((a, b) => a[1] - b[1]);
  }
  const n = useBeats(
    table,
    marks.map((m) => m[1]),
    (i) => {
      const what = marks[i]?.[0] ?? "";
      const heard = count?.heard.length ?? 0;
      if (what === "crack") fx.creak(0, 0.3, 0.12);
      else if (what === "sits") fx.thud(0, 0.3);
      else if (what === "piano" && pass === 2) {
        fx.creak(0, 0.35, 0.12);
        fx.thud(0.42, 0.5);
      } else if (what === "signs") fx.creak(0, 0.7, 0.1);
      else if (what === "said") fx.thud(0, 0.35);
      else if (what === "heard") {
        if (heard) fx.ding(0, 0.3);
        else fx.knock(0, 0.6);
      } else if (what === "split" && !heard && !count?.stand) {
        fx.slap(0, 0.4);
        fx.thud(SHARD.fall, 0.6);
      } else if (what === "alone") fx.creak(0, 0.3, 0.1);
      else if (what === "title") fx.thud(0.3, 0.35);
      else if (what === "faces" && reveal && Object.keys(reveal.instead).length) fx.pop(0, 0.3);
      else if (what === "twin" && reveal?.twin?.who.length) fx.rise(0, 0.4, 0.16);
      else if (what === "points") {
        const paid = Object.values(reveal?.points ?? {}).filter((p) => p > 0).length;
        if (paid) fx.coins(0, Math.min(4, paid + 1));
        else fx.slap(0, 0.35);
      } else if (what === "lands") fx.thud(0, 0.4);
      else if (what.startsWith("noise:")) fx.pop(0, 0.18);
      else if (what === "tick") fx.knock(0, 0.55);
    },
    `${key}:${locked}:${!!begun}`,
  );
  const past = (what: string) => locked || marks.findIndex((m) => m[0] === what) < 0 ? locked : marks.findIndex((m) => m[0] === what) < n;
  const playing = marks
    .slice(0, n)
    .findLast((m) => m[0].startsWith("part:"))?.[0]
    .slice(5);

  useMusic(table, phase === "voice" || phase === "song" ? "walk" : null, phase === "voice" ? "soft" : "easy");

  const shownTitle = useHeld("title", reveal && past("title") ? reveal.title : undefined);
  const thanks = view.thanks ?? null;
  const voice = performer ? (view.voices[performer] ?? null) : null;
  const missing = (phase === "tail" || (phase === "replay" && pass === 2)) && !last ? others.filter((id) => !view.in.includes(id) && !count?.heard.includes(id) && !table.who(id).gone) : [];
  const nobody = !!count && count.heard.length === 0;
  const all = !!count && count.heard.length >= count.of && count.of > 0;
  const birdSits = shot === "turn" && stand && (phase === "replay" || phase === "tail" || (phase === "reveal" && !past("line")));
  const birdHolds = phase === "count" && !!count?.stand;
  const birdOut = (shot === "round" && (phase !== "last" || past("bird"))) || birdSits || birdHolds;
  /** The song has begun and there is nothing to do but listen. */
  const listening = phase === "live" && pass === 1 && !!began;
  /** The count of the last round, over the lead of its notes. */
  const counting = phase === "relay" && pass === 2 && !locked && past("heard") && !past("gone");
  /** The performer plays and the room hears it from the phone. */
  const recital = phase === "live" && pass === 2 && boom.back;

  /* ---- who is doing what ---- */
  /** The first note. Everybody gets a fright, and then everybody knows whom to look at. */
  const startled = (id: PlayerId): Act | null => {
    if (!boom.now || boom.back) return null;
    if (!boom.told) return { mood: "shock", flip: id !== performer, ...(id === performer && phase !== "live" && !birdSits ? { hands: "table" } : {}) };
    if (id === thanks) return { mood: "sly", flip: true };
    if (thanks) return { mood: "point", flip: at[id].x > at[thanks].x && id !== performer };
    return id === performer ? { mood: "deadpan" } : { mood: "win", flip: true };
  };
  const act = (id: PlayerId): Act => {
    const seat = table.who(id);
    if (seat.gone) return { mood: "asleep" };
    const inn = view.in.includes(id);
    if (phase === "voice") return { mood: "sly", hands: "carry" };
    if (phase === "song") return inn ? { mood: "sly", hands: "sheet" } : { mood: "think" };
    if (reveal) {
      const paid = past("points");
      if (id === performer) {
        if (!past("line")) return startled(id) ?? (birdSits ? { mood: "deadpan", hands: "sheet" } : { mood: "asleep", hands: "table" });
        return (reveal.points[id] ?? 0) > 0 ? { mood: paid && reveal.knocks.length ? "win" : "happy", ...(reveal.knocks.length ? {} : { hands: "hips" }) } : { mood: "deadpan", hands: "hips" };
      }
      if (!past("faces")) return startled(id) ?? { mood: playing === id ? "happy" : "think", flip: shot === "turn" };
      const twin = reveal.twin?.who.includes(id);
      if (reveal.knocks.includes(id) && (!twin || past("twin"))) return { mood: paid ? "win" : "happy", ...(paid ? {} : { hands: "sign", sign: { text: "knocks", paint: "mint" } }) };
      if (reveal.needed.includes(id)) return { mood: "happy", hands: "sign", sign: { text: "notes", paint: "cream" } };
      return { mood: twin ? "sad" : paid ? "sad" : "deadpan" };
    }
    if (id === performer) {
      if (!seat.connected) return { mood: "asleep", hands: "table" };
      if (phase === "curtain") return past("crack") ? { mood: "sly", hands: "crack" } : past("sits") ? { mood: "idle", hands: "crack" } : { mood: "idle", hands: "carry" };
      if (phase === "count") {
        if (birdHolds) return { mood: "deadpan", hands: "hips" };
        if (!past("raise")) return { mood: "happy", hands: "table" };
        if (!past("heard")) return { mood: "win", hands: "aloft" };
        if (nobody) return past("split") ? { mood: "deadpan", hands: "aloft" } : { mood: "win", hands: "aloft" };
        return all ? (past("split") ? { mood: "win" } : { mood: "win", hands: "aloft" }) : { mood: (count?.said ?? 0) > count!.heard.length ? "shock" : "happy", hands: "aloft" };
      }
      const fright = startled(id);
      if (fright) return fright;
      if (birdSits || phase === "tail") return pass === 2 ? { mood: "deadpan", hands: "sheet" } : { mood: "deadpan", hands: "hips" };
      if (phase === "live") return { mood: recital ? "asleep" : past("nudge") && !begun ? "shock" : "deadpan", hands: "table" };
      if (locked && pass === 2) return { mood: "win" };
      return { mood: pass === 1 ? "happy" : "asleep", hands: "table" };
    }
    if (shot === "round") {
      if (phase === "last") return { mood: past("wings") ? "happy" : "idle" };
      if (counting) return { mood: count!.heard.includes(id) ? "sly" : "shock" };
      if (playing === id) return { mood: "win" };
      return { mood: count?.heard.includes(id) || inn ? "sly" : "think" };
    }
    if (phase === "curtain") return { mood: "idle", flip: true };
    if (phase === "count") {
      if (!past("heard")) return { mood: past("said") ? "think" : "idle", flip: true };
      return { mood: count!.heard.includes(id) ? "sly" : past("after") ? "sad" : "shock", flip: true };
    }
    const fright = startled(id);
    if (fright) return fright;
    const has = !!count?.heard.includes(id);
    if (locked && pass === 2 && phase === "replay") return { mood: "win", flip: true };
    if (pass === 2 && (phase !== "live" || recital)) return { mood: has || inn ? "happy" : "think", flip: true };
    // An answer is given with folded arms.
    return pass === 1 && inn ? { mood: "sly", hands: "folded", flip: true } : { mood: has || inn ? "sly" : "think", flip: true };
  };
  const acts: Record<PlayerId, Act> = Object.fromEntries(ids.map((id) => [id, act(id)]));

  const earned = (id: PlayerId) => (reveal && past("points") ? (reveal.points[id] ?? 0) : 0);

  /* ---- where everything belongs ---- */
  const goals: Record<string, Goal | null> = {};
  const aside = birdSits ? 56 : birdHolds ? 84 : 0;
  const spots: Record<PlayerId, Spot> = { ...at };
  if (performer && who) spots[performer] = { ...at[performer], x: SEAT.x + aside, y: seatFor(who.avatar, SEAT.size, DESK.top) };
  const present = phase === "voice" ? ids.filter((id) => view.in.includes(id)) : ids;
  for (const id of present) {
    const s = spots[id];
    // Whoever is still working on it slides up to the table. An answer lets them sit back again.
    const near = listening && id !== performer && !view.in.includes(id) && !table.who(id).gone;
    goals[`who:${id}`] = { x: s.x - (near ? (s.room < 200 ? 16 : 36) : 0), y: s.y, k: s.size / FIGURE, turn: near ? -8 : 0, nods: acts[id].hands === "folded", pull: 5.5, walks: true, enter: { x: -190 } };
    goals[`tag:${id}`] = id === performer && shot === "turn" ? { x: SEAT.x, y: 492, pull: 5.5 } : { x: s.x, y: s.y + (crowd ? -14 : 4), pull: 5.5, o: crowd && !s.back && earned(id) ? 0 : 1, enter: { x: -190 } };
  }
  const crates = phase === "voice" ? present : phase === "song" || (phase === "curtain" && view.turn?.first) ? ids : phase === "curtain" && performer ? [performer] : [];
  for (const id of crates) {
    const s = spots[id];
    const b = beside(s);
    goals[`crate:${id}`] =
      phase === "voice"
        ? { x: s.x, y: s.y - s.size * 0.15, k: s.size / 270, pull: 5.5, walks: true, enter: { x: -190 } }
        : phase === "song"
          ? { ...b, pull: 7, enter: { x: -190 } }
          : id === performer
            ? { x: DESK.crate, y: DESK.top, k: 1, pull: 5, enter: { x: 640, y: 470, k: 0.4, o: 0 } }
            : { x: s.x, y: 462, k: 0.35, o: 0, pull: 6 };
  }
  const deskGone = shot === "round";
  goals["desk:back"] = { x: deskGone ? -820 : 0, y: 0, pull: deskGone ? 4.2 : 5, enter: { x: -760 } };
  goals["desk:front"] = goals["desk:back"];
  goals.bench = { x: shot === "turn" ? 0 : 860, y: 0, pull: 5, enter: { x: 860 } };

  const birdHome = { x: HOLE.x - 4, y: HOLE.y + 72 };
  const deep = phase === "voice" ? Math.min(62, (view.in.length / Math.max(1, ids.length)) * 62) : 0;
  goals["bird:home"] = { x: birdHome.x, y: birdHome.y + (birdOut ? 160 : deep), k: 1, pull: 7 };
  const perch = shot === "round" ? PERCH.podium : birdHolds ? { x: 200, y: PERCH.desk.y } : PERCH.desk;
  goals["bird:out"] = birdOut ? { ...perch, pull: phase === "last" ? 7 : 5.5 } : { ...birdHome, o: 0, pull: 7 };
  // The conductor's log waits above the picture, and comes down with a thud.
  goals.podium = shot === "round" && (phase !== "last" || past("log")) ? { ...PERCH.podium, pull: 9, damp: 0.7, enter: { y: -420 } } : { x: PERCH.podium.x, y: -420, gone: true };

  const boardDown = phase === "replay" || phase === "tail" || (phase === "relay" && (pass === 1 || past("gone")));
  // At the reveal eleven of them go up. The right one stays where it is until it becomes the title.
  board?.forEach((b, i) => {
    if (reveal && (!past("alone") || b.title === reveal.title)) return;
    goals[`sign:${b.id}`] = { x: 0, y: boardDown ? 0 : -500, pull: 11 - (i % 4) * 0.9, damp: 0.62, enter: { y: -500 } };
  });
  if (shownTitle) goals[`title:${shownTitle}`] = { x: 850, y: listed ? 114 : 118, k: 1, o: reveal && past("title") ? 1 : 0, pull: 11, damp: 0.75, enter: { k: 0.4 }, outOf: `sign:${board?.find((b) => b.title === shownTitle)?.id}` };
  const signText = count && !count.stand && count.said !== null ? (count.of === 1 ? (count.said ? "Yes" : "No") : `${count.said}`) : "";
  const thrown = all && !count!.stand && (phase !== "count" || past("split"));
  const broken = nobody && !count!.stand && !!signText && (phase !== "count" || past("split"));
  if (count && shot === "turn") {
    const x = birdHolds ? 200 : SEAT.x;
    // A plank: it comes up from behind the table and goes down there again.
    goals.number = thrown ? { x: x + 60, y: -330, turn: 300, pull: 4 } : phase === "count" && past("said") ? { x, y: birdHolds ? 190 : 176, pull: 10, damp: 0.75, enter: { y: 440 } } : { x, y: 440, pull: 10, gone: true };
    goals.shard = { ...SHARD.to, o: phase === "count" ? 1 : 0 };
  }
  for (const id of poppers) {
    const b = beside(spots[id]);
    const out = phase !== "last" || past(`noise:${id}`);
    goals[`noise:${id}`] = { ...b, k: out ? b.k * 0.92 : 0, pull: phase === "last" ? 14 : 6, damp: 0.6, enter: { k: 0 } };
  }

  /* ---- everything that moves by the clock ---- */
  const notes: Notes | null = sounding?.tune && times ? { at: times.tune, long: lengths(sounding.tune), note: sounding.tune.map((x) => x.note) } : null;
  const hits = shot === "turn" && times && (phase !== "reveal" || sounding?.tune) ? times.taps : [];
  const hands = { l: hits.filter((_, i) => i % 2 === 0), r: hits.filter((_, i) => i % 2 === 1) };
  const mine = (id: PlayerId, list: readonly number[], tapOf: (i: number) => number) => {
    const p = sounding?.parts?.find((x) => x.by === id);
    return p ? list.filter((_, i) => tapOf(i) >= p.from && tapOf(i) < p.to) : [];
  };
  const partTaps = Object.fromEntries(ids.map((id) => [id, times && !sounding?.tune ? mine(id, times.taps, (i) => i) : []]));
  const partNotes = Object.fromEntries(
    ids.map((id) => {
      if (!notes || !sounding?.tune || !sounding.parts) return [id, null];
      const tune = sounding.tune;
      const pick = (list: readonly number[]) => mine(id, list, (i) => tune[i].tap);
      return [id, { at: pick(notes.at), long: pick(notes.long), note: pick(notes.note) }];
    }),
  ) as Record<PlayerId, Notes | null>;
  const pianoFrom = phase === "curtain" ? (view.turn?.first ? null : "folds") : pass === 2 && shot === "turn" && phase !== "count" ? (phase === "live" && !begun && !locked ? "unfolds" : "piano") : shot === "round" ? "piano" : null;
  const swaying = recital || (pass === 2 && (phase === "replay" || phase === "tail") && !locked && !(boom.now && !boom.back));

  const root = useStagehands(
    table,
    goals,
    (what, t, b) => {
      const [kind, id] = what.split(":");
      if (calm) return null;
      const i = ids.indexOf(id);
      if (kind === "who") {
        if (id === performer && shot === "turn") {
          const hit = hits[current(hits, t)] ?? -9;
          const thump = birdSits ? 0 : 1 - ramp(t, hit, hit + 0.16);
          return { dy: thump * 5, turn: birdSits ? 5 : pass === 2 && (hits.length || recital) ? Math.sin(t * 2.2) * 4 : 0 };
        }
        if (shot === "turn") {
          if (boom.now && id === thanks) {
            const k = ramp(boom.since(), ERUPTION.tag, ERUPTION.tag + 0.34);
            return { dy: -88 * k * (1 - k) };
          }
          if (swaying) return { turn: Math.sin(t * 3.4 + i) * (acts[id].mood === "happy" ? 5 : 3) };
          return acts[id].mood === "think" && !listening && (phase === "live" || phase === "replay" || phase === "tail") ? { turn: -6 } : null;
        }
        const up = stomp(partTaps[id] ?? [], t);
        const land = partTaps[id]?.[current(partTaps[id], t)] ?? -9;
        const flat = 1 - ramp(t, land, land + 0.13);
        return up || flat ? { dy: -up, sx: 1 + flat * 0.07, sy: 1 - flat * 0.09 } : null;
      }
      if (what === "shard") return tumble(phase === "count" ? t - COUNT.heard - 0.4 : 9);
      if (what === "bird:out") return { dy: -Math.min(70, Math.hypot(b.vx, b.vy) * 0.16), turn: birdSits && hits.length ? 9 : 0 };
      if (kind === "noise") {
        const mineNow = partNotes[id];
        if (!mineNow?.at.length) return null;
        const j = current(mineNow.at, t);
        if (j < 0) return null;
        const low = Math.min(...(notes?.note ?? [0]));
        const k = ramp(t, mineNow.at[j], mineNow.at[j] + Math.max(0.2, mineNow.long[j]));
        return { dy: -Math.sin(Math.min(1, k * 1.1) * Math.PI) * (26 + (mineNow.note[j] - low) * 3.6) };
      }
      return null;
    },
    (t, el) => {
      if (shot === "turn" || phase === "last") {
        unfold(el, pianoFrom === "piano" ? 1 : pianoFrom === "unfolds" ? ramp(t, 0.05, 0.65) : pianoFrom === "folds" ? 1 - ramp(t, 0, 0.6) : 0, calm);
        const since = boom.since();
        const hit = hits[current(hits, t)] ?? -9;
        unwrap(el, since, pass === 1 ? 1 - ramp(t, hit, hit + 0.2) : 0, calm);
        pop(el, notes && !locked ? notes : null, t, since, calm);
      }
      // Fists: in the air until the first knock, over the keys later on.
      const wide = pass === 1 ? (gap: number) => Math.min(1, 0.55 + gap * 0.6) : (gap: number) => Math.min(1, 0.22 + gap * 0.75);
      for (const side of ["l", "r"] as const) {
        const arm = el(`fist:${side}`);
        if (!arm) continue;
        const idle = pass === 1 && (phase === "live" || phase === "replay") ? 1 : phase === "live" && !boom.open ? 0.35 : 0;
        const k = hits.length ? swing(hands[side], t, calm ? () => 0.4 : wide, pass === 1 ? 1 : 0.35) : idle;
        arm.style.transform = `rotate(${((side === "l" ? 1 : -1) * k * 138).toFixed(1)}deg)`;
      }
      const me = performer && el(`who:${performer}`);
      const arms = el("arms");
      if (me && arms) arms.style.transform = me.style.transform;
      // Dust where a fist has just landed.
      const dust = el("dust");
      if (dust) {
        const j = current(hits, t);
        const k = j < 0 || birdSits || pass === 2 || calm ? 1 : ramp(t, hits[j], hits[j] + 0.3);
        dust.style.opacity = `${1 - k}`;
        if (j >= 0 && who) dust.style.transform = `translate(${unit(SEAT.x + fistAt(who.avatar, j % 2 ? "r" : "l", SEAT.size))}, ${unit(DESK.top)}) scale(${(0.6 + 0.7 * easeOut(k)).toFixed(3)})`;
      }
      // The beak does what the fists do, with one beak.
      const beak = el("bird:out")?.querySelector<SVGGElement>(".woodpecker-beak");
      if (beak) {
        const list = birdSits ? hits : phase === "tail" && times && !sounding?.parts ? times.taps : [];
        const conduct = shot === "round" && times ? -10 * swing(times.taps, t, () => 1, 0) : 0;
        beak.style.transform = list.length ? `rotate(${(58 - swing(list, t, (gap) => Math.min(1, 0.5 + gap), 1) * 78).toFixed(1)}deg)` : `rotate(${conduct.toFixed(1)}deg)`;
      }
      if (broken && phase === "count") {
        const half = el("half:l");
        if (half) half.style.transform = `rotate(${(-7 * easeOut(ramp(t, COUNT.heard + 0.4, COUNT.heard + 0.7))).toFixed(1)}deg)`;
      }
      // The strip lights up with the song.
      if (reveal) {
        const tune = reveal.play?.tune;
        const tap = tune && times ? (tune[current(times.tune, t)]?.tap ?? -1) : reveal.syllables.length;
        reveal.syllables.forEach((_, i) => el(`syl:${i}`)?.toggleAttribute("data-on", i <= tap));
      }
      // In the last round every instrument opens its own mouth.
      for (const id of ids) {
        const svg = el(`noise:${id}`)?.querySelector(".woodpecker-noise");
        const own = partNotes[id];
        if (!svg) continue;
        const j = own ? current(own.at, t) : -1;
        svg.toggleAttribute("data-open", !!own && j >= 0 && t < own.at[j] + own.long[j] - 0.02);
      }
    },
  );

  /* ---- what it says ---- */
  let words: string | null = null;
  let more: string | null = null;
  let size = 2.2;
  let tone: "gold" | "mint" | "coral" | undefined;
  /** Whose fault it is. Comes after the first half of the sentence, and with a pop. */
  let blame: string | null = null;
  const thank = () => {
    [words, blame] = thanksLine(name, voice!, thanks ? table.who(thanks).name : null, stand);
    size = fitting(`${words} ${blame}`);
    if (!boom.told) blame = null;
  };
  if (phase === "voice") words = VOICE_LINE;
  else if (phase === "song") words = SONG_LINE;
  else if (phase === "curtain") {
    words = curtainLine(name, !!view.turn?.first);
    more = view.turn?.first && past("how") ? HOW : null;
  } else if (phase === "live") {
    if (boom.open && voice) thank();
    else words = !begun && past("nudge") ? nudgeLine(name) : liveLine(name, pass, !loud, !count?.stand);
  } else if (phase === "tail") words = AGAIN_LINE;
  else if (phase === "replay") {
    if (boom.now && !boom.back && voice) thank();
    else words = playLine(name, pass, stand);
  } else if (phase === "last") words = LAST_LINE;
  else if (phase === "relay" && !counting) words = playLine(null, pass, false);
  else if (count && (counting || (phase === "count" && past("heard")))) {
    words = heardLine(count.heard.length, count.of, !last && !count.stand);
    size = 3.4;
    tone = nobody ? "coral" : "mint";
  } else if (count && phase === "count" && past("said")) words = saidLine(name, count.said, count.of, count.stand);
  const outcome = reveal && outcomeLines({ performer: performer && name, said: reveal.said, knocks: reveal.knocks.length, notes: reveal.needed.length, of: reveal.of, inTime: reveal.inTime, twin: reveal.twin?.title ?? null, took: !!reveal.twin?.who.length });
  if (outcome) {
    if (past("line")) words = outcome.line;
    else if (boom.now && voice) thank();
  }
  const pill = last ? timesLine(view.times) : null;

  /* ---- what they had heard ---- */
  const wrong = reveal && past("faces") && !past("points") ? mistakes(reveal.instead, ids) : [];
  const shown = fitted(wrong);

  return (
    <Scene className="woodpecker">
      <Soundtrack view={view} table={table} />
      <div ref={root} className="absolute inset-0" data-calm={calm ? "" : undefined} data-awake={pass === 2 ? "" : undefined}>
        {phase === "voice" && <Eyes shut={view.in.length} />}

        {board && <Board titles={board} lit={phase === "tail" && shot === "turn"} taken={reveal && past("title") ? reveal.title : undefined} />}

        <div className="woodpecker-hole" style={{ left: unit(HOLE.x - 118), top: unit(HOLE.y - 200), width: unit(376), height: unit(256), zIndex: 5 }}>
          <div style={{ position: "absolute", left: unit(118 - HOLE.x), top: unit(200 - HOLE.y) }}>
            <div data-m="bird:home" className="woodpecker-moves">
              <Bird
                pose={phase === "curtain" || (phase === "replay" && pass === 1) ? "write" : phase === "live" ? (boom.open || (past("nudge") && !begun) ? "stare" : "ear") : phase === "count" ? (past("split") && nobody ? "write" : "stare") : phase === "reveal" ? (past("points") ? "rest" : past("line") ? "write" : "rest") : "rest"}
                eye={phase === "reveal" && past("points") ? "shut" : undefined}
              />
            </div>
          </div>
        </div>
        {/* Whoever's turn it is stands in the light. It doesn't travel: it goes out here and comes on there. */}
        {sounding?.parts?.map(({ by }) => (
          <div key={by} className="woodpecker-spot party-at" data-on={playing === by ? "" : undefined} style={{ zIndex: 2, transform: place(spots[by].x, spots[by].y - 2, `scale(${(spots[by].size / 156).toFixed(3)})`) }}>
            <Piece box={[-90, -240, 180, 270]}>
              {!boardDown && <path d="M-26 -240H26L84 6H-84z" fill="#f6e7c8" opacity="0.2" />}
              <ellipse cy="6" rx="84" ry="18" fill="#fff1cf" />
            </Piece>
          </div>
        ))}
        <div data-m="podium" className="party-at" style={{ zIndex: 6 }}>
          <Piece box={[-52, -16, 104, 176]}>
            <Podium />
          </Piece>
        </div>
        <div data-m="bird:out" className="party-at" style={{ zIndex: birdHolds || shot === "turn" ? 47 : 7 }}>
          <Bird pose={shot === "round" ? (phase === "last" ? (past("wings") ? "both" : "twig") : counting ? "stare" : last && last.n === last.of && past("points") && reveal ? "bow" : playing || phase === "relay" ? "twig" : "rest") : birdHolds ? "both" : birdSits ? (pass === 2 || reveal ? "keys" : "rest") : "rest"} />
        </div>

        <div data-m="bench" className="party-at" style={{ zIndex: 20 }}>
          <Piece box={[500, 430, 730, 60]}>
            <Bench />
          </Piece>
        </div>

        {/* Everybody */}
        {present.map((id, i) => {
          const s = spots[id];
          const z = id === performer && shot === "turn" ? 41 : missing.includes(id) ? 39 : s.back ? 10 + i : 22 + i;
          return (
            <div key={id} data-m={`who:${id}`} className="party-at" style={{ zIndex: z }} data-testid={`who-${id}`}>
              <Figure index={table.who(id).avatar} act={crowd && acts[id].sign ? { mood: acts[id].mood } : acts[id]} still={calm} size={s.size} />
            </div>
          );
        })}
        {present.map((id) => (
          <div key={id} data-m={`tag:${id}`} className="party-at" style={{ zIndex: id === performer ? 48 : missing.includes(id) ? 40 : 36 }}>
            <span className="woodpecker-heard absolute -translate-x-1/2" data-paint={crowd ? acts[id].sign?.paint : undefined}>
              <NameTag table={table} id={id} width={Math.max(96, Math.min(230, spots[id].room - (shot === "round" ? 90 : 8)))} size={1.4} />
            </span>
          </div>
        ))}
        {crates.map((id) => (
          <div key={id} data-m={`crate:${id}`} className="party-at" style={{ zIndex: id === performer ? 46 : spots[id].back ? 20 : 35 }}>
            <div className="woodpecker-breathing">
              <Piece box={[-64, -114, 128, 150]}>
                <Crate />
              </Piece>
            </div>
          </div>
        ))}
        {shot === "round" &&
          ids.map(
            (id) =>
              view.voices[id] && (
                <div key={id} data-m={`noise:${id}`} className="party-at" style={{ zIndex: spots[id].back ? 21 : 35 }}>
                  <div style={{ position: "absolute", left: "-4.7rem", bottom: "-0.5rem", fontSize: "9.4rem" }}>
                    <Noise voice={view.voices[id]} />
                  </div>
                </div>
              ),
          )}

        <div className="woodpecker-dark" style={{ zIndex: 37 }} data-on={isDark(view) && !boom.open ? (listening ? "less" : "") : phase === "tail" && shot === "turn" ? "" : undefined} />

        {/* The table that is a piano */}
        {(shot === "turn" || phase === "last") && (
          <>
            <div data-m="desk:back" className="party-at" style={{ zIndex: 40 }}>
              <DeskBack />
            </div>
            <div data-m="desk:front" className="party-at" style={{ zIndex: 42 }}>
              <DeskFront voice={voice} crate={shot === "turn" && phase !== "curtain" && (!boom.open || boom.now)} />
              <div data-m="dust" className="woodpecker-moves" style={{ opacity: 0 }}>
                <Piece box={[-50, -30, 100, 34]}>
                  <path d="M-34 -4q-12 -4 -8 -14M34 -4q12 -4 8 -14M-18 -12l-6 -12M18 -12l6 -12" fill="none" stroke="#fff3d6" strokeWidth="6" strokeLinecap="round" />
                </Piece>
              </div>
            </div>
          </>
        )}
        {who && acts[performer!].hands === "table" && (
          <div data-m="arms" className="party-at" style={{ zIndex: 45 }}>
            <Fists index={who.avatar} />
          </div>
        )}

        {/* "That was you." Nobody's fault, no tag. */}
        {thanks && boom.told && shot === "turn" && phase !== "reveal" && pass === 2 && (
          <div className="woodpecker-tag" data-turns={boom.now ? "" : undefined} style={{ position: "absolute", zIndex: 49, left: unit(440), top: unit(400) }}>
            <svg viewBox="-34 0 68 126" style={{ width: unit(82), height: unit(152), marginLeft: unit(-41), overflow: "visible" }} aria-hidden>
              <g transform="scale(1.9)">
                <Tag />
              </g>
            </svg>
            <Avatar index={table.who(thanks).avatar} mood="sly" className="absolute! text-[1.75rem]" style={{ left: 0, top: "4.4rem", transform: "translateX(-50%)" }} />
          </div>
        )}

        {count && shot === "turn" && (
          <div data-m="number" className="party-at" style={{ zIndex: thrown ? 47 : 39 }}>
            <NumberSign text={signText} cracked={broken} calm={calm} />
          </div>
        )}
        {broken && !calm && shot === "turn" && (
          <div data-m="shard" className="party-at" style={{ zIndex: 47 }}>
            <Piece box={[-52, -70, 104, 140]}>
              <g transform="translate(-48 0)">
                <HalfSign side="r" text={signText} cracked id="shard" />
              </g>
            </Piece>
          </div>
        )}

        {/* What it was */}
        {shownTitle && (
          <div data-m={`title:${shownTitle}`} className="party-at" style={{ zIndex: 60 }} key={shownTitle}>
            <div className="absolute -translate-x-1/2 -translate-y-1/2">
              <Title title={shownTitle} turns small={listed} />
            </div>
          </div>
        )}
        {reveal && past("words") && !past(listed ? "faces" : "points") && (
          <At x={850} y={listed ? 160 : 172} from="top" z={58} className="animate-fade">
            <Strip syllables={reveal.syllables} />
          </At>
        )}
        {reveal && past("points") && outcome?.note && (
          <At x={850} y={listed ? 160 : 176} from="top" z={58}>
            <div className="flex justify-center" style={{ width: unit(700) }}>
              <Line size={1.6}>{outcome.note}</Line>
            </div>
          </At>
        )}

        {/* What some of them thought it was */}
        {!listed &&
          reveal &&
          wrong.flatMap(({ title, who: them }) =>
            them.map((id) => {
              const s = spots[id];
              const place = others.filter((o) => reveal.instead[o]).indexOf(id);
              const tight = s.room < 190;
              return (
                <At key={id} x={Math.min(1096, s.x)} y={s.y - s.size - 4 - (tight && place % 2 === 0 ? 62 : 0)} z={62 - (place % 2)}>
                  <Say size={1.45}>
                    {folded(title, Math.min(290, s.room * (tight ? 1.85 : 0.98)) - 40, 1.45).map((line) => (
                      <span key={line} className="block whitespace-nowrap">
                        {line}
                      </span>
                    ))}
                  </Say>
                </At>
              );
            }),
          )}
        {listed && wrong.length > 0 && (
          <div className="animate-rise absolute flex flex-wrap justify-center" style={{ zIndex: 62, left: unit(850 - LIST.width / 2), top: unit(155), width: unit(LIST.width), gap: unit(LIST.gap) }}>
            {wrong.slice(0, shown).map(({ title, who: them }) => (
              <span key={title} className="woodpecker-said">
                <span className="flex shrink-0">
                  {them.slice(0, 3).map((id) => (
                    <Avatar key={id} index={table.who(id).avatar} className="-mr-[0.5em] text-[1.3rem]" />
                  ))}
                </span>
                <span className="ml-[0.4rem]">{title}</span>
              </span>
            ))}
            {wrong.length > shown && (
              <span className="woodpecker-said" style={{ paddingLeft: "0.7rem" }}>
                and {wrong.length - shown} more
              </span>
            )}
          </div>
        )}

        {reveal &&
          past("points") &&
          ids.map(
            (id) =>
              earned(id) > 0 && (
                <At key={id} x={spots[id].x} y={crowd && id !== performer && !spots[id].back ? spots[id].y + 8 : spots[id].y - spots[id].size * (id === performer ? 1.3 : 1.06)} z={64}>
                  <Gain n={earned(id)} size={crowd && id !== performer ? 2.2 : 3.2} />
                </At>
              ),
          )}

        <At x={SCENE.w / 2} y={0} from="top" z={70}>
          <div className="flex flex-col items-center gap-[0.5rem]" style={{ width: unit(1200) }}>
            <div className="flex items-center gap-[0.8rem]">
              {words && (
                <Line key={words} size={size === 2.2 ? fitting(words) : size} tone={tone} className={cx(size > 3 && "animate-pop", blame && "woodpecker-both")}>
                  {words}
                  {blame && <span className="animate-pop">{blame}</span>}
                </Line>
              )}
              {pill && words && <span className="pill text-gold shrink-0 text-[1.4rem] font-bold whitespace-nowrap">{pill}</span>}
            </div>
            {more && (
              <Line size={fitting(more, 1.8)} className="animate-rise">
                {more}
              </Line>
            )}
          </div>
        </At>
      </div>
    </Scene>
  );
}

export function Tv(props: TvProps<View>) {
  return props.view.phase === "over" ? <Encore {...props} /> : <Stage {...props} />;
}
