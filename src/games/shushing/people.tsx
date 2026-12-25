"use client";

/** Everybody who is in the library when they shouldn't be, and how they stand. */

import { useState, type ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TableView } from "@/hub/contract";
import { cx, ems, memberOf, type Mood } from "@/hub/kit";
import { NameTag, place, Puppet, shoulder, type Arm } from "@/party";
import { Glasses } from "./owl";
import type { Spot } from "./stage";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

export type Pose =
  | "plain"
  /** A line in their hand. */
  | "reads"
  /** One glove on the mouth. */
  | "hush"
  /** Both gloves, and cheeks like a hamster's. */
  | "burst"
  | "talk"
  | "sly"
  /** One hand is out of its pocket. */
  | "hand"
  | "relief"
  | "proud"
  | "shock"
  /** Looking at the clock. */
  | "clock"
  | "asleep"
  /** One arm is somewhere else in the room, drawn by the scene. */
  | "armL"
  | "armR"
  /** Not a person. Part of the furniture. */
  | "furniture"
  | "winner";

const PAPER = "#fff1d6";

/** The bit of paper with their line on it. */
function Slip({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(-10)`}>
      <path d="M-20 -30H20V16H-20z" fill={PAPER} {...ink} strokeWidth={4} />
      <path d="M-11 -18H11M-11 -8H7" stroke={INK} strokeWidth="4" strokeLinecap="round" opacity="0.55" />
    </g>
  );
}

function Cheeks({ index }: { index: number }) {
  const { x, y, s } = memberOf(index).face;
  return (
    <g>
      {[-1, 1].map((side) => (
        <circle key={side} cx={x + side * 32 * s} cy={y + 21 * s} r={12.5 * s} fill="#ff9aa8" {...ink} strokeWidth={4} />
      ))}
    </g>
  );
}

const DISGUISES = ["lamp", "rack", "reader", "plant", "shelf"] as const;

/** What each of them pretends to be. Neighbors are never the same thing, and nobody is the same thing twice in a row. */
function disguise(kind: (typeof DISGUISES)[number], index: number): { l: Arm; r: Arm; hat?: ReactNode; front?: ReactNode } {
  const m = memberOf(index);
  const { x, y, s } = m.face;
  const l = shoulder(index, "l");
  const r = shoulder(index, "r");
  switch (kind) {
    case "lamp":
      return {
        l: "hang",
        r: "hang",
        hat: (
          <g>
            <path d="M-66 26L-36 -46Q0 -56 36 -46L66 26Q0 40 -66 26z" fill="#f2c66d" {...ink} strokeWidth={6} />
            <path d="M-38 8L-22 -30" stroke="#fff" strokeOpacity="0.55" strokeWidth="8" strokeLinecap="round" />
            <path d="M44 32V74" stroke={INK} strokeWidth="4" />
            <circle cx="44" cy="78" r="6" fill="#ffcc3d" {...ink} strokeWidth={4} />
          </g>
        ),
      };
    case "rack": {
      const a = { x: l.x - 46, y: l.y - 30, bend: -6 };
      const b = { x: r.x + 46, y: r.y - 30, bend: 6 };
      return {
        l: a,
        r: b,
        hat: <path d="M-46 4Q0 -10 46 4L30 0Q32 -34 14 -34Q0 -28 -14 -34Q-32 -34 -30 0z" fill="#6d5a8c" {...ink} />,
        front: (
          <g>
            <path d={`M${a.x} ${a.y + 6}L${a.x - 24} ${a.y + 24}L${a.x - 20} ${a.y + 100}H${a.x + 22}L${a.x + 24} ${a.y + 24}z`} fill="#c0654f" {...ink} />
            <path d={`M${a.x} ${a.y + 10}V${a.y + 98}`} stroke={INK} strokeWidth="4" />
            <path d={`M${b.x} ${b.y + 4}q-16 40 -8 92h16q8 -52 -8 -92z`} fill="#5f8a75" {...ink} />
            <path d={`M${b.x - 9} ${b.y + 78}h18`} stroke={INK} strokeWidth="4" />
          </g>
        ),
      };
    }
    case "reader": {
      const top = y + 14 * s;
      return {
        l: { x: x - 46, y: top + 38, bend: -18 },
        r: { x: x + 46, y: top + 38, bend: 18 },
        front: (
          <g transform={`translate(${x} ${top})`}>
            <path d="M-46 0Q-22 -8 0 2Q22 -8 46 0V62Q22 54 0 64Q-22 54 -46 62z" fill="#4f86a0" {...ink} strokeWidth={6} />
            <path d="M0 2V64" stroke={INK} strokeWidth="4" />
            {/* A house on the cover. It is the right way up for whoever holds the book like this. */}
            <path d="M12 18H34V34L23 46L12 34z" fill={PAPER} {...ink} strokeWidth={3.5} />
            <path d="M-46 30c-10 -2 -12 10 -2 16M46 30c10 -2 12 10 2 16" fill="#fff" {...ink} strokeWidth={4} />
          </g>
        ),
      };
    }
    case "plant":
      return {
        l: "none",
        r: "none",
        hat: (
          <g fill="#5f9d6b" {...ink}>
            <path d="M0 10Q-56 -6 -62 -44Q-18 -40 0 10z" />
            <path d="M0 10Q56 -6 62 -44Q18 -40 0 10z" />
            <path d="M0 12Q-30 -34 -8 -72Q22 -34 0 12z" fill="#74b47d" />
          </g>
        ),
        front: (
          <g>
            <path d="M50 160H150L138 226H62z" fill="#c96f4a" {...ink} strokeWidth={6} />
            <path d="M42 146H158V168H42z" fill="#dd8259" {...ink} strokeWidth={6} />
          </g>
        ),
      };
    default:
      return {
        l: { x: 74, y: Math.max(l.y + 44, y + 58 * s), bend: -22 },
        r: { x: 126, y: Math.max(r.y + 44, y + 58 * s), bend: 22 },
        hat: (
          <g>
            <path d="M-44 6H40V-12H-44z" fill="#b0524a" {...ink} />
            <path d="M-36 -12H46V-28H-36z" fill="#4f8a86" {...ink} />
            <path d="M-40 -28H30V-46H-40z" fill="#c39a4c" {...ink} />
          </g>
        ),
      };
  }
}

interface Drawn {
  mood: Mood;
  l?: Arm;
  r?: Arm;
  talking?: boolean;
  hat?: ReactNode;
  front?: ReactNode;
}

function draw(pose: Pose, index: number, part: number): Drawn {
  const m = memberOf(index);
  const { x, y, s } = m.face;
  const mouth = y + 27 * s;
  const at = shoulder(index, "r");
  switch (pose) {
    case "reads":
      return { mood: "think", l: "hip", r: { x: at.x + 30, y: at.y + 12, bend: 14 }, front: <Slip x={at.x + 34} y={at.y - 8} /> };
    case "hush":
      return { mood: "deadpan", l: "hang", r: { x: x + 3, y: mouth, bend: 26 } };
    case "burst":
      return { mood: "shock", l: { x: x - 9, y: mouth + 2, bend: -26 }, r: { x: x + 9, y: mouth, bend: 26 }, front: <Cheeks index={index} /> };
    case "talk":
      // Somebody with a beak has no mouth to move, so it stays open.
      return { mood: m.beak ? "happy" : "deadpan", talking: true, l: "hip", r: { x: at.x + 42, y: at.y - 16, bend: 8 } };
    case "sly":
      return { mood: "sly", l: "hip", r: "hang" };
    case "hand":
      return { mood: "sly", l: "hip", r: "up" };
    case "relief":
      return { mood: "happy", l: "hip", r: "hang" };
    case "proud":
      return { mood: "win", l: "up", r: "up" };
    case "shock":
      return { mood: "shock", l: "hang", r: "hang" };
    case "clock":
      return { mood: "think", l: "hang", r: { x: x + 3, y: mouth, bend: 26 } };
    case "asleep":
      return { mood: "asleep" };
    case "armL":
      return { mood: "point", l: "none", r: "hip" };
    case "armR":
      return { mood: "point", l: "hip", r: "none" };
    case "furniture": {
      const { front, ...rest } = disguise(DISGUISES[part % DISGUISES.length], index);
      return { mood: "deadpan", ...rest, front };
    }
    case "winner":
      return {
        mood: "happy",
        l: "hip",
        r: "up",
        front: (
          <g transform={`translate(${x} ${y + 1})`}>
            <Glasses gap={19 * s} r={20 * s} />
          </g>
        ),
      };
    default:
      return { mood: "idle", l: "hip", r: "hang" };
  }
}

/** Their name. Where it is tight, "Aunt Theresa" takes two lines instead of becoming "Aunt". */
export function Name({ id, table, room, size, single }: { id: PlayerId; table: TableView; room: number; size: number; single?: boolean }) {
  const words = table.who(id).name.split(" ");
  const wide = (text: string) => room / 16 / (ems(text) * 1.08 + 0.95);
  if (single)
    return (
      <span className="party-tag" style={{ fontSize: `${Math.max(1.15, Math.min(size, wide(words.join(" "))))}rem` }}>
        {words.join(" ")}
      </span>
    );
  if (words.length === 1 || wide(words.join(" ")) >= 1.4) return <NameTag table={table} id={id} width={room} size={size} />;
  const type = Math.max(1.15, Math.min(1.4, ...words.map(wide)));
  return (
    <span className="party-tag shushing-two" style={{ fontSize: `${type}rem`, maxWidth: `${room / 16}rem` }}>
      {words[0]}
      <br />
      {words.slice(1).join(" ")}
    </span>
  );
}

/** Figures are drawn 200 units wide and made smaller, never bigger. */
const FULL = 12.5;

export function Figure({
  id,
  table,
  spot,
  pose,
  nth,
  part = nth,
  calm,
  still,
  enter,
  walk,
  lean = 0,
  tag = true,
  hidden,
  seated,
  onDesk,
}: {
  id: PlayerId;
  table: TableView;
  spot: Spot;
  pose: Pose;
  /** Position in the row: neighbors do different things. */
  nth: number;
  /** What they are when they are furniture. */
  part?: number;
  calm: boolean;
  /** Holding their breath. */
  still?: boolean;
  /** Tiptoes in from the side, this many seconds from now. */
  enter?: number | null;
  /** Changes when places may have changed. Whoever has a new one tiptoes there. */
  walk?: string;
  lean?: number;
  tag?: boolean;
  /** Has ducked. Not even their name is to be seen. */
  hidden?: boolean;
  /** Behind a table: no shadow to be seen. */
  seated?: boolean;
  onDesk?: boolean;
}) {
  const { avatar } = table.who(id);
  const d = draw(pose, avatar, part);
  const flip = pose === "clock" && spot.side > 0;
  const enters = enter != null;
  const where = `${spot.x} ${spot.y}`;
  const [last, setLast] = useState({ walk, where, walks: false });
  if (last.walk !== walk) setLast({ walk, where, walks: !enters && !!walk && last.where !== where });
  const { walks } = last;
  return (
    <div
      className="party-at shushing-who"
      data-calm={calm ? "" : undefined}
      data-hidden={hidden ? "" : undefined}
      style={{ transform: place(spot.x, spot.y), zIndex: onDesk ? 17 : spot.row === "rug" ? 30 + nth : spot.row === "ledge" ? 6 + nth : 11 + (nth % 6) }}
    >
      <div className="shushing-size" style={{ transform: `scale(${spot.size / 200})` }}>
        <div key={walk} className={cx(enters && !calm && "shushing-enter", walks && (calm ? "shushing-arrives" : "shushing-walk"))} style={enters ? ({ "--from": `${spot.side * 34}rem`, animationDelay: `${enter}s` } as React.CSSProperties) : undefined}>
          <div className={cx("shushing-figure", !still && !calm && "shushing-breathes")} style={{ fontSize: `${FULL}rem`, "--lean": `${lean}deg`, animationDelay: `${-(nth % 5) * 0.53}s` } as React.CSSProperties}>
            <Puppet index={avatar} mood={d.mood} l={d.l} r={d.r} talking={d.talking} hat={d.hat} still={still || calm} shadow={spot.row !== "ledge" && !onDesk && !seated} flip={flip}>
              {d.front}
            </Puppet>
          </div>
        </div>
      </div>
      {tag && (
        <span
          key={walk}
          className={cx("shushing-name", enters && "animate-fade", walks && "shushing-arrives")}
          data-up={spot.row === "ledge" ? "" : undefined}
          style={{ top: spot.row === "ledge" ? `${(-spot.size * 1.16) / 16}rem` : spot.row === "rug" ? `${0.2 + (nth % 2) * 1.5}rem` : undefined, animationDelay: enters ? `${enter + 1.4}s` : undefined }}
        >
          <Name id={id} table={table} single={spot.row === "rug"} room={spot.room} size={spot.row === "rug" ? 1.2 : spot.size > 150 ? 1.6 : 1.4} />
        </span>
      )}
    </div>
  );
}
