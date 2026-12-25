/**
 * What the drawings of the menu have in common: the pen, and a few bodies that
 * the animals and people share, so that they look like one kitchen. The two
 * dishes on the box are here as well: the shelf loads those, and not the other
 * seventy-eight.
 */

import type { ReactNode } from "react";
import { INK } from "@/components/cast/ink";

export const o = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
export const line = { ...o, fill: "none" } as const;
export const thin = { ...line, strokeWidth: 3.5 } as const;

/** The same thing on the left and, as in a mirror, on the right. */
export function Both({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <g transform="translate(200 0) scale(-1 1)">{children}</g>
    </>
  );
}

/** A bent tube: an arm, a tail, a stalk. */
export function Tube({ d, fill, w = 13 }: { d: string; fill: string; w?: number }) {
  return (
    <>
      <path d={d} {...line} strokeWidth={w + 9} />
      <path d={d} {...line} stroke={fill} strokeWidth={w} />
    </>
  );
}

/** Two eyes that would like to speak to the manager. `lid` is the colour around them; without one they are wide open. */
export function Eyes({ x = 100, y, gap = 34, r = 10, look = 3, down = 1, lid }: { x?: number; y: number; gap?: number; r?: number; look?: number; down?: number; lid?: string }) {
  return (
    <>
      {[-1, 1].map((side) => {
        const cx = x + (side * gap) / 2;
        return (
          <g key={side}>
            <circle cx={cx} cy={y} r={r} fill="#fff" {...o} strokeWidth={4} />
            <circle cx={cx + look} cy={y + down} r={r * 0.46} fill={INK} />
            {lid && <path d={`M${cx - r - 1} ${y - 1}a${r + 1} ${r + 1} 0 0 1 ${2 * r + 2} 0z`} fill={lid} {...o} strokeWidth={4} transform={`rotate(${side * -9} ${cx} ${y})`} />}
          </g>
        );
      })}
    </>
  );
}

const EARS = {
  round: (fur: string, light: string) => (
    <>
      <circle cx="62" cy="26" r="17" fill={fur} {...o} />
      <circle cx="63" cy="28" r="7.5" fill={light} />
    </>
  ),
  pointy: (fur: string, light: string) => (
    <>
      <path d="M57 46L52 5L92 25z" fill={fur} {...o} />
      <path d="M63 32L61 17L77 26z" fill={light} />
    </>
  ),
  long: (fur: string) => <path d="M72 24C38 18 22 50 26 84c2 14 20 16 26 4 6-14 4-28 12-40z" fill={fur} {...o} />,
  side: (fur: string, light: string) => (
    <>
      <path d="M62 44C44 28 20 32 12 46c10 16 34 20 50 14z" fill={fur} {...o} />
      <path d="M52 49c-10-7-20-8-28-4 8 8 18 9 28 8z" fill={light} />
    </>
  ),
};

interface BeastProps {
  fur: string;
  light: string;
  ears: keyof typeof EARS;
  /** If they aren't the colour of the rest. */
  earFur?: string;
  /** Arms crossed. */
  cross?: boolean;
  /** No muzzle: the animal brings its own. */
  bare?: boolean;
  lookUp?: boolean;
  /** Behind everything: a tail. */
  behind?: ReactNode;
  children?: ReactNode;
}

/** Everything with fur, sitting up straight. */
export function Beast({ fur, light, ears, earFur = fur, cross, bare, lookUp, behind, children }: BeastProps) {
  return (
    <>
      {behind}
      <path d="M50 152C42 112 64 88 100 88s58 24 50 64z" fill={fur} {...o} />
      <path d="M76 150c-4-28 8-42 24-42s28 14 24 42z" fill={light} />
      {cross && (
        <>
          <Tube d="M58 118Q92 146 128 128" fill={fur} w={14} />
          <Tube d="M142 118Q108 146 74 128" fill={fur} w={14} />
        </>
      )}
      {ears !== "long" && <Both>{EARS[ears](earFur, light)}</Both>}
      <ellipse cx="100" cy="60" rx="46" ry="42" fill={fur} {...o} />
      {!bare && (
        <>
          <ellipse cx="100" cy="79" rx="23" ry="16" fill={light} />
          <ellipse cx="100" cy="70" rx="9" ry="6.5" fill={INK} />
          <path d="M90 87q10-6 20 0" {...thin} />
        </>
      )}
      {lookUp ? <Eyes y={50} r={13} gap={38} look={0} down={-5} /> : <Eyes y={50} lid={fur} />}
      {ears === "long" && <Both>{EARS.long(earFur)}</Both>}
      {children}
    </>
  );
}

export const Bear = () => <Beast fur="#9a5b2f" light="#dfae73" ears="round" cross />;

/** Somebody in a costume, from the chest up. */
export function Person({ coat, skin = "#f3c08f", bare, children, behind }: { coat: string; skin?: string; /** No eyes and mouth: they are behind something. */ bare?: boolean; behind?: ReactNode; children?: ReactNode }) {
  return (
    <>
      {behind}
      <path d="M32 152c-2-32 26-50 68-50s70 18 68 50z" fill={coat} {...o} />
      <path d="M66 62c0-24 14-36 34-36s34 12 34 36v20c0 20-15 32-34 32S66 102 66 82z" fill={skin} {...o} />
      {!bare && (
        <>
          <Eyes y={66} gap={30} r={8.5} lid={skin} />
          <path d="M90 92h20" {...line} strokeWidth={4} />
        </>
      )}
      {children}
    </>
  );
}

const FEET = (
  <Both>
    <path d="M78 146v6M66 153h22" {...line} stroke="#e8722c" />
  </Both>
);

/** An egg with wings and an attitude. */
export function Bird({ coat, wing, children, behind }: { coat: string; wing: string; behind?: ReactNode; children?: ReactNode }) {
  return (
    <>
      {behind}
      {FEET}
      <path d="M100 14c34 0 48 28 50 64 2 44-16 68-50 68s-52-24-50-68c2-36 16-64 50-64z" fill={coat} {...o} />
      {children}
      <Both>
        <path d="M52 78c-20 14-24 44-10 58 16-8 22-32 18-54z" fill={wing} {...o} />
      </Both>
    </>
  );
}

const PEAR = "M112 40c16 4 20 18 24 34 5 18 22 28 20 48-2 22-24 31-54 30s-54-12-53-34c1-19 20-26 27-44 6-16 14-38 36-34z";

/** The dish the place is named after. Also on the wall, on the menus and on the box. */
export function Pear({ fill = "#b9d24b", shade = "#8fab30" }: { fill?: string; shade?: string }) {
  return (
    <>
      <path d="M114 40c-1-10 2-18 8-24" {...line} strokeWidth={8} />
      <path d="M120 22c8-14 26-18 40-10-6 14-24 20-40 10z" fill="#4f9a3a" {...o} />
      <path d={PEAR} fill={fill} />
      <path d="M134 74c5 18 22 28 20 48-2 20-20 29-46 30 26-16 32-46 26-78z" fill={shade} />
      <path d={PEAR} {...line} />
      <path d="M80 92c4-10 8-20 12-30" {...line} stroke="#fff" strokeOpacity={0.6} strokeWidth={7} />
    </>
  );
}
