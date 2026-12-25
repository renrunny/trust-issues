"use client";

/**
 * Kevin, full screen. He turns round, looks at the family, chews, and then the
 * plank says what he thinks. The silence before that is the joke: don't fill it.
 */

import { memo, useCallback, useRef } from "react";
import { INK } from "@/components/cast/ink";
import type { TableView } from "@/hub/contract";
import { cx } from "@/hub/kit";
import { ramp, useFrames } from "@/party";
import { HatArt, KevinHead, puffs, SheepArt, type KevinMood } from "./animals";
import type { Scene } from "./field";
import { put, VIEW } from "./scene";
import { Lamp, PAINTS, type Paints } from "./world";

const ink = { stroke: INK, strokeWidth: 8, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** Where he is standing, or lying. */
type Whereabouts =
  /** Behind the fence, where he belongs. */
  | "in"
  /** In front of it. */
  | "out"
  /** Behind it, with a blanket. */
  | "bed"
  /** On a hill, with the moon behind him. */
  | "hill";

function BigFence({ c, y }: { c: Paints; y: number }) {
  const rails = `M-20 ${y}H900M-20 ${y + 62}H900`;
  return (
    <g strokeLinecap="round">
      <path d={rails} stroke={INK} strokeWidth="36" />
      <path d={rails} stroke={c.wood} strokeWidth="21" />
      <path d={`M60 ${y - 4}h90M420 ${y + 3}h130M210 ${y + 60}h80M650 ${y + 65}h110`} stroke={c.woodDark} strokeWidth="4" opacity="0.6" />
      {[70, 320, 575, 820].map((x) => (
        <g key={x}>
          <rect x={x - 21} y={y - 44} width="42" height="190" rx="10" fill={c.wood} {...ink} />
          <path d={`M${x - 6} ${y - 1}h.1M${x + 7} ${y + 61}h.1`} stroke={INK} strokeWidth="9" />
        </g>
      ))}
    </g>
  );
}

/** Somebody who wants to hear it too. */
const Neighbor = ({ x, y, flip, wears, k = 1.7 }: { x: number; y: number; flip?: boolean; wears?: number; k?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -k : k} ${k})`} data-legs="0" data-head="up">
    <SheepArt wears={wears ?? null} />
  </g>
);

const Scenery = memo(function Scenery({ scene, where }: { scene: Scene; where: Whereabouts }) {
  const c = PAINTS[scene];
  const night = where === "bed" || where === "hill";
  const dressed = scene === "wedding" ? 1 : undefined;
  return (
    <g>
      <rect width={VIEW.w} height={VIEW.h} fill={night ? "#232b63" : scene === "wedding" ? "#ffe3ab" : "#bfe6ef"} />
      {night && <path d="M96 84h.1M190 190h.1M236 60h.1M668 78h.1M758 170h.1M820 58h.1M52 236h.1M620 236h.1" stroke="#dfe4ff" strokeWidth="6" strokeLinecap="round" />}
      {where === "hill" && <circle cx="440" cy="262" r="232" fill="#fff0c2" {...ink} />}
      {where === "bed" && <circle cx="738" cy="104" r="52" fill="#fff0c2" {...ink} />}
      {where === "hill" ? (
        <path d="M-20 600V500C160 400 300 372 440 372C580 372 730 400 900 500V600z" fill="#33436f" {...ink} />
      ) : (
        <>
          <path d={night ? "M-20 330C120 270 260 300 380 316C540 330 700 268 900 310V600H-20z" : "M-20 320C120 250 270 280 390 304C540 328 700 246 900 290V600H-20z"} fill={c.hedge} {...ink} />
          <path d="M-20 392C200 372 640 380 900 396V600H-20z" fill={c.grass} {...ink} />
          {scene === "wedding" && !night && (
            <g transform="translate(700 344)" {...ink}>
              <path d="M-84 0V-46H84V0z" fill="#fff" />
              <path d="M-100 -44L-46 -96L0 -84L46 -96L100 -44z" fill="#fff" />
              <path d="M0 -84V-124" />
              <path d="M2 -124L34 -114L2 -102z" fill="#ffcc3d" />
            </g>
          )}
        </>
      )}
      {where === "out" && (
        <>
          <Neighbor x={196} y={432} wears={dressed} />
          <Neighbor x={724} y={428} flip />
          <BigFence c={c} y={424} />
        </>
      )}
      {where === "in" && (
        <>
          <Neighbor x={122} y={470} wears={dressed} k={2} />
          <Neighbor x={764} y={474} flip k={2} />
        </>
      )}
      {where === "bed" && (
        <g data-head="asleep">
          <g transform="translate(150 500) scale(2.1)">
            <SheepArt />
          </g>
          <g transform="translate(742 508) scale(-2.1 2.1)">
            <SheepArt />
          </g>
        </g>
      )}
    </g>
  );
});

const BODY = puffs(440, 590, 285, 168, 15, 0.6, 0.12);

/** As much of him as there is room for. */
const Kevin = memo(function Kevin({ back, mood = "stare", veil, chews, blinks }: { back?: boolean; mood?: KevinMood; veil?: boolean; chews?: boolean; blinks?: boolean }) {
  return (
    <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} className="kevin-no-paint" aria-hidden>
      <path className="kevin-no-wool" d={BODY} {...ink} strokeWidth={10} />
      <path d="M262 498q26 -22 54 -6M560 486q32 -10 52 16M392 556q30 -18 62 -4" fill="none" stroke={INK} strokeOpacity="0.16" strokeWidth="9" strokeLinecap="round" />
      <g transform="translate(440 338) scale(3.5)">
        {back ? (
          <g stroke={INK} strokeWidth="2.6" strokeLinejoin="round">
            <path d="M-19 -10C-32 -20 -44 -14 -45 -5C-39 5 -28 5 -18 0zM19 -10C32 -20 44 -14 45 -5C39 5 28 5 18 0z" fill="#4b3d68" />
            <path className="kevin-no-wool" d={puffs(0, 0, 25, 32, 11, 0.6)} />
            <g transform="translate(0 -27) rotate(-5) scale(-1 1)">
              <HatArt w={2.6} />
            </g>
          </g>
        ) : (
          <KevinHead mood={mood} w={2.6} veil={veil} chews={chews} blinks={blinks} />
        )}
      </g>
    </svg>
  );
});

export function Closeup({ scene, where, table, veil, at, line }: { scene: Scene; where: Whereabouts; table: TableView; veil: boolean; /** Second at which he is on. */ at: number; /** Has the plank said it? */ line: boolean }) {
  const { calm } = table;
  const back = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLDivElement>(null);
  const draw = useCallback(
    (t: number) => {
      // Half a turn, like a card, and then he is there.
      const k = calm ? 1 : ramp(t, at + 0.22, at + 0.52);
      const turn = Math.cos(k * Math.PI);
      const dip = Math.sin(k * Math.PI) * 0.8;
      put(back.current, "transform", `translateY(${dip.toFixed(2)}rem) scaleX(${Math.max(0, turn).toFixed(3)})`);
      put(front.current, "transform", `translateY(${dip.toFixed(2)}rem) scaleX(${Math.max(0, -turn).toFixed(3)})`);
    },
    [at, calm],
  );
  useFrames(table, draw);
  const night = where === "bed" || where === "hill";
  const c = PAINTS[scene];
  return (
    <div className={cx("kevin-no-closeup", calm && "animate-fade")} style={{ "--wool": night ? "#e4e3fa" : "#fff" } as React.CSSProperties}>
      <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} className="kevin-no-paint" aria-hidden>
        <Scenery scene={scene} where={where} />
      </svg>
      <div ref={back} className="kevin-no-turn">
        <Kevin back />
      </div>
      <div ref={front} className="kevin-no-turn">
        <Kevin key={line ? "said" : "silent"} mood={line ? "deadpan" : "stare"} veil={veil} chews blinks={!calm && !line} />
      </div>
      <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} className="kevin-no-paint" aria-hidden>
        {where === "bed" && (
          <g>
            <path d="M120 600C110 520 200 470 300 478C360 492 520 492 584 478C690 466 780 520 766 600z" fill="#5d7fd0" {...ink} />
            <path d="M226 484C216 520 212 560 214 600M352 490C346 530 346 566 348 600M528 490C534 530 534 566 532 600M654 482C666 520 670 560 668 600" stroke="#ffcc3d" strokeWidth="11" fill="none" />
            <path d="M118 548C300 520 580 520 768 548" stroke="#fff3dc" strokeWidth="11" fill="none" />
          </g>
        )}
        {(where === "in" || where === "bed") && <BigFence c={c} y={where === "bed" ? 512 : 492} />}
        {where === "bed" && (
          <g transform="translate(820 470) scale(2.1)">
            <Lamp lit />
          </g>
        )}
      </svg>
    </div>
  );
}
