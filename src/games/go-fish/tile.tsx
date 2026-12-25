import { CardFace } from "@/components/cards/CardFace";
import { Character, Glove } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import { cq } from "@/hub/kit/text";

const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** The cat has caught something. It is a seven, and it has a tail. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "inline-size", background: "radial-gradient(70% 80% at 74% 30%, #c9f4ff, #4cc9f0 90%)" }}>
      <svg viewBox="0 0 400 300" aria-hidden className="absolute inset-0 size-full">
        <path d="M-20 232q25-12 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0v80H-20Z" fill="#1c7fbd" {...line} />
        <path d="M-20 268q25-10 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0v50H-20Z" fill="#155f97" />
        <path d="M-10 236H186q8 0 8 9v13q0 8-8 8H-10Z" fill="#d39a5a" {...line} />
        <path d="M30 238V265M78 238V265M126 238V265" stroke="#a96f36" strokeWidth="4" />
        <path d="M146 268V310M166 268V310M40 268V310M60 268V310" {...line} />
        <path d="M148.5 269H163.5V310H148.5ZM42.5 269H57.5V310H42.5Z" fill="#a96f36" />
      </svg>
      <div className="absolute" style={{ left: "-5.3%", top: "-8.7%", fontSize: cq("55cqw") }}>
        <Character still index={17} mood="point" />
      </div>
      <svg viewBox="0 0 400 300" aria-hidden className="absolute inset-0 size-full">
        <path d="M148 163Q262 92 326 24" fill="none" stroke={INK} strokeWidth="15" strokeLinecap="round" />
        <path d="M148 163Q262 92 326 24" fill="none" stroke="#e0a458" strokeWidth="6" strokeLinecap="round" />
        <path d="M326 24Q332 58 322 92" fill="none" stroke={INK} strokeWidth="4" />
        <g transform="scale(1.1)">
          <Glove x={175} y={119} turn={52} />
        </g>
        {/* The tail and the fins are behind the card. */}
        <g transform="translate(316 156) rotate(8)" fill="#ff9d3c" {...line}>
          <path d="M0 52C10 72 28 74 38 104 18 104 8 96 0 88-8 96-18 104-38 104-28 74-10 72 0 52Z" />
          <path d="M42-6C62-4 72 10 72 30 60 24 52 22 42 22Z" />
          <path d="M-42-6C-62-4-72 10-72 30-60 24-52 22-42 22Z" />
        </g>
      </svg>
      <div className="absolute rotate-[8deg] text-[24cqw]" style={{ left: "67%", top: "31%" }}>
        <CardFace card="7H" decorative />
      </div>
      <svg viewBox="0 0 400 300" aria-hidden className="absolute inset-0 size-full">
        <path d="M322 90q-12 14 2 18t10-12" fill="none" {...line} strokeWidth={4.5} />
        <g fill="#e6f9ff" {...line} strokeWidth={4}>
          <path d="M256 262C246 248 250 236 258 230 262 240 268 246 274 248 274 238 280 230 288 228 290 242 296 250 306 252 318 252 326 244 330 230 340 236 344 242 344 250 350 248 356 242 360 234 370 246 368 256 360 264Z" />
          <circle cx="242" cy="222" r="5" />
          <circle cx="378" cy="216" r="6" />
        </g>
      </svg>
    </div>
  );
}
