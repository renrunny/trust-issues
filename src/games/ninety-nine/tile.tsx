import { CardFace } from "@/components/cards/CardFace";

/** A placeholder: it stands at 99, and somebody holds a queen. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "inline-size", background: "radial-gradient(80% 90% at 50% 25%, #ff7452, #6d1f14 80%)" }}>
      <p className="font-display absolute inset-x-0 top-[2%] text-center text-[58cqw] leading-none font-extrabold text-white">99</p>
      <div className="absolute bottom-[-6%] left-1/2 -translate-x-1/2 rotate-6 text-[34cqw]">
        <CardFace card="QS" decorative />
      </div>
    </div>
  );
}
