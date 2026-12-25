import { FaceArt, Glove, Hose, memberOf } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";

/** Box art: a couch, framed like an old master, and somebody who isn't allowed to say what it is. */
export default function Tile() {
  const ink = { stroke: INK, strokeWidth: 6, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  const spike = memberOf(3);
  const { x, y } = spike.face;
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#2f4f6e" />
      <path d="M-30 300C-20 90 60 -40 120 -40S250 90 262 300z" fill="#3d6184" />

      {/* It hangs by one nail */}
      <g transform="rotate(-8 60 40)">
        <rect x="30" y="34" width="184" height="230" rx="5" fill="#f4e7cc" {...ink} />
        <rect x="47" y="51" width="150" height="196" fill="#fdf5e3" {...ink} strokeWidth="5" />
        <g transform="translate(122 156) scale(1.28) translate(-80 -150)">
          <path d="M50 184v10M110 184v10" {...ink} strokeWidth="7" />
          <path d="M44 160v-32q0 -16 16 -16h40q16 0 16 16v32z" fill="#ff6f61" {...ink} strokeWidth="5" />
          <path d="M80 113v44" {...ink} strokeWidth="4" />
          <path d="M35 145q0 -10 9.500 -10t9.500 10v14h52v-14q0 -10 9.500 -10t9.500 10v40H35z" fill="#ff6f61" {...ink} strokeWidth="5" />
        </g>
      </g>

      <g transform="translate(306 188) scale(2.02) translate(-100 -92)">
        {spike.body}
        <FaceArt member={spike} mood="shock" lively={false} />
        <Hose colour={spike.limb} d={`M${spike.arms.l + 4} ${spike.arms.y}Q40 160 ${x - 14} ${y + 32}`} />
        <Hose colour={spike.limb} d={`M${spike.arms.r - 4} ${spike.arms.y}Q160 160 ${x + 14} ${y + 32}`} />
        <Glove x={x - 8} y={y + 22} turn={62} />
        <Glove x={x + 8} y={y + 25} turn={-62} flip />
      </g>
    </svg>
  );
}
