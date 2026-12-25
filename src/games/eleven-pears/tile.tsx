import { Glove, Hose } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import { Bear, o, Pear } from "./figures";
import { Lid } from "./plates";

/** Box art: the lid is up, and that is not what anybody ordered. */
export default function Tile() {
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#4d2a52" />
      <ellipse cx="200" cy="318" rx="290" ry="92" fill="#f5e8cf" {...o} strokeWidth={7} />
      <ellipse cx="178" cy="262" rx="140" ry="25" fill="#fffaf0" {...o} strokeWidth={7} />
      {/* What was ordered, waiting beside it */}
      <g transform="translate(318 280) rotate(6) scale(.62) translate(-100 -152)">
        <Pear />
        <g fill="#fff" {...o} strokeWidth={6}>
          <circle cx="82" cy="92" r="15" />
          <circle cx="116" cy="92" r="15" />
        </g>
        <circle cx="76" cy="92" r="7" fill={INK} />
        <circle cx="110" cy="92" r="7" fill={INK} />
        <path d="M88 124q10 -8 22 0" fill="none" {...o} strokeWidth={6} />
      </g>
      <g transform="translate(142 264) scale(1) translate(-100 -152)">
        <Bear />
        <path d="M186 152V30" {...o} strokeWidth={11} />
        <path d="M186 152V34" stroke="#ffd98f" strokeWidth="4" />
        <path d="M186 24h84l-12 27 12 27h-84z" fill="#c5dc5b" {...o} strokeWidth={6} />
        <text x="222" y="66" textAnchor="middle" fontSize="42" fontWeight="800" fontFamily="var(--ff-display), system-ui, sans-serif" fill={INK}>
          11
        </text>
      </g>
      <g transform="translate(239 119) rotate(22) scale(.55) translate(-100 -152)">
        <Lid />
      </g>
      <Hose colour="#c8433f" d="M420 118Q392 40 278 38" />
      <g transform="translate(273 34) rotate(-50) scale(1.3)">
        <Glove x={0} y={0} />
      </g>
    </svg>
  );
}
