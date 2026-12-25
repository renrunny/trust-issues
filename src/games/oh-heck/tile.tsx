import { CardFace } from "@/components/cards/CardFace";
import { Character } from "@/components/cast/Character";

/** Somebody said "none", and then somebody else led a low heart. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "inline-size", background: "radial-gradient(80% 90% at 50% 25%, #2f8f5b, #0f3d2b 75%)" }}>
      <div className="absolute top-[7%] left-[6%] -rotate-12 text-[26cqw]">
        <CardFace card="AH" decorative />
      </div>
      <div className="absolute top-[5%] right-[7%] rotate-12 text-[26cqw]">
        <CardFace card="KH" decorative />
      </div>
      <div className="absolute top-[25%] left-1/2 -translate-x-1/2 text-[62cqw]">
        <Character still index={2} mood="shock" />
      </div>
      <p className="font-display absolute top-[6%] left-1/2 -translate-x-1/2 -rotate-3 rounded-[5cqw] border-[1.1cqw] border-[#22143f] bg-white px-[4cqw] text-[13cqw] leading-[1.25] font-extrabold whitespace-nowrap text-[#22143f]">
        None!
      </p>
    </div>
  );
}
