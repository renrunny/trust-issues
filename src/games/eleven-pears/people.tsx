"use client";

/**
 * The guests, who are also the waiters. Like <Puppet> in src/party, but with a
 * face that can turn on its own (a slow look is half of this game), with
 * mouths that fit a whisper, a shout and an aria, and with a menu to hide
 * behind. In figure units: 200 wide, feet at y = 222.
 */

import type { CSSProperties, ReactNode, Ref } from "react";
import { FaceArt, Glove, Hose, Leg, memberOf, type Mood } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import { At, shoulder } from "@/party";
import type { Mode } from "./engine";
import { Pear } from "./figures";
import type { Spot } from "./stage";

const o = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** What a mouth is doing, besides what the mood makes of it. */
export type Lips = Mode | "puff";

export type Hand =
  | "hip"
  | "hang"
  | "up"
  /** Beside the mouth, so that it carries. */
  | "mouth"
  | "ear"
  | "chest"
  /** Out to the audience. */
  | "out"
  | "none";

/** Words come out of here. Drawn over the everyday mouth, around (0, 0). */
function Mouth({ lips, talk }: { lips: Lips; talk: boolean }) {
  if (lips === "whisper")
    return (
      <g className={talk ? "eleven-pears-whisper" : undefined}>
        <ellipse cx="1" cy="25" rx="12" ry="10" fill="#7a1030" {...o} strokeWidth={4.5} />
      </g>
    );
  if (lips === "puff")
    return (
      <>
        <circle cx="-24" cy="20" r="15" fill="#ff8fa3" {...o} strokeWidth={4} />
        <circle cx="24" cy="20" r="15" fill="#ff8fa3" {...o} strokeWidth={4} />
        <ellipse cx="0" cy="24" rx="12" ry="9" fill="#ffb3c0" {...o} strokeWidth={4.5} />
        <ellipse cx="0" cy="24" rx="4" ry="3.5" fill={INK} />
      </>
    );
  if (lips === "opera")
    return (
      <g className={talk ? "eleven-pears-aria" : undefined}>
        <ellipse cx="0" cy="33" rx="19" ry="24" fill="#7a1030" {...o} strokeWidth={5} />
        <path d="M-13 47q13 -14 26 0q-13 13 -26 0z" fill="#ff7b92" />
      </g>
    );
  if (lips === "lips")
    return (
      <g className={talk ? "eleven-pears-lips" : undefined}>
        <path d="M-25 30C-20 12 -8 14 0 19 8 14 20 12 25 30 18 50 -18 50 -25 30z" fill="#ff5470" {...o} strokeWidth={4.5} />
        <path d="M-16 30q16 -11 32 0q-16 13 -32 0z" fill="#7a1030" />
      </g>
    );
  return (
    <g className={talk ? "eleven-pears-shout" : undefined}>
      {/* Narrow at the top and wide at the bottom. The other way round, or with more teeth, it is a laugh. */}
      <path d="M-19 14C-9 5 9 5 19 14C33 30 36 62 0 62S-33 30 -19 14z" fill="#7a1030" {...o} strokeWidth={5} />
      <path d="M-16 15.5C-8 9 8 9 16 15.5l4 6.5c-12 -5 -28 -5 -40 0z" fill="#fff" />
      <path d="M-19 53c6 -13 32 -13 38 0c-8 8 -30 8 -38 0z" fill="#ff7b92" />
    </g>
  );
}

/** The look of somebody who ordered noodles and got poodles: all in the corner of the eyes. */
function Glare({ index }: { index: number }) {
  const m = memberOf(index);
  const { x, y, s } = m.face;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {[-18, 18].map((cx) => (
        <g key={cx}>
          <ellipse cx={cx} cy="-2" rx="13" ry="15.5" fill="#fff" {...o} strokeWidth={4.5} />
          <circle className="eleven-pears-pupil" cx={cx + 6} cy="1" r="6.5" fill={INK} />
          <path d={`M${cx - 14} -4a14 16.5 0 0 1 28 0z`} fill={m.limb} {...o} strokeWidth={4.5} />
          <path d={`M${cx - 13} -24h26`} fill="none" {...o} strokeWidth={6} />
        </g>
      ))}
      {m.beak ? (
        <path d="M-15 22c4 -12 26 -12 30 0L0 40z" fill="#ff9d3c" {...o} strokeWidth={4.5} />
      ) : (
        <path d="M-5 27h17" fill="none" {...o} />
      )}
    </g>
  );
}

/** As loud as it goes: eyes squeezed shut. The mouth comes from `lips`, unless it is a beak. */
function Yell({ index }: { index: number }) {
  const m = memberOf(index);
  const { x, y, s } = m.face;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-31 -13l20 11 -20 9M31 -13l-20 11 20 9M-33 -25l22 6M33 -25l-22 6" fill="none" {...o} strokeWidth={6} />
      {m.beak && (
        <g className="eleven-pears-shout" fill="#ff9d3c" {...o} strokeWidth={4.5}>
          <path d="M-16 26h32c-2 17 -10 25 -16 25s-14 -8 -16 -25z" fill="#7a1030" />
          <path d="M-19 25c4 -16 34 -16 38 0 -9 5 -29 5 -38 0z" />
        </g>
      )}
    </g>
  );
}

/** A folded menu with a pear on it, held up by both hands. Tonight's special has a golden one. */
function Menu({ index, special }: { index: number; special?: boolean }) {
  const { x, y, s } = memberOf(index).face;
  const { limb } = memberOf(index);
  const l = shoulder(index, "l");
  const r = shoulder(index, "r");
  const top = y + 18 * s;
  const paint = special ? { cover: "#4a2350", inner: "#ffcc3d", pear: "#ffcc3d", shade: "#d99a1c" } : { cover: "#c8433f", inner: "#ffb8a0", pear: "#ffe3c4", shade: "#ffd0a8" };
  return (
    <>
      <Hose colour={limb} d={`M${l.x} ${l.y}Q${x - 70} ${top + 74} ${x - 50} ${top + 44}`} />
      <Hose colour={limb} d={`M${r.x} ${r.y}Q${x + 70} ${top + 74} ${x + 50} ${top + 44}`} />
      <path d={`M${x} ${top + 4}l-51 -6v82l51 8l51 -8v-82z`} fill={paint.cover} {...o} />
      <path d={`M${x} ${top + 4}v84`} {...o} strokeWidth={4} />
      <path d={`M${x + 9} ${top + 12}l33 -4v66l-33 5z`} fill="none" stroke={paint.inner} strokeWidth="3" />
      <g transform={`translate(${x - 26} ${top + 40}) scale(.29) translate(-100 -84)`}>
        <Pear fill={paint.pear} shade={paint.shade} />
      </g>
      <Glove x={x - 50} y={top + 44} turn={30} flip />
      <Glove x={x + 50} y={top + 44} turn={-30} />
    </>
  );
}

/** A phone, held where a grown-up believes that nobody can see it. */
function PhoneInHand({ index }: { index: number }) {
  const { x, y, s } = memberOf(index).face;
  const { limb } = memberOf(index);
  const l = shoulder(index, "l");
  const r = shoulder(index, "r");
  const top = y + 38 * s;
  return (
    <>
      <Hose colour={limb} d={`M${l.x} ${l.y}Q${x - 60} ${top + 60} ${x - 24} ${top + 34}`} />
      <Hose colour={limb} d={`M${r.x} ${r.y}Q${x + 60} ${top + 60} ${x + 24} ${top + 34}`} />
      <rect x={x - 21} y={top} width="42" height="64" rx="8" fill="#39406a" {...o} />
      <circle cx={x} cy={top + 14} r="4" fill="#ffcc3d" />
      <Glove x={x - 24} y={top + 36} turn={40} flip />
      <Glove x={x + 24} y={top + 36} turn={-40} />
    </>
  );
}

function Arm({ index, side, hand }: { index: number; side: "l" | "r"; hand: Hand }) {
  if (hand === "none") return null;
  const m = memberOf(index);
  const { x, y, s } = m.face;
  const way = side === "l" ? -1 : 1;
  const from = shoulder(index, side);
  const goal = {
    hip: { x: from.x + way * 6, y: from.y + 33, bend: way * 30, turn: -way * 110 },
    hang: { x: from.x + way * 14, y: from.y + 42, bend: way * 10, turn: way * 200 },
    up: { x: from.x + way * 26, y: from.y - 66, bend: way * 22, turn: way * 14 },
    mouth: { x: x + way * 44 * s, y: y + 34 * s, bend: way * 34, turn: -way * 8 },
    ear: { x: x + way * 56 * s, y: y - 2 * s, bend: way * 34, turn: -way * 14 },
    chest: { x: x + way * 16, y: y + 72 * s, bend: way * 32, turn: -way * 70 },
    out: { x: from.x + way * 60, y: from.y - 26, bend: way * 4, turn: way * 60 },
  }[hand];
  const mid = { x: (from.x + goal.x) / 2 + goal.bend, y: (from.y + goal.y) / 2 + 8 };
  return (
    <>
      <Hose colour={m.limb} d={`M${from.x} ${from.y}Q${mid.x} ${mid.y} ${goal.x} ${goal.y}`} />
      <Glove x={goal.x} y={goal.y} turn={goal.turn} flip={side === "l"} />
    </>
  );
}

interface DinerProps {
  index: number;
  mood: Mood | "glare" | "yell";
  /** Which way they look, and how far the head is turned that way, from 0 to 1. */
  look?: 1 | -1;
  turned?: number;
  /** Moves the head from outside, frame by frame. */
  head?: Ref<SVGGElement>;
  lips?: Lips | null;
  /** The mouth moves. */
  talk?: boolean;
  /** Hides behind a menu. */
  menu?: boolean;
  special?: boolean;
  phone?: boolean;
  l?: Hand;
  r?: Hand;
  legs?: boolean;
  napkin?: boolean;
  tie?: boolean;
  children?: ReactNode;
}

/** Turning a flat head: the face slides over it. */
export const TURN = 17;

export function Diner({ index, mood, look = 1, turned = 0, head, lips, talk = false, menu, special, phone, l = "hang", r = "hang", legs, napkin, tie, children }: DinerProps) {
  const m = memberOf(index);
  const { x, y, s } = m.face;
  const busy = menu || phone;
  const neck = y + 50 * s;
  const arms = !busy && (
    <>
      <Arm index={index} side="l" hand={l} />
      <Arm index={index} side="r" hand={r} />
    </>
  );
  const behind = l === "up" || r === "up";
  return (
    // Neighbors never blink together.
    <svg viewBox="0 0 200 228" aria-hidden style={{ "--cast-delay": `${-((index * 0.37) % 2.4).toFixed(2)}s`, display: "block", width: "1em", height: "1.14em", overflow: "visible" } as CSSProperties}>
      {legs && m.legs && (
        <>
          <Leg x={m.legs.l} y={m.legs.y} side={-1} m={m} />
          <Leg x={m.legs.r} y={m.legs.y} side={1} m={m} />
        </>
      )}
      {behind && arms}
      {m.body}
      <g ref={head} className="eleven-pears-head" data-driven={head ? "" : undefined} style={head ? undefined : { transform: `translateX(${(turned * look * TURN).toFixed(1)}px)` }}>
        <g transform={look < 0 ? `translate(${2 * x} 0) scale(-1 1)` : undefined}>
          {mood === "glare" ? <Glare index={index} /> : mood === "yell" ? <Yell index={index} /> : <FaceArt member={m} mood={mood} lively talking={false} />}
        </g>
        {lips && !(m.beak && lips !== "puff") && (
          <g transform={`translate(${x} ${y}) scale(${s})`}>
            <Mouth lips={lips} talk={talk} />
          </g>
        )}
        {m.over}
      </g>
      {napkin && (
        <g transform={`translate(${x} ${neck})`}>
          <path d="M-30 -4q30 12 60 0l-6 14 -24 34 -24 -34z" fill="#fff" {...o} />
          <path d="M-30 -4l-14 -8M30 -4l14 -8" {...o} />
        </g>
      )}
      {tie && (
        <g transform={`translate(${x} ${neck + 4})`}>
          <path d="M0 0l-25 -12v24zM0 0l25 -12v24z" fill="#2f2747" {...o} />
          <circle r="6" fill="#2f2747" {...o} />
        </g>
      )}
      {!behind && arms}
      {menu && <Menu index={index} special={special} />}
      {phone && <PhoneInHand index={index} />}
      {children}
    </svg>
  );
}

/** What comes out of a kitchen fan. In figure units, to the right of the face. */
export function Breeze({ index, look }: { index: number; look: 1 | -1 }) {
  const { x, y, s } = memberOf(index).face;
  return (
    <g transform={`translate(${x} ${y + 24 * s}) scale(${look} 1)`} className="eleven-pears-breeze" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round">
      <path d="M46 -16q26 -10 44 0t44 -2" />
      <path d="M50 2q24 -8 42 0t52 -1" />
      <path d="M46 20q22 -8 38 0t38 0" />
    </g>
  );
}

/** What somebody at the table is doing right now. */
export interface Pose extends Pick<DinerProps, "mood" | "turned" | "lips" | "talk" | "menu" | "special" | "phone" | "l" | "r"> {
  /** Overrides the way to their neighbor. */
  look?: 1 | -1;
  /** Steps towards the table, one per drum. */
  lean?: number;
  /** On their feet, or even on their toes. */
  stand?: boolean | "tall";
  /** One small movement that goes on. */
  busy?: "hum" | "pat" | "cheer" | "blow";
}

/** In figure units, behind whoever sits on it. */
function Chair({ legs }: { legs: number }) {
  const ink = { ...o, fill: "none" } as const;
  const posts = `M34 ${legs}V72M166 ${legs}V72`;
  return (
    <g>
      <path d={posts} {...ink} strokeWidth={19} />
      <path d={posts} {...ink} stroke="#a0623a" strokeWidth={10} />
      <path d="M26 62q74 -26 148 0q8 4 6 14l-4 28q-76 -18 -152 0l-4 -28q-2 -10 6 -14z" fill="#a0623a" {...o} />
      <path d="M38 130q62 -12 124 0v20q-62 -12 -124 0z" fill="#a0623a" {...o} />
    </g>
  );
}

/** Somebody in their place at the table, or the chair they left behind. */
export function Seated({ index, spot, pose, z, glide, calm }: { index: number; spot: Spot; pose: Pose | null; z: number; glide: number; calm: boolean }) {
  const { lean = 0, stand, busy, look = spot.look, ...rest } = pose ?? { mood: "idle" as const };
  const em = spot.size / 16;
  return (
    <At x={spot.x} y={spot.y} z={z} glide={calm ? undefined : glide}>
      <div style={{ position: "relative", fontSize: `${em}rem` }}>
        <svg viewBox="0 0 200 228" aria-hidden style={{ position: pose ? "absolute" : undefined, inset: 0, display: "block", width: "1em", height: "1.14em", overflow: "visible" }}>
          <Chair legs={spot.legs} />
        </svg>
        {pose && (
          <div className="eleven-pears-body" style={{ transform: stand ? `scale(${stand === "tall" ? 1.2 : 1.12})` : lean ? `translateY(${0.012 * lean}em) scale(${1 + 0.028 * lean})` : undefined }}>
            <div className="eleven-pears-sway" data-hum={busy === "hum" ? "" : undefined} data-pat={busy === "pat" ? "" : undefined} data-cheer={busy === "cheer" ? "" : undefined} data-blow={busy === "blow" ? "" : undefined} style={{ animationDelay: `${-((index * 0.37) % 1.9)}s` }}>
              <Diner index={index} look={look} {...rest}>
                {busy === "blow" && <Breeze index={index} look={look} />}
              </Diner>
            </div>
          </div>
        )}
      </div>
    </At>
  );
}
