import { CardFace } from "@/components/cards/CardFace";
import type { Card } from "@/cards/cards";
import { Glove, Hose } from "@/components/cast/Character";
import { line, Shine } from "@/components/cast/ink";
import { cq } from "@/hub/kit/text";

const GOLD = "#ffcc3d";
const SHADE = "#f09a1e";

const at = (cx: number, cy: number, angle: number, r: number) => `${(cx + Math.cos(angle) * r).toFixed(1)} ${(cy + Math.sin(angle) * r).toFixed(1)}`;

/** A line that winds outwards from the middle. */
function winding(turns: number, size: number, start = 0): string {
  const steps = Math.round(turns * 26);
  return `M${Array.from({ length: steps + 1 }, (_, i) => at(0, 0, start + (i / steps) * turns * 2 * Math.PI, (i / steps) * size)).join("L")}`;
}

/** Rays that have been stirred: one blade of the whirl behind everything. */
function blade(i: number, of: number): string {
  const edge = (start: number) => Array.from({ length: 13 }, (_, k) => at(200, 138, start + (k / 12) ** 0.8 * 1.5, k * 26));
  const wide = Math.PI / of;
  return `M${[...edge(i * 2 * wide), ...edge((i * 2 + 1) * wide).reverse()].join("L")}Z`;
}

const BLADES = 9;

/** Everything he has thrown in the air. Inside the box, 1em is a hundredth of its width. */
const FLYING: { card: Card; left: number; top: number; turn: number; size: number }[] = [
  { card: "KH", left: 5, top: 2, turn: -17, size: 18 },
  { card: "7D", left: 0, top: 43, turn: 21, size: 19 },
  { card: "3S", left: 76, top: 1, turn: 15, size: 18 },
  { card: "QC", left: 78, top: 43, turn: -19, size: 20 },
];

function Eye({ x, y, r, start }: { x: number; y: number; r: number; start: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r} fill="#fff" {...line} />
      <path d={winding(2.6, r - 5, start)} fill="none" {...line} strokeWidth={4.6} />
    </g>
  );
}

function Shoe({ x, y, turn, flip }: { x: number; y: number; turn: number; flip?: boolean }) {
  return <path d="M-11 6c-3-11 3-20 15-19 12 1 23 8 23 19z" transform={`translate(${x} ${y}) rotate(${turn}) scale(${flip ? -1 : 1} 1)`} fill="#5b3df5" {...line} />;
}

/** Two loops, one on the other. Drawn twice, so that the outline goes round both of them. */
function Loops({ fill, outline }: { fill: string; outline?: boolean }) {
  return (
    <g fill={fill} {...(outline ? { ...line, strokeWidth: 12 } : {})}>
      <ellipse cy="-58" rx="70" ry="61" />
      <ellipse cy="52" rx="86" ry="74" />
    </g>
  );
}

/** The eight, completely out of its mind: eyes in the upper loop and a mouth in the lower one. */
function Eight() {
  return (
    <g transform="translate(198 143) rotate(-7) scale(0.93)">
      <Hose colour={GOLD} d="M-34 112Q-52 136 -84 128" />
      <Shoe x={-92} y={126} turn={52} flip />
      <Hose colour={GOLD} d="M36 112Q46 140 74 142" />
      <Shoe x={82} y={144} turn={-24} />
      <Hose colour={GOLD} d="M-74 14Q-128 26 -118 -34" />
      <Glove x={-117} y={-42} turn={-14} flip />
      <Hose colour={GOLD} d="M74 14Q124 34 128 -20" />
      <Glove x={129} y={-28} turn={12} />
      {/* Hair, or what is left of it. */}
      <g fill="none" {...line} strokeWidth={6}>
        <path d="M-10 -116C-14 -132 -34 -132 -32 -118" />
        <path d="M2 -118C2 -142 22 -144 20 -128" />
        <path d="M16 -114C26 -130 44 -122 36 -112" />
      </g>
      <g transform="translate(7 8)">
        <Loops fill={SHADE} outline />
        <Loops fill={SHADE} />
      </g>
      <Loops fill={GOLD} outline />
      <Loops fill={GOLD} />
      <Shine d="M-58 -70c4-20 14-30 28-35M-74 44c1-16 6-26 15-34" />
      <clipPath id="ce8-mouth">
        <ellipse cy="60" rx="53" ry="42" />
      </clipPath>
      <ellipse cy="60" rx="53" ry="42" fill="#6d1030" />
      <g clipPath="url(#ce8-mouth)">
        <path d="M-60 10H60V34Q0 46 -60 34Z" fill="#fff" {...line} strokeWidth={4} />
        <path d="M-20 14V40M0 14V42M20 14V40" fill="none" {...line} strokeWidth={3.5} />
      </g>
      <ellipse cy="60" rx="53" ry="42" fill="none" {...line} strokeWidth={6} />
      {/* The tongue has left the mouth. */}
      <path d="M-8 78C6 66 34 68 36 86C38 106 56 104 58 122C59 140 34 142 24 126C14 110 -14 100 -8 78Z" fill="#ff7a94" {...line} />
      <path d="M12 86C22 98 34 104 40 118" fill="none" {...line} strokeWidth={3.5} />
      <ellipse cy="-57" rx="47" ry="37" fill="#6d1030" {...line} strokeWidth={6} />
      <Eye x={-23} y={-55} r={29} start={0.6} />
      <Eye x={30} y={-61} r={23} start={3.4} />
      <g fill="none" {...line} strokeWidth={7}>
        <path d="M-52 -94Q-36 -108 -14 -98" />
        <path d="M14 -101Q30 -114 48 -99" />
      </g>
    </g>
  );
}

export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "size", background: "#e8344f" }}>
      {/* A box of four by three that covers whatever shape the shelf gives it. */}
      <div className="absolute top-1/2 left-1/2 aspect-[4/3] -translate-x-1/2 -translate-y-1/2" style={{ width: cq("max(100cqw, 133.34cqh)"), fontSize: cq("max(1cqw, 1.3334cqh)") }}>
        <svg viewBox="0 0 400 300" aria-hidden className="absolute inset-0 size-full" overflow="visible">
          <g fill="#ff6a5e">
            {Array.from({ length: BLADES }, (_, i) => (
              <path key={i} d={blade(i, BLADES)} />
            ))}
          </g>
        </svg>
        {FLYING.map(({ card, left, top, turn, size }) => (
          <span key={card} className="absolute block" style={{ left: `${left}em`, top: `${top}em`, transform: `rotate(${turn}deg)` }}>
            <CardFace card={card} decorative style={{ fontSize: `${size}em` }} />
          </span>
        ))}
        <svg viewBox="0 0 400 300" aria-hidden className="absolute inset-0 size-full" overflow="visible">
          <Eight />
        </svg>
      </div>
    </div>
  );
}
