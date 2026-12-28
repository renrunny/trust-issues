import { Character } from "@/components/cast/Character";
import { Die } from "@/games/_shared/Die";

/** Six, five, four. A placeholder until somebody draws it properly. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "inline-size", background: "linear-gradient(#8fd3ff 0 55%, #1c5fae 55% 100%)" }}>
      <div className="absolute top-[14%] left-1/2 -translate-x-1/2 text-[56cqw]">
        <Character still index={4} mood="win" />
      </div>
      <div className="absolute bottom-[8%] left-1/2 flex -translate-x-1/2 gap-[3cqw] text-[20cqw]">
        {[6, 5, 4].map((face) => (
          <Die key={face} value={face} decorative />
        ))}
      </div>
    </div>
  );
}
