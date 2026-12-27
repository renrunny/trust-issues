import { CardFace } from "@/components/cards/CardFace";
import { Character } from "@/components/cast/Character";

/** A placeholder: everybody can see that it's a two, except the one who has it. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "inline-size", background: "radial-gradient(80% 90% at 50% 25%, #e9b44c, #6b3f12 80%)" }}>
      <div className="absolute top-[26%] left-1/2 -translate-x-1/2 text-[62cqw]">
        <Character still index={5} mood="win" />
      </div>
      <div className="absolute top-[4%] left-1/2 -translate-x-1/2 -rotate-6 text-[27cqw]">
        <CardFace card="2C" decorative />
      </div>
    </div>
  );
}
