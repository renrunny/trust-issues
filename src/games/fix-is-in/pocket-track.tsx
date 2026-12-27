"use client";

/** Everything that moves along the track on a phone. The race plays it forwards, the tape backwards. */

import { useCallback, useMemo, useRef, useState } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TableView } from "@/hub/contract";
import { easeOut, ramp } from "@/party";
import { SHOW, type RunnerId } from "./engine";
import { thud } from "./noise";
import { PER, W, type PhoneStage } from "./pocket-stage";
import { PhoneMud, PhoneSky, PhoneTrack, REPEAT } from "./pocket-world";
import { Cloud, Rocket, setTrap, TrapArt, type TrapParts } from "./props";
import { Commentator, easeIn, highOf, Pennant, Prop, puffAt } from "./race";
import { Racer } from "./racer";
import type { RunView, View } from "./rules";
import { move, put, useDrawing } from "./scene";
import { GLOVE, OFFER } from "./track";
import { Banner, FinishLine, GateBar, GatePost, swing } from "./world";

type Found = Record<string, HTMLDivElement | null>;

/** My own flag, so that I find it again. */
const MINE = "#ffcc3d";
/** How large the commentator's box is, next to the TV's. */
const BOX = 0.5;

export function PhoneRace({ stage, h, view, run, table, me, time, line, rewinding = false }: { stage: PhoneStage; h: number; view: View; run: RunView; table: TableView; me: PlayerId; /** Which moment of the race the playhead stands for. */ time: (t: number) => number; line?: string | null; rewinding?: boolean }) {
  const { field, favorite, course } = view;
  const { calm } = table;
  const backers = view.backers!;
  const { lanes, traps, times, ground } = stage;
  const { far, near } = ground;
  const deep = near - far;
  const tilt = (stage.leanAt(far) - stage.leanAt(near)) / deep;

  /** How many changes of looks have been. Everything else moves without React. */
  const [seg, setSeg] = useState(0);
  const segNow = useRef(0);

  const world = useRef<HTMLDivElement>(null);
  const tents = useRef<SVGSVGElement>(null);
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

  /** Little clouds: when, where, how far they drift and how big. */
  const clouds = useMemo(() => {
    const out: { key: string; at: number; long: number; x: number; go: number; y: number; r: number; runner: RunnerId; mud: boolean }[] = [];
    for (const f of run.falls) {
      const l = lanes[f.runner];
      const from = times.at(f.at);
      const x = f.spot * PER + l.dx;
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
      for (let i = 0; i < 7; i++) {
        const at = from + i * 0.26;
        out.push({ key: `rocket:${i}`, at, long: 0.8, x: stage.place(rocket.runner, at).x - l.size * 0.75, go: -14, y: l.y - l.size * 0.45, r: l.size * 0.46, runner: rocket.runner, mud: false });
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
      const zoom = calm ? 1 : stage.zoom(t);
      const over = t >= times.called;
      // Whoever is being tripped goes in front of everybody, with their hedge and their flag; at the end, whoever won.
      const star = over ? run.order[0] : rewinding ? null : stage.star(t);
      const eye = stage.eye(t);
      put(world.current, "transform", `${move(eye.x * (1 - zoom), eye.y * (1 - zoom))} scale(${zoom.toFixed(3)})`);
      put(tents.current, "transform", move(calm ? 0 : -Math.min(330, cam * 0.12), 0));
      // In calm mode the ground stays where it is, and what stands on it fades from one place to the next.
      put(dirt.current, "transform", move(calm ? 0 : -(((cam % REPEAT) + REPEAT) % REPEAT), 0));
      const fade = (el: HTMLElement | SVGElement | null | undefined, k = 1) => put(el, "opacity", ((still?.seen ?? 1) * k).toFixed(2));
      if (course.mud && mud.current) {
        const x = course.mud[0] * PER - 40 - cam;
        put(mud.current, "display", x < W && x > -(course.mud[1] - course.mud[0]) * PER - 90 ? "block" : "none");
        put(mud.current, "transform", move(x, 0));
        if (calm) fade(mud.current);
      }
      const show = (key: string, x: number, y: number, reach: number, extra = "") => {
        const el = prop.current[key];
        const seen = x > -reach && x < W + reach;
        put(el, "display", seen ? "block" : "none");
        if (!seen) return;
        put(el, "transform", move(x, y, extra));
        if (calm) fade(el);
      };
      const gate = 64 + stage.leanAt(far) - cam;
      const open = calm ? (t >= SHOW.gate ? 1 : 0) : easeOut(ramp(t, SHOW.gate - 0.06, SHOW.gate + 0.34));
      show("bar", gate, far - 4, 260, swing(open, tilt));
      show("post", gate, far - 4, 160, " scale(0.72)");
      const line100 = 100 * PER + stage.leanAt(far) - cam;
      show("line", line100, far, 200);
      show("banner", line100 - 4, far, 180, " scale(0.62)");

      const depth = (id: RunnerId) => (id === star ? 70 : 10 + lanes[id].i * 10);
      for (const trap of traps) {
        show(trap.key, trap.x - cam, trap.lane.y, 300);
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
        const seen = x > -lane.size * 1.6 && x < W + lane.size * 1.6;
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
        // Whoever drops out of the picture leaves a flag at the edge of it, on whichever side.
        const post = flag.current[id];
        if (post) {
          const low = (1 - p.k) * 70;
          const by = x - lane.size * 0.27 * p.k - low * 0.6;
          const shown = rewinding && !over ? 1 : stage.flag(id, t);
          put(post, "display", shown > 0 ? "block" : "none");
          if (shown > 0) {
            const at = Math.max(34, Math.min(W - 26, by));
            put(stakes.current[id], "display", at !== by || over ? "block" : "none");
            // It goes up with whoever goes head over heels, and over the crown of whoever has won.
            const up = p.lift * (p.spin ? 1 : 0.15) + (over && id === star ? lane.size * 0.25 * easeOut(ramp(t, times.called, times.called + 0.35)) : 0);
            put(post, "transform", move(at, p.y + low - up, ` rotate(${Math.max(-6, Math.min(6, -p.turn * 0.5)).toFixed(2)}deg) scale(${p.k.toFixed(3)})`));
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
          const from = { x: 128, y: far - 58 - 10 * Math.sin(ramp(t, at - OFFER, at - OFFER + 0.35) * Math.PI) };
          const e = easeIn(k);
          put(prop.current.rocket, "transform", move(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e - 40 * Math.sin(k * Math.PI), ` rotate(${(Math.sin(k * Math.PI) * -14).toFixed(1)}deg) scale(${(0.8 - 0.14 * k).toFixed(2)})`));
          if (calm) fade(prop.current.rocket);
        }
      }
    },
    [stage, time, calm, field, lanes, traps, times, clouds, rocket, run, rewinding, course, far, tilt],
  );
  useDrawing(table, draw);

  const now = seg ? stage.changes[seg - 1] + 0.001 : 0;
  const known = now >= times.called;
  const holding = !!rocket && now >= times.at(rocket.at) - OFFER && now < times.at(rocket.at);
  const stake = useCallback((id: RunnerId, el: SVGGElement | null) => void (stakes.current[id] = el), []);

  /* Nothing in these two ever looks any different, so React is only asked once. */
  const scenery = useMemo(
    () => (
      <>
        <PhoneTrack ref={dirt} course={course} far={far} near={near} h={h} lanes={Object.values(lanes)} />
        <PhoneMud ref={mud} course={course} far={far} near={near} />
        <Prop z={6} ref={(el) => void (prop.current.line = el)}>
          <FinishLine deep={deep - 6} lean={tilt} />
        </Prop>
        <Prop z={7} ref={(el) => void (prop.current.banner = el)}>
          <Banner />
        </Prop>
        <Prop z={8} ref={(el) => void (prop.current.post = el)}>
          <GatePost />
        </Prop>
        <Prop z={9} ref={(el) => void (prop.current.bar = el)}>
          <GateBar deep={deep} />
        </Prop>
      </>
    ),
    [course, far, near, h, lanes, deep, tilt],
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
      <PhoneSky course={course} h={h} far={far} tents={tents} />
      <div ref={world} className="fix-p-layer" style={{ zIndex: 2, transformOrigin: "0 0" }}>
        {scenery}
        {/* He never leaves his box, and the box never leaves the picture. */}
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
                  {/* My own face first, on a flag of another color. */}
                  <Pennant id={r.id} faces={[...owners].sort((a, b) => Number(b === me) - Number(a === me)).map((id) => table.who(id).avatar).join()} mood={look.fans} size={lane.size} high={highOf(r.cast, lane.size)} cloth={owners.includes(me) ? MINE : undefined} stake={stake} />
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="party-at" style={{ zIndex: 1, transform: `${move(0, far + 4 - 236 * BOX)} scale(${BOX})`, transformOrigin: "0 0" }}>
        <Commentator cast={view.voice} line={line} holds={holding} />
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
