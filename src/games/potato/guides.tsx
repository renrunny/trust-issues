/** Potato and Remote, who show how everything is done. Two props with a face each; no text, no browser, so the box art can use them too. */

import { INK } from "@/components/cast/ink";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

export type PotatoFace = "calm" | "asleep" | "brow" | "up" | "side" | "effort";
export type RemoteFace = "worried" | "shock" | "shut" | "proud" | "up" | "down" | "left" | "sad";

/** Feet at (0, 0), about 116 wide and 92 high. Two dots and a line: it doesn't need more. `back`: seen from behind. */
export function Potato({ face = "calm", back, feet = true }: { face?: PotatoFace; back?: boolean; feet?: boolean }) {
  const eye = face === "up" ? { x: 1, y: -4 } : face === "side" ? { x: 7, y: 0 } : { x: 0, y: 0 };
  return (
    <g>
      {feet && (
        <g fill="#7a5230" {...ink} strokeWidth="4">
          <path d="M-30 0c-3 -10 4 -14 12 -14s13 6 12 14z" />
          <path d="M6 0c-1 -8 4 -14 12 -14s15 4 12 14z" />
        </g>
      )}
      <path d="M-56 -42C-60 -72 -38 -92 -6 -92C28 -94 58 -78 57 -46C57 -18 34 -5 2 -5C-32 -4 -52 -14 -56 -42z" fill="#c98f4e" {...ink} />
      <path d="M36 -81C60 -58 50 -16 4 -8C38 -8 54 -22 54 -46C54 -62 47 -74 36 -81z" fill="#a06f39" opacity=".65" />
      <path d="M-44 -58C-41 -72 -30 -80 -18 -82" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="6" strokeLinecap="round" />
      <g fill="#8d5f2f">
        <ellipse cx="-38" cy="-30" rx="4.5" ry="3" />
        <ellipse cx="33" cy="-68" rx="4" ry="3" />
        <ellipse cx="38" cy="-28" rx="3.5" ry="2.6" />
        {back && <ellipse cx="-8" cy="-62" rx="5" ry="3.5" />}
        {back && <ellipse cx="10" cy="-36" rx="4" ry="3" />}
      </g>
      {!back && (
        <g>
          {face === "asleep" ? (
            <path d="M-22 -50q6 6 12 0M10 -50q6 6 12 0" fill="none" {...ink} strokeWidth="4.5" />
          ) : face === "effort" ? (
            <path d="M-22 -56l11 5l-11 5M22 -56l-11 5l11 5" fill="none" {...ink} strokeWidth="4.5" />
          ) : (
            <>
              <circle cx={-15 + eye.x} cy={-51 + eye.y} r="5.5" fill={INK} />
              <circle cx={16 + eye.x} cy={-51 + eye.y} r="5.5" fill={INK} />
            </>
          )}
          {face === "brow" && <path d="M8 -69q8 -7 17 -2" fill="none" {...ink} strokeWidth="4.5" />}
          <path d={face === "effort" ? "M-8 -29q8 -6 17 0" : `M${-9 + eye.x * 0.5} -31h19`} fill="none" {...ink} strokeWidth="4.5" />
        </g>
      )}
    </g>
  );
}

/** Where a hand is, around the shoulders' middle: across and up. */
export interface Hand {
  x: number;
  y: number;
  bend?: number;
}
export const HANDS = {
  hang: { x: 44, y: 34, bend: 12 },
  up: { x: 40, y: -66, bend: 18 },
  out: { x: 66, y: -6, bend: 0 },
  hip: { x: 30, y: 22, bend: 26 },
  eyes: { x: 13, y: -38, bend: 30 },
  mouth: { x: 6, y: -14, bend: 30 },
  front: { x: 4, y: 20, bend: 26 },
} as const satisfies Record<string, Hand>;
export type Pose = keyof typeof HANDS | Hand;

const SHOULDER = { x: 25, y: -88 };

function Arm({ side, to }: { side: -1 | 1; to: Pose }) {
  const h: Hand = typeof to === "string" ? HANDS[to] : to;
  const from = { x: side * SHOULDER.x, y: SHOULDER.y };
  const goal = { x: side * h.x, y: SHOULDER.y + h.y };
  const mid = { x: (from.x + goal.x) / 2 + side * (h.bend ?? 0), y: (from.y + goal.y) / 2 + 4 };
  const d = `M${from.x} ${from.y}Q${mid.x} ${mid.y} ${goal.x} ${goal.y}`;
  return (
    <g>
      <path d={d} fill="none" stroke={INK} strokeWidth="10.5" strokeLinecap="round" />
      <path d={d} fill="none" stroke="#aeb4c6" strokeWidth="4" strokeLinecap="round" />
      <circle cx={goal.x} cy={goal.y} r="7.5" fill="#fff" {...ink} strokeWidth="4" />
    </g>
  );
}

/**
 * Feet at (0, 0), 160 high and thin. Everything worries it. `fold` bends it in
 * the middle, which is not where it folds. `batteries`: its own have gone.
 */
export function Remote({ face = "worried", l = "hang", r = "hang", legs = true, fold = 0, lit, back }: { face?: RemoteFace; l?: Pose; r?: Pose; legs?: boolean; fold?: number; /** The big button is pressed. */ lit?: boolean; back?: boolean }) {
  const look = face === "up" ? [1, -4] : face === "down" ? [0, 5] : face === "left" ? [-4, 1] : [2, 1];
  const wide = face === "shock";
  const button = (x: number, y: number) => <rect key={`${x}:${y}`} x={x} y={y} width="9" height="7" rx="2.5" />;
  const handsInFront = l === "eyes" || r === "eyes" || l === "front" || r === "front" || l === "mouth" || r === "mouth";
  const arms = (
    <>
      <Arm side={-1} to={l} />
      <Arm side={1} to={r} />
    </>
  );
  return (
    <g>
      {legs && (
        <g>
          <path d="M-11 -26V-6M11 -26V-6" stroke={INK} strokeWidth="10.5" strokeLinecap="round" />
          <path d="M-11 -26V-6M11 -26V-6" stroke="#aeb4c6" strokeWidth="4" strokeLinecap="round" />
          <path d="M-24 0c-1 -8 5 -11 11 -11s8 4 8 11zM5 0c0 -7 2 -11 8 -11s12 3 11 11z" fill="#4b5268" {...ink} strokeWidth="4" />
        </g>
      )}
      {!handsInFront && fold === 0 && arms}
      {/* The half with the buttons */}
      <path d="M-26 -90H26V-32Q26 -22 16 -22H-16Q-26 -22 -26 -32z" fill="#8d93a8" {...ink} />
      <path d="M12 -90H24V-32Q24 -24 16 -24H12z" fill="#6b7188" opacity=".7" />
      {!back && <g fill="#3a4057">{[-54, -42, -66, -78].flatMap((y) => [-17, -4.5, 8].map((x) => button(x, y)))}</g>}
      {/* The half with the face */}
      <g transform={fold ? `rotate(${fold} 0 -90)` : undefined}>
        <path d="M-26 -88V-148Q-26 -160 -14 -160H14Q26 -160 26 -148V-88z" fill="#8d93a8" {...ink} />
        <path d="M12 -158H14Q24 -158 24 -148V-86H12z" fill="#6b7188" opacity=".7" />
        <path d="M-23.5 -96H23.500V-83H-23.500z" fill="#8d93a8" />
        <path d="M12 -96H24V-83H12z" fill="#6b7188" opacity=".7" />
        {!back && (
          <g>
            <circle cx="0" cy="-148" r="5" fill={lit ? "#ffcc3d" : "#ff5470"} {...ink} strokeWidth="3" />
            {face === "shut" ? (
              <path d="M-19 -128l11 5l-11 5M19 -128l-11 5l11 5" fill="none" {...ink} strokeWidth="4" />
            ) : face === "proud" ? (
              <path d="M-19 -121q6 -9 12 0M7 -121q6 -9 12 0" fill="none" {...ink} strokeWidth="4" />
            ) : (
              [-11.5, 11.5].map((x) => (
                <g key={x}>
                  <ellipse cx={x} cy="-123" rx={wide ? 9.5 : 8} ry={wide ? 12 : 9.5} fill="#fff" {...ink} strokeWidth="3.6" />
                  <circle cx={x + look[0]} cy={-123 + look[1]} r={wide ? 2.6 : 3.8} fill={INK} />
                </g>
              ))
            )}
            {face !== "proud" && face !== "shut" && <path d={wide ? "M-22 -139q6 -7 13 -4M22 -139q-6 -7 -13 -4" : "M-23 -134q5 -6 13 -5M23 -134q-5 -6 -13 -5"} fill="none" {...ink} strokeWidth="3.6" />}
            {wide ? <ellipse cx="0" cy="-104" rx="4.5" ry="5.5" fill="#7a1030" {...ink} strokeWidth="3.4" /> : <path d={face === "proud" ? "M-9 -107q9 9 18 0" : "M-7 -103q7 -6 14 0"} fill="none" {...ink} strokeWidth="4" />}
            {face === "proud" && <path d="M-15 -115c4 6 4 11 0 12s-4 -6 0 -12zM17 -112c4 6 4 11 0 12s-4 -6 0 -12z" fill="#62d2ff" stroke={INK} strokeWidth="2.6" />}
          </g>
        )}
        {fold !== 0 && !handsInFront && arms}
      </g>
      {handsInFront && arms}
    </g>
  );
}
