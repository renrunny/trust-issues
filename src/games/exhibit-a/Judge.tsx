"use client";

/** The judge: a head, a hand with a gavel, and a bench to hide the rest. */

import { Fragment, useEffect, useLayoutEffect, useRef, type CSSProperties, type RefObject } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TableView } from "@/hub/contract";
import { Avatar, memberOf, type Mood } from "@/hub/kit";
import { limbColour, Puppet, SCENE, shoulder } from "@/party";
import { move } from "./scene";
import { BENCH, sentences, typeForSpoken } from "./stage";
import { Bands, BenchFront, Gavel, Wig } from "./world";

/** How big the judge is, and how far left of the middle of the bench: the gavel needs room. */
const SIZE = 218;
const K = SIZE / 200;
const X = BENCH.x - 20;
/** The hand on the bench. */
const HAND = { x: BENCH.x + 48, y: BENCH.top - 32 } as const;
/** From the first twitch of the gavel to the hit, in seconds. Sounds wait for it. */
export const SWING = 0.13;

/** Another blow of the gavel. `who` did it, or null for the judge. */
export interface Strike {
  n: number;
  who: PlayerId | null;
}

/** Everything below this many figure units disappears behind the bench: from the chin down, whoever it is. */
export function cutOf(index: number): number {
  const { face } = memberOf(index);
  return Math.max(150, face.y + 38 * face.s + 12);
}

export function Judge({
  table,
  index,
  mood,
  askew = 0,
  ice,
  sunk,
  lean,
  strike,
  called = [],
}: {
  table: TableView;
  index: number;
  mood: Mood;
  /** The wig, in degrees. */
  askew?: number;
  ice?: boolean;
  /** Has slid down behind the bench until only the wig is left. */
  sunk?: boolean;
  /** Forward, to hear better. */
  lean?: boolean;
  strike: Strike;
  /** Whom the judge is pointing at. */
  called?: readonly PlayerId[];
}) {
  const { calm } = table;
  const all = useRef<HTMLDivElement>(null);
  const gavel = useRef<SVGSVGElement>(null);
  const cut = cutOf(index);
  const at = (p: { x: number; y: number }) => ({ x: X + (p.x - 100) * K, y: BENCH.top - (cut - p.y) * K });
  const r = at(shoulder(index, "r"));
  const l = at(shoulder(index, "l"));

  const { n, who } = strike;
  useEffect(() => {
    if (!n || calm) return;
    gavel.current?.animate?.([{ transform: "rotate(0)", easing: "ease-out" }, { transform: "rotate(-62deg)", offset: 0.22, easing: "ease-in" }, { transform: "rotate(5deg)", offset: 0.5 }, { transform: "rotate(0)" }], { duration: SWING * 2000 });
    all.current?.animate?.([{ transform: "translateY(0)" }, { transform: `translateY(${who ? -0.75 : -0.3}rem)`, easing: "ease-in" }, { transform: "translateY(0.12rem)", offset: 0.75 }, { transform: "translateY(0)" }], { duration: 230, delay: SWING * 1000 });
  }, [n, who, calm]);

  // With nobody left to hold it, the gavel lies on the bench, its handle down.
  const lies = "translateY(1.4rem) rotate(-21deg)";
  const slide = `translateY(${sunk ? ((cut - memberOf(index).crown.y - 6) * K) / 16 : 0}rem) rotate(${lean ? 7 : 0}deg)`;
  const { face, crown } = memberOf(index);
  return (
    <div ref={all} className="exhibit-a-fill" style={{ zIndex: 4 }}>
      <div className="party-at" style={{ transform: move(X, BENCH.top + (222 - cut) * K), fontSize: `${SIZE / 16}rem` }}>
        <div className="exhibit-a-slump" data-slow={sunk ? "" : undefined} style={{ transform: slide }}>
          <Puppet index={index} mood={mood} l="none" r="none" legs={false} still={calm} hat={<Wig askew={askew} ice={ice} />}>
            <g transform={`translate(${face.x} ${Math.max(face.y + 36 * face.s, crown.y + 60)})`}>
              <Bands />
            </g>
          </Puppet>
        </div>
      </div>
      <svg className="party-paint" viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
        <g transform={`translate(${BENCH.x} ${BENCH.top})`}>
          <BenchFront />
          <path d="M96 0h42v-9h-42z" fill="#5e3a24" stroke={INK} strokeWidth="5" strokeLinejoin="round" transform="translate(-24 0)" />
        </g>
        {!sunk && (
          <g fill="none" strokeLinecap="round">
            <path d={`M${r.x} ${r.y}Q${r.x + 34} ${r.y + 16} ${HAND.x} ${HAND.y}`} stroke={INK} strokeWidth={15 * K} />
            <path d={`M${r.x} ${r.y}Q${r.x + 34} ${r.y + 16} ${HAND.x} ${HAND.y}`} stroke={limbColour(index)} strokeWidth={7 * K} />
          </g>
        )}
      </svg>
      <svg ref={gavel} className="exhibit-a-gavel" viewBox="-16 -40 120 80" style={{ left: `${(HAND.x - 16 * 0.86) / 16}rem`, top: `${(HAND.y - 40 * 0.86) / 16}rem`, transform: sunk ? lies : undefined }} aria-hidden>
        <Gavel />
        {!sunk && <path d="M-13 5c-7 -3 -8 -12 -2 -16 5 -3 11 -2 14 1q9 2 9 11t-8 11q-8 1 -13 -7z" fill="#fff" stroke={INK} strokeWidth="5" strokeLinejoin="round" />}
      </svg>
      {called.length > 0 && (
        <>
          <div className="exhibit-a-called" style={{ left: `${BENCH.x / 16}rem`, top: `${(BENCH.top + 122) / 16}rem`, fontSize: called.length > 1 ? "2rem" : "3.1rem" }}>
            {called.slice(0, 3).map((id) => (
              <Avatar key={id} index={table.who(id).avatar} mood="shock" ring="var(--color-gold)" className="animate-pop" />
            ))}
          </div>
          <svg className="party-paint" viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
            <g fill="none" strokeLinecap="round">
              <path d={`M${l.x} ${l.y}Q${l.x - 54} ${l.y + 26} ${BENCH.x - 42} ${BENCH.top + 62}`} stroke={INK} strokeWidth={15 * K} />
              <path d={`M${l.x} ${l.y}Q${l.x - 54} ${l.y + 26} ${BENCH.x - 42} ${BENCH.top + 62}`} stroke={limbColour(index)} strokeWidth={7 * K} />
            </g>
            <g transform={`translate(${BENCH.x - 38} ${BENCH.top + 66}) rotate(58)`}>
              <path d="M-9 9c-8-3-9-14-3-18 3-4 9-5 13-4h22c8 0 8 11 0 11H9c6 1 7 9 1 11-4 3-13 3-19 0z" fill="#fff" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
            </g>
          </svg>
        </>
      )}
    </div>
  );
}

/** Makes a bubble as narrow as its longest line. CSS leaves it as wide as it was allowed to be. */
function useSnug(text: string): RefObject<HTMLParagraphElement | null> {
  const ref = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const p = ref.current;
    const bubble = p?.parentElement;
    if (!p || !bubble) return;
    p.style.width = "";
    // Without the pop, which starts out small.
    bubble.style.animation = "none";
    const range = document.createRange();
    const lines = Array.from(p.querySelectorAll("span"), (one) => {
      range.selectNodeContents(one);
      return Array.from(range.getClientRects(), (r) => r.right);
    });
    const wide = Math.max(...lines.flat()) - p.getBoundingClientRect().left;
    p.style.width = `${(wide / parseFloat(getComputedStyle(p).fontSize) + 0.08).toFixed(2)}em`;
    bubble.style.animation = "";
  }, [text]);
  return ref;
}

/** What a judge says goes in here. The tip covers the bubble's outline where the two meet. */
function Bubble({ text, size, tail, right }: { text: string; size: number; /** How far from the left the tip is. Without it, it is on the right. */ tail?: string; right?: boolean }) {
  const ref = useSnug(text);
  return (
    <div className="exhibit-a-bubble" data-right={right ? "" : undefined} style={{ fontSize: `${size}rem`, "--tail": tail } as CSSProperties}>
      <p ref={ref}>
        {sentences(text).map((one, i) => (
          <Fragment key={i}>
            {i > 0 && " "}
            <span>{one}</span>
          </Fragment>
        ))}
      </p>
      <svg viewBox="0 0 40 28" aria-hidden>
        <path d="M4 0L19 23L35 0z" fill="#fff1d6" />
        <path d="M2.4 0L19 23.5L36.6 0" fill="none" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

/** The one line of text. It grows upwards from just above the judge. */
export function Says({ text, w, h = 104 }: { text: string; w: number; h?: number }) {
  return (
    <div className="exhibit-a-says" style={{ maxWidth: `${w / 16}rem`, bottom: `${(SCENE.h - 118) / 16}rem` }}>
      <Bubble key={`${w}:${text}`} text={text} size={typeForSpoken(text, w - 48, h - 22, [2, 1.85, 1.7, 1.55, 1.4])} tail={`${(X - 16) / 16}rem`} />
    </div>
  );
}

/** The last thing the judge says, on the front of a bench that belongs to somebody else now. */
export function LastWords({ text }: { text: string }) {
  return (
    <div className="exhibit-a-last" style={{ left: `${BENCH.x / 16 - 0.6}rem`, top: `${(BENCH.top + 116) / 16}rem` }}>
      <Bubble key={text} text={text} size={typeForSpoken(text, 176, 130, [1.7, 1.55, 1.4])} right />
    </div>
  );
}
