import { CardFace } from "@/components/cards/CardFace";
import { INK } from "@/components/cast/ink";
import { Dealer } from "./dealer";

/** Somebody has twenty. Somebody wants another card. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "size", background: "radial-gradient(65% 90% at 50% 34%, #ffc45c, #f0703f 58%, #b1303c)" }}>
      <div className="absolute top-[1%] left-1/2 -translate-x-1/2 text-[78cqh] leading-none">
        <Dealer index={21} mood="shock" still />
      </div>
      <svg viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full">
        <path d="M-60 190H460V340H-60Z" fill="#a42a35" stroke={INK} strokeWidth="7" />
        <path d="M-60 190H460V209H-60Z" fill="#4a1622" stroke={INK} strokeWidth="6" />
        <path d="M-60 250Q200 318 460 250" fill="none" stroke="#ffd9a8" strokeOpacity="0.4" strokeWidth="4" />
      </svg>
      <div className="absolute bottom-[-6%] left-1/2 text-[41cqh]" style={{ transform: "translateX(-152%) rotate(-9deg)" }}>
        <CardFace card="KS" decorative />
      </div>
      <div className="absolute bottom-[-6%] left-1/2 text-[41cqh]" style={{ transform: "translateX(52%) rotate(9deg)" }}>
        <CardFace card="QH" decorative />
      </div>
      <p className="font-display absolute bottom-[7%] left-1/2 rounded-[6cqh] border-[1.6cqh] border-[#22143f] bg-white px-[4cqh] text-[17cqh] leading-[1.3] font-extrabold whitespace-nowrap text-[#22143f]" style={{ transform: "translateX(-50%) rotate(-4deg)" }}>
        Hit me!
      </p>
    </div>
  );
}
