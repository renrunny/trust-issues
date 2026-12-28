"use client";

/**
 * "You did it again." The picture that this game is about, on the phone of
 * whoever has just done it, and on no other.
 *
 * It is the same picture every time: no new pose, no counter, no crescendo.
 * The ninth time is funny because it is the first time again. And it must not
 * hint at anything, whatever the habit is: people will study it.
 */

import { useLayoutEffect, useMemo, useRef } from "react";
import { memberOf } from "@/components/cast/Character";
import type { TableView } from "@/hub/contract";
import { ems } from "@/hub/kit";
import { easeInOut, ramp, useBeats, useFrames } from "@/party";
import { NEWS } from "./engine";
import { put, u } from "./move";
import { Nut } from "./papers";
import { Body, GAZE, HeldPaper, LOOKS, StiffArms } from "./people";
import * as sound from "./sounds";
import type { Told } from "./told";
import { fitLine } from "./words";

/**
 * Seconds after the light goes on. The whole of it is NEWS.yellow long. The
 * paper has the light to itself for as long as it rises, and only then does
 * that go: so the last thing to be seen is a pair of eyes above a newspaper.
 */
const T = { me: 0.1, big: 0.3, left: 0.95, right: 1.2, small: 1.45, paper: 1.6, up: 3, drain: 2.9, gone: 3.35 } as const;

/** Where the eyes are, from which second on: to the side from -1 to 1, and down to the paper. */
const EYES: readonly [number, number, number][] = [
  [0, 0, 0],
  [T.left, -1, 0],
  [T.right, 1, 0],
  [T.small, 0, 0],
  [T.paper + 0.15, 0, 1],
  [T.paper + 0.6, -1, 0],
  [T.paper + 1, 1, 0],
  [T.up, 0, 0],
];

/** Cuts a sentence into the two lines that let it be the largest. */
function twoLines(text: string): [string, string] {
  const words = text.split(" ");
  let best = 1;
  const wide = (i: number) => Math.max(ems(words.slice(0, i).join(" ")), ems(words.slice(i).join(" ")));
  for (let i = 1; i < words.length; i++) if (wide(i) < wide(best)) best = i;
  return [words.slice(0, best).join(" "), words.slice(best).join(" ")];
}

/** What of the cast's own units is to be seen: from here, and so many. */
const TOP = -8;
const HIGH = 240;

/** `since`: seconds since the light went on. */
export function Yellow({ table, avatar, told, points, since, beatsFrom, id }: { table: TableView; avatar: number; told: Told; points: number; since: () => number; /** The second on the playhead at which it began. */ beatsFrom: number; id: number }) {
  const { calm } = table;
  const m = memberOf(avatar);
  const lines = useMemo(() => twoLines(told.big), [told.big]);
  const size = Math.min(92, ...lines.map((x) => fitLine(x, 362, 92)));
  // As large as their hands allow.
  const wide = Math.min(240, Math.max(204, 2 * (Math.max(100 - m.arms.l, m.arms.r - 100) + 50)));
  const frame = `${100 - wide / 2} ${TOP} ${wide} ${HIGH}`;
  const all = useRef<HTMLDivElement>(null);
  const me = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const big = useRef<HTMLHeadingElement>(null);
  const small = useRef<HTMLParagraphElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const night = useRef<HTMLDivElement>(null);
  const pupils = useRef<SVGGElement>(null);
  const arms = useRef<SVGGElement>(null);
  const nuts = useRef<(HTMLSpanElement | null)[]>([]);

  // Up to the eyes, wherever this one has them.
  const scale = wide / 184;
  const edge = m.face.y + 16 * m.face.s - 9 * scale;
  /** How far the paper has to rise, in pixels, until its edge is there. It starts just below the phone. */
  const rise = useRef(0);
  /** How much of that is done when it hides the arms. From then on the only hands are the ones that hold it. */
  const hides = useRef(1);
  useLayoutEffect(() => {
    const el = paper.current;
    if (!el) return;
    const [w, h] = [el.clientWidth, el.clientHeight];
    const k = Math.min(w / wide, h / HIGH);
    rise.current = (h + HIGH * k) / 2 - (edge - TOP) * k;
    hides.current = 1 - ((m.arms.y - 8 - edge) * k) / rise.current;
  }, [wide, edge, m]);

  useBeats(
    table,
    [T.me, T.left, T.right, T.small, T.paper].map((t) => beatsFrom + t),
    (i) => [sound.caughtInTheLight, () => sound.glance(false), () => sound.glance(true), () => sound.nutsRoll(points), sound.rustle][i](),
    `yellow:${id}`,
  );

  useFrames(table, () => {
    const t = since();
    if (calm) {
      // Two still pictures, one after the other: caught, and only reading the paper.
      const hidden = ramp(t, T.paper + 0.2, T.paper + 0.7);
      put(all.current, "opacity", String(Math.min(ramp(t, 0, 0.25), 1 - ramp(t, NEWS.yellow - 0.3, NEWS.yellow))));
      put(paper.current, "opacity", String(hidden));
      put(arms.current, "opacity", String(1 - hidden));
      put(night.current, "opacity", "0");
      return;
    }
    put(me.current, "opacity", t >= T.me ? "1" : "0");
    put(shade.current, "opacity", t >= T.me ? "1" : "0");
    // It lands in the picture rather than appears in it.
    const pop = ramp(t, T.me, T.me + 0.1);
    put(me.current, "transform", `scale(${(1.07 - 0.07 * pop).toFixed(3)}, ${(0.93 + 0.07 * pop).toFixed(3)})`);
    put(big.current, "opacity", t >= T.big ? "1" : "0");
    put(big.current, "transform", `scale(${(1.12 - 0.12 * ramp(t, T.big, T.big + 0.09)).toFixed(3)})`);
    const [, side, down] = EYES.findLast(([from]) => t >= from) ?? EYES[0];
    put(pupils.current, "transform", `translate(${side * GAZE}px, ${down * 9}px)`);
    put(small.current, "opacity", t >= T.small ? "1" : "0");
    nuts.current.forEach((el, i) => {
      const k = ramp(t, T.small + i * 0.09, T.small + 0.85 + i * 0.09);
      const way = i % 2 ? -1 : 1;
      put(el, "opacity", k > 0 && k < 1 ? "1" : "0");
      put(el, "transform", `translate(${u(way * (20 + 230 * k ** 1.25))}, ${u(-Math.abs(Math.sin(k * 9)) * 26 * (1 - k))}) rotate(${Math.round(way * 760 * k)}deg)`);
    });
    // Very slowly, at one speed, as if that made it less noticeable.
    const up = ramp(t, T.paper, T.up);
    put(paper.current, "transform", `translateY(${((1 - up) * rise.current).toFixed(1)}px)`);
    put(arms.current, "visibility", up > hides.current ? "hidden" : "visible");
    put(night.current, "opacity", (easeInOut(ramp(t, T.drain, T.gone)) * 0.94).toFixed(3));
  });

  return (
    <div ref={all} className="just-do-yellow" data-testid="yellow" role="status">
      <div className="just-do-yellow-words">
        <h1 ref={big} style={{ fontSize: `calc(${(size / 390).toFixed(4)} * min(100vw, 28rem))` }}>
          {lines[0]}
          <br />
          {lines[1]}
        </h1>
        <p ref={small} style={{ fontSize: u(fitLine(told.small, 350, 27)) }}>
          {told.small}
        </p>
      </div>
      {/* A hard shadow on the wall: that is what a light like this is for. */}
      <div className="just-do-yellow-stage">
        <div ref={shade} className="just-do-yellow-me">
          <svg viewBox={frame} aria-hidden>
            <g className="just-do-shade" transform="translate(24 -9) scale(1.05)">
              <StiffArms avatar={avatar} />
              <Body avatar={avatar} look={LOOKS.caught} />
            </g>
          </svg>
        </div>
      </div>
      <div ref={night} className="just-do-yellow-night" />
      {/* In front of the dark, so that the last things to be seen are the eyes and the paper. */}
      <div className="just-do-yellow-stage">
        <div ref={me} className="just-do-yellow-me">
          <svg viewBox={frame} aria-hidden>
            <g ref={arms}>
              <StiffArms avatar={avatar} />
            </g>
            <Body avatar={avatar} look={LOOKS.caught} pupils={pupils} />
          </svg>
        </div>
        {Array.from({ length: Math.min(6, points) }, (_, i) => (
          <span key={i} ref={(el) => void (nuts.current[i] = el)} className="just-do-yellow-nut">
            <svg viewBox="-19 -11 38 22" aria-hidden>
              <Nut />
            </svg>
          </span>
        ))}
        <div className="just-do-yellow-me">
          <div ref={paper} className="just-do-yellow-paper">
            <svg viewBox={frame} aria-hidden>
              <g transform={`translate(100 ${edge + 143 * scale}) scale(${scale})`}>
                <HeldPaper avatar={avatar} art={0} />
              </g>
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
