import { HandArt } from "./cast/Hand";
import { HOST, memberOf } from "./cast/cast";

const INK = "#1d1530";

/** A sunburst from behind the star of the show. */
const RAYS = Array.from({ length: 14 }, (_, i) => {
  const at = (a: number) => `${200 + 420 * Math.cos(a)} ${176 + 420 * Math.sin(a)}`;
  const from = (i * Math.PI) / 7 + 0.1;
  return `M200 176L${at(from)}L${at(from + Math.PI / 14)}z`;
}).join("");

/** Box art: two people promising each other something, in front of somebody who knows better. */
export default function Tile() {
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#ffd98a" />
      <path d={RAYS} fill="#ffe9b4" />
      <g transform="translate(200 176) scale(0.84)">
        <HandArt who={HOST} pose="cross" mood="glam" cuff={90} />
      </g>
      <g transform="translate(76 202) rotate(-5) scale(0.62)">
        <HandArt who={memberOf(0)} pose="pinky" mood="laugh" cuff={120} />
      </g>
      <g transform="translate(324 202) rotate(5) scale(-0.62 0.62)">
        <HandArt who={memberOf(1)} pose="pinky" mood="sly" cuff={120} />
      </g>
      {/* The lip of the stage */}
      <path d="M-10 262H410V310H-10z" fill="#e0263c" stroke={INK} strokeWidth="7" />
      <path d={`M0 266${"q25 22 50 0".repeat(8)}`} fill="none" stroke="#ffc531" strokeWidth="6" />
      {Array.from({ length: 9 }, (_, i) => (
        <circle key={i} cx={i * 50} cy="266" r="6" fill="#ffc531" stroke={INK} strokeWidth="3.5" />
      ))}
    </svg>
  );
}
