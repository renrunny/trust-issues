import { CardFace } from "@/components/cards/CardFace";
import { Character } from "@/components/cast/Character";

/** Twenty-two. A placeholder until somebody draws it properly. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "inline-size", background: "radial-gradient(80% 90% at 50% 25%, #c2363c, #4a0f18 75%)" }}>
      <div className="absolute top-[7%] left-[6%] -rotate-12 text-[26cqw]">
        <CardFace card="KH" decorative />
      </div>
      <div className="absolute top-[5%] right-[7%] rotate-12 text-[26cqw]">
        <CardFace card="AS" decorative />
      </div>
      <div className="absolute top-[25%] left-1/2 -translate-x-1/2 text-[62cqw]">
        <Character still index={9} mood="win" />
      </div>
    </div>
  );
}
