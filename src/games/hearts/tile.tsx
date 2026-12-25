import { CardFace } from "@/components/cards/CardFace";
import { FaceArt, Glove, Hose } from "@/components/cast/Character";
import { INK, Shine } from "@/components/cast/ink";
import { cq } from "@/hub/kit/text";

const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

const RED = "#ff5470";
const HEART = { face: { x: 0, y: -6, s: 0.92 }, limb: RED };

function Shoe({ x, y, turn, colour }: { x: number; y: number; turn: number; colour: string }) {
  return <path d="M-10 6c-3-10 3-18 13-17 11 1 21 8 21 17z" transform={`translate(${x} ${y}) rotate(${turn})`} fill={colour} {...line} />;
}

/** The queen of spades has legs, and she has seen a heart. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "size", background: "#45298c" }}>
      {/* A box of four by three that covers whatever shape the shelf gives it. Inside, 1em is a hundredth of its width. */}
      <div className="absolute top-1/2 left-1/2 aspect-[4/3] -translate-x-1/2 -translate-y-1/2" style={{ width: cq("max(100cqw, 133.34cqh)"), fontSize: cq("max(1cqw, 1.3334cqh)") }}>
        <svg viewBox="0 0 400 300" aria-hidden className="absolute inset-0 size-full">
          <path d="M-60 -60H460V236H-60Z" fill="#6a35b5" />
          <circle cx="306" cy="118" r="150" fill="#9c5be0" opacity="0.55" />
          <circle cx="306" cy="118" r="98" fill="#d9a4ff" opacity="0.5" />
          <path d="M-60 236H460V360H-60Z" fill="#45298c" />
          <path d="M-60 236H460" {...line} strokeWidth={6} />
          <g stroke="#e6cfff" strokeWidth="7" strokeLinecap="round" opacity="0.75">
            <path d="M-4 78H26M-4 118H14M-4 164H30M2 204H20" />
          </g>
          {/* Her legs, mid stride. */}
          <Hose colour="#f2b65a" d="M88 214Q58 226 38 246" />
          <Shoe x={32} y={252} turn={48} colour="#ffcc3d" />
          <Hose colour="#f2b65a" d="M134 218Q168 226 174 254" />
          <Shoe x={174} y={262} turn={-14} colour="#ffcc3d" />
          <Hose colour="#f2b65a" d="M168 118Q204 72 228 84" />
          <Glove x={236} y={86} turn={80} />
        </svg>
        <span className="absolute block" style={{ left: "11.5em", top: "7.5em", fontSize: "1em", transform: "rotate(9deg)" }}>
          <CardFace card="QS" decorative style={{ fontSize: "33em" }} />
        </span>
        <svg viewBox="0 0 400 300" aria-hidden className="absolute inset-0 size-full" overflow="visible">
          <Hose colour="#f2b65a" d="M170 170Q198 192 228 168" />
          <Glove x={235} y={162} turn={66} />
          {/* The heart, running for its life. */}
          <g transform="translate(312 146) rotate(10) scale(0.94)">
            <Hose colour={RED} d="M-14 44Q-34 56 -52 58" />
            <Shoe x={-56} y={62} turn={72} colour="#5b3df5" />
            <Hose colour={RED} d="M12 46Q38 56 32 84" />
            <Shoe x={32} y={92} turn={-22} colour="#5b3df5" />
            <Hose colour={RED} d="M-46 -8Q-70 -28 -56 -58" />
            <Glove x={-54} y={-64} turn={-10} flip />
            <Hose colour={RED} d="M46 -8Q74 -26 62 -58" />
            <Glove x={62} y={-64} turn={14} />
            <path d="M0 44C-15 29-47 9-47-17-47-34-34-45-21-45-11-45-3-39 0-30 3-39 11-45 21-45 34-45 47-34 47-17 47 9 15 29 0 44Z" transform="scale(1.32)" fill={RED} {...line} strokeWidth={4} />
            <Shine d="M-48 -30c2-10 8-16 17-17" />
            <FaceArt member={HEART} mood="shock" lively={false} />
          </g>
          <g fill="#62d2ff" {...line} strokeWidth={3.5}>
            <path d="M250 50c7-4 14-3 15 3s-7 9-15-3z" />
            <path d="M268 26c7-1 12 3 11 8s-10 4-11-8z" />
          </g>
        </svg>
      </div>
    </div>
  );
}
