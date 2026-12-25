import { useId } from "react";
import { FaceArt, Glove, memberOf } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import { Die } from "@/games/_shared/Die";
import { cq } from "@/hub/kit/text";

const edge = { stroke: INK, strokeWidth: 7, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const stitch = { fill: "none", stroke: "#f3c98b", strokeWidth: 4, strokeDasharray: "10 8", strokeLinecap: "round" } as const;

/** What is really under the cup. */
const DICE = [
  { value: 2, left: 3, top: 62, turn: -9 },
  { value: 1, left: 20, top: 73, turn: 8 },
  { value: 3, left: 37.5, top: 64, turn: -4 },
];

const ghost = memberOf(1);

/** Somebody looks out from under a cup, with a two, a one and a three, and the most innocent face in the house. */
export default function Tile() {
  const under = useId();
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "inline-size", background: "radial-gradient(75% 85% at 66% 45%, #ffb199, #ef6f6c 45%, #8c2743)" }}>
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full" aria-hidden>
        <path d="M-10 228Q200 214 410 228V310H-10z" fill="#c4743f" stroke={INK} strokeWidth="6" />
        <path d="M-10 280Q200 266 410 280V310H-10z" fill="#8a4a28" />
        <g transform="translate(-4 17) scale(0.94)">
          <ellipse cx="282" cy="274" rx="78" ry="12" fill={INK} opacity="0.35" />
          <g transform="rotate(5 275 130)">
            {/* The cup, seen from just below: the near side of its mouth is the upper one. */}
            <path d="M205 14Q275 -8 345 14L392 142H158Z" fill="#a8602f" {...edge} />
            <path d="M318 6Q334 8 345 14L392 142H336Q340 60 318 6Z" fill={INK} opacity="0.22" />
            <path d="M196 46Q275 24 354 46L365 78Q275 54 185 78Z" fill="#ffcc3d" {...edge} strokeWidth={6} />
            <path d="M194 98Q275 76 356 98" {...stitch} />
            <path d="M222 30L196 104" fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="9" strokeLinecap="round" />
            <ellipse cx="275" cy="142" rx="117" ry="30" fill="#3a1a10" {...edge} strokeWidth={11} />
            <ellipse cx="275" cy="142" rx="117" ry="30" fill="#3a1a10" stroke="#7a3f1d" strokeWidth="5" />
          </g>
          <clipPath id={under}>
            <path d="M160 134Q275 104 392 154V300H160Z" />
          </clipPath>
          <g clipPath={`url(#${under})`}>
            <g transform="translate(166 42) scale(1.16)">
              {ghost.body}
              <FaceArt member={ghost} mood="happy" lively={false} />
            </g>
          </g>
          <g transform="translate(178 152) scale(1.45)">
            <Glove x={0} y={0} turn={-14} flip />
          </g>
          <g transform="translate(378 168) scale(1.45)">
            <Glove x={0} y={0} turn={14} />
          </g>
        </g>
        {/* The tail of the bubble. */}
        <path d="M74 112Q88 146 128 160Q116 138 118 106Z" fill="#fff" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      </svg>
      {DICE.map(({ value, left, top, turn }) => (
        <span key={value} className="absolute leading-none" style={{ left: `${left}%`, top: `${top}%`, fontSize: cq("16cqw"), transform: `rotate(${turn}deg)` }}>
          <Die decorative value={value} />
        </span>
      ))}
      <p className="font-display absolute top-[8%] left-[4%] -rotate-6 rounded-[5cqw] border-[1.2cqw] border-[#22143f] bg-white px-[3.4cqw] pt-[0.6cqw] pb-[1cqw] text-center text-[11.6cqw] leading-[1.02] font-extrabold whitespace-nowrap text-[#22143f]">
        Five
        <br />
        sixes!
      </p>
    </div>
  );
}
