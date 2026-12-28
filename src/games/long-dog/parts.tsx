"use client";

/** The pieces of Night.tsx that change a few times in a walk. Each looks at its own Cell, so that the rest isn't drawn again. */

import { memo, useMemo, type ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import { CAT, lessons, type Plan, type What } from "./engine";
import { RiderBody, RiderLimbs, type Feet, type Hands, type Look } from "./people";
import { Cell, useNow, type Parts } from "./scene";
import { Cat, CatAwake, Mat, Prop, ThingArt } from "./things";
import { TAGS } from "./told";

/** A few letters pinned to something. */
export function Label({ x, y, tone, children }: { x: number; y: number; tone?: "gold" | "red"; children: ReactNode }) {
  return (
    <b className="long-dog-label" data-tone={tone} style={{ left: `${x}px`, top: `${y}px` }}>
      <span className="long-dog-flat">{children}</span>
    </b>
  );
}

/* ------------------------------------------------------------------ */
/* Riders                                                              */
/* ------------------------------------------------------------------ */

export interface RiderCells {
  look: Cell<Look>;
  /** Hands, feet, and "z" if they snore. */
  limbs: Cell<string>;
}
export function riderCells(all: Map<number, RiderCells>, q: number): RiderCells {
  let one = all.get(q);
  if (!one) all.set(q, (one = { look: new Cell<Look>("easy"), limbs: new Cell("hold hang ") }));
  return one;
}

export const Riders = memo(function Riders({ q, index, cells, hold, layer }: { q: number; index: number; cells: RiderCells; hold: Parts["hold"]; layer: "body" | "limbs" }) {
  return (
    <div ref={hold(`${layer}:${q}`)} className="long-dog-at" style={{ visibility: "hidden" }}>
      {layer === "body" ? <Body index={index} look={cells.look} /> : <Limbs index={index} limbs={cells.limbs} />}
    </div>
  );
});
function Body({ index, look }: { index: number; look: Cell<Look> }) {
  return <RiderBody index={index} look={useNow(look)} />;
}
function Limbs({ index, limbs }: { index: number; limbs: Cell<string> }) {
  const [hands, feet, z] = useNow(limbs).split(" ");
  return <RiderLimbs index={index} hands={hands as Hands} feet={feet as Feet} snores={z === "z"} />;
}

/* ------------------------------------------------------------------ */
/* What comes                                                          */
/* ------------------------------------------------------------------ */

/** Until the next picture has put it somewhere. */
const UNPLACED = { opacity: 0 } as const;

/** What of a plan is on this phone right now: its numbers, and of each whether one can see what it is and whether there is still something to be done about it. */
export interface Near {
  /** These numbers mean nothing in any other plan. */
  plan: Plan | null;
  all: readonly { k: number; plain: boolean; open: boolean }[];
}
interface ThingCells {
  near: Cell<Near>;
  cat: Cell<"asleep" | "awake" | "none">;
}

/** Whatever it is, in the dark it looks like this. */
const Eyes = memo(function Eyes({ late }: { late: number }) {
  return (
    <Prop>
      <g transform="scale(1.2)">
        <g className="long-dog-blinks" style={{ animationDelay: `${late}s` }} fill="#ffe56b" stroke={INK} strokeWidth="3.5">
          <ellipse cx="-14" rx="11" ry="13" />
          <ellipse cx="14" rx="11" ry="13" />
          <ellipse cx="-11" rx="3" ry="8.5" fill={INK} stroke="none" />
          <ellipse cx="17" rx="3" ry="8.5" fill={INK} stroke="none" />
        </g>
      </g>
    </Prop>
  );
});

export const Things = memo(function Things({ plan, place, cells, hold, layer }: { plan: Plan; place: number | null; cells: ThingCells; hold: Parts["hold"]; layer: "low" | "high" }) {
  const near = useNow(cells.near);
  const tags = useMemo(() => (place === null || plan.dark ? {} : lessons(plan, place)), [plan, place]);
  if (near.plan !== plan || place === null) return null;
  return (
    <>
      {near.all.map(({ k, plain, open }) => {
        const thing = plan.things[k];
        const high = thing.kind === "high";
        const tag = open ? tags[k] : undefined;
        return (
          <div key={k} className="long-dog-in">
            {high === (layer === "high") && (
              <div ref={hold(`thing:${k}`)} className="long-dog-at" style={UNPLACED}>
                <div ref={hold(`art:${k}`)} className="long-dog-at" style={{ visibility: plain ? "visible" : "hidden" }}>
                  {thing.kind === "cat" ? <TheCat stretch={plan.stretch} state={cells.cat} hold={hold} /> : <ThingArt what={thing.what as Exclude<What, "cat">} />}
                </div>
                {tag && (
                  <Label x={0} y={high ? -46 : thing.kind === "cat" ? 30 : 27} tone={tag === "trip" ? "gold" : undefined}>
                    {TAGS[tag]}
                  </Label>
                )}
              </div>
            )}
            {layer === "high" && thing.kind === "cat" && (
              <div ref={hold("cat-at")} className="long-dog-at" style={UNPLACED}>
                <div ref={hold("cat-up")} className="long-dog-at">
                  <Screaming state={cells.cat} />
                </div>
              </div>
            )}
            {layer === "high" && plan.dark && place > 0 && thing.kind !== "cat" && (
              <div ref={hold(`eyes:${k}`)} className="long-dog-at" style={{ visibility: "hidden" }}>
                <Eyes late={-((k * 1.7) % 4)} />
              </div>
            )}
          </div>
        );
      })}
    </>
  );
});

function TheCat({ stretch, state, hold }: { stretch: number; state: Cell<"asleep" | "awake" | "none">; hold: Parts["hold"] }) {
  const now = useNow(state);
  return (
    <>
      <div className="long-dog-at">
        <Mat stretch={stretch} />
      </div>
      <div ref={hold("cat")} className="long-dog-at">
        {now === "asleep" && (
          <>
            <Cat ear={hold("cat-ear")} shut={hold("cat-shut")} open={hold("cat-open")} />
            <Label x={98} y={-6} tone="red">
              −{CAT}
            </Label>
          </>
        )}
      </div>
    </>
  );
}

/** Awake she is in front of him, and of everything. */
function Screaming({ state }: { state: ThingCells["cat"] }) {
  return useNow(state) === "awake" ? <CatAwake /> : null;
}

/* ------------------------------------------------------------------ */
/* Numbers on their way to the bag                                     */
/* ------------------------------------------------------------------ */

export interface Fly {
  id: number;
  text: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
  good: boolean;
}
export function Flies({ flies }: { flies: Cell<readonly Fly[]> }) {
  return (
    <>
      {useNow(flies).map((f) => (
        <div key={f.id} className="long-dog-fly" style={{ left: `${f.x.toFixed(0)}px`, top: `${f.y.toFixed(0)}px`, ["--long-dog-dx" as string]: `${f.dx.toFixed(0)}px`, ["--long-dog-dy" as string]: `${f.dy.toFixed(0)}px` }} aria-hidden>
          <b data-good={f.good ? "" : undefined}>
            <span className="long-dog-flat">{f.text}</span>
          </b>
        </div>
      ))}
    </>
  );
}
