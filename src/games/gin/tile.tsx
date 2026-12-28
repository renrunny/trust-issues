import { CardFace } from "@/components/cards/CardFace";

/** A placeholder: a run, laid down with a knock. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "inline-size", background: "radial-gradient(80% 90% at 50% 25%, #2f9c84, #0c3b33 75%)" }}>
      {["5H", "6H", "7H"].map((card, i) => (
        <div key={card} className="absolute text-[38cqw]" style={{ left: `${10 + i * 21}%`, top: `${28 + Math.abs(i - 1) * 5}%`, transform: `rotate(${(i - 1) * 9}deg)` }}>
          <CardFace card={card} decorative />
        </div>
      ))}
      <p className="font-display absolute top-[6%] left-1/2 -translate-x-1/2 text-[18cqw] font-extrabold text-white">Gin!</p>
    </div>
  );
}
