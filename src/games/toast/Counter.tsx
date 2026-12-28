"use client";

/**
 * The counter with its three toasters, on every phone at the same second. The
 * practice while the others put their phones down is the same picture and the
 * same fingers, only with a clock of its own.
 *
 * News from the server is never waited for: the plan of the round is here from
 * the count-in on, and this phone judges the fingers on it by itself.
 */

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { buzz } from "@/client/sound";
import type { SeatView, TableView } from "@/hub/contract";
import { easeOut, ramp, useBeats, useFrames, usePlayhead, Words } from "@/party";
import { clamp, shortName } from "@/party/rules";
import { BOTTOM, COUNT_IN, CROUCH_SECONDS, DASH_SECONDS, LAST_AT, LAST_HOT_SECONDS, lastLeave, NUMBER_SECONDS, numberAt, QUIET_SECONDS, RUN_SECONDS, stateAt, TOP, WARM_UP_SECONDS, warmUp, type Dash, type Runaway } from "./engine";
import { useFingers, type Finger } from "./fingers";
import { Walker } from "./folk";
import { burst, mark, smear, SMEAR, steam, useAir, wipe } from "./fx";
import type { Pokes } from "./pokes";
import type { View } from "./rules";
import { Card, InSlot, pose, Stroller, whoOf, writeCard, type Who } from "./Runaway";
import { put, show, useDrawing, useProps, type Props } from "./scene";
import * as sound from "./sounds";
import { bandOf, dashAt, planOf, slotAt, SLOTS, sideBySide, touches, wayOf, WIDE, type Plan, type Run } from "./stage";
import { SAY } from "./told";
import { Arrow, Art, at, Clock, Glow, Lever, Notice, Plate, Room, Shade, ToasterBack, ToasterFront, u } from "./world";

/** cold: nobody has put their phone down. under: the round is over, and the racks are about to slide over it. */
export type Mode = "cold" | "practice" | "round" | "under";

/** The three digits, and with each of them a lever goes down. */
const DIGIT = 0.9;
/** All lamps out. */
const QUIET = COUNT_IN + LAST_AT - QUIET_SECONDS;
/** The dark comes first, and what it is about a moment later. */
const SAID = QUIET + 0.35;
const LAST_BORN = COUNT_IN + LAST_AT;
const LAST_OPEN = LAST_BORN + LAST_HOT_SECONDS;
/** Somebody is on the page for this long before anything happens to them, and after. */
const EARLY = 1.7;
/** But they don't all come at once: drawing four of them in one frame would hold up a finger. In seconds, and this many looks in a second. */
const QUEUE = 0.25;
const LOOKS = 4;
/** A phone's own clock, in ms. */
const clock = () => performance.now();
const queued = (i: number) => EARLY + (i % 4) * QUEUE;
const LATE = 1.8;
/** A runner is this large. */
const RUNNER = 0.47;
/** Fingers that have come down lately. */
const MARKS = 8;
const TAGS = [0, 1, 2] as const;
/** What is in front of what. Everybody runs behind the lowest toaster, so that nobody runs over somebody who is sitting in it. */
const TIERS = [10, 11, 56] as const;
const RUN = { behind: 55, front: 58 } as const;
const NONE: readonly never[] = [];

export function Counter({ view, table, me, h, mode, pokes: round, add }: { view: View; table: TableView; me: SeatView; h: number; mode: Mode; pokes: RefObject<Pokes>; add: (n: number, t: number) => void }) {
  const { calm, paused } = table;
  const { phase, mine } = view;
  const plan = useMemo(() => planOf(h), [h]);
  const props = useProps();
  const drawing = useDrawing();
  const playhead = usePlayhead(table);
  const practice = mode === "practice";
  const playing = mode === "round" && phase === "run" && !!mine?.in;

  /* ---- who is on this phone ---- */
  const [tries, setTries] = useState(0);
  const here = useMemo<readonly Runaway[]>(() => (practice ? [tries - 1, tries, tries + 1].filter((k) => k >= 0).map((k) => warmUp(me.id, k)) : (mine?.here ?? NONE)), [practice, tries, me.id, mine?.here]);
  const dashes = useMemo(() => (practice ? [] : sideBySide(mine?.dashes ?? NONE)), [practice, mine?.dashes]);
  const late = mode === "under" || phase === "lock";
  /** The second at which whatever is left of the last ones walks off, on all phones. Until then it is dark. */
  const end = mine?.in ? lastLeave(mine.reports, view.row.indexOf(me.id)) : 0;
  /** Who has to be on the page at a second of the round's clock. */
  const cast = useCallback(
    (t: number) => {
      const near = here.filter((r, i) => practice || (late ? !!r.last : t >= r.born - queued(i) && (r.last || t <= r.leaves + LATE)));
      return {
        near,
        /** Those who might get up and go. They get their legs once they have a number, all of them alike. */
        legs: calm ? NONE : near.filter((r) => practice || late || t >= r.open + (here.indexOf(r) % 4) * QUEUE),
        runs: late ? NONE : dashes.filter((d, i) => t >= d.start - queued(i) && t <= d.end + LATE / 2),
        digits: t < COUNT_IN,
      };
    },
    [here, dashes, practice, late, calm],
  );
  // It is only drawn again if that has changed, and not four times a second.
  const [T, setT] = useState(() => playhead());
  const ticks = mode === "round" && phase === "run";
  useEffect(() => {
    if (!ticks) return;
    let last = "";
    const look = () => {
      const t = playhead();
      const now = cast(t);
      const names = [now.near, now.legs, now.runs].map((list) => list.map((x) => x.n).join()).join("|") + now.digits;
      if (names !== last) setT(t);
      last = names;
    };
    look();
    const timer = setInterval(look, 1000 / LOOKS);
    return () => clearInterval(timer);
  }, [ticks, cast, playhead]);
  const { near, legs, runs, digits } = cast(T);
  const all = table.seats.map((s) => s.name).join("\n");
  const whos = useMemo(() => {
    const names = all.split("\n");
    return new Map(table.seats.map((s) => [s.id, whoOf(s.avatar, shortName(s.name, names))]));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the seats are new objects with every message, but the people on them stay
  }, [all]);
  const whoIs = (id: string): Who => whos.get(id) ?? whoOf(0, "");
  const row = view.row.length ? view.row : [me.id];
  const homeOf = (id: string) => Math.sign(row.indexOf(id) - row.indexOf(me.id)) as -1 | 0 | 1;

  /* ---- the clock ---- */
  const own = useRef({ t: 0, at: 0, tries: new Map() as Pokes });
  /** The last second of the round that this phone has seen, and when that was. */
  const seen = useRef({ t: 0, at: 0 });
  const second = (): number => {
    if (practice) return own.current.t + (paused || !own.current.at ? 0 : Math.min(1, (clock() - own.current.at) / 1000));
    if (mode === "cold") return -1;
    if (mode === "round" && phase === "run") return playhead();
    // Whoever is strolling off goes on strolling. If somebody has pressed Skip before that, everything stands still.
    const { t, at: when } = seen.current;
    return !t ? RUN_SECONDS : t < LAST_OPEN ? t : t + (clock() - when) / 1000;
  };
  useEffect(() => {
    if (!practice) return;
    const timer = setInterval(() => setTries(Math.max(0, Math.floor((own.current.t - 0.2) / WARM_UP_SECONDS))), 300);
    return () => clearInterval(timer);
  }, [practice]);

  /* ---- fingers ---- */
  const ducks = useRef(new Map<number, number>());
  const marks = useRef<{ x: number; y: number; at: number }[]>([]);
  const tags = useRef<{ x: number; y: number; t: number }[]>([]);
  const book = () => (practice ? own.current.tries : round.current);

  const poke = (r: Runaway, t: number) => {
    const n = numberAt(r, t);
    if (practice) own.current.tries.set(r.n, t);
    else add(r.n, t);
    writeCard(props, r, whoIs(r.owner), n);
    sound.squash(n / r.times - 2);
    buzz(28);
  };
  const down = (f: Finger) => {
    const t = second();
    if (!paused) {
      for (const r of near) {
        if (book().has(r.n) || !touches(plan, r.spot, f.x, f.y, f.r)) continue;
        const state = stateAt(r, t);
        if (state === "out") poke(r, t);
        else if (state === "hot") {
          ducks.current.set(r.n, t);
          tags.current = [...tags.current.slice(-2), { x: f.x, y: f.y, t }];
          sound.sizzle();
        }
      }
    }
    marks.current = [...marks.current.slice(1 - MARKS), { x: f.x, y: f.y, at: clock() }];
    // Before the next picture, and not with it.
    drawing.now(t);
  };
  const { ref: hands, fingers } = useFingers((practice || playing) && !paused, down);

  /* ---- movement ---- */
  /** Smears are behind the lowest toaster, and crumbs in front of everybody. */
  const [back, smears] = useAir(h);
  const [front, crumbs] = useAir(h);

  const draw = (t: number) => {
    const e = props.on;
    const on = mode === "round" || mode === "under";

    /* A finger that has been lying there pokes as soon as there is a number to poke. */
    if ((practice || playing) && !paused && fingers.current.size)
      for (const r of near) {
        if (book().has(r.n) || stateAt(r, t) !== "out") continue;
        for (const f of fingers.current.values())
          if (touches(plan, r.spot, f.x, f.y, f.r)) {
            poke(r, t - r.open < 0.15 ? r.open : t);
            break;
          }
      }

    /* The clock on the wall, the levers and the lamps */
    const turn = on ? ramp(t, COUNT_IN, LAST_BORN) : 0;
    put(e.minute, "transform", `rotate(${(turn * 360).toFixed(1)}deg)`);
    put(e.hour, "transform", `rotate(${(180 + turn * 30).toFixed(1)}deg)`);
    const dark = on && t >= QUIET && t < LAST_OPEN;
    /* The room stays dark until they walk off, and gets darker with every number. Then somebody turns on the light, and it was all for nothing. */
    const deep = 0.44 + 0.07 * clamp(Math.floor((t - LAST_OPEN) / NUMBER_SECONDS), 0, TOP - BOTTOM);
    let night = on && t >= QUIET && t < end ? 1 : 0;
    if (calm && on) night = ramp(t, QUIET, QUIET + 0.3) * (1 - ramp(t, end, end + 0.3));
    if (paused && mode === "round") night = 1;
    show(e.night, night > 0);
    put(e.night, "opacity", (night * deep).toFixed(3));
    show(e.last, dark && t >= SAID);
    for (const i of [0, 1, 2] as const) {
      const pressed = practice ? 1 : on && phase === "run" ? ramp(t, i * DIGIT, i * DIGIT + (calm ? 0 : 0.1)) : 0;
      put(e[`lever:${i}`], "transform", at(378, plan.rows[i] - 3 + 17 * pressed));
      show(e[`lamp:${i}`], pressed > 0 && !(on && t >= QUIET && t < LAST_BORN));
      show(e[`shade:${i}`], dark);
      show(e[`shade:front:${i}`], dark);
      let hop = 0;
      if (!calm)
        for (const r of near) {
          const at_ = book().get(r.n);
          if (at_ === undefined || at_ === null || t < at_ || t > at_ + 0.5 || Math.floor(r.spot / 2) !== i) continue;
          hop += 7 * Math.exp(-(t - at_) * 13) * Math.cos((t - at_) * 40);
        }
      if (on && !calm && t < 2.7) hop += 3 * Math.exp(-Math.max(0, t - i * DIGIT) * 14) * (t >= i * DIGIT ? 1 : 0);
      put(e[`tier:${i}`], "transform", `translateY(${u(hop)})`);
    }
    for (let i = 0; i < 6; i++) show(e[`glow:${i}`], near.some((r) => r.spot === i && !book().has(r.n) && stateAt(r, t) === "hot"));

    /* Everybody in the slots */
    for (const r of near) pose(r, whoIs(r.owner), t, { props, stage: plan, calm, poked: book().get(r.n), ducked: ducks.current.get(r.n), home: homeOf(r.owner) });

    /* Everybody on the run */
    for (const d of runs) runner(props, plan, d, t, calm);

    /* 3, 2, 1 */
    for (const i of [0, 1, 2]) {
      const since = t - i * DIGIT;
      const up = on && phase === "run" && !paused && since >= 0 && since < DIGIT;
      show(e[`digit:${i}`], up);
      if (up && !calm) put(e[`digit:${i}`], "transform", at(WIDE / 2, h / 2, ` scale(${(1 + 0.5 * (1 - easeOut(ramp(since, 0, 0.16))) - 0.1 * ramp(since, 0.2, DIGIT)).toFixed(3)})`));
    }

    /* "Hot." */
    for (const i of TAGS) {
      const tag = tags.current[i];
      const up = !!tag && t >= tag.t && t < tag.t + 0.55;
      show(e[`tag:${i}`], up);
      if (up) put(e[`tag:${i}`], "transform", at(Math.min(WIDE - 40, Math.max(40, tag.x + (tag.x < WIDE / 2 ? 56 : -56))), tag.y - 44));
    }

    /* The air */
    const [far, a] = [smears.current, crumbs.current];
    if (calm || !far || !a) return;
    wipe(far);
    wipe(a);
    if (!late) for (const d of dashes) if (t >= d.start && t <= d.end + SMEAR) smear(far, plan, d, t, whoIs(d.owner).colour);
    for (const r of near) {
      const p = book().get(r.n);
      const { x, y } = slotAt(plan, r.spot);
      if (typeof p === "number" && t >= p) {
        burst(a, x, y - 14, t - p, r.n + 40, whoIs(r.owner).colour);
        steam(a, x, y, t - p - 0.45, r.n + 40);
      } else if (p === undefined && t >= r.leaves) steam(a, x, y, t - r.leaves - 0.1, r.n + 40);
    }
    // After the last ones have walked off nothing answers any more.
    const over = near.some((r) => r.last && t >= r.leaves);
    if (!over) for (const m of marks.current) mark(a, m.x, m.y, (clock() - m.at) / 1000);
  };
  useLayoutEffect(() => drawing.is(draw));
  const frame = () => {
    if (practice) {
      const it = own.current;
      const now = clock();
      const passed = paused || !it.at ? 0 : Math.min(1, (now - it.at) / 1000);
      it.at = now;
      // Once somebody has been poked and has flown home, the time until the next one flies as well.
      const was = here.filter((r) => r.born <= it.t).pop();
      const poked = was && it.tries.get(was.n);
      const next = here.find((r) => r.born > it.t);
      if (next && typeof poked === "number" && it.t > poked + 0.9 && it.t < next.born - 0.1) it.t = Math.min(next.born - 0.1, it.t + passed * 16);
      else it.t += passed;
    }
    const t = second();
    if (mode === "round" && phase === "run") seen.current = { t, at: clock() };
    draw(t);
  };
  useFrames(table, frame);

  const band = bandOf(plan);
  const twice = view.times === 2;
  const plate = whos.get(me.id) ?? whoOf(me.avatar, me.name);
  return (
    <div ref={hands} className="toast-counter" data-live={practice || playing ? "" : undefined} data-testid="counter" data-mode={mode}>
      <Room plan={plan} />
      <Clock y={plan.small ? 32 : 37} on={props.ref} twice={twice && mode !== "cold"} />
      <div ref={props.ref("night")} className="toast-night" style={{ visibility: "hidden" }} />
      {([0, 1, 2] as const).map((i) => (
        <div key={i} ref={props.ref(`tier:${i}`)} className="toast-tier" style={{ zIndex: TIERS[i] }}>
          <Toaster i={i} plan={plan} props={props} />
          {near.map((r) => Math.floor(r.spot / 2) === i && <InSlot key={r.n} r={r} who={whoIs(r.owner)} stage={plan} props={props} />)}
          {legs.map((r) => Math.floor(r.spot / 2) === i && <Stroller key={r.n} r={r} who={whoIs(r.owner)} stage={plan} props={props} />)}
        </div>
      ))}
      <Art x={WIDE / 2} y={plan.home} z={57}>
        <Plate name={plate.name} colour={plate.colour} small={plan.small} />
      </Art>
      <canvas ref={back} className="toast-air" style={{ zIndex: 50 }} />
      <canvas ref={front} className="toast-air" style={{ zIndex: 59 }} />
      {runs.map((d) => (
        <Runner key={`${d.n}`} d={d} who={whoIs(d.owner)} plan={plan} calm={calm} props={props} />
      ))}
      {mode === "round" && mine?.in && (
        <div ref={props.ref("last")} className="toast-last" style={{ visibility: "hidden" }}>
          <Notice y={band.y} h={band.h}>
            <Words w={WIDE - 58} h={band.h - 14} most={31}>
              {SAY.last}
            </Words>
          </Notice>
        </div>
      )}
      {near.map((r) => (
        <Card key={r.n} r={r} who={whoIs(r.owner)} stage={plan} props={props} />
      ))}
      {TAGS.map((i) => (
        <div key={i} ref={props.ref(`tag:${i}`)} className="toast-moves" style={{ zIndex: 62, visibility: "hidden" }}>
          <b className="toast-hot">{SAY.hot}</b>
        </div>
      ))}
      {ticks && digits && (
        <div className="toast-digits" aria-hidden>
          {[3, 2, 1].map((digit, i) => (
            <div key={digit} ref={props.ref(`digit:${i}`)} className="toast-moves" style={{ zIndex: 70, visibility: "hidden", transform: at(WIDE / 2, h / 2) }}>
              <b className="toast-type">{digit}</b>
            </div>
          ))}
        </div>
      )}
      {mode === "round" && (phase === "lock" || paused) && (
        <Notice y={band.y + 8} h={64} z={65} className={calm ? undefined : "animate-rise"}>
          <Words w={WIDE - 58} h={48} most={30}>
            {phase === "lock" ? SAY.lock : SAY.paused}
          </Words>
        </Notice>
      )}
      {playing && <Noises table={table} here={here} dashes={dashes} pokes={round} step={table.step} />}
    </div>
  );
}

const Toaster = memo(function Toaster({ i, plan, props }: { i: 0 | 1 | 2; plan: Plan; props: Props }) {
  const y = plan.rows[i];
  return (
    <>
      <Art y={y} z={1}>
        <ToasterBack make={i} />
        <g ref={props.ref(`shade:${i}`)} style={{ visibility: "hidden" }}>
          <path d="M16 6C16 -10 26 -18 46 -18H344C364 -18 374 -10 374 6z" fill="#1d1a3a" opacity="0.42" />
        </g>
      </Art>
      {SLOTS.map((x, j) => (
        <Art key={x} x={x} y={y} z={1} ref={props.ref(`glow:${i * 2 + j}`)} style={{ visibility: "hidden" }}>
          <Glow />
        </Art>
      ))}
      <div ref={props.ref(`lever:${i}`)} className="toast-moves" style={{ zIndex: 2 }}>
        <Art>
          <Lever make={i} />
        </Art>
      </div>
      <Art y={y} z={3}>
        <ToasterFront make={i} front={plan.front} on={(name) => props.ref(`${name}:${i}`)} />
        <g ref={props.ref(`shade:front:${i}`)} style={{ visibility: "hidden" }}>
          <Shade front={plan.front} />
        </g>
      </Art>
    </>
  );
});

/* ------------------------------------------------------------------ */
/* Dashes                                                              */
/* ------------------------------------------------------------------ */

/** Somebody in a hurry. In calm mode nobody runs: a folded arrow at the edge says which way. */
const Runner = memo(function Runner({ d, who, plan, calm, props }: { d: Run; who: Who; plan: Plan; calm: boolean; props: Props }) {
  const side = d.to === "slot" ? d.from : d.to;
  if (calm)
    return (
      <div ref={props.ref(`run:${d.n}`)} className="toast-moves" style={{ zIndex: RUN.front, visibility: "hidden", transform: at(side === "left" ? 52 : side === "right" ? WIDE - 52 : WIDE / 2, plan.home - 16) }}>
        <Art style={{ transform: `rotate(${side === "home" ? -90 : (side === "right") === (d.to !== "slot") ? 0 : 180}deg) scale(0.74)` }}>
          <Arrow colour={who.colour} />
        </Art>
      </div>
    );
  return (
    <div ref={props.ref(`run:${d.n}`)} className="toast-moves" style={{ visibility: "hidden" }}>
      <Art>
        <Walker index={who.index} look="run" on={(name) => props.ref(`${name}:run:${d.n}`)} flip={wayOf(d) < 0} />
      </Art>
    </div>
  );
});

function runner(props: Props, plan: Plan, d: Run, t: number, calm: boolean): void {
  const e = props.on;
  const el = e[`run:${d.n}`];
  if (calm) {
    show(el, t >= d.start && t < d.end + 0.5);
    put(el, "opacity", Math.min(ramp(t, d.start, d.start + 0.15), 1 - ramp(t, d.end + 0.2, d.end + 0.5)).toFixed(2));
    return;
  }
  // At the start of a round everybody stands on their plate and waits for the 1.
  const first = d.from === "home" && d.start < COUNT_IN;
  const from = d.from !== "home" ? d.start : first ? 0 : d.start - CROUCH_SECONDS;
  const up = t >= from && t < d.end;
  show(el, up);
  if (!up) return;
  const p = dashAt(plan, d, Math.max(0, t - d.start) / (d.end - d.start));
  put(el, "z-index", String(p.front ? RUN.front : RUN.behind));
  if (t < d.start) {
    // Down on the plate, before it is off. In the middle of a round they never stand up, and stay below the slots: somebody may be sitting behind them.
    const crouch = first ? ramp(t, d.start - CROUCH_SECONDS, d.start) : 1;
    const tall = (1 - 0.5 * crouch) * easeOut(first ? 1 : ramp(t, from, from + 0.1));
    const hop = first ? Math.abs(Math.sin((t * Math.PI) / DIGIT)) * 5 : 0;
    put(el, "transform", at(p.x, p.y - hop, ` scale(${(RUNNER * (1 + crouch * 0.18)).toFixed(3)}, ${(RUNNER * tall).toFixed(3)})`));
    show(e[`a:run:${d.n}`], false);
    show(e[`b:run:${d.n}`], true);
    return;
  }
  const feet = Math.floor(t * 15) % 2 === 0;
  show(e[`a:run:${d.n}`], feet);
  show(e[`b:run:${d.n}`], !feet);
  const small = p.air > 0.7 ? 1 - (p.air - 0.7) * 1.1 : 1;
  const turn = p.air > 0 ? p.way * 14 + Math.sin(p.air * Math.PI) * p.way * 22 : p.way * 13;
  put(el, "transform", at(p.x, p.y + (p.air > 0.7 ? 60 * (p.air - 0.7) : 0), ` rotate(${turn.toFixed(1)}deg) scale(${(RUNNER * small).toFixed(3)}, ${(RUNNER * small * (p.air > 0 && p.air < 0.7 ? 1.1 : 1)).toFixed(3)})`));
}

/* ------------------------------------------------------------------ */
/* Sound                                                               */
/* ------------------------------------------------------------------ */

/** For those who have turned it on. It draws nothing, so that its beats cost nothing. */
function Noises({ table, here, dashes, pokes, step }: { table: TableView; here: readonly Runaway[]; dashes: readonly Dash[]; pokes: RefObject<Pokes>; step: string }) {
  const moments = useMemo(() => {
    const list: [number, () => void][] = [0, 1, 2].map((i) => [i * DIGIT, () => sound.lever(i)]);
    for (const d of dashes) if (d.start < QUIET) list.push([d.start, () => sound.patter()]);
    for (const r of here) {
      if (!r.last) list.push([r.born, () => sound.popUp()]);
      list.push([r.leaves, () => pokes.current.has(r.n) || sound.stroll()]);
    }
    list.push([QUIET, sound.lampsOut], [LAST_BORN - DASH_SECONDS, sound.stampede], [LAST_BORN, sound.allUp], [LAST_OPEN, sound.ding]);
    return list.sort((a, b) => a[0] - b[0]);
  }, [here, dashes, pokes]);
  useBeats(
    table,
    moments.map((m) => m[0]),
    (i) => moments[i][1](),
    step,
  );
  return null;
}
