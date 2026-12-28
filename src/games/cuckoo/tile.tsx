import { CardFace } from "@/components/cards/CardFace";
import { Character } from "@/components/cast/Character";

/** "No thanks, you have it." A placeholder until somebody draws it properly. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "inline-size", background: "radial-gradient(80% 90% at 50% 25%, #ffd27a, #a85b00 80%)" }}>
      <div className="absolute top-[22%] left-[-4%] text-[50cqw]">
        <Character still index={6} mood="win" />
      </div>
      <div className="absolute top-[22%] right-[-4%] text-[50cqw]">
        <Character still index={7} mood="shock" />
      </div>
      <div className="absolute top-[30%] left-1/2 -translate-x-1/2 rotate-12 text-[24cqw]">
        <CardFace card="AS" decorative />
      </div>
    </div>
  );
}
