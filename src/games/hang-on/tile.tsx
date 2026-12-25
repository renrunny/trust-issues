import { FaceArt, Glove, Hose, Leg, memberOf } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";

/** Box art: somebody has the rope, and somebody has them. */
export default function Tile() {
  const toast = memberOf(2);
  const ghost = memberOf(1);
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#ffad7d" />
      <circle cx="92" cy="116" r="46" fill="#ffe2a8" />
      <path d="M0 176q90 -44 200 -10t200 -16v60H0z" fill="#6d4b97" />
      <rect y="186" width="400" height="114" fill="#2580a0" />
      <g fill="#bfeaf0" opacity=".4">
        <rect x="24" y="262" width="78" height="6" rx="3" />
        <rect x="296" y="236" width="84" height="6" rx="3" />
      </g>
      <g strokeLinecap="round">
        <path d="M410 106L312 126" stroke={INK} strokeWidth="13" />
        <path d="M410 106L312 126" stroke="#fff1d6" strokeWidth="6" />
      </g>
      {/* The one behind, flat on the wind */}
      <Hose colour={ghost.limb} d="M88 196Q136 248 196 213" />
      <g transform="translate(80 172) rotate(76) scale(.66) translate(-100 -116)">
        {ghost.body}
        <FaceArt member={ghost} mood="shock" lively={false} />
      </g>
      {/* The one in front, on a single ski */}
      <g transform="translate(226 140) rotate(-13) scale(.86) translate(-100 -128)">
        <Hose colour={toast.limb} d={`M${toast.arms.l + 4} ${toast.arms.y}q-34 -6 -40 -40`} />
        <Glove x={toast.arms.l - 37} y={toast.arms.y - 44} turn={-14} flip />
        <Leg x={toast.legs!.l} y={toast.legs!.y} side={-1} m={toast} />
        <Leg x={toast.legs!.r} y={toast.legs!.y} side={1} m={toast} />
        <g fill="none" strokeLinecap="round">
          <path d="M28 230H172q18 0 26 -18" stroke={INK} strokeWidth="18" />
          <path d="M28 230H172q18 0 26 -18" stroke="#ffcc3d" strokeWidth="8" />
        </g>
        {toast.body}
        <FaceArt member={toast} mood="win" lively={false} />
        <Hose colour={toast.limb} d={`M${toast.arms.r - 4} ${toast.arms.y}Q176 146 202 132`} />
        <Glove x={206} y={130} turn={80} />
      </g>
      {/* One long arm, one ankle */}
      <Glove x={202} y={209} turn={82} />
    </svg>
  );
}
