import { CardBack, CardFace } from "@/components/cards/CardFace";

/** A placeholder: six cards, two of them open, and one of those is the bad news. */
export default function Tile() {
  return (
    <div className="grid size-full place-content-center overflow-hidden" style={{ containerType: "inline-size", background: "radial-gradient(80% 90% at 50% 25%, #3fae6b, #12502f 75%)" }}>
      <div className="grid grid-cols-3 gap-[2.5cqw] text-[20cqw]">
        <CardBack />
        <CardFace card="KS" decorative />
        <CardBack />
        <CardFace card="QH" decorative />
        <CardBack />
        <CardBack />
      </div>
    </div>
  );
}
