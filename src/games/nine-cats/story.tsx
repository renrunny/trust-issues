"use client";

/**
 * Whoever has the most, and the end.
 *
 * The light is the point. On everybody's phone a flashlight shines towards the
 * side on which that person really sits, and the phone of that person is the
 * lamp: it goes yellow from edge to edge. So the lights along the bar meet at
 * one face, and everybody turns to it.
 */

import type { PlayerId, SeatView, TableView } from "@/hub/contract";
import { Avatar, type Mood } from "@/hub/kit";
import { CountUp, easeBack, easeInOut, ramp, useBeats, useFrames } from "@/party";
import { shortName } from "@/party/rules";
import { Cat, poseCat } from "./cats";
import { CUT, lampAt, lookAt, Person, type Hands } from "./person";
import type { View } from "./rules";
import { boxed, move, put, see, size, turn, u, useParts, type Leaving, type Parts } from "./scene";
import * as sound from "./sounds";
import { CARRY, figureIn, fitIn, highAt, middleOf, numberSize, PUSHED, pushed, sizeFor, storyPlan, WIDE, type StoryPlan } from "./stage";
import { spotlight, unitOf } from "./told";
import { Said, said, Words } from "./words";
import { Blind, Chimney, DARK, Distance, Fence, Glow, House, ink, PAPER, Prop, Room, Sill, Spot, Stones } from "./world";

interface Props {
  h: number;
  view: View;
  table: TableView;
  me: PlayerId;
  name: (id: PlayerId) => string;
  leaving: Leaving;
}
type Side = -1 | 0 | 1;

/** It is dark until the last phone has heard of it. Then the light goes on everywhere at once, and whoever is in it needs a moment. */
const ON = 0.8;
const CAUGHT = 2.1;
/** How high somebody at the fence looks over it, of their size. */
const OVER = 0.74;
/** Under the stones of the big window, where the number may begin. */
const TOP = 12;
/** Everybody is in the window. Then nobody is left to ask but the cats. */
const CATS = [
  { coat: 0, x: 70 },
  { coat: 4, x: 112 },
  { coat: 10, x: 276 },
  { coat: 5, x: 322 },
] as const;

/** Where the others stand: in the order in which they sit. */
const crowdX = (n: number): number[] => Array.from({ length: n }, (_, i) => WIDE / 2 + (i - (n - 1) / 2) * Math.min(104, 344 / Math.max(1, n)));

export function Story({ h, view, table, me, name, leaving }: Props) {
  const { show, subject } = view;
  const { calm } = table;
  const parts = useParts();
  const most = show?.most ?? [];
  const seats = table.seats.filter((s) => !s.gone || most.includes(s.id));
  const lit = most.includes(me);
  const side: Side = most.length !== 1 || lit ? 0 : seats.findIndex((s) => s.id === most[0]) < seats.findIndex((s) => s.id === me) ? -1 : 1;
  const believe = (show?.wild ?? 0) > 0;
  const plan = storyPlan(h - CARRY, side, Math.max(1, most.length), { line: believe });
  const been = useBeats(table, [ON, CAUGHT], (i) => i === 0 && most.length > 0 && sound.click(), table.step);
  const stars = seats.filter((s) => most.includes(s.id));
  const crowd = side ? [] : seats.filter((s) => !most.includes(s.id));
  useFrames(table, (t) => playStory(t, { parts, plan, side, crowd: crowd.length, wide: believe, calm }));
  if (!show) return null;

  const story = spotlight(show, name, me);
  if (!stars.length) return <Nobody h={h} view={view} table={table} line={story.line} parts={parts} leaving={leaving} />;
  const dazzled = been < 2;
  const xs = crowdX(crowd.length);
  const asker = table.who(me);
  const lamps = plan.asker ? [lampOf(plan.asker, asker.avatar, side as -1 | 1, plan.fence)] : crowd.map((s, i) => lampOf({ x: xs[i], size: plan.crowd }, s.avatar, xs[i] > WIDE / 2 ? -1 : 1, plan.fence));
  const speaks = Math.floor((crowd.length - 1) / 2);

  return (
    <div className="nine-cats-place" data-leaving={leaving ?? undefined}>
      <Street roof={plan.roof} />
      <div className="nine-cats-dusk" />
      {lit && <div ref={parts.hold("bright")} className="nine-cats-bright" />}
      <Beams plan={plan} h={h} lit={lit} lamps={lamps} parts={parts} />
      <BigWindow plan={plan} stars={stars} all={table.seats.map((s) => s.name)} mood={dazzled ? "shock" : "sly"} hands={dazzled ? "light" : "sill"} number={story.number} unit={unitOf(subject.unit, show.rows[show.rows.length - 1].n)} beside={side === 0 && stars.length === 1} parts={parts} />
      <Words text={story.line} more={believe ? null : story.aside} box={plan.words} dark={lit} />
      <Question plan={plan} text={subject.tell ?? ""} from={plan.asker ? plan.asker.x : crowd.length ? xs[speaks] : CATS[1].x} />
      {plan.asker && (
        <Spot x={plan.asker.x} y={plan.fence} z={14}>
          <div ref={parts.hold("asker")} className="nine-cats-lean" style={{ position: "absolute", left: u(-plan.asker.size / 2), top: u(-plan.asker.size * OVER) }}>
            <Person index={asker.avatar} mood="deadpan" hands={side > 0 ? "torch-r" : "torch-l"} size={u(plan.asker.size)} parts={parts} name="asker" />
          </div>
        </Spot>
      )}
      {crowd.map((s, i) => (
        <Spot key={s.id} x={xs[i]} y={plan.fence} z={14}>
          <div style={{ position: "absolute", left: u(-plan.crowd / 2), top: u(-plan.crowd * OVER) }}>
            <Person index={s.avatar} mood="deadpan" hands={xs[i] > WIDE / 2 ? "torch-l" : "torch-r"} size={u(plan.crowd)} parts={parts} name={`crowd:${i}`} />
          </div>
        </Spot>
      ))}
      <Yard fence={plan.fence} />
      {!plan.asker && !crowd.length && CATS.map(({ coat }, i) => <Cat key={i} i={coat} name={`story:${i}`} parts={parts} z={20} />)}
      <Standings view={view} table={table} fence={plan.fence} gained={show.gained} />
      {believe && story.aside && <p className="nine-cats-believe">{story.aside}</p>}
      <div ref={parts.hold("dark")} className="nine-cats-dark" />
    </div>
  );
}

const lampOf = ({ x, size: s }: { x: number; size: number }, index: number, way: -1 | 1, fence: number): { x: number; y: number } => {
  const lamp = lampAt(index, way);
  return { x: x + ((lamp.x - 100) / 200) * s, y: fence - s * OVER + (lamp.y / 200) * s };
};

function playStory(t: number, { parts, plan, side, crowd, wide, calm }: { parts: Parts; plan: StoryPlan; side: Side; crowd: number; wide: boolean; calm: boolean }): void {
  const on = ramp(t, ON, ON + (calm ? 0.4 : 0.06));
  // An old one: it flickers once before it stays on. Not in calm mode.
  const flick = calm || t < ON + 0.1 || t > ON + 0.2 ? on : 0.35;
  put(parts.at("dark"), "opacity", see(1 - on));
  put(parts.at("beam"), "opacity", see(flick));
  put(parts.at("bright"), "opacity", see(calm || t > ON + 0.2 ? on : flick * 0.6));
  put(parts.at("shade"), "opacity", see(0.68 * (1 - flick)));
  const jump = calm ? 0 : Math.sin(ramp(t, ON, ON + 0.3) * Math.PI) * 22;
  put(parts.at("stars"), "transform", move(0, -jump));
  const burst = !wide ? 0 : calm ? on : easeBack(ramp(t, ON + 0.35, ON + 0.65));
  for (const k of [-1, 1]) put(parts.at(`big:jamb${k}`), "transform", turn(k * burst * pushed(plan.window.h)).trim());
  put(parts.at("glow"), "opacity", see(ramp(burst, 0.2, 0.9)));
  put(parts.at("owed"), "transform", size(1 + burst * 0.16));
  const look = easeInOut(ramp(t, 0.1, 0.55));
  if (plan.asker) {
    lookAt(parts, "asker", side * look, -0.8 * look);
    put(parts.at("asker"), "transform", turn(side * 4 * look).trim());
  }
  const mid = middleOf(plan.window);
  const toward = (x: number) => Math.max(-1, Math.min(1, (mid - x) / 90));
  crowdX(crowd).forEach((x, i) => lookAt(parts, `crowd:${i}`, toward(x) * look, -look));
  CATS.forEach(({ coat, x }, i) => poseCat(parts, `story:${i}`, coat, { x, y: plan.fence + 3, look: [toward(x) * look, -look] }));
}

/** The street that everybody looks out on, without its windows. */
function Street({ roof }: { roof: number }) {
  return (
    <>
      <Distance />
      <div className="nine-cats-layer" style={{ transform: move(0, roof) }}>
        <House>
          <Chimney />
        </House>
      </div>
    </>
  );
}
const Yard = ({ fence }: { fence: number }) => (
  <div className="nine-cats-layer" style={{ zIndex: 18, transform: move(0, fence) }}>
    <Fence />
  </div>
);

/** A patch of light round the window, and the way it takes from each lamp. */
function Beams({ plan, h, lit, lamps, parts }: { plan: StoryPlan; h: number; lit: boolean; lamps: readonly { x: number; y: number }[]; parts: Parts }) {
  const { window: w, sill, roof, asker } = plan;
  const [cx, cy, rx, ry] = [middleOf(w), w.y + (w.h + sill) / 2 - 6, w.w / 2 + (asker ? 40 : 24), (w.h + sill) / 2 + 46];
  const cones = lamps.map(({ x, y }) => {
    // The two edges of a cone touch the patch, which is a circle once both sides are measured in its own size.
    const [X, Y] = [(x - cx) / rx, (y - cy) / ry];
    const far = Math.max(1.02, Math.hypot(X, Y));
    const [a, b] = [Math.atan2(Y, X), Math.acos(1 / far)];
    const at = (angle: number) => `${(cx + Math.cos(angle) * rx).toFixed(1)} ${(cy + Math.sin(angle) * ry).toFixed(1)}`;
    return `M${x.toFixed(1)} ${y.toFixed(1)}L${at(a - b)}L${at(a + b)}z`;
  });
  return (
    <svg ref={parts.hold("beam")} className="nine-cats-beam" viewBox={`0 0 ${WIDE} ${h}`} style={{ height: u(h) }} aria-hidden>
      <clipPath id="nine-cats-wall">
        <rect x="-20" y={lit ? 0 : roof + 11} width={WIDE + 40} height={h} />
      </clipPath>
      <g clipPath="url(#nine-cats-wall)" fill={lit ? "#fff3c0" : "#ffd98a"} opacity={lit ? undefined : 0.62}>
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} opacity={lit ? 0.7 : undefined} />
        {cones.map((d, i) => (
          <path key={i} d={d} opacity={lit ? 0.75 / Math.sqrt(lamps.length) : undefined} />
        ))}
      </g>
    </svg>
  );
}

/** The one window that matters. `beside`: there is only one of them and the window is wide, so the number stands next to them. */
function BigWindow({ plan, stars, all, mood, hands, number, unit, beside, parts, cheer }: { plan: StoryPlan; stars: readonly SeatView[]; /** Everybody's names. */ all: readonly string[]; mood: Mood; hands: Hands; number: string | null; unit?: string; beside?: boolean; parts: Parts; /** Leaning out, with nothing to hide. */ cheer?: boolean }) {
  const { window: w, sill } = plan;
  const n = stars.length;
  /** Two of them: the number stands between them. More: it shares a line with what it counts, so that there is room for the people. */
  const pair = n === 2 && !cheer;
  /** On a small phone the window is so low that they share a line, too. */
  const squat = !!beside && w.h < 116;
  const row = n > 2 || squat;
  const high = squat ? w.h - 26 : Math.min(52, w.h * 0.38);
  const each = beside || pair ? Math.min(pair ? 172 : 230, (w.h / OVER) * 0.98) : Math.min(cheer ? w.h * 0.98 : figureIn(w), n > 1 ? (w.w / n) * 1.9 : 400, unit ? (w.h - (row ? high : Math.max(94, w.h * 0.44))) / 0.89 : 400);
  /** The room that is left for the number: over them, or next to them. */
  const note = pair ? { x: each * 0.8, w: w.w - each * 1.6, h: w.h } : beside ? { x: 8, w: w.w - each * 0.82 - 8, h: w.h } : { x: 6, w: w.w - 12, h: w.h - each * 0.89 };
  /** Our estimate of a width is up to 8% short. */
  const safe = note.w * 0.92;
  const line = sizeFor(unit ?? "", safe, { most: beside ? 24 : 20, least: 0 });
  const alone = !row && line >= 15.5;
  const words = !unit ? 0 : row ? fitIn(unit, { w: note.w * 0.54, h: Math.min(high, note.h - TOP + 4) }, { most: 21, least: 14 }) : alone ? line : fitIn(unit, { w: safe, h: pair ? 72 : 46 }, { most: 19, least: 14 });
  const room = note.h - highAt(unit ?? "", alone ? 9999 : safe, words) - (beside ? 30 : 21);
  const digits = number === null ? 0 : row ? sizeFor(number, note.w * 0.4, { most: high * (squat ? 1.15 : 0.95), least: 24 }) : pair ? sizeFor(number, note.w, { most: 54, least: 24 }) : numberSize(number, { w: note.w * (beside ? 0.94 : 0.8), h: beside ? Math.min(room, 104) : room });
  const names = stars.map((s) => (n > 2 ? shortName(s.name, all) : s.name));
  const label = pair ? each * 0.8 : w.w / n;
  /** One size for all of them. If that would be too small to read, their faces have to do. */
  const letters = Math.min(...names.map((name) => sizeFor(name, label - 6, { most: 19, least: n > 2 ? 0 : 12 })));
  const middle = (i: number) => (beside ? w.w - each * 0.42 : pair ? (i ? w.w - each * 0.4 : each * 0.4) : (w.w / n) * (i + 0.5));
  return (
    <Spot x={w.x} y={w.y} z={5}>
      <Spot ref={parts.hold("glow")} style={{ opacity: 0 }}>
        <Glow w={w.w} h={w.h} out={PUSHED} />
      </Spot>
      <div className="nine-cats-opening" style={{ width: u(w.w), height: u(w.h) }}>
        <Room w={w.w} h={w.h} />
        <div className="nine-cats-blind" style={{ transform: move(0, -(w.h - 9)) }}>
          <Blind w={w.w} h={w.h} step={13} />
        </div>
      </div>
      <Stones w={w.w} h={w.h} sill={0} lip={8} parts={parts} name="big" />
      {number !== null && (
        <div className="nine-cats-owed" data-row={row ? "" : undefined} style={{ transform: move(note.x, TOP), width: u(note.w), height: u(note.h - TOP) }}>
          <b ref={parts.hold("owed")} style={{ fontSize: u(digits) }}>
            {number}
          </b>
          <span style={{ fontSize: u(words), whiteSpace: alone ? "nowrap" : undefined }}>{unit}</span>
        </div>
      )}
      <div className="nine-cats-ledge" style={{ width: u(w.w), height: u(w.h + 8) }}>
        <div ref={parts.hold("stars")}>
          {stars.map((s, i) => (
            <div key={s.id} style={{ position: "absolute", left: u(middle(i) - each / 2), top: u(w.h - ((CUT + 4) / 200) * each) }}>
              <Person index={s.avatar} mood={mood} hands={hands} size={u(each)} parts={parts} name={`star:${i}`} still={!cheer} />
            </div>
          ))}
        </div>
      </div>
      <Prop>
        <Sill w={w.w} h={w.h} sill={sill} lip={8} />
      </Prop>
      {letters >= 10.5 && (
        <div className="nine-cats-sill-names" style={{ top: u(w.h), width: u(w.w), height: u(sill - 1), fontSize: u(letters) }}>
          {names.map((name, i) => (
            <span key={stars[i].id} style={{ width: u(label) }}>
              {name}
            </span>
          ))}
        </div>
      )}
      {!cheer && <div ref={parts.hold("shade")} className="nine-cats-shade" style={{ inset: "auto", top: u(-24), left: u(-12), width: u(w.w + 24), height: u(w.h + sill + 26), background: DARK, opacity: 0 }} />}
    </Spot>
  );
}

/** What everybody asks. It stands on the head of whoever says it, and is as high as its words. */
function Question({ plan, text, from }: { plan: StoryPlan; text: string; from: number }) {
  const { x, w, most, bottom } = plan.question;
  if (!text) return null;
  const inside = w - 30;
  const letters = fitIn(said(text), { w: inside, h: most - 22 }, { most: 27, least: 16 });
  const h = Math.min(most, highAt(said(text), inside, letters) + 26);
  const at = from - x;
  return (
    <div className="nine-cats-question" style={{ ...boxed({ x, y: bottom - h, w, h }), fontSize: u(letters) }}>
      <Prop>
        <path d={`M14 3Q${w / 2} -3 ${w - 12} 4Q${w + 2} ${h / 2} ${w - 9} ${h - 3}Q${at + 40} ${h + 2} ${at + 15} ${h}L${at + 2} ${h + 15}L${at - 7} ${h}Q30 ${h + 2} 11 ${h - 4}Q-3 ${h / 2} 14 3z`} fill={PAPER} {...ink} strokeWidth="4" />
      </Prop>
      <p>
        <Said text={text} />
      </p>
    </div>
  );
}

/** How everybody stands: faces and points on the fence, in the order in which they sit. */
function Standings({ view, table, fence, gained }: { view: View; table: TableView; fence: number; gained?: Readonly<Record<PlayerId, number>> }) {
  const seats = table.seats.filter((s) => !s.gone || view.scores[s.id] > 0);
  const best = Math.max(...seats.map((s) => view.scores[s.id] ?? 0));
  return (
    <ol className="nine-cats-strip" style={{ top: u(fence + 9) }} aria-label="Points">
      {seats.map((s) => {
        const n = view.scores[s.id] ?? 0;
        return (
          <li key={s.id} data-first={best > 0 && n === best ? "" : undefined} aria-label={`${s.name}: ${n}`}>
            <Avatar index={s.avatar} className="text-[1.2rem]" />
            <b>{gained ? <CountUp from={n - (gained[s.id] ?? 0)} to={n} after={0.5} calm={table.calm} /> : n}</b>
          </li>
        );
      })}
    </ol>
  );
}

/** Zero, all of us. The house sleeps, and the one cat that has stayed yawns. */
function Nobody({ h, view, table, line, parts, leaving }: { h: number; view: View; table: TableView; line: string; parts: Parts; leaving: Leaving }) {
  const plan = storyPlan(h - CARRY, 0, 1);
  useFrames(table, (t) => {
    const yawn = table.calm ? 0.8 : easeInOut(ramp(t % 7, 1, 1.7)) * (1 - easeInOut(ramp(t % 7, 2.8, 3.3)));
    poseCat(parts, "sleepy", 1, { x: WIDE / 2, y: plan.fence + 4, k: 2.3, sing: yawn * 1.35, shut: yawn, tail: table.calm ? 0 : Math.sin(t) * 6 });
  });
  const high = Math.min(110, plan.fence - plan.roof - 40 - 12 - 130);
  return (
    <div className="nine-cats-place" data-leaving={leaving ?? undefined}>
      <Street roof={plan.roof} />
      <div className="nine-cats-dusk" />
      {[30, 119, 208, 297].map((x) => (
        <Spot key={x} x={x} y={plan.roof + 40} z={2}>
          <div className="nine-cats-opening" style={{ width: u(63), height: u(high) }}>
            <Blind w={63} h={high} />
            <div className="nine-cats-shade" style={{ background: DARK }} />
          </div>
          <Stones w={63} h={high} sill={12} />
        </Spot>
      ))}
      <Words text={line} box={plan.words} />
      <Yard fence={plan.fence} />
      <Cat i={1} name="sleepy" parts={parts} z={20} />
      <Standings view={view} table={table} fence={plan.fence} />
      {view.phase === "story" && <div ref={parts.hold("dark")} className="nine-cats-dark" />}
    </div>
  );
}

/** The end: the winner in an open window, and the cats, who don't clap. */
export function Last({ h, view, table, leaving }: Props) {
  const parts = useParts();
  const { calm } = table;
  const { scores } = view;
  const seats = table.seats.filter((s) => scores[s.id] !== undefined);
  const best = Math.max(0, ...seats.map((s) => scores[s.id]));
  const winners = best > 0 ? seats.filter((s) => scores[s.id] === best) : [];
  const plan = storyPlan(h, 0, winners.length || 1, { last: true });
  useFrames(table, () => playLast({ parts, plan, calm }));
  const headline = table.results?.headline ?? "";
  if (!winners.length) return <Nobody h={h} view={view} table={table} line={headline} parts={parts} leaving={leaving} />;
  return (
    <div className="nine-cats-place" data-leaving={leaving ?? undefined}>
      <Street roof={plan.roof} />
      <BigWindow plan={plan} stars={winners} all={seats.map((s) => s.name)} mood="win" hands="up" number={null} parts={parts} cheer />
      <Words text={headline} box={plan.words} />
      <Yard fence={plan.fence} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Cat key={i} i={i} name={`last:${i}`} parts={parts} z={20} />
      ))}
      <Standings view={view} table={table} fence={plan.fence} />
    </div>
  );
}

function playLast({ parts, plan, calm }: { parts: Parts; plan: StoryPlan; calm: boolean }): void {
  const t = performance.now() / 1000;
  put(parts.at("stars"), "transform", move(0, calm ? 0 : -Math.abs(Math.sin(t * 3.4)) * 14));
  const { window: w, fence } = plan;
  const mid = middleOf(w);
  // Six of them, and one looks at you.
  [30, 78, 126, 264, 312, 360].forEach((x, i) => poseCat(parts, `last:${i}`, i, { x, y: fence + 3, look: i === 4 ? [0, 0] : [Math.max(-1, Math.min(1, (mid - x) / 80)), -1], tail: calm ? 0 : Math.sin(t * 1.1 + i) * 7 }));
}
