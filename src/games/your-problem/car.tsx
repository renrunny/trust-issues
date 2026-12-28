"use client";

/**
 * The dining car in front of one person: everything on it that moves, and one
 * function that puts all of it in its place for every picture. What is said
 * and what is tapped is in Pocket.tsx.
 */

import { useMemo } from "react";
import type { PlayerId, TableView } from "@/hub/contract";
import { useFrames } from "@/party";
import { easeOut, lerp, ramp } from "@/party/time";
import { Thing } from "./cargo";
import { falling, FINALE, land, poseOf, SHOW, swingAt, weightOf, type Layer, type Piece } from "./engine";
import { bodyOf, moveBody, Steward, strike } from "./person";
import { doingAt, leanAt, leanIn, sidesOf, sinceBump, waiterAt, type Act, type Turn } from "./play";
import { drawPoints, flightsOf, Points } from "./points";
import type { View } from "./rules";
import { at, fade, put, show, size, turn as spin, u, useGlide, useParts, type Glide, type Parts } from "./scene";
import { BOWL, closeUp, crash, fallOf, haul, jolt, MID, missAt, onStage, scaleOf, slideAt, topOf, WIDE, type Body, type Plan, type Put } from "./stage";
import { bumped, drawStack, Hanging, put3, ropeOf, Stack } from "./tower";
import { Bowl, Ceiling, Chain, Close, Counter, Dust, Far, glassOf, Hook, Lamp, LAND, Moon, Near, Prop, REPEAT, Sky, Sparks, Trolley, Waiter, Wall } from "./world";

/** What this phone let go of, and when: it plays that at once, and hears from the rules later. */
export interface Thumb {
  round: number;
  i: 0 | 1;
  x: number;
  /** Where it hung. */
  from: Put;
  /** By this phone's own clock, in milliseconds. */
  stamp: number;
}

const LAMPS = [68, 322] as const;
/** So fast does it all go by outside, in units a second. */
const PACE = { moon: 1.6, far: 9, near: 44, close: 540 } as const;
/** What hangs on the hook hangs so high above the tray. */
const ABOVE = 78;

interface CarProps {
  view: View;
  table: TableView;
  me: PlayerId;
  plan: Plan;
  /** Which of my two things hangs on the hook. */
  pick: 0 | 1 | null;
  thumb: Thumb | null;
  /** Hears for every picture where the thing on the hook is in it. */
  onHang: (at: Put | null) => void;
}

export function Car({ view, table, me, plan, pick, thumb, onHang }: CarProps) {
  const { calm } = table;
  const parts = useParts();
  const glide = useGlide(calm);
  const avatar = table.who(me).avatar;
  const body = useMemo(() => bodyOf(avatar), [avatar]);
  const { turn, layers, fresh, letGo, missed, act, coming } = useScene(view, me, pick, thumb, body, plan);
  const flights = useMemo(() => flightsOf(act), [act]);
  const waiters = turn.act ? (turn.act.mine.how === "drop" || turn.act.mine.how === "miss" ? null : turn.act.mine.piece) : view.mine ? lighter(view.mine.hand) : null;
  const along = Math.max(0, (view.show?.row ?? view.row).indexOf(me)) * WIDE;
  const here = `t${view.round}`;
  const there = `t${view.round + 1}`;

  useFrames(table, (t) => {
    glide.tick();
    const now = table.serverNow() / 1000;
    // On a phone that was reloaded it has long been lying there.
    const s = thumb && thumb.round === view.round ? (performance.now() - thumb.stamp) / 1000 : turn.drop || act ? 99 : -1;
    /** Seconds of the show. */
    const q = turn.phase === "show" ? t : -1;
    // In calm mode a fall is two pictures: it stands, and it lies there.
    const since = (from: number) => (calm ? (q >= from + 0.25 ? 9 : -1) : q - from);
    const dip = (from: number) => (calm ? Math.abs(ramp(q, from, from + 0.5) - 0.5) * 2 : 1);

    /* The tower, and the one that comes after it */
    const lean = calm && !act ? leanAt(turn, 9, s, 0) : leanAt(turn, t, s, calm ? 0 : now);
    const gone = act ? (calm ? (t < (SHOW.slide + SHOW.dock) / 2 ? 0 : 1) : slideAt(t)) : 0;
    const change = calm ? Math.abs(ramp(q, SHOW.slide, SHOW.dock) - 0.5) * 2 : 1;
    const doing = doingAt(turn, t, s);
    const bump = fresh ? sinceBump(turn, t, s) : 99;
    const k = fresh ? bumped(layers, bump, plan) : scaleOf(layers, plan);
    const tray = act && t > SHOW.slide ? lerp(k, scaleOf(act.next.layers, plan), ramp(t, SHOW.slide, SHOW.dock)) : k;
    const x = glide.to("x", doing.under?.x ?? MID + doing.side * (tray + doing.off), doing.under ? 14 : 6);
    const down = q >= FINALE.dock ? act?.lastFall : act?.fall;
    const heapGone = calm && act?.fall && q > SHOW.slide - 0.5;
    drawStack(parts, here, {
      plan,
      layers,
      lean,
      dx: calm ? 0 : gone * WIDE,
      opacity: gone >= 1 || heapGone ? 0 : (act?.fall ? dip(SHOW.tip) : 1) * (q > SHOW.slide ? change : 1),
      bump: fresh ? { s: bump, from: act && waiters ? null : (thumb?.from ?? null) } : undefined,
      fall: act?.fall ? { it: act.fall, s: since(SHOW.tip), t: calm ? null : q } : undefined,
    });
    if (act && coming) {
      drawStack(parts, there, {
        plan,
        layers: coming,
        lean: leanIn(act, t, calm ? 0 : now),
        dx: calm ? 0 : (gone - 1) * WIDE,
        opacity: gone <= 0 ? 0 : (act.lastFall ? dip(FINALE.fall) : 1) * change,
        fall: act.lastFall ? { it: act.lastFall, s: since(FINALE.fall), t: null } : undefined,
      });
    }

    /* The hook */
    const base = fresh ? layers.slice(0, -1) : layers;
    const on = topOf(poseOf(base, lean));
    const kb = scaleOf(base, plan);
    const hung = pick !== null && !turn.drop && !act && view.mine ? view.mine.hand[pick] : null;
    const held = turn.holding ? hung : null;
    // At the bell it stops, because the rules take a later tap for one at the bell.
    const second = turn.phase === "drop" ? Math.min(t, view.window) : view.window;
    const swung = letGo ?? swingAt(view.swing, second);
    const slope = turn.phase === "drop" && !calm ? -7 * Math.cos(2 * Math.PI * (second / view.swing.period + view.swing.phase)) : 0;
    const rest = topOf(poseOf(base, turn.tower.lean));
    const top = onStage(rest, kb, plan).y;
    const rope = hung ? (ropeOf(hung.id) * kb) / 100 : 0;
    const foot: Put = { x: MID + (on.x + swung) * kb, y: Math.max(top - ABOVE, plan.rail + 34 + rope), turn: slope, k: kb };
    const busy = turn.phase !== "drop" || turn.drop !== null;
    const lift = glide.to("lift", busy ? plan.rail + 12 : held ? foot.y - rope - 17 : plan.rail + 30, 14);
    const a = (slope * Math.PI) / 180;
    foot.y = lift + 17 + rope;
    // It stays where it let go. Empty, it takes its time to get back in step.
    const pin = { x: glide.to("hook", foot.x, held ? 1000 : busy ? 9 : 8 + 60 * Math.max(0, t)) + Math.sin(a) * rope, y: held ? foot.y - Math.cos(a) * rope : lift + 17 };
    // What nobody let go of in time is pulled up to the ceiling again.
    if (view.mine) [0, 1].forEach((i) => put3(parts.at(`hang:${i}`), foot, hung && pick === i ? (held ? 1 : 1 - ramp(t, 0.12, 0.3)) : 0));
    onHang(held ? foot : null);
    put(parts.at("hook"), "transform", at(pin.x, pin.y - 17, spin(held ? slope : slope * 1.6)));
    put(parts.at("chain"), "transform", at(pin.x, plan.rail + 6, size(1, Math.max(0.02, (pin.y - 17 - plan.rail - 6) / 100))));
    put(parts.at("trolley"), "transform", at(pin.x, plan.rail));
    // Its shadow on the tray: that is where it will land.
    const shade = onStage({ x: on.x + swung * Math.cos((on.turn * Math.PI) / 180), y: on.y - swung * Math.sin((on.turn * Math.PI) / 180), turn: on.turn }, kb, plan);
    put(parts.at("shade"), "transform", at(shade.x, shade.y, spin(shade.turn) + size(held ? 0.45 + 0.13 * weightOf(held) : 0.35, 1)));
    fade(parts.at("shade"), !busy && Math.abs(swung) <= 1 ? (held ? 0.55 : 0.25) : 0);

    /* What fell beside it */
    if (missed) {
      const from = thumb?.from ?? { x: MID + (on.x + missed.x) * kb, y: top - ABOVE, turn: 0, k: kb };
      const p = missAt(missed.piece.id, from, missed.x, falling(turn.tower.lean), act ? 9 : s, plan);
      const off = Math.max(0, q - SHOW.slide + 0.3);
      put3(parts.at("missed"), { ...p, y: p.y + (calm ? 0 : -120 * off + 1300 * off * off) }, calm && off > 0 ? 0 : p.y + 1300 * off * off > plan.h + 100 ? 0 : 1);
    }

    /* The waiter */
    const hand = waiterAt(turn, t);
    const out = glide.to("out", hand.out, 16);
    const load = waiters && hand.full ? (ropeOf(waiters.id) * kb) / 100 : 0;
    const palm = { x: MID + on.x * kb + out * 250, y: Math.max(plan.rail + 30, top - (load || 26) - hand.up * 40) };
    show(parts.at("waiter"), out < 0.98);
    put(parts.at("waiter"), "transform", at(palm.x, palm.y));
    put3(parts.at("served"), { x: palm.x, y: palm.y + load, turn: 0, k: kb }, hand.full && out < 0.98 ? 1 : 0);

    /* Whoever is behind it */
    const flip = glide.to("flip", strike(parts, "me", doing.pose, doing.side), 30);
    const tilt = glide.to("tilt", doing.tilt, 9);
    put(parts.at("me:hands"), "z-index", doing.pose === "hold" || doing.pose === "steady" ? "68" : "45");
    // Breathing, for those who can.
    const breath = calm ? 1 : 1 + 0.012 * Math.sin(now * 2.6);
    moveBody(parts, "me", at(x, plan.floor + 6, spin(tilt) + size((flip < 0 ? Math.min(-0.7, flip) : Math.max(0.7, flip)) * (1 + (1 - doing.flat) * 0.5), doing.flat * breath)));

    /* Dust, where something lands */
    const puffs: { x: number; y: number; s: number; big: number }[] = [];
    if (fresh && bump >= 0 && bump < 0.5) {
      const spot = onStage(poseOf(layers, lean).things[layers.length - 1], k, plan);
      puffs.push({ x: spot.x, y: spot.y, s: bump, big: 0.5 + 0.17 * weightOf(layers[layers.length - 1]) });
    }
    const sunk = q - (q >= FINALE.dock ? FINALE.fall : SHOW.tip);
    if (down) down.hits.forEach((h, i) => sunk >= h && sunk < h + 0.5 && puffs.push({ x: down.x, y: plan.floor - (i === down.last ? down.slots[i].up : i % 2 ? body.head * 0.8 : -2), s: sunk - h, big: 0.6 + 0.2 * weightOf(down.layers[i]) }));
    [0, 1].forEach((i) => {
      const p = calm ? undefined : puffs[puffs.length - 1 - i];
      fade(parts.at(`dust:${i}`), p ? 1 - ramp(p.s, 0.12, 0.45) : 0);
      if (p) put(parts.at(`dust:${i}`), "transform", at(p.x, p.y, size(p.big * lerp(0.6, 1.35, easeOut(p.s / 0.5)), p.big * lerp(0.7, 1.1, easeOut(p.s / 0.5)))));
    });

    /* Points: over the bowl, or over the head of whoever stands in front of that */
    const heap = down && doing.under ? down.high : 0;
    drawPoints(parts, { act, flights, t: q, sum: x > MID ? { x: Math.min(WIDE - 40, x + 16), y: plan.floor - Math.max(body.head, heap) - 22 } : { x: BOWL - 18, y: plan.floor - 58 }, plan, calm });

    /* The car itself */
    const heavy = fresh && bump > 0 && bump < 0.5 ? 1.3 * weightOf(layers[layers.length - 1]) * Math.exp(-11 * bump) * Math.cos(38 * bump) : 0;
    // Nobody but whoever it fell on is shown larger. The counter stays where it is, so it still goes through all phones.
    const near = down && !calm ? closeUp(sunk) : 1;
    const edge = down && down.side > 0 ? WIDE : 0;
    put(parts.at("car"), "transform", calm ? "none" : at(edge * (1 - near), plan.floor * (1 - near) + heavy + (down ? crash(down, sunk) : 0), size(near)));
    drawOutside(parts, glide, { t: q, now, along, plan, calm, finale: !!act?.last });
  });

  return (
    <>
      <div className="your-problem-car your-problem-moves" ref={parts.hold("car")}>
        <Sky plan={plan} />
        <div className="your-problem-land" ref={parts.hold("land")} style={{ transformOrigin: `${u(MID)} ${u(plan.floor - 90)}` }}>
          <Moon ref={parts.hold("moon")} />
          <Far ref={parts.hold("far")} />
          <Near ref={parts.hold("near")} />
          <Close ref={parts.hold("close")} h={plan.floor - plan.rail} />
        </div>
        <Sparks ref={parts.hold("sparks")} y={glassOf(plan).bottom} />
        <Wall plan={plan} />
        {LAMPS.map((_, i) => (
          <Lamp key={i} ref={parts.hold(`lamp:${i}`)} long={plan.floor - plan.rail} />
        ))}
        <Steward index={avatar} parts={parts} name="me" />
        <Counter plan={plan} />
        <Bowl x={BOWL} y={plan.floor + 3} n={view.scores[me] ?? 0} />
        <Stack key={here} parts={parts} name={here} layers={layers} fresh={fresh} />
        {coming && <Stack key={there} parts={parts} name={there} layers={coming} fresh={false} />}
        <Prop ref={parts.hold("shade")} z={66} className="your-problem-moves">
          <ellipse rx="26" ry="3.600" fill="#22143f" />
        </Prop>
        {missed && (
          <Prop ref={parts.hold("missed")} z={75} className="your-problem-moves">
            <Thing id={missed.piece.id} />
          </Prop>
        )}
        <Chain ref={parts.hold("chain")} />
        <Trolley ref={parts.hold("trolley")} />
        {view.mine?.hand.map((piece, i) => (
          <Prop key={`${view.round}:${i}`} ref={parts.hold(`hang:${i}`)} z={72} className="your-problem-moves">
            <Hanging piece={piece} />
          </Prop>
        ))}
        <Hook ref={parts.hold("hook")} />
        {waiters && (
          <Prop key={waiters.id} ref={parts.hold("served")} z={75} className="your-problem-moves">
            <Hanging piece={waiters} />
          </Prop>
        )}
        <Waiter ref={parts.hold("waiter")} />
        <Dust ref={parts.hold("dust:0")} />
        <Dust ref={parts.hold("dust:1")} />
        <Points parts={parts} flights={flights} />
      </div>
      <Ceiling plan={plan} />
    </>
  );
}

interface Outside {
  /** Seconds of the show, or less than 0. */
  t: number;
  now: number;
  /** How far down the bar this phone lies. */
  along: number;
  plan: Plan;
  calm: boolean;
  /** The last stop: the train brakes in the slide. */
  finale: boolean;
}
/** One country for the whole bar: it goes out on my left and comes in on somebody's right. */
function drawOutside(parts: Parts, glide: Glide, { t, now, along, plan, calm, finale }: Outside): void {
  const long = SHOW.dock - SHOW.slide;
  const braking = finale ? Math.max(0, t - SHOW.slide) : 0;
  const some = Math.min(braking, long);
  const traveled = calm ? 0 : now - braking + some - some ** 2 / (2 * long);
  const past = (pace: number) => -((traveled * pace + along) % REPEAT);
  put(parts.at("far"), "transform", at(past(PACE.far), plan.floor - LAND));
  put(parts.at("near"), "transform", at(past(PACE.near), plan.floor - LAND));
  put(parts.at("close"), "transform", at(past(PACE.close), plan.rail));
  put(parts.at("moon"), "transform", at(((((900 - along - traveled * PACE.moon) % REPEAT) + REPEAT) % REPEAT) - 70, plan.rail + 66));
  // The bend.
  const bend = calm ? 0 : -3.6 * Math.sin(Math.PI * ramp(t, SHOW.slide, SHOW.dock));
  put(parts.at("land"), "transform", spin(bend).trim());

  const scream = finale && !calm && t > SHOW.slide + 0.4 && t < SHOW.dock + 0.05;
  fade(parts.at("sparks"), scream ? 0.5 + 0.5 * Math.abs(Math.sin(t * 41)) : 0);
  if (scream) put(parts.at("sparks"), "transform", at((Math.floor(t * 17) * 37) % 50, 0));

  // All together, until the creaking starts.
  const swing = t >= 0 ? (t > SHOW.slide ? haul(t) * 1.5 + jolt(t - SHOW.dock) * 1.5 : 0) : 5 * Math.sin(now * 2.3 - 0.7);
  const lamp = calm ? 0 : glide.to("lamp", swing, 9);
  LAMPS.forEach((x, i) => put(parts.at(`lamp:${i}`), "transform", at(x, plan.rail + 2, spin(lamp))));
}

const lighter = (hand: readonly [Piece, Piece]): Piece => hand[weightOf(hand[0]) <= weightOf(hand[1]) ? 0 : 1];

/** What the rules say, put in the way the picture needs it. */
function useScene(view: View, me: PlayerId, pick: 0 | 1 | null, thumb: Thumb | null, body: Body, plan: Plan) {
  return useMemo(() => {
    const phase = view.phase === "over" ? "show" : view.phase;
    const tower = view.towers[me] ?? { layers: [], lean: 0, from: null };
    const sides = view.show && phase === "show" ? sidesOf(view.show, me) : null;
    const mine = view.mine;
    const own = thumb && thumb.round === view.round ? { i: thumb.i, x: thumb.x } : mine?.drop ? { i: mine.drop.i, x: mine.drop.x } : null;
    const piece = own && mine ? mine.hand[own.i] : null;
    const drop = own && piece && !sides ? { ...land(tower, piece, own.x), piece, x: own.x } : null;
    const act: Act | null = sides && {
      ...sides,
      fall: sides.mine.fell ? fallOf(sides.mine.layers, sides.mine.lean, body, plan) : null,
      lastFall: sides.last?.mine.fell ? fallOf(sides.last.mine.layers, sides.last.mine.lean, body, plan) : null,
    };
    const layers: readonly Layer[] = act ? act.mine.layers : drop && !drop.missed ? drop.layers : tower.layers;
    const fell = act ? (act.mine.how === "miss" ? { piece: act.mine.piece, x: act.mine.x } : null) : drop?.missed && piece && own ? { piece, x: own.x } : null;
    const turn: Turn = { phase, round: view.round, window: view.window, away: view.away.includes(me) && !own, holding: phase === "drop" && pick !== null && !own, tower, drop, act };
    return { turn, layers, letGo: own ? own.x : act?.mine.how === "drop" || act?.mine.how === "miss" ? act.mine.x : null, fresh: act ? act.mine.how !== "miss" : drop !== null && !drop.missed, missed: fell, act, coming: act ? act.next.layers : null };
  }, [view, me, pick, thumb, body, plan]);
}
