import { INK } from "@/components/cast/ink";
import { Potato, Remote } from "./guides";

const ink = { stroke: INK, strokeWidth: 7, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** Box art: the pride of the collection, and somebody who also applied. */
export default function Tile() {
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#2a625a" />
      {/* The frame */}
      <path d="M14 14H286V262H14z" fill="#e8b84a" {...ink} />
      <path d="M14 14L44 44M286 14L256 44M14 262L44 232M286 262L256 232" stroke="#a97a26" strokeWidth="6" />
      <path d="M44 44H256V232H44z" fill="#17383a" {...ink} />
      {/* The cushion */}
      <path d="M58 199Q50 180 70 179Q150 164 230 179Q250 180 242 199Q250 224 230 224Q150 234 70 224Q50 224 58 199z" fill="#a9473f" {...ink} />
      <path d="M92 211q58 8 116 0" fill="none" stroke="#7d2f31" strokeWidth="5" strokeLinecap="round" />
      <g transform="translate(150 190) scale(1.45)">
        <Potato face="calm" feet={false} />
      </g>
      {/* The other one */}
      <g transform="translate(338 330) scale(1.5)">
        <Remote face="up" l={{ x: 40, y: 18, bend: 6 }} r="hip" />
      </g>
    </svg>
  );
}
