/** What is behind everything: a sunburst in the game's colours, velvet along the top and the bottom, and wings when there is a curtain moment. */

import { GAMES, type Backdrop } from "../games";
import { Rays } from "../ui";
import type { ClientView } from "../types";
import { currentBeat } from "./hooks";

const HOUSE: Backdrop = { a: "#ffd98a", b: "#ffe7ae" };
const HANDS_OUT: Backdrop = { a: "#0f8b8d", b: "#13999b", dark: true };
const PALMS: Backdrop = { a: "#2b2140", b: "#35294f", dark: true };
const ASHES: Backdrop = { a: "#3a2f3d", b: "#46394a", dark: true };
const BANG: Backdrop = { a: "#e0263c", b: "#ea4a3f", dark: true };

export interface SetProps extends Backdrop {
  wings?: boolean;
}

export function setFor(view: ClientView): SetProps {
  const beat = currentBeat(view);
  if (beat?.t === "hands" || beat?.t === "vows") return { ...HANDS_OUT, wings: true };
  if (beat?.t === "bang") return BANG;
  if (beat?.t === "ashes") return ASHES;
  if (view.stage === "finale" && beat?.t === "palm") return PALMS;
  if (view.stage === "opening") return { ...HOUSE, wings: true };
  const kind = view.stage === "intro" ? view.intro?.kind : view.stage === "play" ? view.round?.kind : undefined;
  return kind ? GAMES[kind].backdrop : HOUSE;
}

const INK = "#1d1530";
const FOLDS = [0, 1, 2, 3];

function Wing({ right }: { right?: boolean }) {
  return (
    <div className="fc-wing" style={right ? { right: 0, transform: "scaleX(-1)" } : { left: 0 }}>
      <svg viewBox="0 0 168 900" preserveAspectRatio="none">
        {FOLDS.map((i) => (
          <path key={i} d={`M${i * 42 - 10} -10h46v930q-23 14-46 0z`} fill={i % 2 ? "#b3152a" : "#e0263c"} stroke={INK} strokeWidth={6} />
        ))}
      </svg>
    </div>
  );
}

const SWAGS = Array.from({ length: 20 }, (_, i) => i * 80);

/** Gold cord and knobs along an edge of velvet. */
function Cord() {
  return (
    <svg viewBox="0 0 1600 60" preserveAspectRatio="none">
      {SWAGS.map((x) => (
        <path key={x} d={`M${x} 6q40 44 80 0`} fill="none" stroke="#ffc531" strokeWidth={8} />
      ))}
      {SWAGS.map((x) => (
        <circle key={x} cx={x} cy={8} r={8} fill="#ffc531" stroke={INK} strokeWidth={3.5} />
      ))}
    </svg>
  );
}

export function Scenery({ a, b, wings, lip }: SetProps & { /** The players stand along it. */ lip: boolean }) {
  return (
    <>
      <Rays a={a} b={b} />
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {wings && (
          <>
            <Wing />
            <Wing right />
          </>
        )}
        {/* The hub's own line of type runs along here, in white. */}
        <div className="fc-pelmet">
          <Cord />
        </div>
        {lip && (
          <div className="fc-lip">
            <Cord />
          </div>
        )}
      </div>
    </>
  );
}
