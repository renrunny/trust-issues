import { CardFace } from "@/components/cards/CardFace";
import { Character } from "@/components/cast/Character";
import { Bird, Door, Spring } from "./art";

/** Somebody tried to pass on an ace, and the clock had an opinion about it. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "inline-size", background: "radial-gradient(70% 90% at 68% 45%, #e0a04f, #a8622c 85%)" }}>
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden className="absolute inset-0 size-full">
        <path d="M-40 -60V360M36 -60V360M112 -60V360M188 -60V360M264 -60V360M340 -60V360M416 -60V360" stroke="#7a431b" strokeWidth="5" opacity="0.45" />
        <g transform="translate(74 206) scale(2.3)">
          <Door open />
        </g>
      </svg>
      <div className="absolute right-[-7%] bottom-[-14%] text-[56cqw]">
        <Character still index={6} mood="shock" flip />
      </div>
      <span className="absolute right-[-4%] bottom-[-14%] rotate-12 text-[25cqw]">
        <CardFace card="AS" decorative />
      </span>
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden className="absolute inset-0 size-full">
        <g transform="translate(74 122) rotate(5)">
          <Spring long={96} turns={5} />
          <g transform="translate(54 -88) scale(1.08)">
            <Bird />
          </g>
        </g>
      </svg>
    </div>
  );
}
