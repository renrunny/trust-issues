"use client";

/** The end of the way: he lies in his dent, everybody gets a sign, and one of them stays behind as a pillow. */

import { useCallback, useMemo, useRef, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TvProps } from "@/hub/contract";
import { cx, ems } from "@/hub/kit";
import { easeInOut, easeOut, fx, Gain, Line, NameTag, place, Puppet, ramp, SCENE, Scene, useDrone, useFrames } from "@/party";
import { Cut, FUR, FurArm, Mattress } from "./Bear";
import { useMoments, useNow } from "./clock";
import { METRONOME_BONUS, signTimes } from "./engine";
import type { View } from "./rules";
import { Lying, Sleeper, Zeds, type Pose } from "./Sleeper";
import { night } from "./sounds";
import { SIGN, signNote } from "./words";
import { HOME } from "./world";

const rem = (n: number) => `${n / 16}rem`;
type Sign = NonNullable<View["signs"]>[number];

interface Row {
  size: number;
  /** Width of a sign. */
  board: number;
  /** Few enough for a sign with a note on it. The others are read out one after the other. */
  notes: boolean;
  at: { x: number; y: number }[];
  bear: { x: number; y: number; k: number };
}

/** One row of people in front of the bear, two when it gets crowded. */
function rows(n: number): Row {
  const line = (k: number, y: number, gap: number) => Array.from({ length: k }, (_, i) => ({ x: SCENE.w / 2 + (i - (k - 1) / 2) * gap, y }));
  if (n <= 4) return { size: 212, board: 268, notes: true, at: line(n, 480, 292), bear: { x: 776, y: 336, k: 0.94 } };
  if (n <= 6) return { size: 184, board: 1130 / n, notes: false, at: line(n, 480, 1176 / n), bear: { x: 776, y: 336, k: 0.94 } };
  const back = Math.floor(n / 2);
  return { size: 140, board: 206, notes: false, at: [...line(back, 370, 226), ...line(n - back, 510, 226)], bear: { x: 748, y: 262, k: 0.72 } };
}

function Board({ sign, i, width, notes, name }: { sign: Sign; i: number; width: number; notes: boolean; /** In a crowd there is no room for it anywhere else. */ name?: string }) {
  const title = SIGN[sign.type];
  const wide = (width - 30) / 16 / (ems(title) * 1.12);
  const lines = wide < 1.45 ? 2 : 1;
  const longest = Math.max(...title.split(" ").map(ems));
  const size = lines === 1 ? Math.min(2, wide) : Math.max(1.4, Math.min(1.75, (width - 26) / 16 / Math.max(longest * 1.1, ems(title) * 0.66)));
  return (
    <div className="heavy-board" style={{ width: rem(width), minHeight: rem(notes || name ? 88 : 62), padding: "0.35rem 0.5rem 0.6rem" }}>
      {name && <span className="text-[1.4rem] whitespace-nowrap">{name}</span>}
      <b style={{ fontSize: `${size}rem` }}>{title}</b>
      {notes && <span className="text-[1.4rem]">{signNote(sign, i)}</span>}
    </div>
  );
}

export function Clearing({ view, table }: TvProps<View>) {
  const { bear, phase } = view;
  const calm = table.calm;
  const over = phase === "over";
  const signs = useMemo(() => view.signs ?? [], [view.signs]);
  const ids = useMemo(() => table.seats.filter((s) => signs.some((x) => x.id === s.id)).map((s) => s.id), [table.seats, signs]);
  const plan = rows(ids.length);
  const playing = useNow(view, table);
  // The hub's clock stands still once the game is over, so the end runs on its own.
  const opened = useRef<number | null>(null);
  const now = useCallback(() => {
    if (!over) return playing();
    opened.current ??= performance.now();
    return (performance.now() - opened.current) / 1000;
  }, [over, playing]);

  const times = signTimes(signs.length);
  const cues = useMemo(() => {
    const list: { at: number; id: string; run: () => void }[] = [];
    if (!over) times.signs.forEach((at, i) => list.push({ at, id: `sign${i}`, run: () => (signs[i].type === "metronome" ? (fx.knock(0, 0.5), fx.ding(0.12, 0.3)) : fx.knock(0, 0.35 + i * 0.03)) }));
    if (!bear.watching) {
      const first = over ? 0.6 : 0.3;
      for (let k = 0; k < (over ? 6 : 3); k++) {
        const at = first + k * 3.2;
        list.push({ at, id: "in", run: () => night.breatheIn(bear.stir) }, { at: at + 1.1, id: "out", run: () => night.breatheOut(bear.stir) });
      }
    }
    return list.sort((a, b) => a.at - b.at);
  }, [over, times.signs, signs, bear]);
  const n = useMoments(
    now,
    cues.map((c) => c.at),
    (i) => cues[i]?.run(),
    phase,
  );
  const up = over ? signs.length : signs.filter((_, i) => cues.findIndex((c) => c.id === `sign${i}`) < n).length;
  useDrone(table, !over, "wind", 480, 0.05);

  /** The winners are who the hub says they are, but nobody is a winner with nothing. */
  const best = over ? (table.results?.places.filter((p) => p.place === 1 && (p.score ?? 0) > 0).map((p) => p.id) ?? []) : [];
  const pillows = ids.filter((id) => best.includes(id));

  const pose: Pose = bear.watching ? { as: "sit", stir: 0, at: [0, 0.3] } : { as: "lie", stir: over ? Math.min(bear.stir, 3) : bear.stir };
  const poked = !over && !bear.watching && bear.stir >= 4 ? (bear.near && ids.includes(bear.near) ? bear.near : (ids[0] ?? null)) : null;

  const belly = useRef<SVGSVGElement>(null);
  const chest = useRef<SVGSVGElement>(null);
  const curtain = useRef<HTMLDivElement>(null);
  const ears = useRef<SVGSVGElement>(null);
  const figures = useRef<Record<PlayerId, HTMLDivElement | null>>({});
  const drops = useRef<Record<PlayerId, HTMLDivElement | null>>({});
  const draw = useCallback(() => {
    const t = now();
    const s = (((t - (over ? 0.6 : 0.3)) % 3.2) + 3.2) % 3.2;
    const breath = bear.watching ? 0 : s < 1.1 ? easeInOut(ramp(s, 0, 0.9)) : 1 - easeInOut(ramp(s, 1.1, 2.3));
    if (belly.current) belly.current.style.transform = `scale(${1 + breath * 0.012}, ${1 + breath * 0.055})`;
    if (chest.current) chest.current.style.transform = `translateY(${rem(-breath * 6)})`;
    if (curtain.current) curtain.current.style.opacity = over ? "1" : String(ramp(t, 0.05, 0.6));
    ids.forEach((id, i) => {
      const { x, y } = plan.at[i];
      const figure = figures.current[id];
      if (figure && !pillows.includes(id)) {
        // Off home, on tiptoe, one after the other from the left.
        const from = 0.9 + (ids.length > 6 ? i % 5 : i) * 0.3;
        const gone = over ? Math.max(0, t - from) : 0;
        const step = gone > 0 && !calm ? Math.abs(Math.sin(gone * 8)) * 12 : 0;
        figure.style.transform = place(calm ? x : x - gone * 235, y - step);
        figure.style.opacity = calm && over ? String(1 - ramp(t, 1.5, 3)) : "1";
      }
      const drop = drops.current[id];
      const k = signs.findIndex((q) => q.id === id);
      if (drop && k >= 0) {
        const fall = over ? 1 : ramp(t, times.signs[k] - 0.12, times.signs[k] + 0.02);
        const swing = !over && !calm && t > times.signs[k] ? Math.sin((t - times.signs[k]) * 13) * 6 * Math.exp(-(t - times.signs[k]) * 3.4) : 0;
        drop.style.opacity = calm ? String(over ? 1 : ramp(t, times.signs[k], times.signs[k] + 0.4)) : fall > 0 ? "1" : "0";
        drop.style.transform = `translateX(-50%) translateY(${rem(calm ? 0 : (1 - easeOut(fall)) * -260)}) rotate(${swing}deg)`;
      }
    });
    if (ears.current) {
      // It is a very ordinary house. Nobody mentions this.
      const k = over ? ramp(t, 5, 7.4) : 0;
      ears.current.style.transform = `translateX(${rem(calm ? 0 : -56 + k * 112)})`;
      ears.current.style.opacity = calm ? String(Math.max(0, Math.sin(k * Math.PI))) : "1";
    }
  }, [now, over, bear, ids, plan, pillows, calm, signs, times.signs]);
  useFrames(table, draw);

  const { x: bx, y: by, k: bk } = plan.bear;
  const spoken = !plan.notes && !over && up > 0 ? signs[up - 1] : null;
  const origin = { left: rem(bx), top: rem(by), transform: `scale(${bk})` };

  return (
    <Scene>
      <div ref={curtain} className="absolute inset-0">
        <svg className="party-paint" viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} style={{ zIndex: 1, clipPath: `inset(${rem(HOME.y - 24)} ${rem(SCENE.w - HOME.x - 22)} ${rem(SCENE.h - HOME.y - 8)} ${rem(HOME.x - 22)})` }} aria-hidden>
          <g transform={`translate(${HOME.x} ${HOME.y})`}>
            <HeadAtTheWindow ref={ears} />
          </g>
        </svg>

        {/* ---- the bear, home ---- */}
        <div className="heavy-origin" style={{ ...origin, zIndex: 10 }}>
          <div style={{ position: "absolute", transform: "translate(-15.6rem, -0.6rem) scale(0.86)" }}>
            <Cut x={-330} y={-340} w={660} h={360}>
              <Mattress pillow={!pillows.length} />
            </Cut>
          </div>
          {pillows.map((id, i) => (
            <div key={id} style={{ position: "absolute", zIndex: 1, left: rem(-344 - i * (pillows.length === 2 ? 150 : Math.min(92, 250 / pillows.length))), top: rem(-46), fontSize: rem(pillows.length > 4 ? 132 : 196) }}>
              <div style={{ position: "absolute", left: "-0.5em", bottom: 0 }}>
                <Puppet index={table.who(id).avatar} mood="happy" l="hang" r="hang" legs={false} still={calm} />
              </div>
              {pillows.length <= 2 && (
                <div className="absolute -translate-x-1/2 text-[1rem] whitespace-nowrap" style={{ left: 0, top: rem(8) }}>
                  <NameTag table={table} id={id} width={150} size={1.6} />
                </div>
              )}
            </div>
          ))}
          <div style={{ position: "absolute", zIndex: 2, transform: "translateY(3rem)" }}>
            {bear.watching ? (
              <div style={{ transform: "translateX(2rem)" }}>
                <Sleeper pose={pose} calm={calm} bare />
              </div>
            ) : (
              <>
                <Lying pose={pose} calm={calm} moving={{ belly, chest }} paws={poked ? (bear.stir === 5 ? 0 : 1) : 2} toy={over || bear.stir < 5} />
                <Zeds left={5 - bear.stir} calm={calm} />
              </>
            )}
          </div>
        </div>

        {/* ---- everybody, with a sign ---- */}
        {ids.map((id, i) => {
          if (pillows.includes(id)) return null;
          const k = signs.findIndex((s) => s.id === id);
          const sign = signs[k];
          const has = k < up;
          const proud = !["after", "before", "whenever", "elsewhere"].includes(sign.type);
          return (
            <div key={id} ref={(el) => void (figures.current[id] = el)} className="heavy-figure" style={{ zIndex: 30 + (plan.at[i].y > 400 ? 10 : 0) }}>
              <div className={cx("heavy-body", !calm && !over && has && (proud ? "heavy-nod" : "heavy-protest"))} style={{ fontSize: rem(plan.size) }}>
                <Puppet index={table.who(id).avatar} mood={over ? "sly" : has ? (proud ? "happy" : "shock") : "idle"} l={over ? "out" : has && !proud ? "up" : "hang"} r={over ? "out" : has && !proud ? "up" : "hang"} flip={over} still={calm} />
              </div>
              <div ref={(el) => void (drops.current[id] = el)} className="absolute" style={{ left: 0, bottom: rem(ids.length > 6 ? 2 : -14), opacity: 0, transformOrigin: `50% ${rem(-60)}` }}>
                <svg viewBox="-60 -44 120 46" style={{ position: "absolute", left: "50%", bottom: "100%", width: rem(120), height: rem(46), marginLeft: rem(-60) }} aria-hidden>
                  <path d="M-46 2L-26 -40M46 2L26 -40" stroke={INK} strokeWidth="5" strokeLinecap="round" />
                </svg>
                <Board sign={sign} i={k} width={plan.board} notes={plan.notes} name={ids.length > 6 ? table.who(id).name : undefined} />
              </div>
              {!over && (ids.length <= 6 || (!has && plan.at[i].y > 400)) && (
                <div className="heavy-name" style={{ top: rem(ids.length > 6 ? 4 : 20) }}>
                  <NameTag table={table} id={id} width={Math.min(200, plan.board)} size={1.5} />
                </div>
              )}
              {sign.type === "metronome" && has && !over && (
                <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ bottom: rem(plan.size * 1.1), zIndex: 60 }}>
                  <Gain n={METRONOME_BONUS} size={3} />
                </span>
              )}
            </div>
          );
        })}
        {poked && <Embrace from={plan.bear} to={plan.at[ids.indexOf(poked)]} size={plan.size} both={bear.stir === 5} />}

        {/* Once it is over the hub says the same under the picture. */}
        {!over && (
          <div className="heavy-top" style={{ top: rem(4), zIndex: 60 }}>
            <Line key={spoken ? spoken.id : "end"} size={spoken ? 1.9 : 2.8}>
              {spoken ? `${table.who(spoken.id).name}: ${signNote(spoken, up - 1)}` : view.line}
            </Line>
          </div>
        )}
      </div>
    </Scene>
  );
}

/** He has let go of the toy, but not of them. */
function Embrace({ from, to, size, both }: { from: Row["bear"]; to: { x: number; y: number }; size: number; both: boolean }) {
  const s = { x: from.x - 116 * from.k, y: from.y - 80 * from.k };
  const y = to.y - size * 0.52;
  const arm = (side: -1 | 1) => {
    const x = to.x + side * size * 0.26;
    return <FurArm key={side} d={`M${s.x} ${s.y}Q${(s.x + x) / 2 + side * 30} ${Math.min(s.y, y) - 34} ${x} ${y}`} x={x} y={y + 6} turn={side < 0 ? 60 : 120} width={34} />;
  };
  return (
    <svg className="party-paint" viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} style={{ zIndex: 20 }} aria-hidden>
      {both && arm(-1)}
      {arm(1)}
    </svg>
  );
}

/** Two round ears, going past. */
function HeadAtTheWindow({ ref }: { ref: Ref<SVGSVGElement> }) {
  return (
    <svg ref={ref} x="-30" y="-30" width="60" height="60" viewBox="-30 -30 60 60" style={{ overflow: "visible" }}>
      <path d="M-15 14C-17 -2 -10 -8 0 -8S17 -2 15 14z" fill={FUR} stroke={INK} strokeWidth="2.5" />
      <circle cx="-11" cy="-7" r="5.5" fill={FUR} stroke={INK} strokeWidth="2.5" />
      <circle cx="11" cy="-7" r="5.5" fill={FUR} stroke={INK} strokeWidth="2.5" />
    </svg>
  );
}
