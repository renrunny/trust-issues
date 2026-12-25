"use client";

/** The end of the way: he lies in his dent, everybody gets a sign, and one of them stays behind as a pillow. */

import { useCallback, useMemo, useRef, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TvProps } from "@/hub/contract";
import { cx, ems } from "@/hub/kit";
import { easeInOut, easeOut, fx, Gain, lerp, Line, NameTag, place, Puppet, ramp, SCENE, Scene, useDrone, useFrames } from "@/party";
import { Cut, FUR, FurArm, Mattress } from "./Bear";
import { useMoments, useNow } from "./clock";
import { METRONOME_BONUS, signTimes } from "./engine";
import type { View } from "./rules";
import { Lying, Sleeper, Zeds, type Pose } from "./Sleeper";
import { night } from "./sounds";
import { RAFT } from "./stage";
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

/** Once everybody else is on their way home, there is only him and his pillow, in the middle and larger. */
const LAST = { x: 716, y: 404, k: 1.14 } as const;

/** Somebody walks past the window at home, long after the last one has left here. */
const EARS = { from: 7.5, to: 11, way: 74 } as const;

/** One row of people in front of the bear, two when it gets crowded. */
function rows(n: number): Row {
  const line = (k: number, y: number, gap: number) => Array.from({ length: k }, (_, i) => ({ x: SCENE.w / 2 + (i - (k - 1) / 2) * gap, y }));
  if (n <= 4) return { size: 212, board: 268, notes: true, at: line(n, 480, 292), bear: { x: 776, y: 336, k: 0.94 } };
  if (n <= 6) return { size: 184, board: 1130 / n, notes: false, at: line(n, 480, 1176 / n), bear: { x: 776, y: 336, k: 0.94 } };
  // The front row hangs its signs low, so that they end where the faces behind begin.
  const back = Math.floor(n / 2);
  return { size: 138, board: 212, notes: false, at: [...line(back, 344, 228), ...line(n - back, 516, 228)], bear: { x: 748, y: 258, k: 0.72 } };
}

/** Where his arm starts, as he lies there. */
const shoulderOf = (b: Row["bear"]): { x: number; y: number } => ({ x: b.x - 116 * b.k, y: b.y - 80 * b.k });

function Board({ sign, i, width, notes, name }: { sign: Sign; i: number; width: number; notes: boolean; /** In a crowd there is no room for it anywhere else, and the sign is as flat as it can be. */ name?: string }) {
  const title = SIGN[sign.type];
  const wide = (width - (name ? 18 : 30)) / 16 / (ems(title) * (name ? 1.02 : 1.12));
  const lines = wide < (name ? 1.3 : 1.45) ? 2 : 1;
  const longest = Math.max(...title.split(" ").map(ems));
  const size = lines === 1 ? Math.min(2, wide) : Math.max(1.4, Math.min(1.75, (width - 26) / 16 / Math.max(longest * 1.1, ems(title) * 0.66)));
  return (
    <div className="heavy-board" style={{ width: rem(width), minHeight: rem(name ? 70 : notes ? 88 : 62), padding: name ? "0.1rem 0.3rem 0.4rem" : "0.35rem 0.5rem 0.6rem", gap: name ? 0 : undefined }}>
      {name && <span className="text-[1.4rem] whitespace-nowrap">{name}</span>}
      <b className={cx(lines === 1 && "whitespace-nowrap", "text-balance")} style={{ fontSize: `${size}rem` }}>
        {title}
      </b>
      {notes && <span className="text-[1.4rem]">{signNote(sign, i)}</span>}
    </div>
  );
}

export function Clearing({ view, table }: TvProps<View>) {
  const { bear, phase } = view;
  const calm = table.calm;
  const over = phase === "over";
  const signs = useMemo(() => view.signs ?? [], [view.signs]);
  /** Whoever he has got hold of. */
  const hold = !bear.watching && bear.stir >= 4 ? bear.near : null;
  const { ids, plan } = useMemo(() => {
    const all = table.seats.filter((s) => signs.some((x) => x.id === s.id)).map((s) => s.id);
    const places = rows(all.length);
    // They stand within reach of his shoulder. Otherwise his arm would be lying across his own face.
    const from = hold ? all.indexOf(hold) : -1;
    if (from >= 0) {
      const reach = shoulderOf(places.bear).x;
      const to = places.at.reduce((best, p, i) => (p.y > SCENE.h / 2 === places.at[best].y > SCENE.h / 2 && Math.abs(p.x - reach) < Math.abs(places.at[best].x - reach) ? i : best), 0);
      [all[from], all[to]] = [all[to], all[from]];
    }
    return { ids: all, plan: places };
  }, [table.seats, signs, hold]);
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
  const poked = !over && hold && ids.includes(hold) ? hold : null;

  const belly = useRef<SVGSVGElement>(null);
  const chest = useRef<SVGSVGElement>(null);
  const curtain = useRef<HTMLDivElement>(null);
  const home = useRef<HTMLDivElement>(null);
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
    if (home.current) {
      const k = over ? (calm ? 1 : easeInOut(ramp(t, 1.4, 3.4))) : 0;
      const { x, y, k: size } = plan.bear;
      home.current.style.transform = `translate(${rem(lerp(x, LAST.x, k) - RAFT.x)}, ${rem(lerp(y, LAST.y, k) - RAFT.y)}) scale(${lerp(size, LAST.k, k)})`;
    }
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
      const k = over ? ramp(t, EARS.from, EARS.to) : 0;
      ears.current.style.transform = `translateX(${rem(calm ? 0 : (k - 0.5) * 2 * EARS.way)})`;
      ears.current.style.opacity = calm ? String(Math.max(0, Math.sin(k * Math.PI))) : "1";
    }
  }, [now, over, bear, ids, plan, pillows, calm, signs, times.signs]);
  useFrames(table, draw);

  const spoken = !plan.notes && !over && up > 0 ? signs[up - 1] : null;

  return (
    <Scene>
      <div ref={curtain} className="absolute inset-0">
        <svg className="heavy-cover" viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} style={{ zIndex: 1, clipPath: `inset(${rem(HOME.y - HOME.h / 2)} ${rem(SCENE.w - HOME.x - HOME.w / 2)} ${rem(SCENE.h - HOME.y - HOME.h / 2)} ${rem(HOME.x - HOME.w / 2)})` }} aria-hidden>
          <g transform={`translate(${HOME.x} ${HOME.y})`}>
            <HeadAtTheWindow ref={ears} />
          </g>
        </svg>

        {/* ---- the bear, home ---- */}
        <div ref={home} className="heavy-origin" style={{ zIndex: 10 }}>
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
                <div className="absolute -translate-x-1/2 text-[1rem] whitespace-nowrap" style={{ left: rem(i ? 0 : -50), top: rem(8 + i * 37) }}>
                  <NameTag table={table} id={id} width={240} size={1.6} />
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
              <div ref={(el) => void (drops.current[id] = el)} className="absolute" style={{ left: 0, bottom: rem(ids.length > 6 ? -26 : -14), opacity: 0, transformOrigin: `50% ${rem(-60)}` }}>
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
  const s = shoulderOf(from);
  const y = to.y - size * 0.52;
  const arm = (side: -1 | 1) => {
    const x = to.x + side * size * 0.26;
    return <FurArm key={side} d={`M${s.x} ${s.y}Q${(s.x + x) / 2 + side * 30} ${Math.min(s.y, y) - 34} ${x} ${y}`} x={x} y={y + 6} turn={side < 0 ? 60 : 120} width={34} />;
  };
  return (
    <svg className="heavy-cover" viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} style={{ zIndex: 20 }} aria-hidden>
      {both && arm(-1)}
      {arm(1)}
    </svg>
  );
}

/** Two round ears, going past. */
function HeadAtTheWindow({ ref }: { ref: Ref<SVGSVGElement> }) {
  return (
    <svg ref={ref} x="-30" y="-30" width="60" height="60" viewBox="-30 -30 60 60" style={{ overflow: "visible" }}>
      <g fill={FUR} stroke={INK} strokeWidth="4">
        <circle cx="-18" cy="-3" r="9" />
        <circle cx="18" cy="-3" r="9" />
        <path d="M-26 34C-29 6 -17 -5 0 -5S29 6 26 34z" />
      </g>
    </svg>
  );
}
