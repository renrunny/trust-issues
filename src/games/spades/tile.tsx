import { FaceArt, Glove, Hose, memberOf } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";

const SPADE = "M0-48C14-31 46-10 46 14 46 29 35 38 23 38 15 38 8 34 5 27 6 37 10 44 18 49H-18C-10 44-6 37-5 27-8 34-15 38-23 38-35 38-46 29-46 14-46-10-14-31 0-48Z";
const line = { stroke: INK, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** Lumps of earth on their way out of the hole: x, y, size, turn. */
const DIRT = [
  [192, 62, 10, 10],
  [176, 34, 6, 40],
  [214, 34, 5, 0],
  [382, 118, 8, 30],
  [364, 160, 6, 12],
] as const;

/** A potato who has had enough of being dug up. His shovel is a spade, too. */
export default function Tile() {
  const tater = memberOf(26);
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="size-full" style={{ background: "radial-gradient(95% 120% at 70% 35%, #8f7bff, #5340c4 48%, #1f1760)" }} aria-hidden>
      <circle cx="286" cy="112" r="104" fill="#fff3c4" />
      <g fill="#f2dc93">
        <circle cx="222" cy="150" r="13" />
        <circle cx="352" cy="66" r="10" />
        <circle cx="346" cy="152" r="17" />
      </g>
      <g fill="#fff">
        <circle cx="40" cy="46" r="3.5" />
        <circle cx="104" cy="26" r="2.5" />
        <circle cx="22" cy="126" r="2.5" />
        <circle cx="146" cy="112" r="2.5" />
      </g>

      {/* The shovel, blade up, with the arm that swings it. */}
      <g transform="rotate(12 262 230)">
        <path d="M262 300V118" stroke={INK} strokeWidth="26" strokeLinecap="round" />
        <path d="M262 300V118" stroke="#ffb35c" strokeWidth="13" strokeLinecap="round" />
        <g transform="translate(262 88) scale(1.62)">
          <path d={SPADE} fill="#1b1330" stroke="#fff" strokeWidth="13" strokeLinejoin="round" />
          <path d={SPADE} fill="#1b1330" {...line} strokeWidth="4" />
          <path d="M-31 12C-30-2-16-14-6-24" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="6" strokeLinecap="round" />
        </g>
      </g>
      {DIRT.map(([x, y, r, turn]) => (
        <path key={x} d={`M${-r} 0L${-r / 3} ${-r}L${r} ${-r / 2}L${r * 0.8} ${r * 0.8}L${-r / 2} ${r}Z`} transform={`translate(${x} ${y}) rotate(${turn})`} fill="#9a5a34" {...line} strokeWidth="4" />
      ))}

      {/* The far edge of the hole, whoever is in it, and the near edge. */}
      <path d="M-10 250C50 236 210 232 300 246S390 236 410 240v70H-10z" fill="#96562f" {...line} strokeWidth="7" />
      <ellipse cx="118" cy="266" rx="112" ry="20" fill="#2b140b" {...line} strokeWidth="6" />
      <g transform="translate(-14 37) scale(1.32)">
        {tater.body}
        <FaceArt member={tater} mood="sly" lively={false} />
        {tater.over}
        <Hose colour={tater.limb} d={`M${tater.arms.r - 8} ${tater.arms.y + 2}Q180 158 206 136`} />
        <Glove x={210} y={131} turn={16} />
      </g>
      <path d="M-10 262C30 262 44 282 118 284s98-24 146-34 92-6 146 4v66H-10z" fill="#7a4326" {...line} strokeWidth="7" />
      <path d="M-10 292C60 296 130 300 200 296s90-22 210-14v36H-10z" fill="#5a2e19" />
    </svg>
  );
}
