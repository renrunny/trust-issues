"use client";

import { useMemo, useState } from "react";
import type { PlayerId, TvProps } from "@/hub/contract";
import { Avatar, ems } from "@/hub/kit";
import { At, easeOut, fx, Gain, Line, NameTag, ramp, Say, SCENE, Scene, useBeats, useMusic } from "@/party";
import { BirdArt, type BirdPose } from "./Bird";
import { Board, Strip, Title } from "./Board";
import { Figure, fistAt, Fists, seatFor, type Act } from "./Cast";
import { DeskBack, DeskFront, Piece, pop, unfold, unwrap, type Notes } from "./Desk";
import { Encore } from "./Encore";
import { unwrapsAt, useHeld } from "./held";
import { AGAIN_LINE, curtainLine, heardLine, HOW, HOW_IT_GOES, LAST_LINE, liveLine, nudgeLine, outcomeLines, playLine, saidLine, SONG_LINE, thanksLine, timesLine, VOICE_LINE } from "./lines";
import { useStagehands, type Goal } from "./motion";
import { Noise } from "./Noise";
import { Bench, Crate, DESK, Podium, SignHalf, Tag } from "./props";
import type { View } from "./rules";
import { swing } from "./swing";
import { beside, current, FIGURE, isDark, mistakes, PERCH, places, SEAT, type Spot } from "./stage";
import { COUNT, playTimes, RELAY_COUNT, revealTimes, SECONDS, type Tapped } from "./timing";
import { lengths, playVoice } from "./voices";
import { HOLE } from "./world";
import "./woodpecker.css";

const unit = (n: number) => `${n / 16}rem`;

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

/** The number the performer was so sure of, on two halves of a plank. */
function NumberSign({ text, cracked }: { text: string; cracked: boolean }) {
  return (
    <>
      {(["l", "r"] as const).map((side) => (
        <svg key={side} data-m={`half:${side}`} viewBox="-100 -70 200 140" className="woodpecker-piece" style={{ left: unit(-100), top: unit(-70), width: unit(200), height: unit(140), transformOrigin: side === "l" ? "10% 90%" : "90% 90%" }} aria-hidden>
          <clipPath id={`woodpecker-half-${side}`}>
            <path d={side === "l" ? "M-100 -70H-4V-64L6 -36L-10 -14L8 8L-8 30L4 64V70H-100z" : "M100 -70H-4V-64L6 -36L-10 -14L8 8L-8 30L4 64V70H100z"} />
          </clipPath>
          <SignHalf side={side} cracked={cracked} />
          {/* The one on top has all of it for as long as it holds, so that nobody sees the crack coming. */}
          <text y="33" clipPath={cracked ? `url(#woodpecker-half-${side})` : undefined} opacity={cracked || side === "r" ? 1 : 0} textAnchor="middle" fill="#22143f" fontSize={text.length > 2 ? 74 : 96} fontWeight={800} fontFamily="var(--ff-display), var(--ff-body), sans-serif">
            {text}
          </text>
        </svg>
      ))}
    </>
  );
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
  const shownTitle = useHeld("title", reveal?.title);
  /** Two rows of them: names, planks and points have to share the same few inches. */
  const crowd = ids.length > 6;
  /** Too many wrong answers for a bubble each: they go on a list, where the words of the song were. */
  const many = useHeld("many", reveal && ids.length > 4 && Object.keys(reveal.instead).length > 2);
  const listed = crowd || !!many;
  const stand = held?.stand ?? reveal?.play?.stand ?? false;
  const sounding: (Tapped & { parts?: { by: PlayerId; from: number; to: number }[] }) | null = locked ? null : (view.play ?? reveal?.play ?? null);
  const times = sounding ? playTimes(sounding) : null;
  const rev = reveal ? revealTimes(reveal.play) : null;

  /* ---- the first note the room hears ---- */
  const turnNo = view.turn?.n ?? 0;
  const [opened, setOpened] = useState<{ turn: number; key: string } | null>(null);
  const loud = !!performer && !quiet.includes(performer);
  const before = opened?.turn === turnNo && opened.key !== key;
  const here = opened?.turn === turnNo && opened.key === key;
  const known = !!turnNo && !!performer && !!view.voices[performer];
  const unwraps = unwrapsAt(view);
  const already = before || unwraps === "already";
  const opensAt = already || locked || typeof unwraps !== "number" ? null : unwraps;

  /* ---- one moment at a time ---- */
  const marks: [string, number][] = [];
  if (!locked) {
    if (phase === "curtain") marks.push(["sits", 1], ["how", 1.6], ["crack", 1.9]);
    if (phase === "live" && !begun) marks.push(["piano", 0.05], ["nudge", SECONDS.nudge]);
    if (phase === "replay" || (phase === "relay" && pass === 1)) marks.push(["signs", 0.12]);
    if (opensAt !== null) marks.push(["open", opensAt], ["tag", opensAt + 1]);
    if (phase === "count") marks.push(["said", COUNT.said], ["heard", COUNT.heard], ["split", COUNT.heard + 0.4], ["after", COUNT.heard + 1.5]);
    if (rev) marks.push(["title", rev.title], ["faces", rev.faces], ["twin", rev.faces + 0.5], ["line", rev.line], ["points", rev.points]);
    if (phase === "last") marks.push(["tick", 2.6], ["tick", 3], ["tick", 3.4], ["wings", 3.9]);
    if (phase === "relay" && pass === 2) marks.push(["heard", RELAY_COUNT.heard], ["gone", RELAY_COUNT.gone]);
    if (sounding?.parts && times) sounding.parts.forEach((p) => marks.push([`part:${p.by}`, times.taps[p.from] - 0.3]));
    marks.sort((a, b) => a[1] - b[1]);
  }
  const n = useBeats(
    table,
    marks.map((m) => m[1]),
    (i) => {
      const what = marks[i]?.[0];
      const heard = count?.heard.length ?? 0;
      if (what === "crack") fx.creak(0, 0.3, 0.12);
      else if (what === "sits") fx.thud(0, 0.3);
      else if (what === "piano" && pass === 2) {
        fx.creak(0, 0.35, 0.12);
        fx.thud(0.42, 0.5);
      } else if (what === "signs") fx.creak(0, 0.7, 0.1);
      else if (what === "open") {
        // While the performer's own phone is playing, the TV keeps out of it.
        if (phase !== "live") fx.whoosh(0, 0.5, 0.28);
      } else if (what === "said") fx.thud(0, 0.35);
      else if (what === "heard" && phase === "count") {
        if (heard) fx.ding(0, 0.3);
        else fx.knock(0, 0.6);
      } else if (what === "split" && phase === "count" && !heard && !count?.stand) {
        fx.slap(0, 0.4);
        fx.thud(0.35, 0.6);
      } else if (what === "title") {
        fx.creak(0, 0.3, 0.1);
        fx.thud(0.3, 0.35);
      } else if (what === "faces" && reveal && Object.keys(reveal.instead).length) fx.pop(0, 0.3);
      else if (what === "twin" && reveal?.twin?.who.length) fx.rise(0, 0.4, 0.16);
      else if (what === "points") {
        const paid = Object.values(reveal?.points ?? {}).filter((p) => p > 0).length;
        if (paid) fx.coins(0, Math.min(4, paid + 1));
        else fx.slap(0, 0.35);
      } else if (what === "tick") fx.knock(0, 0.55);
    },
    `${key}:${locked}:${!!begun}`,
  );
  const past = (what: string) => locked || marks.findIndex((m) => m[0] === what) < 0 ? locked : marks.findIndex((m) => m[0] === what) < n;
  const playing = marks
    .slice(0, n)
    .findLast((m) => m[0].startsWith("part:"))?.[0]
    .slice(5);

  useMusic(table, phase === "voice" || phase === "song" ? "walk" : null, phase === "voice" ? "soft" : "easy");

  const isOpen = already || here || (opensAt !== null && (opensAt === 0 || past("open")));
  if (isOpen && turnNo && opened?.turn !== turnNo) setOpened({ turn: turnNo, key: unwraps === "already" ? "" : key });
  const tagged = already || (here && locked) || (opensAt !== null && past("tag"));
  const thanks = view.thanks ?? null;
  const voice = performer && known ? view.voices[performer] : null;
  const missing = (phase === "tail" || (phase === "replay" && pass === 2)) && !last ? others.filter((id) => !view.in.includes(id) && !count?.heard.includes(id) && !table.who(id).gone) : [];
  const nobody = !!count && count.heard.length === 0;
  const all = !!count && count.heard.length >= count.of && count.of > 0;
  const birdSits = shot === "turn" && stand && (phase === "replay" || phase === "tail" || (phase === "reveal" && !past("line")));
  const birdHolds = phase === "count" && !!count?.stand;
  const birdOut = shot === "round" || birdSits || birdHolds;

  /* ---- who is doing what ---- */
  const act = (id: PlayerId): Act => {
    const seat = table.who(id);
    if (seat.gone) return { mood: "asleep" };
    const inn = view.in.includes(id);
    if (phase === "voice") return { mood: "sly", hands: "carry" };
    if (phase === "song") return inn ? { mood: "sly", hands: "sheet" } : { mood: "think" };
    if (reveal) {
      const faces = past("faces");
      const paid = past("points");
      if (id === performer) {
        if (birdSits) return { mood: "deadpan", hands: "sheet" };
        if (!past("line")) return { mood: isOpen && !already && !tagged ? "shock" : "asleep", hands: "table" };
        return (reveal.points[id] ?? 0) > 0 ? { mood: paid && reveal.knocks.length ? "win" : "happy", ...(reveal.knocks.length ? {} : { hands: "hips" }) } : { mood: "deadpan", hands: "hips" };
      }
      if (!faces) return { mood: isOpen && !already && shot === "turn" ? (tagged && id === thanks ? "sly" : "shock") : playing === id ? "happy" : "think", flip: shot === "turn" };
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
        if (!past("said")) return { mood: "happy", hands: "table" };
        if (!past("heard")) return { mood: "win", hands: "aloft" };
        if (nobody) return past("split") ? { mood: "deadpan", hands: "aloft" } : { mood: "win", hands: "aloft" };
        return all ? (past("split") ? { mood: "win" } : { mood: "win", hands: "aloft" }) : { mood: (count?.said ?? 0) > count!.heard.length ? "shock" : "happy", hands: "aloft" };
      }
      if (birdSits || phase === "tail") return pass === 2 ? { mood: "deadpan", hands: "sheet" } : { mood: "deadpan", hands: "hips" };
      if (phase === "live") {
        if (isOpen) return tagged ? { mood: "sly", hands: "hips" } : { mood: "shock" };
        return { mood: past("nudge") && !begun ? "shock" : "deadpan", hands: "table" };
      }
      if (locked && pass === 2) return { mood: "win" };
      if (isOpen && !already) return tagged ? { mood: "sly", hands: "table" } : { mood: "shock", hands: "table" };
      return { mood: pass === 1 ? "happy" : "asleep", hands: "table" };
    }
    if (shot === "round") {
      if (phase === "last") return { mood: past("wings") ? "happy" : "idle" };
      if (playing === id) return { mood: "win" };
      return { mood: count?.heard.includes(id) || inn ? "sly" : "think" };
    }
    if (phase === "curtain") return { mood: "idle", flip: true };
    if (phase === "count") {
      if (!past("heard")) return { mood: past("said") ? "think" : "idle", flip: true };
      return { mood: count!.heard.includes(id) ? "sly" : past("after") ? "sad" : "shock", flip: true };
    }
    const has = !!count?.heard.includes(id);
    if (isOpen && !already && !locked) return { mood: !tagged ? "shock" : id === thanks ? "sly" : has ? "win" : "happy", flip: true };
    if (locked && pass === 2 && phase === "replay") return { mood: "win", flip: true };
    if (pass === 2 && phase !== "live") return { mood: has || inn ? "happy" : "think", flip: true };
    return { mood: has || inn ? "sly" : "think", flip: true };
  };
  const acts: Record<PlayerId, Act> = Object.fromEntries(ids.map((id) => [id, act(id)]));

  const earned = (id: PlayerId) => (reveal && past("points") ? (reveal.points[id] ?? 0) : 0);

  /* ---- where everything belongs ---- */
  const goals: Record<string, Goal | null> = {};
  const aside = shot === "turn" && (birdSits || birdHolds);
  const spots: Record<PlayerId, Spot> = { ...at };
  if (performer && who) spots[performer] = { ...at[performer], x: SEAT.x + (aside ? 84 : 0), y: seatFor(who.avatar, SEAT.size, DESK.top) };
  const present = phase === "voice" ? ids.filter((id) => view.in.includes(id)) : ids;
  for (const id of present) {
    const s = spots[id];
    goals[`who:${id}`] = { x: s.x, y: s.y, k: s.size / FIGURE, pull: 5.5, walks: true, enter: { x: -190 } };
    goals[`tag:${id}`] = id === performer && shot === "turn" ? { x: SEAT.x, y: 492, pull: 5.5 } : { x: s.x, y: s.y + (crowd ? -14 : 4), pull: 5.5, o: crowd && earned(id) ? 0 : 1, enter: { x: -190 } };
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
  goals["desk:back"] = { x: deskGone ? -820 : 0, y: 0, pull: deskGone ? 2.6 : 5, enter: { x: -760 } };
  goals["desk:front"] = goals["desk:back"];
  goals.bench = { x: shot === "turn" ? 0 : 860, y: 0, pull: 5, enter: { x: 860 } };

  const birdHome = { x: HOLE.x - 4, y: HOLE.y + 72 };
  const deep = phase === "voice" ? Math.min(62, (view.in.length / Math.max(1, ids.length)) * 62) : 0;
  goals["bird:home"] = { x: birdHome.x, y: birdHome.y + (birdOut ? 160 : deep), k: 1, pull: 7 };
  const perch = shot === "round" ? PERCH.podium : birdHolds ? { x: 200, y: PERCH.desk.y } : PERCH.desk;
  goals["bird:out"] = birdOut ? { ...perch, pull: 5.5 } : { ...birdHome, o: 0, pull: 7 };
  const lit = playing && spots[playing];
  goals.light = lit ? { x: lit.x, y: lit.y - 2, k: lit.size / 156, pull: 12 } : { x: PERCH.podium.x, y: 470, k: 0.5, o: 0, pull: 12 };
  goals.podium = { x: PERCH.podium.x, y: shot === "round" ? PERCH.podium.y : 640, pull: 6, enter: { y: 640 } };

  const boardDown = !last ? phase === "replay" || phase === "tail" : phase === "relay" || phase === "tail";
  const boardHolds = phase === "reveal" && !past("title");
  if (board && !boardHolds) board.forEach((b, i) => (goals[`sign:${b.id}`] = { x: 0, y: boardDown ? 0 : -500, pull: 11 - (i % 4) * 0.9, damp: 0.62, enter: { y: -500 } }));
  const right = reveal && board ? board.findIndex((b) => b.title === reveal.title) : -1;
  if (shownTitle)
    goals.title = reveal && past("title") ? { x: 850, y: listed ? 100 : 118, k: 1, pull: 9, damp: 0.7, enter: right < 0 ? { y: -160 } : { x: 602 + Math.floor(right / 4) * 252, y: 90 + (right % 4) * 66, k: 0.42 } } : { x: 850, y: -260, pull: 7 };
  const signText = count && !count.stand && count.said !== null ? (count.of === 1 ? (count.said ? "Yes" : "No") : `${count.said}`) : "";
  const thrown = all && !count!.stand && (phase !== "count" || past("split"));
  if (count && shot === "turn") {
    const x = birdHolds ? 200 : SEAT.x;
    goals.number = thrown ? { x: x + 60, y: -330, k: 1, turn: 300, pull: 4 } : phase === "count" && past("said") ? { x, y: birdHolds ? 190 : 176, pull: 10, damp: 0.6, enter: { y: 400, k: 0.4, o: 0 } } : { x, y: 420, k: 0.4, o: 0, pull: 9 };
  }
  if (shot === "round") for (const id of ids) goals[`noise:${id}`] = { ...beside(spots[id]), k: beside(spots[id]).k * 0.92, pull: 6, enter: { x: -190 } };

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
  const frozen = phase === "live" && pass === 1;
  const swaying = pass === 2 && (phase === "replay" || phase === "tail") && !locked;
  const splitting = phase === "count" && nobody && !count!.stand && !!signText;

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
          return { dy: thump * 5, turn: birdSits ? 5 : pass === 2 && hits.length ? Math.sin(t * 2.2) * 4 : 0 };
        }
        if (shot === "turn" && !frozen && swaying && acts[id].mood === "happy") return { turn: Math.sin(t * 3.4 + i) * 5 };
        if (shot === "turn" && acts[id].mood === "think" && (phase === "live" || phase === "replay" || phase === "tail")) return { turn: -6 };
        const up = stomp(partTaps[id] ?? [], t);
        const land = partTaps[id]?.[current(partTaps[id], t)] ?? -9;
        const flat = 1 - ramp(t, land, land + 0.13);
        return up || flat ? { dy: -up, sx: 1 + flat * 0.07, sy: 1 - flat * 0.09 } : null;
      }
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
        const since = isOpen && opensAt === null ? 99 : opensAt === null ? -1 : t - opensAt;
        const hit = hits[current(hits, t)] ?? -9;
        unwrap(el, since, pass === 1 ? 1 - ramp(t, hit, hit + 0.2) : 0, calm);
        pop(el, notes && !locked ? notes : null, t, locked && phase !== "live" ? 99 : since, calm);
      }
      // Fists: in the air until the first knock, over the keys later on.
      const wide = pass === 1 ? (gap: number) => Math.min(1, 0.55 + gap * 0.6) : (gap: number) => Math.min(1, 0.22 + gap * 0.75);
      for (const side of ["l", "r"] as const) {
        const arm = el(`fist:${side}`);
        if (!arm) continue;
        const idle = pass === 1 && (phase === "live" || phase === "replay") ? 1 : phase === "live" ? 0.35 : 0;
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
      if (splitting) {
        const s = Math.max(0, locked ? 9 : t - COUNT.heard - 0.4);
        const l = el("half:l");
        const r = el("half:r");
        if (l) l.style.transform = `rotate(${(-7 * easeOut(ramp(s, 0, 0.3))).toFixed(1)}deg)`;
        if (r) {
          r.style.transform = calm ? "" : `translate(${unit(s * 60)}, ${unit(Math.min(900, 1100 * s * s))}) rotate(${(70 * Math.min(2, s)).toFixed(1)}deg)`;
          r.style.opacity = calm ? `${1 - ramp(s, 0, 0.4)}` : "1";
        }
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
  const thankYou = voice ? thanksLine(name, voice, thanks ? table.who(thanks).name : null, stand) : "";
  if (phase === "voice") words = VOICE_LINE;
  else if (phase === "song") words = SONG_LINE;
  else if (phase === "curtain") {
    words = curtainLine(name, !!view.turn?.first);
    more = view.turn?.first && past("how") ? HOW : null;
  } else if (phase === "live") words = isOpen && voice ? thankYou : !begun && past("nudge") ? nudgeLine(name) : liveLine(name, pass, !loud, !count?.stand);
  else if (phase === "tail") words = AGAIN_LINE;
  else if (phase === "replay") words = pass === 2 && isOpen && !already ? thankYou : playLine(name, pass, stand);
  else if (phase === "last") words = LAST_LINE;
  else if (phase === "relay") words = pass === 2 && past("heard") && !past("gone") && !locked ? heardLine(count!.heard.length, count!.of, false) : playLine(null, pass, false);
  else if (phase === "count" && count) {
    if (past("heard")) {
      words = heardLine(count.heard.length, count.of, !count.stand);
      size = 3.4;
      tone = nobody ? "coral" : "mint";
    } else if (past("said")) words = saidLine(name, count.said, count.of, count.stand);
  }
  const outcome = reveal && outcomeLines({ performer: performer && name, said: reveal.said, knocks: reveal.knocks.length, notes: reveal.needed.length, of: reveal.of, inTime: reveal.inTime, twin: reveal.twin?.title ?? null, took: !!reveal.twin?.who.length });
  if (outcome) {
    if (past("line")) words = outcome.line;
    else if (isOpen && !already && voice) words = thankYou;
    else if (reveal.play?.stand && past("title")) words = HOW_IT_GOES;
  }
  const pill = last ? timesLine(view.times) : null;

  /* ---- what they had heard ---- */
  const wrong = reveal && past("faces") && !past("points") ? mistakes(reveal.instead, ids) : [];

  return (
    <Scene className="woodpecker">
      <Soundtrack view={view} table={table} />
      <div ref={root} className="absolute inset-0" data-calm={calm ? "" : undefined} data-awake={pass === 2 ? "" : undefined}>
        {phase === "voice" && <Eyes shut={view.in.length} />}

        {board && <Board titles={board} lit={phase === "tail" && shot === "turn"} />}

        <div className="woodpecker-hole" style={{ left: unit(HOLE.x - 118), top: unit(HOLE.y - 200), width: unit(376), height: unit(256), zIndex: 5 }}>
          <div style={{ position: "absolute", left: unit(118 - HOLE.x), top: unit(200 - HOLE.y) }}>
            <div data-m="bird:home" className="woodpecker-moves">
              <Bird
                pose={phase === "curtain" || (phase === "replay" && pass === 1) ? "write" : phase === "live" ? (isOpen || (past("nudge") && !begun) ? "stare" : "ear") : phase === "count" ? (past("split") && nobody ? "write" : "stare") : phase === "reveal" ? (past("points") ? "rest" : past("line") ? "write" : "rest") : "rest"}
                eye={phase === "reveal" && past("points") ? "shut" : undefined}
              />
            </div>
          </div>
        </div>
        {shot === "round" && (
          <div data-m="light" className="party-at" style={{ zIndex: 8 }}>
            <Piece box={[-90, -240, 180, 270]}>
              <path d="M-26 -240H26L84 6H-84z" fill="#f6e7c8" opacity="0.22" />
              <ellipse cy="6" rx="84" ry="18" fill="#fff1cf" />
            </Piece>
          </div>
        )}
        <div data-m="podium" className="party-at" style={{ zIndex: 6 }}>
          <Piece box={[-52, -16, 104, 176]}>
            <Podium />
          </Piece>
        </div>
        <div data-m="bird:out" className="party-at" style={{ zIndex: birdHolds || shot === "turn" ? 47 : 7 }}>
          <Bird pose={shot === "round" ? (phase === "last" ? (past("wings") ? "both" : "twig") : last && last.n === last.of && past("points") && reveal ? "bow" : playing || phase === "relay" ? "twig" : "rest") : birdHolds ? "both" : birdSits ? (pass === 2 || reveal ? "keys" : "rest") : "rest"} />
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

        <div className="woodpecker-dark" style={{ zIndex: 37 }} data-on={isDark(view) && !isOpen ? "" : phase === "tail" && shot === "turn" ? "" : undefined} />

        {/* The table that is a piano */}
        {(shot === "turn" || phase === "last") && (
          <>
            <div data-m="desk:back" className="party-at" style={{ zIndex: 40 }}>
              <DeskBack />
            </div>
            <div data-m="desk:front" className="party-at" style={{ zIndex: 42 }}>
              <DeskFront voice={isOpen || opensAt !== null ? voice : null} crate={shot === "turn" && phase !== "curtain" && !already} />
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

        {/* "That was you." */}
        {tagged && shot === "turn" && phase !== "reveal" && pass === 2 && (
          <div className="woodpecker-tag" data-turns={already ? undefined : ""} style={{ position: "absolute", zIndex: 49, left: unit(440), top: unit(400) }}>
            <svg viewBox="-34 0 68 126" style={{ width: unit(82), height: unit(152), marginLeft: unit(-41), overflow: "visible" }} aria-hidden>
              <g transform="scale(1.9)">
                <Tag />
              </g>
            </svg>
            {thanks && <Avatar index={table.who(thanks).avatar} mood="sly" className="absolute! text-[1.75rem]" style={{ left: 0, top: "4.4rem", transform: "translateX(-50%)" }} />}
          </div>
        )}

        {count && shot === "turn" && (
          <div data-m="number" className="party-at" style={{ zIndex: 43 }}>
            <NumberSign text={signText} cracked={splitting && past("split")} />
          </div>
        )}

        {/* What it was */}
        {shownTitle && (
          <div data-m="title" className="party-at" style={{ zIndex: 60 }} key={shownTitle}>
            <div className="absolute -translate-x-1/2 -translate-y-1/2">
              <Title title={shownTitle} turns={!!reveal} small={listed} />
            </div>
          </div>
        )}
        {reveal && past("title") && !past(listed ? "faces" : "points") && (
          <At x={850} y={listed ? 150 : 194} from="top" z={58}>
            <Strip syllables={reveal.syllables} />
          </At>
        )}
        {reveal && past("points") && outcome?.note && (
          <At x={850} y={listed ? 152 : 198} from="top" z={58}>
            <Line size={1.6}>{outcome.note}</Line>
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
                <At key={id} x={Math.min(1096, s.x)} y={s.y - s.size * 0.98 - (tight && place % 2 === 0 ? 62 : 0)} z={62 - (place % 2)}>
                  <div style={{ width: unit(Math.min(290, s.room * (tight ? 1.85 : 0.98))), textAlign: "center", textWrap: "balance" }}>
                    <Say size={1.45}>{title}</Say>
                  </div>
                </At>
              );
            }),
          )}
        {listed && wrong.length > 0 && (
          <div className="animate-rise absolute grid grid-cols-2 gap-[0.5rem]" style={{ zIndex: 62, left: unit(504), top: unit(152), width: unit(708) }}>
            {wrong.slice(0, 4).map(({ title, who: them }) => (
              <span key={title} className="woodpecker-said">
                <span className="flex shrink-0">
                  {them.slice(0, 3).map((id) => (
                    <Avatar key={id} index={table.who(id).avatar} className="-mr-[0.5em] text-[1.3rem]" />
                  ))}
                </span>
                <span className="ml-[0.4rem]">{title}</span>
              </span>
            ))}
          </div>
        )}

        {reveal &&
          past("points") &&
          ids.map(
            (id) =>
              earned(id) > 0 && (
                <At key={id} x={spots[id].x} y={crowd && id !== performer ? spots[id].y + 8 : spots[id].y - spots[id].size * (id === performer ? 1.3 : 1.06)} z={64}>
                  <Gain n={earned(id)} size={crowd && id !== performer ? 2.2 : 3.2} />
                </At>
              ),
          )}

        <At x={SCENE.w / 2} y={0} from="top" z={70}>
          <div className="flex flex-col items-center gap-[0.5rem]" style={{ width: unit(1200) }}>
            <div className="flex items-center gap-[0.8rem]">
              {words && (
                <Line key={words} size={size === 2.2 ? fitting(words) : size} tone={tone} className={size > 3 ? "animate-pop" : undefined}>
                  {words}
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
