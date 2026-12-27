"use client";

/**
 * Last One Humming without a TV. Every phone is the hall and one button.
 *
 * In a loud bar nobody hears a hum, so it is a light: the pit of a phone that
 * hums is bright, with rings running out from under the thumb, and it goes
 * dark the moment its owner lets go. The same goes for everybody's lamp on
 * the stage above it. The number hangs at the top, where no hand gets.
 *
 * What everybody does and when comes from parts.tsx, as on the TV. The thumb
 * is the same as on an ordinary phone (thumb.ts).
 */

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { PlayerId, PocketProps, SeatView, SendResult, TableView } from "@/hub/contract";
import { cx, fmt } from "@/hub/kit";
import { buzz } from "@/client/sound";
import { canSound, easeBack, ems, fx, Gain, Pad, PocketPlace, PocketScene, ramp, useBeats, useFrames, usePhoneSound, usePlayhead, type Voice } from "@/party";
import { shortName } from "@/party/rules";
import { PocketCounter, type CounterHandle } from "./counter";
import { ALONE_POINTS, BEST_BONUS, BOARDING, cardSeconds, coastSeconds, coastTime, CURVE, GUESS_POINTS, showTimes, stoppedAt } from "./engine";
import { crownAt, Eyes, faceAt, Figure } from "./figure";
import "./humming.css";
import { LidFlight, lidOn } from "./lid";
import { blownIn, direct, GAG, JERK, momentsOf, type Part } from "./parts";
import { at, Dome, Drapes, Glow, Lamp, PIT, PitEdge, Scenery, useGlide, Valance, Waves } from "./pocket-hall";
import { BOARD, bowOf, cardAt, closer, DOME_HIGH, pitSizes, planOf, POCKET_WIDE, STRIP, titleSize, type Mode, type Plan, type PocketSpot } from "./pocket-stage";
import "./pocket.css";
import type { Move, View } from "./rules";
import { put, useFresh, useScene, useSecond, useSeconds } from "./scene";
import * as sound from "./sounds";
import type { Spot } from "./stage";
import { poseOf, THINGS, type Thing } from "./things";
import { useFinger, useThumb } from "./thumb";
import { BlownFuse, noLoupe } from "./touch";
import { breakdown, byTheButton, fromTheSide, lookAt, verdict, VOICE_NAMES, VOICE_WORDS, type Words } from "./words";
import { Appear, Fade, Smoke, useNight, WINE, Wisps } from "./world";

type Send = (m: Move) => Promise<SendResult>;

const MIDDLE = POCKET_WIDE / 2;
/** A thumb that has just let go in fright often comes straight back, and one tap is final. In ms. */
const SOON_MS = 700;
/** How somebody stands without their thing: at the end, where there is no room for it. */
const CHOIR: Pick<Thing, "seat"> = { seat: { x: 0, y: 0, f: 1, legs: "stand" } };

/** Only where somebody has turned the sound on: it would stop the music that this phone is playing. */
function Speaker() {
  usePhoneSound();
  return null;
}

export function Pocket({ view, table, me, send }: PocketProps<View, Move>) {
  const now = useScene(view, table);
  // A phone that comes back in the middle of a game finds the curtain open.
  const [open, setOpen] = useState(() => view.phase !== "check");
  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => setOpen(true), 350);
    return () => clearTimeout(timer);
  }, [open]);
  /** The pit is lit. It goes on under the bar that some phones have at the bottom. */
  const [lit, setLit] = useState(false);
  const finger = useFinger();
  return (
    <section className="hum-p" data-testid="pocket" data-phase={view.phase}>
      {canSound() && <Speaker />}
      <PocketPlace colour={WINE.base}>
        <div className="hum-p-under" style={{ background: lit ? "#ffdc93" : PIT }} />
      </PocketPlace>
      <PocketScene>
        {(h) => (
          <>
            <Evening key={now.scene} h={h} view={now.view} table={now.table} me={me} send={send} finger={finger} onLit={setLit} leaving={now.changing} />
            <Drapes h={h - 60} open={open && !now.changing} calm={table.calm} />
            <Valance>{now.view.phase === "check" || now.view.phase === "over" ? null : `Question ${now.view.n} of ${now.view.of}`}</Valance>
          </>
        )}
      </PocketScene>
    </section>
  );
}

/** Who stands where. `ids` and `points` are lists with spaces between: the seats themselves are new objects with every message. */
function useHall(h: number, mode: Mode, ids: string, points: string, voices: View["voices"]): { plan: Plan; spots: Record<PlayerId, PocketSpot>; winners: PlayerId[] } {
  return useMemo(() => {
    const all = ids ? ids.split(" ") : [];
    const lean = all.map((id) => THINGS[voices[id]?.voice ?? "fridge"].seat.x);
    if (mode === "bow") {
      const list = points.split(" ").map(Number);
      return bowOf(h, all, Object.fromEntries(all.map((id, i) => [id, list[i]])), lean);
    }
    const plan = planOf(h, mode, all.length, lean);
    return { plan, spots: Object.fromEntries(all.map((id, i) => [id, plan.spots[i]])), winners: [] };
  }, [h, mode, ids, points, voices]);
}

function useCloser(plan: Plan, spots: Record<PlayerId, PocketSpot>, star: PlayerId | null): Record<PlayerId, PocketSpot> {
  return useMemo(() => (star && spots[star] ? { ...spots, [star]: closer(spots[star], plan) } : spots), [plan, spots, star]);
}

/** This phone knows about its own thumb before the server does. */
function withMe(view: View, me: PlayerId, { on, tried, lifted }: { /** Humming. */ on: boolean; tried: boolean; lifted: number | null }): View {
  const { phase, climb } = view;
  if (phase === "check") return tried && !view.checked.includes(me) ? { ...view, checked: [...view.checked, me] } : view;
  if (phase !== "ready" && phase !== "climb") return view;
  const rest = view.holding.filter((id) => id !== me);
  const holding = on ? [...rest, me] : rest;
  if (phase === "ready") return { ...view, holding };
  const gone = !on && lifted !== null && climb !== null && view.on.includes(me);
  return {
    ...view,
    holding,
    on: on && !view.on.includes(me) ? [...view.on, me] : view.on,
    off: gone && !(me in view.off) ? { ...view.off, [me]: view.dark ? null : stoppedAt(climb.scale, climb.bangAt, lifted) } : view.off,
  };
}

/** One question, from the first thumb to the last point. Or the first try with question 1, or the bow. */
function Evening({ h, view: told, table, me, send, finger, onLit, leaving }: { h: number; view: View; table: TableView; me: SeatView; send: Send; finger: () => boolean; onLit: (on: boolean) => void; leaving: boolean }) {
  const { calm } = table;
  const { phase, n, times, climb, from, result, scores, voices } = told;
  const over = phase === "over";
  const playhead = usePlayhead(table);

  /* ---- my thumb ---- */
  const helped = useRef(false);
  const { thumb, lifted, loose, press, release } = useThumb({ view: told, table, me: me.id, send, helpedRef: helped, alone: true });
  const holding = thumb === "down" && !loose;
  const boarded = useBeats(table, phase === "climb" ? [BOARDING - from] : [], undefined, phase) > 0;
  const late = phase === "climb" && (boarded || from > BOARDING);
  const cut = phase === "climb" && thumb === "blown";
  const asks = !leaving && (phase === "check" || phase === "ready" || (phase === "climb" && !cut && (thumb === "down" || !late)));
  const [tried, setTried] = useState(false);
  const tellTried = useRef(false);
  const down = () => {
    press();
    if (phase !== "check" || tellTried.current) return;
    tellTried.current = true;
    setTried(true);
    void send({ type: "heard", ok: true }).then((res) => {
      if (!res.ok) tellTried.current = false;
    });
  };
  /** Their thumb lay here before the button did, so the button can't feel it. */
  const [early, setEarly] = useState(finger);
  useEffect(() => {
    if (!early) return;
    const look = setInterval(() => finger() || setEarly(false), 100);
    return () => clearInterval(look);
  }, [early, finger]);
  const lit = holding && asks;
  useEffect(() => {
    onLit(lit);
    return () => onLit(false);
  }, [lit, onLit]);
  useEffect(() => {
    if (cut) buzz([60, 40, 220]);
  }, [cut]);

  const view = useMemo(() => withMe(told, me.id, { on: thumb === "down" || cut, tried: tried || told.checked.includes(me.id), lifted }), [told, me.id, thumb, cut, tried, lifted]);
  const { alone, off, on } = view;
  const moving = phase === "climb" || phase === "coast";
  const night = useNight({ view, table });

  /* ---- where everybody is ---- */
  const seats = table.seats.filter((s) => !s.gone || on.includes(s.id) || result?.rows.some((r) => r.id === s.id && r.n !== null) || (over && scores[s.id]));
  const ids = seats.map((s) => s.id).join(" ");
  const standing = over ? seats.map((s) => scores[s.id] ?? 0).join(" ") : "";
  const mode: Mode = over ? "bow" : phase === "check" ? "check" : asks || cut ? "hold" : phase === "result" ? "show" : phase === "ready" ? "hold" : "watch";
  const { plan, spots: still, winners } = useHall(h, mode, ids, standing, voices);

  /* ---- what has happened ---- */
  const rows = useMemo(() => result?.rows.filter((r) => still[r.id]) ?? [], [result, still]);
  const blown = blownIn(view, still).filter((id) => still[id]);
  const moments = momentsOf(view, table);
  const counter = useRef<CounterHandle>(null);
  const places = useRef<Record<PlayerId, HTMLDivElement | null>>({});
  const been = useBeats(
    table,
    moments.map((m) => m[1]),
    (i) => {
      const [what, of] = moments[i][0].split(":");
      if (what === "tap") {
        sound.baton(Number(of));
        const squash = (k: number) => [{ transform: "none" }, { transform: `scale(${1.04 + k * 0.015}, ${0.95 - k * 0.015})` }, { transform: "none" }];
        if (!calm) for (const id of view.holding) places.current[id]?.animate?.(squash(Number(of)), { duration: 300, easing: "ease-out" });
      } else if (what === "stop" || what === "land") {
        fx.thud(0, 0.55);
        if (!calm) counter.current?.shake();
      } else if (what === "pop") {
        sound.tvPop(Number(of));
        if (blown[Number(of)] === me.id) buzz(120);
      } else if (what === "gag") sound.gag(voices[blown[0]]?.voice);
      else if (what === "row" && result && result.rows[Number(of)].n !== null) sound.step(Number(of));
      else if (what === "solo") sound.trill();
      else if (what === "best") {
        if (rows.some((r) => r.best && r.n === result?.truth)) sound.triangle();
        else fx.ding();
      } else if (what === "guess") sound.called();
    },
    `${n}:${phase}:${view.go}`,
  );
  const past = (name: string) => {
    const i = moments.findIndex((m) => m[0] === name);
    return i >= 0 && i < been;
  };
  const smokes = (id: PlayerId) => blown.some((b, i) => b === id && past(`pop:${i}`) && !past(`clear:${i}`));
  const shown = (id: PlayerId) => {
    const i = result?.rows.findIndex((r) => r.id === id) ?? -1;
    return i >= 0 && past(`row:${i}`);
  };
  /** The counter hasn't moved yet, because not everybody can have heard that it is over. */
  const landing = useBeats(table, phase === "result" && result ? [showTimes(result, false, true).truth] : [], undefined, `${table.step}:lead`) === 0 && phase === "result";
  const fresh = useFresh(phase === "check" ? view.checked : moving ? Object.keys(off) : [], (first) => {
    if (!first) (phase === "check" ? sound.lampOn : sound.lampOff)();
  });
  useFresh(phase === "ready" ? view.holding : [], (first) => !first && sound.lampOn());

  /* ---- everybody's part ---- */
  const { hero, waiting, gloom, partOf } = direct({ view, spots: still, middle: MIDDLE, winners, blown, past, fresh, calm });
  const parts = Object.fromEntries(
    seats.map((s) => {
      const part = partOf(s.id);
      // Until the counter jerks back nobody gives away how it went.
      return [s.id, s.gone && !over ? { ...part, lamp: "off", lit: false } : part];
    }),
  ) as Record<PlayerId, Part>;
  /** The one that the whole room is looking at. */
  const star = moving ? (alone?.until ? hero : (alone?.id ?? null)) : phase !== "result" ? null : blown.length === 1 && !past("laugh") ? blown[0] : blown.length ? null : past("row:0") ? null : hero;
  const spots = useCloser(plan, still, star);
  const shut = night || (view.dark && (phase === "coast" || landing));

  /* ---- the last one's points ---- */
  const soloRow = rows.find((r) => r.alone > 0);
  const soloist = alone?.id ?? soloRow?.id ?? null;
  const seconds = useSeconds(table, () => (alone && climb ? cardSeconds(alone, from + playhead(), climb.bangAt) : (soloRow?.alone ?? 0)));
  const earned = seconds * ALONE_POINTS * times;
  const cardUp = earned > 0 && soloist !== null && !over && !past("pop:0") && !past("solo");

  /* ---- movement ---- */
  const layers = useRef<Record<string, HTMLDivElement | null>>({});
  const mem = useRef({ value: null as number | null, at: 0, t: null as number | null, scale: 0, back: 0 });
  const ticked = useRef(-1);
  const times_ = phase === "result" && result ? showTimes(result, !!result.note, true) : null;
  const gagAt = times_?.pops.length ? times_.pops[times_.pops.length - 1] + GAG : null;
  const crowns = useMemo(() => {
    const faces = seats.map((s) => s.avatar);
    return ids.split(" ").map((id, i) => {
      const { seat } = THINGS[voices[id]?.voice ?? "fridge"];
      const face = faceAt(faces[i] ?? 0, seat);
      return { crown: crownAt(faces[i] ?? 0, seat), neck: { x: face.x, y: Math.min(face.y + 44 * face.s, seat.y - 62 * seat.f) } };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seats is a new list with every message, but the people in it stay
  }, [ids, voices]);
  const draw = useCallback(
    (p: number) => {
      const now = performance.now() / 1000;
      const it = mem.current;
      const dt = Math.min(0.2, Math.max(0.004, now - it.at));
      it.at = now;

      /* The counter. After the bang it rolls on, on every phone alike, until all of them jerk back at once. */
      let value = 0;
      if (phase === "climb" && climb) {
        it.t = from + p;
        it.scale = climb.scale;
        value = it.scale * it.t ** CURVE;
      } else if (phase === "coast" && climb) {
        it.t = null;
        value = Math.min(climb.scale * coastTime(from, climb.bangAt, p) ** CURVE, stoppedAt(climb.scale, climb.bangAt, climb.bangAt));
      } else if (phase === "result" && result) {
        const start = showTimes(result, false, true).truth;
        if (p < start) {
          if (it.t !== null) it.back = it.scale * (it.t += table.paused ? 0 : dt) ** CURVE;
          else if (it.value !== null) it.back = it.value;
        }
        const k = calm ? 1 : easeBack(ramp(p, start, start + JERK));
        value = p < start ? it.back : it.back && p < start + JERK ? Math.max(0, it.back + (result.truth - it.back) * k) : result.truth;
      }
      counter.current?.show(value, phase === "climb" && climb ? climb.scale * CURVE * (from + p) ** (CURVE - 1) : it.value === null ? 0 : Math.abs(value - it.value) / dt);
      it.value = value;

      const beat = phase === "climb" ? Math.floor((from + p) * 9) : phase === "coast" ? Math.floor(p * 18) : -1;
      if (beat !== ticked.current) {
        if (beat > ticked.current && ticked.current >= 0 && !table.paused) {
          if (phase === "climb") sound.clatter(beat, alone ? 0.5 : 1, night);
          else sound.roll(climb && p < coastSeconds(from, climb.bangAt) ? p / coastSeconds(from, climb.bangAt) : -1);
        }
        ticked.current = beat;
      }

      /* The orchestra */
      seats.forEach((s, i) => {
        const { look } = parts[s.id];
        const { voice } = voices[s.id] ?? { voice: "fridge" as Voice };
        const shake = phase === "climb" ? 0.22 + 0.78 * Math.min(1, (from + p) / 20) : phase === "check" ? (fresh.includes(s.id) || (s.id === me.id && holding) ? 1 : 0.1) : over ? 0.3 : phase === "result" ? 1 : 0.2;
        const pose = poseOf(voice, now + i * 1.7, look, shake, crowns[i].crown, crowns[i].neck, calm, look.gag && gagAt !== null ? p - gagAt : null, spots[s.id].x < MIDDLE);
        const el = layers.current;
        put(el[`${s.id}:back`], "transform", pose.back);
        put(el[`${s.id}:figure`], "transform", pose.figure);
        put(el[`${s.id}:front`], "transform", pose.front);
        put(el[`${s.id}:part`], "transform", pose.part);
        put(el[`${s.id}:part`], "z-index", pose.partBehind ? "1" : "4");
      });
    },
    [phase, climb, from, result, over, calm, alone, night, seats, parts, voices, crowns, gagAt, spots, fresh, table.paused, holding, me.id],
  );
  useFrames(table, draw);

  /* ---- who blows a fuse? ---- */
  const bang = useBeats(table, phase === "climb" && climb ? [climb.bangAt - from] : [], undefined, `${phase}:bang`) > 0 || (climb !== null && from >= climb.bangAt);
  const [tapped, setTapped] = useState<string | null>(null);
  const guess = view.mine?.guess ?? tapped;
  const others = view.holding.filter((id) => id !== me.id);
  const aside = phase === "climb" && mode === "watch";
  const [soon, setSoon] = useState(true);
  useEffect(() => {
    if (!aside) return;
    const timer = setTimeout(() => setSoon(false), SOON_MS);
    return () => {
      clearTimeout(timer);
      setSoon(true);
    };
  }, [aside]);
  const calling = aside && !bang && !guess && others.length >= 2;
  const call = async (who: string) => {
    if (tapped || soon) return;
    setTapped(who);
    const res = await send({ type: "guess", who, at: from + playhead() });
    if (!res.ok) setTapped(null);
  };

  /* ---- words ---- */
  const t = useSecond(view, table, asks);
  const nameOf = (id: PlayerId) => table.who(id).name;
  const title = phase === "check" ? `You are ${VOICE_NAMES[voices[me.id].voice]}.` : over ? null : view.question?.text;
  const myRow = result?.rows.find((r) => r.id === me.id);
  /** My own name comes first and is You. */
  const forMe = useMemo(() => result && { ...result, rows: [...result.rows].sort((a, b) => Number(b.id === me.id) - Number(a.id === me.id)) }, [result, me.id]);
  let words: Words = { ask: "" };
  if (asks) {
    const missing = seats.filter((s) => s.id !== me.id && s.connected && !s.gone && (phase === "check" ? !view.checked.includes(s.id) : !view.holding.includes(s.id))).map((s) => s.name);
    words = byTheButton({ view, holding, tried, loose, early: early && !holding, tapped: lifted !== null, missing, solo: alone?.id === me.id ? earned : null }, t);
  } else if (moving && !cut) {
    const mineAt = off[me.id] ?? null;
    words = fromTheSide({ others: others.map(nameOf), number: mineAt === null ? null : fmt(mineAt), dark: view.dark, played: on.includes(me.id), guess: guess && nameOf(guess), coast: phase === "coast" });
  } else if (phase === "result" && result && forMe) {
    if (past("note")) words = { ask: result.note ?? "" };
    else if (past("line")) words = { ask: thumb === "off" && myRow?.bang ? "Your phone got here too late. That counts as a blown fuse." : verdict(forMe, n, (id) => (id === me.id ? "You" : nameOf(id)), false) };
    else if (!blown.length && rows.length && !past("land")) words = { ask: "Everybody let go. How far was it?" };
    else if (soloRow?.solo && !past("solo")) words = { ask: `${fmt(soloRow.n ?? 0)} of ${fmt(result.truth)}.` };
    else if (blown.length && past(`soot:${blown.length - 1}`)) words = { ask: lookAt([...blown].filter((id) => id !== me.id).map(nameOf), blown.includes(me.id)) };
    if (words.ask && past("line") && past("guess") && myRow && result.gained[me.id]) words.more = breakdown(myRow, fmt(result.truth), fmt(myRow.n ?? 0), BEST_BONUS * times, GUESS_POINTS * times);
  } else if (over) {
    const best = winners.map((id) => (id === me.id ? "You" : nameOf(id)));
    words = winners.length
      ? { ask: `${best.length > 2 ? `${best.length} of you hum` : `${best.join(" and ")} hum${best.length > 1 || best[0] === "You" ? "" : "s"}`} best.`, more: `${fmt(scores[winners[0]] ?? 0)} points` }
      : { ask: "Nobody scored a thing." };
  }

  const pitHigh = h - plan.pit;

  /* ---- names, and how everybody stands while nothing is moving ---- */
  const names = seats.map((s) => s.name);
  /** The largest type, up to `most`, in which `text` fits under its owner. */
  const fit = (text: string, spot: PocketSpot, most: number) => Math.min(most, spot.room / (ems(text) + 0.3));
  const known = seats.map((s) => {
    const spot = spots[s.id];
    const own = s.id === me.id ? "You" : s.name;
    const score = (over || (phase === "ready" && n > 1)) && scores[s.id] !== undefined ? fmt(scores[s.id]) : "";
    // At the end those in front have the score on the same line, so it has to fit as well.
    const line = over && !spot.back ? `${own} ${score}` : own;
    return { id: s.id, spot, name: fit(line, spot, 16) >= 13 ? own : shortName(own, names), score };
  });
  // All scores or none. At the end there is always room for them: up on the riser they go under the name.
  const counted = over || known.every(({ name, score, spot }) => fit(`${name} ${score}`, spot, 16) >= 13);
  const labels = known.map(({ id, spot, name, score }) => {
    const under = over && spot.back;
    const line = counted && score && !under ? `${name} ${score}` : name;
    const size = Math.max(over ? 11 : 13, fit(line, spot, over && winners.includes(id) ? 19 : plan.strip > STRIP ? 13.5 : 15.5));
    const half = Math.min(spot.room, (ems(line) + 0.3) * size) / 2 + 5;
    return { id, name, size, under, score: counted ? score : "", x: Math.min(POCKET_WIDE - half, Math.max(half, spot.at)), y: spot.name };
  });
  /* ---- papers and points ---- */
  const written = (id: PlayerId): string | null => {
    if (phase === "check") return view.checked.includes(id) ? VOICE_WORDS[voices[id].voice] : null;
    const row = phase === "result" && (!view.dark || shown(id)) ? rows.find((r) => r.id === id) : undefined;
    const number = moving ? (off[id] ?? null) : (row?.n ?? null);
    return number === null ? null : fmt(number);
  };
  const longest = Math.max(1, ...seats.map((s) => ems(written(s.id) ?? "")));
  const room = plan.spots[0]?.room ?? POCKET_WIDE;
  const size = phase === "check" ? Math.min(15, Math.max(13, room / (longest + 0.9))) : Math.max(13, Math.min(26, 14 + (plan.spots[0]?.k ?? 1) * 13, (room - (phase === "result" ? 44 : 0)) / (longest + 0.9)));
  const papers = seats.map(({ id }) => {
    const spot = spots[id];
    const row = phase === "result" ? rows.find((r) => r.id === id) : undefined;
    const told = shown(id);
    const what = written(id);
    const sum = row ? (told ? row.reach : 0) + (past("solo") ? row.solo : 0) + (row.best && past("best") ? BEST_BONUS * times : 0) + (row.right && past("guess") ? GUESS_POINTS * times : 0) : 0;
    const worth = row && (sum > 0 || (told && row.n !== null)) ? sum : null;
    const paper = what === null ? 0 : (ems(what) + 0.9) * size;
    const long = ems(`+${worth}`) + 0.1;
    // Next to the number, or above it where numbers are long.
    const beside = (spot.room + 1 - paper) / long;
    const above = paper > 0 && worth !== null && beside < 13;
    const big = worth ? Math.min(34, size * 1.35, above ? 34 : beside) : size;
    const gain = worth === null ? 0 : long * big;
    const wide = above ? Math.max(paper, gain) : paper + gain;
    const x = Math.min(POCKET_WIDE - wide / 2 - 3, Math.max(wide / 2 + 3, spot.at));
    const y = spot.y - 13;
    return { id, what, x: above ? x : x - gain / 2, y, worth, big, plus: above ? x : x + paper / 2, over: above ? y - size * 0.7 - big * 0.4 : y };
  });

  return (
    <>
      <Scenery h={h} plan={plan} calm={calm} />
      <Fade to={gloom} seconds={0.3} className="hum-p-gloom" style={{ height: `${plan.pit / 16}rem` }} />
      {seats.map((s) => (
        <Lamp key={s.id} spot={spots[s.id]} light={night ? "off" : parts[s.id].lamp} low={over} calm={calm} />
      ))}
      <Fade to={night ? 0.95 : 0} seconds={0.45} className="hum-p-night" />
      <Fade to={(calm && phase === "check") || over ? 0 : night ? 0.35 : 1} className="hum-p-loft">
        <div style={{ transform: at(10, 28 + (h < 540 ? 74 : 92) + 4) }}>
          <PocketCounter ref={counter} unit={view.question?.unit ?? ""} stowed={phase === "check" || over} shut={shut} />
        </div>
      </Fade>
      {title && !leaving && <Title key={title} text={title} box={plan.head} waits={phase === "ready" && n === 1} calm={calm} />}
      {gagAt !== null && !calm && voices[blown[0]].voice === "kettle" && past("pop:0") && !past("lid") && times_ && <LidFlight table={table} spot={spots[blown[0]]} to={lidOn(table.who(blown[0]).avatar)} pop={times_.pops[0]} gag={gagAt} hide={{ y: plan.board + BOARD / 2, below: plan.board + BOARD }} />}

      {seats.map((s, i) => {
        const spot = spots[s.id];
        const part = parts[s.id];
        const thing: Partial<Thing> & Pick<Thing, "seat"> = spot.bare ? CHOIR : THINGS[voices[s.id]?.voice ?? "fridge"];
        const seat = part.look.gag && thing.dropped ? thing.dropped : thing.seat;
        const crown = crownAt(s.avatar, seat);
        const away = s.gone && !over;
        const layer = (name: string, z: number, children: ReactNode, extra?: { part?: boolean; className?: string }) => (
          <div ref={(el) => void (layers.current[`${s.id}:${name}`] = el)} className="hum-layer" data-part={extra?.part ? "" : undefined} style={{ zIndex: z }}>
            <svg viewBox="-150 -260 300 280" className={extra?.className} aria-hidden>
              {children}
            </svg>
          </div>
        );
        const awake = !calm && !alone && !(waiting && hero);
        const own = { "--cast-delay": `${-((i * 1.37) % 4.6).toFixed(2)}s` } as CSSProperties;
        return (
          <Place key={s.id} spot={spot} calm={calm} z={s.id === star ? 26 : (spot.back ? 8 : 10) + (part.lit || night ? 10 : 0) - (THINGS[voices[s.id]?.voice ?? "fridge"].seat.x > 0 ? 1 : 0)} style={own} id={s.id}>
            <Fade to={night ? 0 : 1} seconds={0.3}>
              <div ref={(el) => void (places.current[s.id] = el)} className="hum-crew">
                {part.look.on && !over && (
                  <div className={cx("hum-layer", !calm && "hum-p-waves")} style={{ zIndex: 0 }}>
                    <svg viewBox="-150 -260 300 280" aria-hidden>
                      <Waves />
                    </svg>
                  </div>
                )}
                {thing.Back && layer("back", 0, thing.Back(part.look))}
                {!away && layer("figure", 2, <Figure index={s.avatar} seat={seat} arms={part.look.gag && thing.dropped ? "hips" : part.arms} mood={part.mood} left={part.left} lively={awake} soot={part.soot} hat={part.hat} />, { className: calm || !part.move ? undefined : `hum-${part.move}` })}
                {thing.Front && layer("front", 3, thing.Front(part.look))}
                {!away && thing.Part && layer("part", 4, thing.Part(part.look), { part: true })}
                {part.look.on && !calm && thing.Air && (
                  <div className="hum-layer" style={{ zIndex: 5 }}>
                    <svg viewBox="-150 -260 300 280" aria-hidden>
                      {thing.Air()}
                    </svg>
                  </div>
                )}
                {part.soot && !over && (
                  <div className="hum-layer" style={{ zIndex: 6 }}>
                    <svg viewBox="-150 -260 300 280" aria-hidden>
                      <Wisps x={crown.x} y={crown.y - 8} />
                    </svg>
                  </div>
                )}
              </div>
            </Fade>
            {smokes(s.id) && (
              <div className="hum-layer" style={{ zIndex: 8 }}>
                <svg viewBox="-150 -260 300 280" aria-hidden>
                  <Smoke x={thing.seat.x * 0.6} calm={calm} />
                </svg>
              </div>
            )}
            {night && !away && (
              <div className="hum-layer" style={{ zIndex: 7 }}>
                <svg viewBox="-150 -260 300 280" aria-hidden>
                  <Appear after={0.25}>
                    <Eyes index={s.avatar} seat={seat} shut={!view.holding.includes(s.id)} wide={!!alone} />
                  </Appear>
                </svg>
              </div>
            )}
          </Place>
        );
      })}

      {/* On paper: the number they let go at, and what they are in the first try. Beside it, what that was worth. */}
      <div className="hum-p-papers" data-gone={leaving ? "" : undefined}>
        {papers.map(({ id, what, x, y }) =>
          what === null ? null : (
            <Pinned key={id} x={x} y={y} calm={calm}>
              <Fade to={star && star !== id ? 0 : 1} seconds={0.25} className="hum-p-tag">
                <div className="hum-drop">
                  <span className={cx("hum-paper hum-p-slip", phase === "result" && past("line") && shown(id) && "hum-hop")} style={{ fontSize: `${size / 16}rem` }}>
                    {what}
                  </span>
                </div>
              </Fade>
            </Pinned>
          ),
        )}
        {papers.map(({ id, worth, big, plus, over: up }) =>
          worth === null ? null : (
            <Pinned key={id} x={plus} y={up + big * 0.3} calm={calm} className="hum-p-worth">
              <div>
                <Gain key={worth} n={worth} size={big / 16} />
              </div>
            </Pinned>
          ),
        )}
        {labels.map(({ id, name, score, size, x, y, under }) => (
          <Pinned key={id} className="hum-p-label" x={x} y={y} calm={calm}>
            <Fade to={star && star !== id ? 0 : 1} seconds={0.25}>
              <span className="hum-p-name" data-me={id === me.id ? "" : undefined} data-ask={calling && others.includes(id) ? "" : undefined} data-mine={guess === id && aside ? "" : undefined} style={{ fontSize: `${size / 16}rem`, maxWidth: `${(spots[id].room + 4) / 16}rem`, opacity: night && !view.holding.includes(id) ? 0.4 : 1 }}>
                <span>{name}</span>
                {score && !under && <b>{score}</b>}
              </span>
              {under && <b className="hum-p-under-name">{score}</b>}
            </Fade>
          </Pinned>
        ))}
        {soloist && spots[soloist] && !over && <Card spot={spots[soloist]} who={table.who(soloist).avatar} seat={THINGS[voices[soloist].voice].seat} near={star === soloist} value={earned} up={cardUp} end={past("pop:0") && !!soloRow?.bang ? "falls" : past("solo") ? "jumps" : null} calm={calm} />}
      </div>

      {calling &&
        others.map((id) => {
          const spot = spots[id];
          const top = spot.y - Math.min(HIGHEST, 224 * spot.k);
          const wide = Math.min(180, plan.spots[1].at - plan.spots[0].at);
          return <button key={id} type="button" className="hum-p-tap" data-testid={`pick-${id}`} aria-label={`${nameOf(id)} blows a fuse`} disabled={soon} onClick={() => void call(id)} style={{ width: `${wide / 16}rem`, height: `${(plan.pit - top) / 16}rem`, transform: at(spot.at - wide / 2, top) }} />;
        })}

      {/* The pit: words, and the button while there is something to hold. */}
      <div className="hum-p-pit hum-p-slides" style={{ transform: at(0, plan.pit), height: `${pitHigh / 16}rem` }}>
        <Glow table={table} on={lit} second={() => (phase === "climb" ? from + playhead() : 0)} calm={calm} />
        {asks && (
          <div ref={noLoupe} className="hum-p-hold">
            <Pad testid="hold" onDown={down} onUp={release} label="Hold to hum" className="hum-p-pad">
              <span className="hum-p-seat" style={{ transform: `scale(${plan.dome})` }}>
                <Dome down={holding} dim={false} />
              </span>
            </Pad>
          </div>
        )}
        <PitEdge />
        <Says key={asks ? "asks" : "tells"} words={words} high={pitHigh - (asks ? DOME_HIGH * plan.dome : 6)} on={lit} calm={calm} />
      </div>
      {cut && <Cut calm={calm} />}
    </>
  );
}

/** Nobody has to reach higher than this. */
const HIGHEST = 230;

function Place({ spot, calm, z, style, id, children }: { spot: Spot; calm: boolean; z: number; style: CSSProperties; id: PlayerId; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useGlide(box, spot, calm);
  return (
    <div ref={box} className="hum-place" data-testid={`place-${id}`} style={{ ...style, transform: at(spot.x, spot.y), fontSize: `${spot.k}rem`, zIndex: z }}>
      {children}
    </div>
  );
}

/** A name, a number or points. They go wherever their owner goes. */
function Pinned({ x, y, k = 1, className, calm, children }: { x: number; y: number; /** How large it is, for the way from one place to the next. */ k?: number; className?: string; calm: boolean; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useGlide(box, { x, y, k }, calm);
  return (
    <div ref={box} className={cx("hum-tag", className)} style={{ transform: at(x, y) }}>
      {children}
    </div>
  );
}

function Title({ text, box, waits, calm }: { text: string; box: { y: number; h: number }; /** Until the counter has come down past it. */ waits: boolean; calm: boolean }) {
  const whole = text.replaceAll("-", "-\u2060");
  return (
    <div className="hum-p-title" style={{ transform: at(0, box.y), height: `${box.h / 16}rem` }}>
      <h1 className={calm ? "animate-fade" : "animate-rise"} style={{ fontSize: `${titleSize(ems(text), box.h) / 16}rem`, animationDelay: waits && !calm ? "0.4s" : undefined }}>
        {whole}
      </h1>
    </div>
  );
}

function Says({ words: { ask, more }, high, on, calm }: { words: Words; high: number; on: boolean; calm: boolean }) {
  if (!ask) return null;
  const size = pitSizes(ems(ask), more ? ems(more) : null, high);
  return (
    <div className="hum-p-says" data-on={on ? "" : undefined} style={{ height: `${(high - 12) / 16}rem` }} role="status">
      <p key={ask} className={calm ? "animate-fade" : "animate-rise"} style={{ fontSize: `${size.ask / 16}rem` }}>
        {ask}
      </p>
      {more && (
        <p key={more} className="hum-p-more" style={{ fontSize: `${size.more / 16}rem` }}>
          {more}
        </p>
      )}
    </div>
  );
}

/** What the last one humming has earned so far, on the same card as on the TV. */
function Card({ spot, who, seat, near, value, up, end, calm }: { spot: PocketSpot; who: number; seat: Thing["seat"]; near: boolean; value: number; up: boolean; end: "falls" | "jumps" | null; calm: boolean }) {
  const [had, setHad] = useState(false);
  if (up && !had) setHad(true);
  if (!up && !(end && had)) return null;
  const { x, y, size } = cardAt(spot, faceAt(who, seat), crownAt(who, seat).y, value, near);
  return (
    <Pinned x={x} y={y} k={size} calm={calm} className="hum-p-card">
      <div style={{ transform: "translate(-50%, -50%)", width: "max-content" }}>
        {end === "falls" && !calm ? (
          <div className="relative" style={{ fontSize: `${size / 16}rem` }}>
            <span className="hum-card hum-half" data-side="l">+{value}</span>
            <span className="hum-card hum-half" data-side="r">+{value}</span>
          </div>
        ) : (
          <span key={end ? "end" : value} className={cx("hum-card", end ? (calm ? "hum-gone" : "hum-leap") : !calm && "hum-flip")} style={{ fontSize: `${size / 16}rem` }}>
            +{value}
          </span>
        )}
      </div>
    </Pinned>
  );
}

/** The power is out on this phone. The others don't know yet. */
function Cut({ calm }: { calm: boolean }) {
  const [after, setAfter] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setAfter(true), 900);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className="hum-p-cut" role="status">
      <div className={calm ? undefined : "hum-p-flash"}>
        <BlownFuse />
        <h1>You blew a fuse.</h1>
        <p>{after ? "Act natural." : ""}</p>
      </div>
    </div>
  );
}
