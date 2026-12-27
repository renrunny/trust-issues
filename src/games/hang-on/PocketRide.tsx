"use client";

/** The second shot: under way. The boat is far ahead, and the chain comes down the phone towards us. It is on the page before the wave comes, and the clock switches it on. */

import { useCallback, useMemo, useRef } from "react";
import type { PlayerId, TableView } from "@/hub/contract";
import type { Mood } from "@/hub/kit";
import { Gain, shoulder, useFrames } from "@/party";
import { clamp } from "@/party/rules";
import { isBoat, type Hold } from "./engine";
import { Figure, HAND, Limb, shapeFor, stretch, strike, Tag, useRefs, type Label } from "./pocket-figure";
import { freeArm, marksOf, nameAt, shin, sizeOf, WIDE, type PocketStage } from "./pocket-stage";
import { Deck, DRAWN, Foam, Slope, Stern, Wake } from "./pocket-world";
import type { View } from "./rules";
import { move, put } from "./scene";
import { onScene, type BoatId, type Pose } from "./stage";
import { INK } from "@/components/cast/ink";

/** Light on the water, going by. */
const GLINTS = Array.from({ length: 12 }, (_, i) => ({ x: ((i * 157) % 390) - 195, at: ((i * 41) % 100) / 100 }));
/** The boat, this far away. */
const FAR = 0.46;

export function PocketRide({ view, table, me, stage, past, labels }: { view: View; table: TableView; me: PlayerId; stage: PocketStage; past: (name: string) => boolean; labels: Readonly<Record<PlayerId, Label>> }) {
  const { holds, result } = view.show!;
  const { calm } = table;
  const { shore, times, slot, riding, tail } = stage;
  const last = useMemo(() => sizeOf(stage), [stage]);
  const shapes = useMemo(() => Object.fromEntries(riding.map((id) => [id, shapeFor(table.who(id).avatar)])), [riding, table]);
  const marks = useMemo(
    () => marksOf(stage, shapes, Object.fromEntries(riding.map((id) => [id, labels[id].half])), Object.fromEntries(riding.map((id) => [id, result.points[id] > 0 ? `+${result.points[id]}`.length : 1])), me),
    [stage, shapes, riding, labels, result, me],
  );
  const lanes = useMemo(() => stage.lanes.map((l) => ({ which: l.boat, x: l.x, half: l.half, first: riding.filter((id) => result.boat[id] === l.boat && result.depth[id] === 1) })), [stage, riding, result]);

  const figure = useRefs<HTMLDivElement>();
  const tag = useRefs<HTMLSpanElement>();
  const gain = useRefs<HTMLDivElement>();
  const limb = useRefs<HTMLDivElement>();
  const glove = useRefs<HTMLDivElement>();
  const boat = useRefs<HTMLDivElement>();
  const rope = useRefs<HTMLDivElement>();
  const thing = useRefs<HTMLDivElement>();
  const glint = useRefs<HTMLDivElement>();
  const whole = useRef<HTMLDivElement>(null);

  const draw = useCallback(
    (playhead: number) => {
      const t = calm ? stage.still(playhead) : playhead;
      const on = t >= times!.cut!;
      put(whole.current, "display", on ? "block" : "none");
      if (!on) return;
      const local = performance.now() / 1000;
      const since = t - times!.cut!;

      /** Whoever is nearer is in front. */
      const depthOf = (y: number) => 10 + Math.round(y / 4);
      const poses: Record<PlayerId, Pose> = {};
      const front: Record<PlayerId, number> = {};
      for (const id of riding) {
        const p = (poses[id] = stage.ride(id, t, local, calm));
        const swings = id === tail && !calm && t > times!.whip! && t < times!.points - 0.1;
        front[id] = swings || p.flip ? 204 : depthOf(p.y) + (p.lift > 0 && stage.hits[id] !== undefined && t >= stage.hits[id] ? 2 : 0);
        strike(figure.current[id], p, front[id]);
        const s = p.size * p.k;
        // No name until they are back in the water.
        const flung = stage.hits[id] !== undefined && t >= stage.hits[id] && (!p.wet || p.turn !== 0);
        put(tag.current[id], "display", flung || p.flip ? "none" : "block");
        put(tag.current[id], "z-index", swings ? "206" : "200");
        put(tag.current[id], "transform", `${move(nameAt(p.x, labels[id].half), p.wet ? p.y + 3 : p.y - p.lift - shin(s))} translateX(-50%)`);
        put(gain.current[id], "transform", move(p.x + marks[id].dx, p.y + marks[id].dy));
      }

      /* The boats far ahead, and the rope to whoever is first. */
      const bar: Partial<Record<BoatId, { x: number; y: number }>> = {};
      for (const { which, x, first } of lanes) {
        const y = shore.far + (calm ? 0 : Math.sin(since * 8) * 1.2);
        put(boat.current[which], "transform", move(x, y, ` scale(${FAR})`));
        const mid = first.reduce((sum, id) => sum + poses[id].x, 0) / first.length;
        const near = poses[first.reduce((a, b) => (slot[a].y <= slot[b].y ? a : b))];
        const end = { x: x + (mid - x) * 0.55, y: near.y - near.lift - 0.94 * near.size };
        bar[which] = end;
        stretch(rope.current[which], { x, y: y - 4 }, end);
      }

      /* Arms, pulled straight: to the rope, or to somebody's ankle. */
      const nth: Record<string, number> = {};
      for (const id of result.order) {
        const p = poses[id];
        if (!p) continue;
        const what: Hold = holds[id];
        const n = (nth[what] = (nth[what] ?? -1) + 1);
        const off = stage.hits[id] !== undefined && t >= stage.hits[id];
        put(limb.current[id], "display", off ? "none" : "block");
        put(glove.current[id], "display", off ? "none" : "block");
        if (off) continue;
        const aim = isBoat(what) ? bar[what]! : onScene(poses[what], { x: 100, y: 212 });
        const a = onScene(p, shoulder(table.who(id).avatar, aim.x >= p.x ? "r" : "l"));
        const goal = isBoat(what) ? { x: aim.x + (n ? (n % 2 ? 7 : -7) * Math.ceil(n / 2) : 0), y: aim.y } : { x: aim.x + (a.x > aim.x ? 1 : -1) * poses[what].size * (0.1 + 0.06 * n), y: aim.y };
        stretch(limb.current[id], a, goal, front[id] - 1);
        put(glove.current[id], "z-index", String(front[id] - 1));
        put(glove.current[id], "transform", move(goal.x, goal.y, ` rotate(${(Math.atan2(goal.y - a.y, goal.x - a.x) + Math.PI / 2).toFixed(3)}rad) scale(${((p.size * p.k * 1.02) / 200).toFixed(3)})`));
      }

      /* What comes the other way. */
      const c = stage.ahead(t, calm);
      for (const [key, el] of Object.entries(thing.current)) {
        put(el, "display", c ? "block" : "none");
        if (!c) continue;
        const ramp = key === "deck" ? null : stage.ramps[Number(key)];
        // Far away everything is close to the point where we are going.
        const x = ramp ? WIDE / 2 + (ramp.x - WIDE / 2) * clamp((c.y - shore.horizon) / (shore.first - shore.horizon), 0, 1) : WIDE / 2;
        put(el, "transform", move(x, c.y, ` scale(${((last * c.k) / DRAWN).toFixed(4)})`));
        put(el, "z-index", String(depthOf(c.y)));
      }
      GLINTS.forEach((g, i) => {
        const u = calm ? g.at : (g.at + since * 0.95) % 1;
        const k = u ** 2.3;
        put(glint.current[i], "transform", move(WIDE / 2 + g.x * (0.12 + 1.5 * k), shore.horizon + 6 + k * (shore.tall - shore.horizon + 20), ` scale(${(0.12 + 1.2 * k).toFixed(3)})`));
      });
    },
    [calm, stage, times, riding, tail, table, lanes, shore, slot, result, holds, last, figure, tag, gain, limb, glove, boat, rope, thing, glint, marks, labels],
  );
  useFrames(table, draw);

  const paid = past("points");
  const moodOf = (id: PlayerId): Mood => {
    if (past(`hit:${id}`)) return calm || past(`fell:${id}`) ? "deadpan" : "shock";
    if (view.sign === "bridge" && result.depth[id] >= 3 && past("enter")) return "shock";
    if (past(`up:${id}`) && !past(`down:${id}`)) return "shock";
    if (paid) return result.points[id] > 0 ? "win" : "deadpan";
    return id === tail && past("whip") ? "win" : "happy";
  };

  return (
    <div ref={whole} className="absolute inset-0" style={{ display: "none" }}>
      <svg className="hang-layer" style={{ zIndex: 2 }} aria-hidden>
        {lanes.map(({ which, x, half }) => (
          <Wake key={which} x={x} half={half * 0.87} shore={shore} />
        ))}
      </svg>
      {GLINTS.map((g, i) => (
        <div key={i} ref={(el) => void (glint.current[i] = el)} className="hang-glint" />
      ))}
      {lanes.map(({ which }) => (
        <div key={which} className="contents">
          <div ref={(el) => void (boat.current[which] = el)} className="party-at" style={{ zIndex: 6 }}>
            <svg viewBox="0 0 16 16" className="hang-prop" aria-hidden>
              <Foam wide={112} />
              <Stern which={which} mood="drive" />
            </svg>
          </div>
          <div ref={(el) => void (rope.current[which] = el)} className="hang-limb" data-rope="" style={{ zIndex: 7 }} />
        </div>
      ))}
      {(view.sign === "bridge" ? ["deck"] : stage.ramps.map((_, i) => `${i}`)).map((key) => (
        <div key={key} ref={(el) => void (thing.current[key] = el)} className="party-at" style={{ display: "none" }}>
          <svg viewBox="0 0 16 16" className="hang-prop" aria-hidden>
            {key === "deck" ? <Deck /> : <Slope half={stage.ramps[Number(key)].half} />}
          </svg>
        </div>
      ))}

      {riding.map((id) => {
        const { avatar } = table.who(id);
        const s = slot[id];
        const on = holds[id];
        const aim = isBoat(on) ? lanes.find((l) => l.which === on)!.x : slot[on].x;
        const off = past(`hit:${id}`);
        const right = aim >= s.x;
        const n = result.points[id] ?? 0;
        const free = off ? "hang" : freeArm(stage, shapes, id, right ? -1 : 1);
        return (
          <div key={id} className="contents">
            <Figure ref={(el) => void (figure.current[id] = el)} avatar={avatar} size={s.size} mood={moodOf(id)} l={right || off ? free : "none"} r={right && !off ? "none" : free} board={!off} foam={!calm && !off} calm={calm} />
            <Limb ref={(el) => void (limb.current[id] = el)} avatar={avatar} size={s.size} />
            <div ref={(el) => void (glove.current[id] = el)} className="party-at" style={{ display: "none" }}>
              <svg viewBox="0 0 16 16" className="hang-prop" aria-hidden>
                <path d={HAND} fill="#fff" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
              </svg>
            </div>
            <Tag ref={(el) => void (tag.current[id] = el)} label={labels[id]} me={id === me} z={200} />
            <div ref={(el) => void (gain.current[id] = el)} className="party-at" style={{ zIndex: 210 }}>
              {paid && (
                <span className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap">
                  <Gain n={n} size={marks[id].size / 16} />
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
