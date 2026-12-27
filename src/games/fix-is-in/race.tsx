"use client";

/** The race: everything that moves along the track. The replay runs the same thing backwards. */

import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TableView } from "@/hub/contract";
import { Avatar, Character, type Mood } from "@/hub/kit";
import { easeOut, ramp } from "@/party";
import { SHOW, type RunnerId } from "./engine";
import { thud } from "./noise";
import { Booth, Cloud, Rocket, setTrap, TrapArt, type TrapParts } from "./props";
import { edgeOf, Racer, topOf } from "./racer";
import type { RunView, View } from "./rules";
import { move, put, useDrawing } from "./scene";
import { FAR, GLOVE, leanAt, OFFER, PER, SLOPE, type Stage } from "./track";
import { Bank, Banner, Bleachers, Dirt, FinishLine, GateBar, GatePost, Mud, PIVOT, swing, WEATHER } from "./world";

/** Slow, then fast. */
export const easeIn = (k: number): number => k * k;

/** Everything on the track that has a place of its own, by name. */
type Found = Record<string, HTMLDivElement | null>;

/** Something that isn't a person, moved by its ref, drawn in scene units around its own (0, 0). */
export function Prop({ ref, z, children }: { ref: Ref<HTMLDivElement>; z: number; children: ReactNode }) {
  return (
    <div ref={ref} className="party-at" style={{ zIndex: z, display: "none" }}>
      <svg viewBox="0 0 16 16" className="fix-prop" aria-hidden>
        {children}
      </svg>
    </div>
  );
}

/** A puff of dust: up at once, and gone before it hides anything. How big it is, `k` of the way through. */
export const puffAt = (k: number): number => (k < 0.35 ? 0.4 + 0.6 * easeOut(k / 0.35) : 1 - easeIn((k - 0.35) / 0.65));

/** He never leaves his box, and he never stops looking pleased with it. His mouth moves for as long as it takes to say it. */
export const Commentator = memo(function Commentator({ cast, line, holds }: { cast: number; line?: string | null; holds?: boolean }) {
  const [said, setSaid] = useState<string | null>(null);
  useEffect(() => {
    if (!line) return;
    const timer = setTimeout(() => setSaid(line), 500 + line.length * 42);
    return () => clearTimeout(timer);
  }, [line]);
  return (
    <svg viewBox="0 0 16 16" className="fix-prop" aria-hidden>
      <Booth cast={cast} talking={!!line && said !== line} mood={line ? "happy" : "deadpan"} holds={holds} />
    </svg>
  );
});

/* ------------------------------------------------------------------ */
/* Pennants                                                            */
/* ------------------------------------------------------------------ */

/** How high the cloth is, for a racer this wide. */
export const clothOf = (size: number): number => size * 0.37 + 12;
/** The top of somebody's head, above their feet. */
export const highOf = (cast: number, size: number): number => (size * (222 - topOf(cast))) / 200 + 4;

/** Who runs for whom, over everybody's head: that is what people look for from the couch. */
export const Pennant = memo(function Pennant({ id, faces, mood, size, high, cloth = "#fff6dd", stake }: { id: RunnerId; /** Which avatars, with commas. Plain text, so that it only counts as new when it is. */ faces: string; mood: Mood; size: number; /** How far up the cloth hangs. */ high: number; cloth?: string; /** The end of the pole, which only shows when nobody is carrying it. */ stake: (id: RunnerId, el: SVGGElement | null) => void }) {
  const owners = faces.split(",");
  const disc = size * 0.37;
  const seen = owners.slice(0, 3);
  const more = owners.length - seen.length;
  const w = disc * (1 + (seen.length - 1) * 0.845) + (more ? 34 : 0) + 18;
  const h = clothOf(size);
  const y = -high - h / 2;
  const pole = (d: string) => (
    <>
      <path d={d} fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />
      <path d={d} fill="none" stroke="#b5743c" strokeWidth="3.5" strokeLinecap="round" />
    </>
  );
  return (
    <>
      <svg viewBox="0 0 16 16" className="fix-prop" aria-hidden>
        <g ref={(el) => stake(id, el)} style={{ display: "none" }}>
          {pole(`M${w / 2} -4V${-size * 0.3}`)}
        </g>
        {pole(`M${w / 2} ${-size * 0.26}V${y - h / 2 - 8}`)}
        <path d={`M${w / 2} ${y - h / 2}H${-w / 2 - 16}L${-w / 2 - 4} ${y}L${-w / 2 - 16} ${y + h / 2}H${w / 2}z`} fill={cloth} stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
      </svg>
      <span className="fix-flag" style={{ top: `${y / 16}rem`, left: 0, fontSize: `${disc / 28.8}rem` }}>
        {seen.map((face, i) => (
          <Avatar key={i} index={Number(face)} mood={mood} style={{ boxShadow: `0 0 0 0.1em ${INK}` }} />
        ))}
        {more > 0 && <b>+{more}</b>}
      </span>
    </>
  );
});

/* ------------------------------------------------------------------ */
/* The owners, by the rail                                             */
/* ------------------------------------------------------------------ */

const Watcher = memo(function Watcher({ avatar, mood, x, size, still }: { avatar: number; mood: Mood; x: number; size: number; still: boolean }) {
  return (
    <div className="party-at" style={{ transform: move(x, 0) }}>
      <div className="fix-watcher">
        <Character index={avatar} mood={mood} still={still} style={{ fontSize: `${size / 16}rem` }} />
      </div>
    </div>
  );
});

/* ------------------------------------------------------------------ */
/* The track                                                           */
/* ------------------------------------------------------------------ */

export function Track({ stage, view, run, table, time, line, rewinding = false }: { stage: Stage; view: View; run: RunView; table: TableView; /** Which moment of the race the playhead stands for. */ time: (t: number) => number; /** What the commentator is saying, if he is. */ line?: string | null; rewinding?: boolean }) {
  const { field, favorite, course } = view;
  const { calm } = table;
  const backers = view.backers!;
  const { lanes, traps, times, stand } = stage;

  /** How many changes of looks have been. Everything else moves without React. */
  const [seg, setSeg] = useState(0);
  const segNow = useRef(0);

  const tilt = useRef<HTMLDivElement>(null);
  const level = useRef<HTMLDivElement>(null);
  const bank = useRef<SVGSVGElement>(null);
  const dirt = useRef<SVGSVGElement>(null);
  const mud = useRef<SVGSVGElement>(null);
  const prop = useRef<Found>({});
  const racer = useRef<Found>({});
  const body = useRef<Found>({});
  const spin = useRef<Found>({});
  const shade = useRef<Found>({});
  const flag = useRef<Found>({});
  const stakes = useRef<Record<string, SVGGElement | null>>({});
  const puff = useRef<Found>({});
  const parts = useRef<Record<string, TrapParts>>({});
  const landed = useRef<Record<string, number>>({});
  const { rocket } = run;

  /** Whoever won holds the flag up, out of the way of the crown and of whoever came in second. */
  const raise = useMemo(() => {
    const [a, b] = run.order.map((id) => ({ ...lanes[id], high: highOf(field.find((r) => r.id === id)!.cast, lanes[id].size) }));
    const crown = a.size * 0.25;
    return b.i > a.i ? crown : Math.max(crown, Math.min(130, a.y - a.high + clothOf(a.size) / 2 - (b.y - b.high) + 6));
  }, [run, lanes, field]);

  /** Little clouds: when, where, how far they drift and how big. */
  const clouds = useMemo(() => {
    const out: { key: string; at: number; long: number; x: number; go: number; y: number; r: number; runner: RunnerId; mud: boolean }[] = [];
    for (const f of run.falls) {
      const l = lanes[f.runner];
      const from = times.at(f.at);
      const x = f.spot * PER;
      const base = { long: 0.4, y: l.y, runner: f.runner, mud: f.kind === "slip" };
      // On both sides of whoever lands, never in front of their face.
      const both = (at: number, r: number) => [-1, 1].forEach((side) => out.push({ ...base, key: `${f.runner}:${f.at}:${side}`, at, x: x + side * l.size * 0.42, go: side * l.size * 0.14, r }));
      if (f.kind === "banana") both(from + 0.76, l.size * 0.42);
      if (f.kind === "slip") both(from + 0.05, l.size * 0.46);
      if (f.kind === "nap") out.push({ ...base, key: `${f.runner}:${f.at}`, at: from + 0.8, x: x + l.size * 0.08, go: l.size * 0.1, r: l.size * 0.42 });
    }
    if (rocket) {
      const l = lanes[rocket.runner];
      const from = times.at(rocket.at);
      for (let i = 0; i < 9; i++) {
        const at = from + i * 0.2;
        out.push({ key: `rocket:${i}`, at, long: 0.8, x: stage.place(rocket.runner, at).x - l.size * 0.75, go: -20, y: l.y - l.size * 0.45, r: l.size * 0.5, runner: rocket.runner, mud: false });
      }
    }
    return out;
  }, [run, rocket, stage, lanes, times]);

  const draw = useCallback(
    (playhead: number) => {
      const still = calm ? stage.still(time(playhead)) : null;
      const t = still ? still.show : time(playhead);
      const n = stage.changes.filter((c) => c <= t).length;
      if (n !== segNow.current) {
        segNow.current = n;
        setSeg(n);
      }
      const cam = stage.cam(t);
      const slope = calm ? 0 : stage.slope(t);
      put(tilt.current, "transform", `rotate(${slope.toFixed(3)}deg)`);
      put(bank.current, "transform", `scale(1,${(slope / SLOPE).toFixed(3)})`);
      put(level.current, "transform", `rotate(${(-slope).toFixed(3)}deg)`);
      // In calm mode the ground stays where it is, and what stands on it fades from one place to the next.
      put(dirt.current, "transform", move(calm ? 0 : -(((cam % 1280) + 1280) % 1280), 0));
      const fade = (el: HTMLElement | SVGElement | null | undefined, k = 1) => put(el, "opacity", ((still?.seen ?? 1) * k).toFixed(2));
      put(mud.current, "transform", move(-cam, 0));
      if (calm) fade(mud.current);
      const show = (key: string, x: number, y: number, reach: number, extra = "") => {
        const el = prop.current[key];
        const seen = x > -reach && x < 1216 + reach;
        put(el, "display", seen ? "block" : "none");
        if (!seen) return;
        put(el, "transform", move(x, y, extra));
        if (calm) fade(el);
      };
      const gate = 112 + leanAt(FAR) - cam;
      const open = calm ? (t >= SHOW.gate ? 1 : 0) : easeOut(ramp(t, SHOW.gate - 0.06, SHOW.gate + 0.34));
      show("bar", gate, FAR - 6, 420, swing(open));
      show("post", gate, FAR - 6, 200);
      show("line", 100 * PER + leanAt(FAR) - cam, FAR, 420);
      show("banner", 100 * PER + leanAt(FAR) - cam, FAR, 260);
      show("stand", stand.x - cam, 226, stand.half + 80);

      // Whoever is being tripped goes in front of everybody, with their hedge and their flag; at the end, whoever won.
      const star = t >= times.called ? run.order[0] : rewinding ? null : stage.star(t);
      const depth = (id: RunnerId) => (id === star ? 70 : 10 + lanes[id].i * 10);
      const over = t >= times.called;
      // In a big field one trip follows the other, so there only those nearby put their flags away.
      const near = star && field.length > 4 && !over ? stage.place(star, t, calm).x - cam : null;

      // No flags in front of the window while something is being handed out of it.
      const handed = rocket ? times.at(rocket.at) : Infinity;
      const offered = ramp(t, handed - OFFER - 0.2, handed - OFFER) * (1 - ramp(t, handed - 0.5, handed - 0.2));

      for (const trap of traps) {
        show(trap.key, trap.x - cam, trap.lane.y, 420);
        if (!trap.plot) continue;
        // Once the glove is back inside, a hedge is a hedge again, and everybody passes in front of it.
        const busy = t - trap.plot.at < GLOVE.gone;
        put(prop.current[trap.key], "z-index", String(busy ? 1 + depth(trap.plot.runner) : 10));
        setTrap(parts.current[trap.key] ?? {}, trap.plot.trick, t - trap.plot.at, calm);
      }

      for (const { id } of field) {
        const lane = lanes[id];
        const p = stage.place(id, t, calm);
        const x = p.x - cam;
        const seen = x > -lane.size * 1.6 && x < 1216 + lane.size * 1.6;
        const el = racer.current[id];
        put(el, "display", seen ? "block" : "none");
        if (seen) {
          put(el, "transform", move(x, p.y, p.k === 1 ? "" : ` scale(${p.k.toFixed(3)})`));
          // On the way to the rail and back they pass behind the others, as anybody would.
          put(el, "z-index", String(p.strayed ? 3 : p.y < lane.y - 4 ? 10 + 10 * Object.values(lanes).filter((o) => o.y < p.y).length - 1 : 4 + depth(id)));
          const flat = p.flat * lane.size;
          put(body.current[id], "transform", `translateY(${(-(p.lift + flat) / 16).toFixed(3)}rem) rotate(${p.turn.toFixed(2)}deg) scale(${p.wide.toFixed(3)},${p.tall.toFixed(3)})`);
          put(spin.current[id], "transform", `rotate(${p.spin.toFixed(1)}deg)`);
          put(shade.current[id], "transform", `scale(${(1 - Math.min(0.45, (p.lift / lane.size) * 0.7)).toFixed(3)},1)`);
          if (calm) fade(el);
        }
        // Whoever drops out of the picture leaves a flag at the edge of it.
        const post = flag.current[id];
        if (post) {
          // Behind the rail it is held a little lower, or the commentator talks all over it.
          const low = (1 - p.k) * 110;
          const by = x - lane.size * 0.27 * p.k - low * 0.6;
          const shown = (rewinding && !over ? 1 : Math.max(stage.flag(id, t), near === null ? 0 : ramp(Math.abs(x - near), 280, 360))) * (1 - offered * (1 - ramp(by, 280, 330)));
          put(post, "display", shown > 0 ? "block" : "none");
          if (shown > 0) {
            put(stakes.current[id], "display", by < 56 || over ? "block" : "none");
            // It goes up with whoever goes head over heels.
            const up = p.lift * (p.spin ? 1 : 0.15) + (over && id === star ? raise * easeOut(ramp(t, times.called, times.called + 0.35)) : 0);
            put(post, "transform", move(Math.max(56, by), p.y + low - up, ` rotate(${Math.max(-6, Math.min(6, -p.turn * 0.5)).toFixed(2)}deg) scale(${p.k.toFixed(3)})`));
            // Behind all the faces, except for the one that everybody should see. On the way to the rail and back it stays behind its own racer.
            put(post, "z-index", p.strayed ? "2" : p.y < lane.y - 4 ? "8" : id === star ? String(2 + depth(id)) : "11");
            fade(post, shown);
          }
        }
        if (!rewinding && !calm) {
          const hops = stage.landings(id, t);
          const was = landed.current[id];
          if (hops > 0 && was !== undefined && hops === was + 1 && seen) thud();
          landed.current[id] = hops;
        }
      }

      for (const c of clouds) {
        const k = ramp(t, c.at, c.at + c.long);
        const el = puff.current[c.key];
        put(el, "display", k > 0 && k < 1 ? "block" : "none");
        if (k <= 0 || k >= 1) continue;
        put(el, "transform", move(c.x + c.go * k - cam, c.y, ` scale(${((c.r / 55) * puffAt(k)).toFixed(3)})`));
        put(el, "z-index", String((c.key.startsWith("rocket") ? 1 : 3) + depth(c.runner)));
        if (calm) fade(el);
      }

      if (rocket) {
        // Out of the window, with the compliments of the judges, and across.
        const at = times.at(rocket.at);
        const k = ramp(t, at - 0.5, at);
        const up = t > at - OFFER && t < at;
        put(prop.current.rocket, "display", up ? "block" : "none");
        if (up) {
          const l = lanes[rocket.runner];
          const to = { x: stage.place(rocket.runner, at).x - stage.cam(at) - l.size * 0.2, y: l.y - l.size * 0.26 };
          const from = { x: 240, y: 116 - 16 * Math.sin(ramp(t, at - OFFER, at - OFFER + 0.35) * Math.PI) };
          const e = easeIn(k);
          put(prop.current.rocket, "transform", move(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e - 90 * Math.sin(k * Math.PI), ` rotate(${(Math.sin(k * Math.PI) * -14).toFixed(1)}deg) scale(${(1 - 0.2 * k).toFixed(2)})`));
          if (calm) fade(prop.current.rocket);
        }
      }
    },
    [stage, time, calm, field, lanes, traps, times, clouds, rocket, run, stand, raise, rewinding],
  );
  useDrawing(table, draw);

  const now = seg ? stage.changes[seg - 1] + 0.001 : 0;
  const known = now >= times.called;
  const holding = !!rocket && now >= times.at(rocket.at) - OFFER && now < times.at(rocket.at);
  const fanOf = (id: PlayerId): RunnerId | undefined => field.find((r) => backers[r.id].includes(id))?.id;
  const watching = (id: PlayerId): Mood => {
    if (!known) return "think";
    const place = run.order.indexOf(fanOf(id) ?? "");
    return place < 0 ? "deadpan" : place === 0 ? "win" : place === 1 ? "happy" : "sad";
  };
  const stake = useCallback((id: RunnerId, el: SVGGElement | null) => void (stakes.current[id] = el), []);

  /* Nothing in these two ever looks any different, so React is only asked once. */
  const ground = useMemo(
    () => (
      <>
        <div className="fix-layer" style={{ zIndex: 5 }}>
          <Bank ref={bank} course={course} />
          <Dirt ref={dirt} course={course} lanes={field.length} />
          <Mud ref={mud} course={course} />
        </div>
        <Prop z={6} ref={(el) => void (prop.current.line = el)}>
          <FinishLine />
        </Prop>
        <Prop z={7} ref={(el) => void (prop.current.banner = el)}>
          <Banner />
        </Prop>
        <Prop z={8} ref={(el) => void (prop.current.post = el)}>
          <GatePost />
        </Prop>
        <Prop z={9} ref={(el) => void (prop.current.bar = el)}>
          <GateBar />
        </Prop>
      </>
    ),
    [course, field.length],
  );
  const mishaps = useMemo(
    () => (
      <>
        {traps.map((trap) => (
          <div key={trap.key} ref={(el) => void (prop.current[trap.key] = el)} className="party-at" style={{ zIndex: 11 + trap.lane.i * 10, display: "none", fontSize: `${trap.lane.size / 16}rem` }}>
            <div className="fix-body">
              <TrapArt hideout={trap.hideout} trick={trap.plot?.trick ?? null} parts={(part, el) => void ((parts.current[trap.key] ??= {})[part] = el)} />
            </div>
          </div>
        ))}
        {clouds.map((c) => (
          <Prop key={c.key} z={13} ref={(el) => void (puff.current[c.key] = el)}>
            <Cloud dark={c.mud} />
          </Prop>
        ))}
      </>
    ),
    [traps, clouds],
  );

  return (
    <>
      <div ref={tilt} className="fix-layer" style={{ transformOrigin: PIVOT, zIndex: 2 }}>
        <div ref={(el) => void (prop.current.stand = el)} className="party-at" style={{ zIndex: 2, display: "none" }}>
          <svg viewBox="0 0 16 16" className="fix-prop" aria-hidden>
            <Bleachers w={stand.half} />
          </svg>
          {table.seats.map((s, k) => (
            <Watcher key={s.id} avatar={s.avatar} mood={s.gone ? "asleep" : watching(s.id)} x={(k - (table.seats.length - 1) / 2) * stand.gap} size={stand.size} still={calm || table.seats.length > 6} />
          ))}
        </div>
        {/* The one thing at this fair that stays level. */}
        <div ref={level} className="fix-layer" style={{ transformOrigin: PIVOT, zIndex: 10 }}>
          <Commentator cast={view.voice} line={line} holds={holding} />
        </div>
        {ground}
        {mishaps}

        {field.map((r) => {
          const lane = lanes[r.id];
          const look = stage.look(r.id, now);
          const owners = backers[r.id];
          return (
            <div key={r.id} className="contents">
              <div ref={(el) => void (racer.current[r.id] = el)} className="party-at" style={{ fontSize: `${lane.size / 16}rem`, zIndex: 14 + lane.i * 10 }}>
                <div ref={(el) => void (shade.current[r.id] = el)} className="fix-shade" />
                <div ref={(el) => void (body.current[r.id] = el)} className="fix-body">
                  <div ref={(el) => void (spin.current[r.id] = el)}>
                    {/* One crown at a time: it goes from the old champion to the new one. */}
                    <Racer cast={r.cast} mood={look.mood} pose={look.pose} mud={look.mud} rocket={look.rocket} favorite={r.id === favorite} champion={known ? r.id === run.order[0] : r.champion} />
                  </div>
                </div>
                {look.zzz && (
                  <span className="fix-zzz" aria-hidden>
                    zzz
                  </span>
                )}
              </div>
              {owners.length > 0 && (
                <div ref={(el) => void (flag.current[r.id] = el)} className="party-at" style={{ zIndex: 12 + lane.i * 10 }}>
                  <Pennant id={r.id} faces={owners.map((id) => table.who(id).avatar).join()} mood={look.fans} size={lane.size} high={highOf(r.cast, lane.size)} stake={stake} />
                </div>
              )}
            </div>
          );
        })}
      </div>
      {rocket && (
        <Prop z={70} ref={(el) => void (prop.current.rocket = el)}>
          <Rocket />
          <path d="M-6 18V44" stroke={INK} strokeWidth="3.5" />
          <path d="M-66 44H54V98H-66z" fill="#fff6dd" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <text x="-6" y="67" textAnchor="middle" className="fix-print">
            FOR LAST
          </text>
          <text x="-6" y="89" textAnchor="middle" className="fix-print">
            PLACE
          </text>
        </Prop>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Too close to call                                                   */
/* ------------------------------------------------------------------ */

/** The two in the photo: how wide they are, how far down the picture (with room for a crown), and how far they lean. In rem and degrees. */
const CLOSE_BY = [
  { size: 13.5, top: 2.5, turn: 8 },
  { size: 15.5, top: 8, turn: 10 },
] as const;
/** The near side of the finish line on the photo: where it is at the top of the dirt, and how fast it goes left. In rem. */
const TAPE_X = 28.4;
const TAPE_Y = 6;
const TAPE_LEAN = 0.8;

/** Both exactly this far from the line. Whoever looks closely knows no more than anybody else. */
function beforeTheLine(cast: number, { size, top, turn }: (typeof CLOSE_BY)[number]): number {
  // The front edge of the sack, turned around the middle of the figure.
  const [dx, dy] = [edgeOf(cast) + 6 - 100, 138 - 114];
  const a = (turn * Math.PI) / 180;
  const x = ((100 + dx * Math.cos(a) - dy * Math.sin(a)) * size) / 200;
  const y = top + ((114 + dx * Math.sin(a) + dy * Math.cos(a)) * size) / 200;
  return TAPE_X - TAPE_LEAN * (y - TAPE_Y) - 0.5 - x;
}

/** Both of them at the line, in black and white: a picture out of the camera, with its white edge. Then somebody turns out to have won. */
export function Photo({ view, run, called, calm }: { view: View; run: RunView; called: boolean; calm: boolean }) {
  const pair = view.field.filter((r) => run.order.indexOf(r.id) < 2);
  const w = WEATHER[view.course.id];
  return (
    <>
      <div className="fix-dim" />
      <div className="fix-photo" data-called={called ? "" : undefined} data-calm={calm ? "" : undefined}>
        <div>
          <svg viewBox="0 0 560 320" aria-hidden>
            <rect width="560" height="320" fill={w.dirt} />
            <rect width="560" height="96" fill={w.hill} />
            <path d="M0 62H560V82H0z" fill="#fffaf0" stroke={INK} strokeWidth="5" />
            <g transform={`matrix(1 0 ${-TAPE_LEAN} 1 454 96)`}>
              <rect width="72" height="224" fill="#fff6dd" />
              {Array.from({ length: 7 }, (_, i) => (
                <rect key={i} x={i % 2 ? 0 : 36} y={i * 32} width="36" height="32" fill={INK} />
              ))}
              <path d="M0 0V224M72 0V224" stroke={INK} strokeWidth="5" />
            </g>
          </svg>
          {pair.map((r, i) => {
            const at = CLOSE_BY[i];
            const won = called && r.id === run.order[0];
            // Whoever is at the back would lose behind the winner's crown, where nobody sees it.
            const passed = called && !won && i === 0;
            return (
              <div key={r.id} className="fix-photo-racer" data-won={won ? "" : undefined} data-passed={passed ? "" : undefined} style={{ left: `${beforeTheLine(r.cast, at).toFixed(2)}rem`, top: `${at.top}rem`, fontSize: `${at.size}rem` }}>
                <div style={{ transform: `rotate(${at.turn}deg)` }}>
                  <Racer cast={r.cast} mood={!called ? "shock" : won ? "win" : "sad"} favorite={r.id === view.favorite} champion={won} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
