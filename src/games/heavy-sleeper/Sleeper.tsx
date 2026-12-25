"use client";

/**
 * The bear in all his poses, put together from the pieces in Bear.tsx. He is
 * drawn in raft units (see there) and lives inside something that is moved.
 * What moves by itself, breath and a nodding head, goes through refs.
 */

import type { CSSProperties, ReactNode, RefObject } from "react";
import { cx } from "@/hub/kit";
import { Back, Belly, Blanket, Cut, Feet, Folded, FurArm, Head, Mattress, Seat, Toy, Zed, type Look } from "./Bear";

export interface Pose {
  /** On his back, sitting on the mattress, on his feet with the mattress under his arm, or with his back to everybody. */
  as: "lie" | "sit" | "stand" | "sulk";
  /** 0 to 5, see STIRS. Only matters while he lies on his back. */
  stir: number;
  /** Where he looks when both eyes are open, -1 to 1. */
  at?: [number, number];
  /** He has something to say, or he has only just sat up. There is a lot of him. */
  size?: "speaks" | "looms";
  /** Something wobbled, and the corner of his mouth noticed. */
  twitch?: boolean;
}

/** The parts that breathe and nod. */
export interface Moving {
  belly: RefObject<SVGSVGElement | null>;
  chest: RefObject<SVGSVGElement | null>;
  head: RefObject<SVGSVGElement | null>;
}

/** Everything is cut from a sheet of this size. */
const SHEET = { x: -330, y: -340, w: 660, h: 360 } as const;
/** How the head lies on the pillow, by stir: where, and turned by how much. */
const PILLOW = [
  [-206, -140, -28],
  [-206, -140, -26],
  [-204, -142, -8],
  [-204, -143, -8],
  [-204, -143, -6],
  [-196, -146, -2],
] as const;
/** The middle of his chest, where the toy lies and where a person fits. */
export const CHEST = { x: -22, y: -96 } as const;

function faceOf({ stir, twitch }: Pose): Look {
  return {
    ears: stir > 0 ? "one" : "down",
    eyes: stir >= 3 ? "peek" : "shut",
    at: stir === 5 ? [0.5, -0.4] : [0.6, 0.2],
    mouth: twitch ? "flat" : stir === 2 ? "mumble" : stir === 5 ? "smile" : stir > 2 ? "flat" : "sleep",
  };
}

/** Lying in the moss, or on the mattress. `held` is whoever he is hugging; `paw` false when an arm of his is somewhere else. */
export function Lying({ pose, held, paws = 2, moving, calm, toy = pose.stir < 5 }: { pose: Pose; held?: ReactNode; paws?: 0 | 1 | 2; moving?: Partial<Moving>; calm?: boolean; toy?: boolean }) {
  const { stir } = pose;
  const [hx, hy, turn] = PILLOW[stir];
  return (
    <>
      <Cut {...SHEET} z={2}>
        <Feet />
      </Cut>
      <Cut {...SHEET} z={3} pin={[0, -66]} ref={moving?.belly} className="heavy-moves">
        <Belly />
        <Blanket />
      </Cut>
      <Cut {...SHEET} z={4} ref={moving?.chest} className="heavy-moves">
        {held ? <FurArm d="M-126 -168C-84 -226 -40 -240 -10 -232" x={-4} y={-232} turn={10} /> : paws > 0 && <FurArm d="M-130 -160C-104 -190 -80 -200 -62 -200" x={-56} y={-202} turn={-6} width={38} />}
        {!held && toy && (
          <g transform="translate(-14 -212) rotate(-66)">
            <Toy />
          </g>
        )}
        {!held && paws > 1 && <FurArm d="M-130 -118C-80 -146 -40 -180 0 -188" x={6} y={-190} turn={-10} />}
      </Cut>
      {held && (
        <>
          <div className="heavy-held">{held}</div>
          <Cut {...SHEET} z={6}>
            <FurArm d="M-130 -112C-70 -102 -20 -112 26 -136" x={32} y={-139} turn={-24} />
          </Cut>
        </>
      )}
      <Cut {...SHEET} z={7} pin={[hx, hy + 30]} className="heavy-head" style={{ transition: calm ? "none" : undefined, transform: `rotate(${turn}deg)` }}>
        <g transform={`translate(${hx} ${hy})`}>
          <Head look={faceOf(pose)} />
        </g>
      </Cut>
    </>
  );
}

function Upright({ pose, moving }: { pose: Pose; moving?: Partial<Moving> }) {
  const stand = pose.as === "stand";
  return (
    <div className={cx("heavy-upright", stand && "heavy-waddle", pose.size && `heavy-${pose.size}`)}>
      <Cut {...SHEET} z={2}>
        <Seat legs={stand ? "stand" : "sit"} />
        {!stand && <Folded />}
      </Cut>
      <Cut {...SHEET} z={7} ref={moving?.head} className="heavy-moves">
        <g transform="translate(0 -218)">
          <Head look={{ ears: "both", eyes: "open", at: pose.at, mouth: "flat", brow: true }} />
        </g>
      </Cut>
    </div>
  );
}

/** Him and his mattress. */
export function Sleeper({ pose, held, paws, moving, calm, bare }: { pose: Pose; held?: ReactNode; paws?: 0 | 1 | 2; moving?: Partial<Moving>; calm?: boolean; /** Without the mattress. */ bare?: boolean }) {
  const carried = pose.as === "stand";
  return (
    <>
      {!bare && (
        <Cut {...SHEET} z={carried ? 8 : 1} className="heavy-mattress" style={carried ? { transform: "translate(1rem, -5.4rem) rotate(-7deg)" } : undefined}>
          <Mattress />
        </Cut>
      )}
      {pose.as === "lie" ? (
        <Lying pose={pose} held={held} paws={paws} moving={moving} calm={calm} />
      ) : pose.as === "sulk" ? (
        <Cut {...SHEET} z={3} pin={[0, -66]} ref={moving?.belly} className="heavy-moves">
          <Back />
        </Cut>
      ) : (
        <Upright pose={pose} moving={moving} />
      )}
      {carried && (
        <Cut {...SHEET} z={9}>
          <FurArm d="M-104 -152C-164 -120 -160 -66 -112 -64" x={-104} y={-64} turn={4} width={40} />
        </Cut>
      )}
    </>
  );
}

const ZEDS = [
  { x: -172, y: -240, size: 22 },
  { x: -132, y: -256, size: 25 },
  { x: -88, y: -269, size: 28 },
  { x: -39, y: -278, size: 32 },
  { x: 16, y: -283, size: 36 },
] as const;

/** Five of them while he is fast asleep, one less for everything that has bothered him. */
export function Zeds({ left, calm }: { left: number; calm: boolean }) {
  return (
    <>
      {ZEDS.map((z, i) => (
        <span key={i} className="heavy-zed" data-gone={i >= left ? "" : undefined} data-calm={calm ? "" : undefined} style={{ left: `${z.x / 16}rem`, top: `${z.y / 16}rem` } as CSSProperties}>
          <Zed size={z.size} />
        </span>
      ))}
    </>
  );
}
