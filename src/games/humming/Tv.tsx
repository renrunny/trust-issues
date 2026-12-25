"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Mood } from "@/components/cast/Character";
import type { PlayerId, TableView, TvProps } from "@/hub/contract";
import { cx } from "@/hub/kit";
import { easeBack, ems, fx, Gain, Line, ramp, Rounds, Scene, useBeats, useFrames, useMusic, usePlayhead, type Voice } from "@/party";
import { Counter, type CounterHandle } from "./counter";
import { ALONE_POINTS, aloneSeconds, BEST_BONUS, cardSeconds, coastSeconds, coastTime, CURVE, GUESS_POINTS, LIGHTS_OUT, showTimes, stoppedAt } from "./engine";
import { crownAt, Eyes, faceAt, Figure, Wreath, type Arms, type Seat } from "./figure";
import { Hums, popFor } from "./hums";
import "./humming.css";
import { LID_LANDS, LidFlight } from "./lid";
import type { View } from "./rules";
import { CURTAIN, FADE, put, useScene, useSecond, useTwoRows } from "./scene";
import * as sound from "./sounds";
import { beside, EDGE, finale, ONE_ROW, RISER_EDGE, seating, type Spot } from "./stage";
import { Lid, poseOf, THINGS, type Look, type Thing } from "./things";
import { underCounter, verdict, VOICE_NAMES } from "./words";
import { Appear, Drape, Fade, Gloom, Lamps, Rail, Smoke, useNight, Wisps, type Light } from "./world";

/* ------------------------------------------------------------------ */
/* The show, moment by moment                                          */
/* ------------------------------------------------------------------ */

/** After each pop: when the smoke is thickest, and when it has gone. */
const SOOT = 0.26;
const CLEAR = 1.3;
/** After the last one: when their light is warm again, and when the first thing falls to pieces. Then nothing moves until everybody laughs. */
const WARM = 1;
const GAG = 1.1;
/** The counter needs this long to jerk back onto the answer. */
const JERK = 0.32;

/** How somebody stands at the end of a big table: without their thing. */
const CHOIR: Pick<Thing, "seat"> = { seat: { x: 0, y: 0, f: 1, legs: "stand" } };

/** Where the kettle's lid comes to rest. */
function lidOn(avatar: number): { x: number; y: number } {
  const { seat } = THINGS.kettle;
  const { x, y } = crownAt(avatar, seat);
  return { x, y: y + 6 * seat.f };
}

type Moment = readonly [name: string, at: number];

/** What happens in this phase, and when. Sounds, faces and points hang on these. */
function momentsOf(view: View, table: TableView): Moment[] {
  const { phase, result, climb } = view;
  if (phase === "ready" && view.go && table.clock) {
    const end = table.clock.total / 1000;
    return [["tap:0", end - 1.6], ["tap:1", end - 1.1], ["tap:2", end - 0.6]];
  }
  if (phase === "coast" && climb) return [["stop", coastSeconds(view.from, climb.bangAt)]];
  if (phase !== "result" || !result) return [];
  const show = showTimes(result, !!result.note);
  const { rows } = result;
  const list: Moment[] = [["land", show.truth + JERK], ["line", show.line], ...rows.map((_, i): Moment => [`row:${i}`, show.rows[i]])];
  show.pops.forEach((at, i) => list.push([`pop:${i}`, at], [`soot:${i}`, at + SOOT], [`clear:${i}`, at + CLEAR]));
  const last = show.pops.at(-1);
  if (last !== undefined) list.push(["warm", last + WARM], ["gag", last + GAG], ["lid", last + GAG + LID_LANDS], ["laugh", show.laugh]);
  if (rows.some((r) => r.solo)) list.push(["solo", show.solo]);
  if (rows.some((r) => r.best)) list.push(["best", show.best]);
  if (rows.some((r) => r.right)) list.push(["guess", show.guess]);
  if (result.note) list.push(["note", show.note]);
  return list.sort((a, b) => a[1] - b[1]);
}

/** The state of somebody's place on the stage. */
interface Part {
  lamp: Light;
  /** Above the gloom. Everybody else is in it. */
  lit: boolean;
  look: Look;
  mood: Mood;
  arms: Arms;
  /** Turned to the left. */
  left: boolean;
  soot: boolean;
  hat: ReactNode;
  move?: "breathe" | "nod" | "bounce";
}

/* ------------------------------------------------------------------ */
/* The TV                                                              */
/* ------------------------------------------------------------------ */

/** The hub shows the box for this long when a game opens. */
const BOX_SECONDS = 2.2;

export function Tv(props: TvProps<View>) {
  const { view, table, scene, changing } = useScene(props.view, props.table);
  const { calm } = table;
  const { question, times, phase } = view;
  const playhead = usePlayhead(props.table);
  // A TV that comes back in the middle of a game finds the curtain open.
  const [open, setOpen] = useState(() => props.view.phase !== "check");
  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => {
      setOpen(true);
      sound.curtainSound();
    }, (calm || playhead() > 4 ? 0.1 : BOX_SECONDS) * 1000);
    return () => clearTimeout(timer);
  }, [open, calm, playhead]);
  useEffect(() => {
    if (changing) sound.curtainSound();
  }, [changing]);
  const shut = changing || !open;
  // The first counter comes down through the place where the question goes.
  const waits = phase === "ready" && view.n === 1 && !view.again && !calm;
  const head = phase === "check" ? "Everyone's phone has a voice. Try yours." : phase === "over" ? null : question?.text;
  return (
    <Scene>
      <Hall key={scene} view={view} table={table} leaving={shut} />
      {(["l", "r"] as const).map((side) => (
        <Drape key={side} side={side} open={!shut} seconds={calm ? FADE : CURTAIN} fade={calm} />
      ))}
      <Rail />
      {phase !== "check" && phase !== "over" && (
        <div className="hum-rounds">
          <Rounds label="Question" n={view.n} of={view.of} note={times === 3 ? "Triple" : times === 2 ? "Double" : undefined} />
        </div>
      )}
      {head && (
        <div className="hum-head">
          <h2 key={head} className={calm ? "hum-question animate-fade" : "hum-question animate-pop"} style={{ fontSize: `${Math.min(2.7, 72 / ems(head)).toFixed(2)}rem`, animationDelay: waits ? "0.3s" : undefined }}>
            {unbroken(head)}
          </h2>
        </div>
      )}
    </Scene>
  );
}

/** One question, from the first thumb to the last point. Or the sound check with question 1, or the end. */
function Hall({ view, table, leaving }: { view: View; table: TableView; leaving: boolean }) {
  const { phase, n, voices, holding, on, off, alone, climb, from, result, scores, times } = view;
  const { calm } = table;
  const over = phase === "over";
  // Whoever has left leaves a gap in the choir. At the end they still count, if they had any points.
  const seats = over ? table.seats.filter((s) => !s.gone || scores[s.id]) : table.seats;
  const away = (s: { gone: boolean }) => s.gone && !over;
  const moving = phase === "climb" || phase === "coast";
  const playhead = usePlayhead(table);
  const night = useNight({ view, table });
  const two = useTwoRows(table);

  /* ---- where everybody sits ---- */
  const ids = seats.map((s) => s.id).join(" ");
  const standing = over ? seats.map((s) => scores[s.id] ?? 0).join(" ") : "";
  const { spots, winners } = useMemo(() => {
    const all = ids.split(" ");
    if (standing) {
      const points = standing.split(" ").map(Number);
      return finale(all, Object.fromEntries(all.map((id, i) => [id, points[i]])));
    }
    const places = seating(all.length, two);
    return { spots: Object.fromEntries(all.map((id, i) => [id, places[i]])) as Record<PlayerId, Spot>, winners: [] as PlayerId[] };
  }, [ids, standing, two]);
  const crowd = two || seats.length > ONE_ROW;

  /* ---- what has happened ---- */
  const rows = useMemo(() => result?.rows ?? [], [result]);
  const rowOf = (id: PlayerId) => rows.find((r) => r.id === id);
  /** From left to right: that is how they go. */
  const blown = rows
    .filter((r) => r.bang)
    .map((r) => r.id)
    .sort((a, b) => (spots[a]?.x ?? 0) - (spots[b]?.x ?? 0));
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
        if (!calm) for (const id of holding) places.current[id]?.animate?.([{ transform: "none" }, { transform: `scale(${1.03 + Number(of) * 0.012}, ${0.965 - Number(of) * 0.012})` }, { transform: "none" }], { duration: 300, easing: "ease-out" });
      } else if (what === "stop" || what === "land") {
        fx.thud(0, 0.55);
        if (!calm) counter.current?.shake();
      } else if (what === "pop") {
        sound.tvPop(Number(of));
        popFor(view, [blown[Number(of)]]);
      } else if (what === "gag") sound.gag(voices[blown[0]]?.voice);
      else if (what === "row" && rows[Number(of)].n !== null) sound.step(Number(of));
      else if (what === "solo") sound.trill();
      else if (what === "best") {
        if (rows.some((r) => r.best && r.n === result?.truth)) sound.triangle();
        else fx.ding();
      } else if (what === "guess") sound.called();
    },
    `${n}:${phase}:${view.go}`,
  );
  const past = (name: string) => moments.findIndex((m) => m[0] === name) + 1 <= been && moments.some((m) => m[0] === name);
  const smokes = (id: PlayerId) => blown.some((b, i) => b === id && past(`pop:${i}`) && !past(`clear:${i}`));
  const shown = (id: PlayerId) => {
    const i = rows.findIndex((r) => r.id === id);
    return i >= 0 && past(`row:${i}`);
  };

  // The lines before the climb change with the clock: whose thumb is missing, and the rule until second 4.
  const t = useSecond(view, table, phase === "ready" || (phase === "climb" && n === 1));
  const says =
    phase === "result" && result
      ? past("note")
        ? result.note
        : past("line")
          ? verdict(result, n, (id) => table.who(id).name)
          : null
      : underCounter(view, seats.filter((s) => s.waiting && s.connected).map((s) => s.name), t);

  /* ---- who has just let go, and who has just been heard ---- */
  const fresh = useFresh(phase === "check" ? view.checked : moving ? Object.keys(off) : [], (first) => {
    if (first) return;
    if (phase === "check") sound.lampOn();
    else if (moving) sound.lampOff();
  });
  useFresh(phase === "ready" ? holding : [], (first) => !first && sound.lampOn());

  /* ---- the last one's card ---- */
  const soloRow = rows.find((r) => r.alone > 0);
  const soloist = alone?.id ?? soloRow?.id ?? null;
  const seconds = useSeconds(table, () => (alone && climb ? cardSeconds(alone, from + playhead(), climb.bangAt) : (soloRow?.alone ?? 0)));
  const earned = seconds * ALONE_POINTS * times;
  const cardUp = earned > 0 && soloist !== null && !over && !past("pop:0") && !past("solo");

  /* ---- everybody's part ---- */
  /** Whoever hummed alone and got away with it. */
  const hero = phase === "coast" ? (alone?.until && aloneSeconds(alone.since, alone.until) ? alone.id : null) : (rows.find((r) => r.solo)?.id ?? null);
  /** How far was it? Nobody makes a face before that is known. After a solo the room holds its breath for a second longer, with one lamp on. */
  const waiting = phase === "coast" || (phase === "result" && !blown.length && !past(hero ? "row:0" : "land"));
  const cheering = past("solo");
  const focus = over ? null : alone ? [alone.id] : phase === "climb" ? holding : phase === "result" ? (hero ? [hero] : blown) : null;
  const focusX = focus?.length ? focus.reduce((sum, id) => sum + (spots[id]?.x ?? 608), 0) / focus.length : null;
  const partOf = (id: PlayerId): Part => {
    const x = spots[id].x;
    const row = rowOf(id);
    const nth = blown.indexOf(id);
    const lost = nth >= 0 && (over || past(`soot:${nth}`));
    const look: Look = { on: false, broken: lost, gag: false, free: false };
    const at: Seat["legs"] = THINGS[voices[id]?.voice ?? "fridge"].seat.legs;
    const part: Part = { lamp: "off", lit: false, look, mood: "asleep", arms: THINGS[voices[id]?.voice ?? "fridge"].arms, left: false, soot: lost, hat: null, move: at === "hidden" ? undefined : "breathe" };
    const bright = { lamp: "on", lit: true } as const;
    const turned = focusX !== null && focusX < x - 1;
    if (phase === "check") {
      if (!view.checked.includes(id) && !view.go) return { ...part, mood: "idle" };
      return { ...part, ...bright, look: { ...look, on: true }, mood: "happy" };
    }
    if (phase === "ready") {
      if (!holding.includes(id)) return { ...part, move: "nod" };
      return { ...part, ...bright, look: { ...look, on: true }, mood: view.go ? "think" : "idle" };
    }
    if (phase === "climb") {
      if (holding.includes(id)) return { ...part, ...bright, look: { ...look, on: true }, mood: alone ? "shock" : "think", move: undefined };
      if (!on.includes(id)) return { ...part, move: "nod" };
      return { ...part, mood: fresh.includes(id) ? "happy" : "sly", left: turned, move: alone ? undefined : part.move };
    }
    const played = moving ? on.includes(id) : !!row && row.n !== null;
    if (waiting) {
      if (id === hero) return { ...part, ...bright, mood: "shock", move: undefined };
      return played ? { ...part, mood: "think", left: x > 640 } : { ...part, move: "nod" };
    }
    if (over) {
      if (winners.includes(id)) return { ...part, ...bright, look: { on: true, broken: false, gag: false, free: true }, soot: false, mood: "win", arms: "up", hat: <Wreath />, move: "bounce" };
      if (!winners.length) return { ...part, move: "nod" };
      return { ...part, look: { ...look, broken: lost && !spots[id].bare, free: true }, mood: lost ? "deadpan" : "happy", arms: "clap", left: x > 608 };
    }
    // The result.
    const popped = past("pop:0");
    if (nth >= 0) {
      // Up at the number, and only then does it dawn on them. Two or more were still thinking when it stopped.
      if (!past(`pop:${nth}`)) return { ...part, ...bright, look: { ...look, on: true }, mood: !popped && (blown.length > 1 || past("land")) ? "think" : "shock", move: undefined };
      const mine = nth === 0 && past("gag");
      const lid = nth === 0 && voices[id].voice === "kettle";
      const back = <Lid y={6} />;
      return { ...part, lamp: past("warm") ? "on" : "blown", lit: true, look: { on: false, broken: lost || lid, gag: mine, free: false }, mood: lost ? "deadpan" : "shock", hat: !lid || !past(calm ? "gag" : "lid") ? null : calm ? <Appear>{back}</Appear> : back };
    }
    const jumps = popped && !past("laugh");
    const best = !!row?.best && past("best");
    const cheers = best || (cheering && id === hero);
    const called = !!row?.right && past("guess");
    // For whoever dared. Until there is something to read.
    const claps = cheering && played && !past("note");
    const waits = blown.length > 0 && !popped;
    return {
      ...part,
      ...(played && (past("laugh") || !blown.length) ? bright : null),
      look: { ...look, free: cheers || called || claps },
      mood: cheers ? "win" : called ? "point" : jumps ? "shock" : !played ? "asleep" : waits ? "sly" : "happy",
      arms: cheers ? "up" : called ? "point" : claps ? "clap" : part.arms,
      left: turned && !cheers,
      hat: best ? <Wreath bow={row!.n === result!.truth} /> : null,
      move: cheers ? "bounce" : played ? part.move : "nod",
    };
  };
  const parts = Object.fromEntries(seats.map((s) => [s.id, away(s) ? { ...partOf(s.id), lamp: "off", lit: false } : partOf(s.id)])) as Record<PlayerId, Part>;

  /** How dark it is around the lamps. */
  const gloom = phase === "check" ? 0.3 : phase === "climb" ? (alone ? 0.7 : 0.56) : waiting ? (hero ? 0.56 : 0.2) : phase === "result" ? (blown.length && !past("laugh") ? 0.56 : 0.4) : over ? 0.18 : 0.56;
  const shut = night || (view.dark && phase === "coast");
  const wasShut = useRef(shut);
  useEffect(() => {
    if (shut === wasShut.current) return;
    wasShut.current = shut;
    // Not when the screen has only just been opened.
    if (!shut || from + playhead() < LIGHTS_OUT + 0.6) sound.shutterSound(!shut);
  }, [shut, from, playhead]);

  const stowed = phase === "check";
  const wasStowed = useRef(stowed);
  useEffect(() => {
    if (wasStowed.current && !stowed) sound.ropeSound();
    wasStowed.current = stowed;
  }, [stowed]);

  /* ---- movement ---- */
  const layers = useRef<Record<string, HTMLDivElement | null>>({});
  const numbers = useRef({ value: null as number | null, at: 0, back: 0 });
  const ticked = useRef(-1);
  const pops = phase === "result" && result ? showTimes(result, !!result.note).pops : [];
  const gagAt = pops.length ? pops[pops.length - 1] + GAG : null;
  const crowns = useMemo(() => {
    const faces = seats.map((s) => s.avatar);
    return ids.split(" ").map((id, i) => {
      const { seat } = THINGS[voices[id]?.voice ?? "fridge"];
      const face = faceAt(faces[i], seat);
      return { crown: crownAt(faces[i], seat), neck: { x: face.x, y: Math.min(face.y + 44 * face.s, seat.y - 62 * seat.f) } };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seats is a new list with every message, but the people in it stay
  }, [ids, voices]);

  const draw = useCallback(
    (p: number) => {
      const now = performance.now() / 1000;
      const mem = numbers.current;
      const dt = Math.max(0.004, now - mem.at);
      mem.at = now;

      /* The counter */
      let value = 0;
      if (phase === "climb" && climb) value = climb.scale * (from + p) ** CURVE;
      else if (phase === "coast" && climb) value = Math.min(climb.scale * coastTime(from, climb.bangAt, p) ** CURVE, stoppedAt(climb.scale, climb.bangAt, climb.bangAt));
      else if (phase === "result" && result) {
        const start = showTimes(result, false).truth;
        // It had rolled on. Now it jerks back.
        if (mem.value !== null && p < start) mem.back = mem.value;
        const k = calm ? 1 : easeBack(ramp(p, start, start + JERK));
        value = mem.back && p < start + JERK ? Math.max(0, mem.back + (result.truth - mem.back) * k) : result.truth;
      } else if (over) value = Math.max(0, ...Object.values(scores));
      counter.current?.show(value, phase === "climb" && climb ? climb.scale * CURVE * (from + p) ** (CURVE - 1) : mem.value === null ? 0 : Math.abs(value - mem.value) / dt);
      mem.value = value;

      /* The clatter goes by seconds and by nothing else. */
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
        const shake = phase === "climb" ? 0.22 + 0.78 * Math.min(1, (from + p) / 20) : phase === "check" ? (fresh.includes(s.id) ? 1 : 0.1) : over ? 0.3 : phase === "result" ? 1 : 0.2;
        const pose = poseOf(voice, now + i * 1.7, look, shake, crowns[i].crown, crowns[i].neck, calm, look.gag && gagAt !== null ? p - gagAt : null, spots[s.id].x < 608);
        const el = layers.current;
        put(el[`${s.id}:back`], "transform", pose.back);
        put(el[`${s.id}:figure`], "transform", pose.figure);
        put(el[`${s.id}:front`], "transform", pose.front);
        put(el[`${s.id}:part`], "transform", pose.part);
        put(el[`${s.id}:part`], "z-index", pose.partBehind ? "1" : "4");
      });
    },
    [phase, climb, from, result, over, scores, calm, alone, night, seats, parts, voices, crowns, gagAt, spots, fresh, table.paused],
  );
  useFrames(table, draw);

  /* ---- the end ---- */
  const winner = winners.length === 1 ? voices[winners[0]] : null;
  const voice = winner?.voice;
  const tune = winner?.key;
  useEffect(() => {
    if (!voice || !tune) return;
    let stop = () => {};
    const timer = setTimeout(() => (stop = sound.encore(voice, tune)), 2400);
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [voice, tune]);
  const [bow, setBow] = useState(false);
  useEffect(() => {
    if (!over) return;
    const timer = setTimeout(() => setBow(true), 7000);
    return () => clearTimeout(timer);
  }, [over]);
  // Nobody has to listen to anybody once the points are up.
  useMusic(table, (phase === "result" && past("row:0")) || bow ? "oompah" : null, "easy");

  return (
    <>
      <Hums view={view} table={table} blown={phase === "result" ? blown.filter((_, i) => !past(`pop:${i}`)) : []} />
      <Gloom level={gloom} />
      <Lamps spots={seats.map((s) => ({ ...spots[s.id], id: s.id }))} look={(id) => (night ? "off" : parts[id].lamp)} calm={calm} />
      {/* In calm mode it doesn't travel, it appears. */}
      <Fade to={calm && stowed ? 0 : night ? 0.3 : 1} className="hum-loft">
        <Counter ref={counter} unit={over ? "points" : (view.question?.unit ?? "")} stowed={stowed && !calm} shut={shut} high={over} />
      </Fade>
      {gagAt !== null && !calm && voices[blown[0]].voice === "kettle" && past("pop:0") && !past("lid") && <LidFlight table={table} spot={spots[blown[0]]} to={lidOn(table.who(blown[0]).avatar)} pop={pops[0]} gag={gagAt} />}

      {seats.map((s, i) => {
        const spot = spots[s.id];
        const part = parts[s.id];
        const thing: Partial<Thing> & Pick<Thing, "seat"> = spot.bare ? CHOIR : THINGS[voices[s.id]?.voice ?? "fridge"];
        const seat = part.look.gag && thing.dropped ? thing.dropped : thing.seat;
        const crown = crownAt(s.avatar, seat);
        const layer = (name: string, z: number, children: ReactNode, extra?: { part?: boolean; className?: string }) => (
          <div ref={(el) => void (layers.current[`${s.id}:${name}`] = el)} className="hum-layer" data-part={extra?.part ? "" : undefined} style={{ zIndex: z }}>
            <svg viewBox="-150 -260 300 280" className={extra?.className} aria-hidden>
              {children}
            </svg>
          </div>
        );
        // Nobody blinks while somebody is alone, nor until it is known what came of it.
        const awake = !calm && !alone && !(waiting && hero);
        // Afterwards everybody starts at the same moment. Without a delay of their own they would all blink as one.
        const own = { "--cast-delay": `${-((i * 1.37) % 4.6).toFixed(2)}s` } as CSSProperties;
        return (
          <div key={s.id} className="hum-place" style={{ ...own, transform: `translate(${spot.x / 16}rem, ${spot.y / 16}rem)`, fontSize: `${spot.k}rem`, zIndex: part.look.gag ? 26 : (spot.back ? 8 : 10) + (part.lit || night ? 10 : 0) }} data-testid={`place-${s.id}`}>
            <Fade to={night ? 0 : 1} seconds={0.3}>
              <div ref={(el) => void (places.current[s.id] = el)} className="hum-crew">
                {thing.Back && layer("back", 0, thing.Back(part.look))}
                {!away(s) && layer("figure", 2, <Figure index={s.avatar} seat={seat} arms={part.look.gag && thing.dropped ? "hips" : part.arms} mood={part.mood} left={part.left} lively={awake} soot={part.soot} hat={part.hat} />, { className: calm || !part.move ? undefined : `hum-${part.move}` })}
                {thing.Front && layer("front", 3, thing.Front(part.look))}
                {/* The bow, the bee and the scarf go where their owner goes. */}
                {!away(s) && thing.Part && layer("part", 4, thing.Part(part.look), { part: true })}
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
            {night && !away(s) && (
              <div className="hum-layer" style={{ zIndex: 7 }}>
                <svg viewBox="-150 -260 300 280" aria-hidden>
                  <Appear after={0.25}>
                    <Eyes index={s.avatar} seat={seat} shut={!holding.includes(s.id)} wide={!!alone} />
                  </Appear>
                </svg>
              </div>
            )}
          </div>
        );
      })}

      {/* Everything on paper hangs from the edge of the stage. */}
      <div className="absolute inset-0" style={{ opacity: leaving ? 0 : 1, transition: "opacity 0.2s", zIndex: 45 }}>
        {seats.map((s) => {
          const spot = spots[s.id];
          const row = rowOf(s.id);
          const size = seats.length <= 4 ? 1.9 : seats.length <= 8 ? 1.65 : 1.45;
          const number = moving ? (off[s.id] ?? null) : phase === "result" && row && (!view.dark || shown(s.id)) ? row.n : null;
          if (over) {
            const points = scores[s.id] ?? 0;
            const type = winners.includes(s.id) ? 1.9 : 1.4;
            // Shoulder to shoulder there is room for a number. The hub's bar has the names, in the same order.
            const name = spot.bare || (!winners.length && seats.length > 6) ? null : shortName(s.name, seats.map((o) => o.name), spot.room / 16 / type - (spot.back ? 0.84 : 1.14 + ems(`${points}`)));
            return (
              <Tag key={s.id} spot={spot} size={type} tall={spot.back}>
                {name}
                <b>{points}</b>
              </Tag>
            );
          }
          if (phase === "check")
            return view.checked.includes(s.id) ? (
              <Tag key={s.id} spot={spot} size={crowd ? 1.4 : 1.5} wrap={crowd}>
                {crowd ? VOICE_NAMES[voices[s.id].voice].replace(/^the (old )?/, "") : VOICE_NAMES[voices[s.id].voice]}
              </Tag>
            ) : null;
          return number === null ? null : (
            <Tag key={s.id} spot={spot} size={size} hop={phase === "result" && shown(s.id)}>
              {number.toLocaleString("en-US")}
            </Tag>
          );
        })}
        {soloist && spots[soloist] && !over && (
          <Card spot={spots[soloist]} crowd={crowd} value={earned} up={cardUp} high={moving ? soloist in off && !view.dark : !!rowOf(soloist) && rowOf(soloist)!.n !== null && (!view.dark || shown(soloist))} end={past("pop:0") && !!soloRow?.bang ? "falls" : past("solo") ? "jumps" : null} calm={calm} />
        )}
      </div>

      {/* Points come out of people's heads. */}
      {phase === "result" &&
        rows.map((r) => {
          const spot = spots[r.id];
          if (!spot || (!shown(r.id) && !(r.right && past("guess")))) return null;
          const thing = THINGS[voices[r.id].voice];
          const crown = crownAt(table.who(r.id).avatar, thing.seat);
          const so = (shown(r.id) ? r.reach : 0) + (past("solo") ? r.solo : 0) + (r.best && past("best") ? BEST_BONUS * times : 0) + (r.right && past("guess") ? GUESS_POINTS * times : 0);
          // Soot says it better than a nought.
          if (r.n === null && so === 0) return null;
          const size = so ? (crowd ? 2.3 : 3) : 1.9;
          const { x, side } = beside(spot, crown, parts[r.id].arms === "up", size);
          // Never under the line of text, also when they have floated up a little.
          const style: CSSProperties = { zIndex: 47, transform: `translate(${x / 16}rem, ${Math.max(272 + size * 13.6, spot.y + (crown.y + 26) * spot.k) / 16}rem)` };
          return (
            <div key={r.id} className="absolute top-0 left-0" style={style}>
              <span className={cx("absolute top-0 left-0 -translate-y-1/2 whitespace-nowrap", side === "l" && "-translate-x-full")}>
                <Gain key={so} n={so} size={size} />
              </span>
            </div>
          );
        })}

      {says && !leaving && (
        <div className="hum-says">
          <Line key={says} size={1.8} className={calm ? "animate-fade" : "animate-rise"}>
            {says}
          </Line>
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Paper                                                               */
/* ------------------------------------------------------------------ */

const edgeOf = (spot: Spot): number => (spot.back ? RISER_EDGE : EDGE);

/** Hangs from the edge of the stage or of the riser, right under its owner. */
function Tag({ spot, size, wrap, tall, hop, children }: { spot: Spot; size: number; wrap?: boolean; /** In two lines. */ tall?: boolean; hop?: boolean; children: ReactNode }) {
  return (
    <div className="hum-tag" style={{ transform: `translate(${spot.x / 16}rem, ${edgeOf(spot) / 16}rem)` }}>
      <div style={{ transform: "translate(-50%, -50%)", width: "max-content", maxWidth: `${spot.room / 16}rem` }}>
        <div className="hum-drop">
          <span className={hop ? "hum-paper hum-hop" : "hum-paper"} data-wrap={wrap ? "" : undefined} data-tall={tall ? "" : undefined} style={{ fontSize: `${size}rem` }}>
            {children}
          </span>
        </div>
      </div>
    </div>
  );
}

/** What the last one humming has earned so far. It turns over once a second, without a sound. Once their number hangs there too it is small and stands on top of that, at their feet. */
function Card({ spot, crowd, value, up, high, end, calm }: { spot: Spot; crowd: boolean; value: number; up: boolean; high: boolean; end: "falls" | "jumps" | null; calm: boolean }) {
  const [had, setHad] = useState(false);
  if (up && !had) setHad(true);
  if (!up && !(end && had)) return null;
  const size = crowd ? 2.5 : 3.7;
  const less = crowd ? 1.7 : 2.4;
  const y = high ? edgeOf(spot) - 15 - less * 14.5 : edgeOf(spot) + 21 - size * 11;
  return (
    <div className="hum-tag" style={{ transform: `translate(${spot.x / 16}rem, ${y / 16}rem) scale(${high ? less / size : 1})`, transformOrigin: "0 0", transition: "transform 0.22s ease-out", zIndex: 46 }}>
      <div style={{ transform: "translate(-50%, -50%)", width: "max-content" }}>
        {end === "falls" && !calm ? (
          <div className="relative" style={{ fontSize: `${size}rem` }}>
            <span className="hum-card hum-half" data-side="l">+{value}</span>
            <span className="hum-card hum-half" data-side="r">+{value}</span>
          </div>
        ) : (
          <span key={end ? "end" : value} className={end ? (calm ? "hum-card hum-gone" : "hum-card hum-leap") : calm ? "hum-card" : "hum-card hum-flip"} style={{ fontSize: `${size}rem` }}>
            +{value}
          </span>
        )}
      </div>
    </div>
  );
}

/** Pac-Man in one piece: a word joiner after every hyphen, because in type this big a break there reads like a web page. */
const unbroken = (text: string): string => text.replaceAll("-", "-\u2060");

/** The whole name where there is room. Otherwise its longest word, unless that is somebody else's too: Theresa, not Aunt. */
function shortName(name: string, all: readonly string[], room: number): string {
  if (ems(name) <= room) return name;
  const longest = (n: string) => n.split(" ").reduce((best, word) => (word.length > best.length ? word : best), "");
  const word = longest(name);
  return all.some((o) => o !== name && longest(o) === word) ? name : word;
}

/* ------------------------------------------------------------------ */
/* Small hooks                                                         */
/* ------------------------------------------------------------------ */

/** Who has joined a list within the last second. `onNew` hears about it; `first` is true for a list that was there when the screen opened. */
function useFresh(list: readonly PlayerId[], onNew: (first: boolean) => void): PlayerId[] {
  const key = list.join(" ");
  const [fresh, setFresh] = useState<string>("");
  const seen = useRef<string[] | null>(null);
  const call = useRef(onNew);
  useEffect(() => {
    call.current = onNew;
  });
  useEffect(() => {
    const all = key ? key.split(" ") : [];
    const news = all.filter((id) => !seen.current?.includes(id));
    const first = seen.current === null;
    seen.current = all;
    if (!news.length) return;
    call.current(first);
    if (first) return;
    const timers = [setTimeout(() => setFresh(news.join(" ")), 0), setTimeout(() => setFresh((f) => (f === news.join(" ") ? "" : f)), 1000)];
    return () => timers.forEach(clearTimeout);
  }, [key]);
  return useMemo(() => (fresh ? fresh.split(" ") : []), [fresh]);
}

/** A whole number that follows the clock, and only draws again when it changes. */
function useSeconds(table: TableView, read: () => number): number {
  const [n, setN] = useState(0);
  const last = useRef(0);
  useFrames(table, () => {
    const now = read();
    if (now === last.current) return;
    last.current = now;
    setN(now);
  });
  return n;
}
