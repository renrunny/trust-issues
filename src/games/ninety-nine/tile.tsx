import { CardFace } from "@/components/cards/CardFace";
import { Character } from "@/components/cast/Character";
import { Balloon } from "./art";

/** The count stands at 98, the balloon can't take any more, and all that somebody holds is a queen. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "inline-size", background: "repeating-conic-gradient(from 6deg at 40% 46%, #7a2a5c 0 12deg, #5d1d49 12deg 24deg)" }}>
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden className="absolute inset-0 size-full">
        <path d="M156 288C190 320 236 292 268 236" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
        <svg x="22" y="-6" width="264" height="304" viewBox="0 0 200 230">
          <Balloon count={98} />
        </svg>
      </svg>
      <div className="absolute right-[-3%] bottom-[-5%] text-[43cqw]">
        <Character still index={3} mood="shock" flip />
      </div>
      <span className="absolute right-[-3%] bottom-[-16%] rotate-12 text-[21cqw]">
        <CardFace card="QS" decorative />
      </span>
    </div>
  );
}
