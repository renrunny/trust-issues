import { CardFace } from "@/components/cards/CardFace";
import { Character } from "@/components/cast/Character";

/** A placeholder: somebody who stayed in, and shouldn't have. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "inline-size", background: "radial-gradient(80% 90% at 50% 25%, #a8562a, #3a1a10 78%)" }}>
      <div className="absolute top-[7%] left-[8%] -rotate-12 text-[26cqw]">
        <CardFace card="JH" decorative />
      </div>
      <div className="absolute top-[7%] right-[8%] rotate-12 text-[26cqw]">
        <CardFace card="JD" decorative />
      </div>
      <div className="absolute top-[28%] left-1/2 -translate-x-1/2 text-[60cqw]">
        <Character still index={7} mood="shock" />
      </div>
    </div>
  );
}
