import { CardFace } from "@/components/cards/CardFace";

/** A placeholder: three fives and the jack, the best hand there is. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "inline-size", background: "radial-gradient(80% 90% at 50% 25%, #8a5a2b, #3a2210 75%)" }}>
      {["5S", "5H", "5D", "JC"].map((card, i) => (
        <div key={card} className="absolute text-[34cqw]" style={{ left: `${8 + i * 17}%`, top: `${26 + Math.abs(i - 1.5) * 5}%`, transform: `rotate(${(i - 1.5) * 9}deg)` }}>
          <CardFace card={card} decorative />
        </div>
      ))}
      <p className="font-display absolute top-[6%] left-1/2 -translate-x-1/2 text-[16cqw] font-extrabold text-white">15, 2!</p>
    </div>
  );
}
