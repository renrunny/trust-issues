"use client";

/** Closing time. The light is on the winner, everybody else is on their way out, and the kitchen has one more plate. */

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { PlayerId, TableView } from "@/hub/contract";
import { At, ems, fx, marimba, NameTag, Paint, ranked, Scene, useMusic } from "@/party";
import { shortName } from "@/party/rules";
import { AMOUNTS, DISHES } from "./content";
import { Food } from "./dishes";
import { Diner } from "./people";
import { Lid, Plate, Tray } from "./plates";
import type { FoodView, PlateView, View } from "./rules";
import { Beams, Dusk, Lamp, Painting, Table } from "./world";

/** Nobody has ordered these all evening. */
const ELEVEN_PEARS: FoodView = { number: { id: "11", ...AMOUNTS["11"] }, dish: { id: "pears", word: DISHES.pears.word }, text: "eleven pears" };

/** Seconds after the lights went down until the last lid goes up. */
const SURPRISE = 2.2;

/** A heap is higher than it is wide, and the frame is not. The tallest dish just fits: darts. */
const framed = ({ number: { pile } }: FoodView): number => (pile > 4 ? 80 : pile > 2 ? 96 : 106);

/** The frame on the wall, in rem. Georgia is a tenth wider than the type that ems() knows. */
const FRAME = 29.5;
const captionSize = (rows: readonly string[]): number => Math.min(1.6, (FRAME - 1.5) / (Math.max(...rows.map(ems)) * 1.1));

/** What is in the frame, in two rows. A third would run into the plates, so a long one takes the numbers from their flags, and then the names get short. */
function caption({ guest, waiter, ordered, served }: PlateView, table: TableView): string[] {
  const full = (id: PlayerId) => table.who(id).name;
  const short = (id: PlayerId) => shortName(full(id), table.seats.map((s) => s.name));
  const signed = ({ number, dish }: FoodView) => `${number.sign} ${dish.word}`;
  const rows = (name: (id: PlayerId) => string, say: (food: FoodView) => string) => [`${name(guest)} ordered ${say(ordered)}.`, `${name(waiter)} brought ${say(served!)}.`];
  return [rows(full, (food) => food.text), rows(full, signed)].find((r) => captionSize(r) >= 1.4) ?? rows(short, signed);
}

export function Closing({ view, table }: { view: View; table: TableView }) {
  const { calm, paused } = table;
  const { night, scores } = view;
  const [up, setUp] = useState(false);
  useEffect(() => {
    if (up || paused) return;
    const timer = setTimeout(() => {
      setUp(true);
      fx.whoosh(0, 0.35, 0.2);
      [72, 76, 79, 84].forEach((n, i) => marimba(n, 0.3 + i * 0.11, 0.35));
    }, SURPRISE * 1000);
    return () => clearTimeout(timer);
  }, [up, paused]);
  useMusic(table, "bossa", "easy");

  // The last order has left nothing but the table. Everything around it and on it fades in. Not a css animation: calm rooms get this one too.
  const around = useRef<HTMLDivElement>(null);
  const ontop = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    for (const el of [around.current, ontop.current]) el?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: "ease-out" });
  }, []);

  const { sitting, left, right } = useMemo(() => {
    const line = ranked(table, scores);
    // Without a single point nobody sits in the light. More than three don't fit there.
    const best = line.filter((s) => s.place === 1 && s.points > 0);
    const at = best.length <= 3 ? best : [];
    const rest = line.filter((s) => !at.includes(s));
    return { sitting: at.map((s) => s.id), left: rest.filter((_, i) => i % 2 === 0).map((s) => s.id), right: rest.filter((_, i) => i % 2 === 1).map((s) => s.id) };
  }, [table, scores]);

  const many = Math.max(left.length, right.length);
  const small = many > 3 ? 148 : many > 2 ? 168 : many > 1 ? 184 : 196;
  /** From the wall towards the light, the better ones closer to it. */
  const stand = (i: number, of: number, side: 1 | -1) => ({
    x: 608 + side * (of === 1 ? 272 : 262 + ((of > 3 ? 296 : 246) * i) / (of - 1)),
    // As high as the slate and the frame allow. Three or more stand zigzag, lower only where the table is lower too.
    y: 190 + small * (1.11 + (of > 2 ? [0.08, 0, 0.28, 0.04, 0.3][i] : 0)),
    back: of > 2 && i % 2 === 1,
  });
  const winner = [0, 300, 232, 196][sitting.length];
  /** So that the lid in front of them stays below their mouths, and nobody's round bottom shows above the table. */
  const deep = [0, 422, 404, 388][sitting.length];
  const apart = sitting.length > 2 ? 158 : 184;
  /** Name cards need more room than their owners do, or a long name would get too small to read. */
  const cards = sitting.length > 2 ? 190 : 206;
  const across = (i: number, step: number) => 608 + (i - (sitting.length - 1) / 2) * step;
  const face = (id: PlayerId) => table.who(id).avatar;
  const best = night?.best;
  const told = best?.served ? caption(best, table) : [];
  const asleep = !Object.values(scores).some((n) => n > 0);
  /** Nobody sits in the light: nobody has a point, or too many have won. Then it isn't dark for anybody. */
  const alone = !sitting.length;
  const dark = !alone || asleep;

  return (
    <Scene>
      <Lamp dark={dark} />
      <div ref={around} className="eleven-pears-layer">
        {night?.slate && (
          <At x={214} y={14} z={19} from="top">
            <div className="eleven-pears-slate" data-testid="slate" style={{ width: "23rem", height: "8.6rem", padding: "0 1.1rem", fontSize: `${night.slate.length > 44 ? 1.5 : 1.75}rem` }}>
              {night.slate}
            </div>
          </At>
        )}
        {best?.served ? (
          <At x={974} y={4} z={19} from="top">
            <div className="eleven-pears-frame" style={{ width: `${FRAME}rem`, height: "10.6rem", overflow: "hidden" }}>
              <div style={{ position: "absolute", left: "8rem", top: "4.95rem" }}>
                <Tray w={framed(best.ordered)}>
                  <Plate />
                  <Food food={best.ordered} />
                </Tray>
              </div>
              <div style={{ position: "absolute", left: "20.9rem", top: "4.95rem" }}>
                <Tray w={framed(best.served)}>
                  <Plate />
                  <Food food={best.served} />
                </Tray>
              </div>
              <p style={{ fontSize: `${Math.max(1.4, captionSize(told))}rem` }}>
                {told.map((row) => (
                  <span key={row}>{row}</span>
                ))}
              </p>
            </div>
          </At>
        ) : (
          <Paint>
            <Painting />
          </Paint>
        )}
        {[...left.map((id, i) => ({ id, ...stand(i, left.length, -1), look: 1 as const })), ...right.map((id, i) => ({ id, ...stand(i, right.length, 1), look: -1 as const }))].map(({ id, x, y, look, back }) => (
          <At key={id} x={x} y={y} z={back ? 10 : 12}>
            <div style={{ fontSize: `${small / 16}rem` }}>
              <Diner index={face(id)} mood={asleep ? "asleep" : !up ? "idle" : alone ? "happy" : "shock"} look={look} turned={0.9} l={alone && up && !asleep ? "up" : "hang"} r={alone && up && !asleep ? "up" : "hang"} legs />
            </div>
          </At>
        ))}
        <div className="eleven-pears-layer" style={{ zIndex: 18 }}>
          <Dusk on={dark} soft />
        </div>
        {dark && (
          <div className="eleven-pears-layer" style={{ zIndex: 20 }}>
            <Beams to={[{ x: 608, y: alone ? 340 : 150, r: sitting.length > 1 ? 80 + 79 * (sitting.length - 1) : 116 }]} />
          </div>
        )}
        {sitting.map((id, i) => (
          <At key={id} x={across(i, apart)} y={deep} z={22}>
            <div className="eleven-pears-sway" data-cheer={up && !calm ? "" : undefined} style={{ fontSize: `${winner / 16}rem` }}>
              <Diner index={face(id)} mood="win" l="up" r="up" napkin />
            </div>
          </At>
        ))}
      </div>

      <div className="eleven-pears-layer" style={{ zIndex: 30 }}>
        <Table />
      </div>

      <div ref={ontop} className="eleven-pears-layer" style={{ zIndex: 36 }}>
        <At x={608} y={444}>
          <Tray w={246}>
            <Plate />
            {up && <Food food={ELEVEN_PEARS} />}
            <g transform="translate(100 146) scale(.84) translate(-100 -146)">
              <g className="eleven-pears-lid" data-fly={up ? "" : undefined}>
                <Lid />
              </g>
            </g>
          </Tray>
        </At>
        {sitting.map((id, i) => (
          <At key={id} x={across(i, cards)} y={456} from="top">
            <NameTag table={table} id={id} width={sitting.length > 1 ? cards - 6 : 300} size={1.8} className="eleven-pears-card" />
          </At>
        ))}
      </div>
    </Scene>
  );
}
