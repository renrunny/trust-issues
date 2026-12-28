import { CardFace } from "@/components/cards/CardFace";
import { Character } from "@/components/cast/Character";

/** A placeholder: one card to go, and it had to be this one. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "inline-size", background: "radial-gradient(80% 90% at 50% 25%, #6a4fb0, #1f1440 78%)" }}>
      <div className="absolute top-[7%] left-[8%] -rotate-12 text-[26cqw]">
        <CardFace card="TS" decorative />
      </div>
      <div className="absolute top-[7%] right-[8%] rotate-12 text-[26cqw]">
        <CardFace card="2H" decorative />
      </div>
      <div className="absolute top-[28%] left-1/2 -translate-x-1/2 text-[60cqw]">
        <Character still index={11} mood="shock" />
      </div>
    </div>
  );
}
