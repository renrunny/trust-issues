"use client";

/** One mistake with the whole stage to itself: what somebody ordered, what somebody brought, and a lid in between. */

import { useCallback, useRef } from "react";
import { Glove, memberOf } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import type { TableView } from "@/hub/contract";
import { At, easeBack, easeInOut, easeOut, ems, lerp, Paint, place, ramp, SCENE, shoulder, useFrames } from "@/party";
import { Food } from "./dishes";
import { showTimes } from "./engine";
import { put } from "./moments";
import { Diner, TURN } from "./people";
import { Flag, Lid, Plate, Tray } from "./plates";
import type { FoodView, PlateView, View } from "./rules";
import { AFTER } from "./script";
import { CLOSE, ENTER, LEAVE } from "./stage";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const WIDE = 240 * CLOSE.scale;

/** Our table from a chair's height: the edge, and the cloth hanging down in front of us. The words are printed on it. */
const HEM = Array.from({ length: 27 }, (_, i) => `q50 ${i % 2 ? 8 : 18} 100 0`).join("");
export function Counter() {
  const { edge } = CLOSE;
  return (
    <Paint>
      <path d={`M-700 ${edge}V520${HEM}V${edge}z`} fill="#e6d3b0" {...ink} />
      <path d={`M-740 ${edge}V368Q608 330 1956 368V${edge}z`} fill="#f5e8cf" {...ink} />
      <path d={`M30 ${edge + 16}q-8 34 -4 66M1186 ${edge + 16}q8 34 4 66M588 ${edge + 20}v50`} fill="none" stroke="#c9b088" strokeWidth="6" strokeLinecap="round" />
    </Paint>
  );
}

/** "Gran ordered" and, large, "seven bears". A word that is wrong gets a line under it. */
function Words({ who, food, testid, wrong = {} }: { who: string; food: FoodView; testid: string; wrong?: { number?: boolean; dish?: boolean } }) {
  const size = Math.min(3.3, 26 / (ems(food.text) * 1.02));
  return (
    <div className="eleven-pears-words" data-testid={testid} style={{ fontSize: `${size}rem` }}>
      <small style={{ fontSize: `${Math.min(1.6, 25 / ems(who))}rem` }}>{who} </small>
      <span className="eleven-pears-word" data-wrong={wrong.number ? "" : undefined}>
        {food.number.word}
      </span>{" "}
      <span className="eleven-pears-word" data-wrong={wrong.dish ? "" : undefined}>
        {food.dish.word}
      </span>
    </div>
  );
}

/** Beat `i` of the show, which is a wrong one. */
export function Closeup({ view, table, i, past }: { view: View; table: TableView; i: number; past: (name: string) => boolean }) {
  const { calm } = table;
  const show = view.show!;
  const beat = show.beats[i];
  const plate = show.plates[beat.plates[0]];
  const times = showTimes(show.beats);
  const at = times.at[i];
  /** From the start of the beat until the lid goes up. */
  const wait = times.lids[i] - at;
  /** The last one stays until the points, and is still on the table then. */
  const end = i + 1 < show.beats.length ? times.at[i + 1] : Infinity;
  const guest = table.who(plate.guest);
  const waiter = table.who(plate.waiter);
  const lidUp = past(`lid:${i}`);
  const gasp = past(`gasp:${i}`);
  const stare = past(`stare:${i}`);
  const served = plate.served!;

  // Each side of the picture comes in two layers, with the table in between.
  const people = useRef<(HTMLDivElement | null)[]>([]);
  const plates = useRef<(HTMLDivElement | null)[]>([]);
  /** What was brought, and its name. There from the start, only unseen: an old laptop must not have to draw forty bears while the lid flies. */
  const dish = useRef<(SVGGElement | null)[]>([]);
  const told = useRef<HTMLDivElement>(null);
  const bow = useRef<HTMLDivElement>(null);
  const lid = useRef<HTMLDivElement>(null);
  const arm = useRef<SVGGElement>(null);
  const head = useRef<SVGGElement>(null);

  const m = memberOf(waiter.avatar);
  const joint = shoulder(waiter.avatar, "l");
  const unit = CLOSE.waiter.size / 200;
  const sx = (joint.x - 100) * unit;
  const sy = (joint.y - 228) * unit;

  const draw = useCallback(
    (t: number) => {
      const u = t - at;
      const inn = calm ? 1 : easeOut(ramp(u, 0, ENTER));
      const out = calm || end === Infinity ? 0 : ramp(t, end - LEAVE, end) ** 2;
      const off = 620 * (1 - inn + out);
      const fade = calm ? Math.min(ramp(u, 0, 0.2), end === Infinity ? 1 : 1 - ramp(t, end - LEAVE, end)) : 1;
      for (const layer of [people.current, plates.current]) {
        layer.forEach((side, k) => {
          put(side, "transform", place(k ? off : -off, 0));
          put(side, "opacity", fade.toFixed(2));
        });
      }

      for (const g of dish.current) put(g, "opacity", u >= wait ? "1" : "0");
      put(told.current, "opacity", u >= wait + AFTER.told ? "1" : "0");

      // A bow, small and not at all sorry.
      const dip = calm ? 0 : easeInOut(ramp(u, wait + 0.4, wait + 0.7)) - easeInOut(ramp(u, wait + 0.95, wait + 1.25));
      const lean = -7 * dip;
      put(bow.current, "transform", `rotate(${lean.toFixed(2)}deg)`);
      const a = (lean * Math.PI) / 180;
      const from = { x: CLOSE.waiter.x + sx * Math.cos(a) - sy * Math.sin(a), y: CLOSE.waiter.y + sx * Math.sin(a) + sy * Math.cos(a) };

      // The hand finds the knob, waits, presses once, and up it goes.
      const reach = calm ? 1 : easeInOut(ramp(u, 0.28, 0.58));
      const press = calm ? 0 : ramp(u, wait - 0.24, wait - 0.06) - ramp(u, wait - 0.06, wait + 0.03);
      const up = calm ? (u >= wait ? 1 : 0) : easeBack(ramp(u, wait - 0.02, wait + 0.32));
      const x = lerp(CLOSE.brought, CLOSE.lifted.x, up);
      const y = lerp(CLOSE.y, CLOSE.lifted.y, up);
      const k = lerp(1, CLOSE.lifted.scale / CLOSE.scale, up);
      const turn = lerp(0, CLOSE.lifted.turn, up);
      put(lid.current, "transform", place(x, y, `rotate(${turn.toFixed(2)}deg) scale(${k.toFixed(3)}, ${(k * (1 - 0.09 * press)).toFixed(3)})`));

      const high = -163 * CLOSE.scale * k * (1 - 0.09 * press);
      const r = (turn * Math.PI) / 180;
      const knob = { x: x - high * Math.sin(r), y: y + high * Math.cos(r) };
      const rest = { x: CLOSE.waiter.x - 104, y: CLOSE.y - 52 };
      const hand = { x: lerp(rest.x, knob.x, reach), y: lerp(rest.y, knob.y, reach) - 26 * Math.sin(reach * Math.PI) };
      const bend = { x: (from.x + hand.x) / 2 - 10 * up, y: Math.max(from.y, hand.y) - 60 * reach + 40 * (1 - reach) };
      const g = arm.current;
      if (g) {
        const d = `M${from.x.toFixed(1)} ${from.y.toFixed(1)}Q${bend.x.toFixed(1)} ${bend.y.toFixed(1)} ${hand.x.toFixed(1)} ${hand.y.toFixed(1)}`;
        put(g.children[0].children[0] as SVGElement, "d", d);
        put(g.children[0].children[1] as SVGElement, "d", d);
        put(g.children[1] as SVGElement, "at", `translate(${hand.x.toFixed(1)} ${hand.y.toFixed(1)}) rotate(${(-28 + turn).toFixed(1)}) scale(1.5)`);
      }

      // The slow turn of a head.
      const slow = calm ? (u > wait + AFTER.stare ? 1 : 0) : easeInOut(ramp(u, wait + AFTER.stare, wait + AFTER.stare + 0.35));
      put(head.current, "transform", `translateX(${(slow * TURN).toFixed(1)}px)`);
    },
    [at, wait, end, calm, sx, sy],
  );
  useFrames(table, draw);

  const wrong = past(`mark:${i}`) ? { number: plate.match === "dish" || plate.match === "none", dish: plate.match === "number" || plate.match === "none" } : {};

  return (
    <>
      <div ref={(el) => void (people.current[0] = el)} className="party-at" style={{ zIndex: 3, opacity: 0 }}>
        <At x={CLOSE.guest.x} y={CLOSE.guest.y}>
          <div style={{ fontSize: `${CLOSE.guest.size / 16}rem` }}>
            <Diner index={guest.avatar} head={head} mood={stare ? "glare" : gasp ? "shock" : "happy"} l={stare ? "hang" : gasp ? "mouth" : "chest"} r={stare ? "hang" : gasp ? "mouth" : "chest"} napkin />
          </div>
        </At>
      </div>
      <div ref={(el) => void (people.current[1] = el)} className="party-at" style={{ zIndex: 3, opacity: 0 }}>
        <At x={CLOSE.waiter.x} y={CLOSE.waiter.y}>
          <div ref={bow} style={{ transformOrigin: "50% 100%", fontSize: `${CLOSE.waiter.size / 16}rem` }}>
            <Diner index={waiter.avatar} mood={lidUp ? "happy" : "sly"} look={-1} turned={lidUp ? 0.35 : 0.8} tie l="none" r="hip" />
          </div>
        </At>
      </div>
      <div ref={(el) => void (plates.current[0] = el)} className="party-at" style={{ zIndex: 5, opacity: 0 }}>
        <At x={CLOSE.ordered} y={CLOSE.y}>
          <Tray w={WIDE}>
            <Plate />
            <Food food={plate.ordered} />
          </Tray>
        </At>
        <At x={CLOSE.ordered} y={CLOSE.edge + 9} from="top">
          <Words who={`${guest.name} ordered`} food={plate.ordered} testid="ordered" />
        </At>
      </div>
      <div ref={(el) => void (plates.current[1] = el)} className="party-at" style={{ zIndex: 5, opacity: 0 }}>
        <At x={CLOSE.brought} y={CLOSE.y}>
          <Tray w={WIDE}>
            <Plate />
            <g ref={(el) => void (dish.current[0] = el)} opacity="0">
              <Food food={served} bare />
            </g>
          </Tray>
        </At>
        <At x={CLOSE.brought} y={CLOSE.edge + 9} from="top">
          <div ref={told} style={{ opacity: 0 }}>
            <Words who={`${waiter.name} brought`} food={served} testid="brought" wrong={wrong} />
          </div>
        </At>
        <div ref={lid} className="party-at">
          <Tray w={WIDE}>
            <Lid />
          </Tray>
        </div>
        <svg viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} className="eleven-pears-arm" aria-hidden>
          <g ref={arm}>
            <g fill="none" strokeLinecap="round">
              <path stroke={INK} strokeWidth="20" />
              <path stroke={m.limb} strokeWidth="9.5" />
            </g>
            <g>
              <Glove x={0} y={0} />
            </g>
          </g>
        </svg>
        {/* Whoever's arm that is, the number is in front of it: often it is all that is wrong. */}
        <At x={CLOSE.brought} y={CLOSE.y}>
          <Tray w={WIDE}>
            <g ref={(el) => void (dish.current[1] = el)} opacity="0">
              <Flag sign={served.number.sign} />
            </g>
          </Tray>
        </At>
      </div>
      {beat.note && past("note") && (
        <At x={592} y={CLOSE.edge + 4} z={12}>
          <p className="eleven-pears-note" data-testid="note">
            {beat.note}
          </p>
        </At>
      )}
    </>
  );
}

/** While the points are paid: the last two plates and the kitchen's card, still there, because everybody is still talking about them. */
export function Remains({ plate, note, small }: { plate: PlateView; note?: string; small: boolean }) {
  const width = (food: FoodView) => Math.min(small ? 176 : 214, food.number.pile > 10 ? 150 : food.number.pile > 4 ? 184 : 214);
  return (
    <>
      {([plate.ordered, plate.served] as const).map(
        (food, i) =>
          food && (
            <At key={i} x={608 + (i ? 330 : -330)} y={424} z={40}>
              <Tray w={width(food)}>
                <Plate />
                <Food food={food} />
              </Tray>
            </At>
          ),
      )}
      {note && (
        <At x={608} y={452} z={44}>
          <p className="eleven-pears-note" data-testid="note" style={{ animation: "none" }}>
            {note}
          </p>
        </At>
      )}
    </>
  );
}
