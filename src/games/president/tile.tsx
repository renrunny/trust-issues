import { CardBack, CardFace } from "@/components/cards/CardFace";
import { FaceArt, Glove, Hose, memberOf } from "@/components/cast/Character";
import { line } from "@/components/cast/ink";
import { cq } from "@/hub/kit/text";

/** The back of the throne. Left in hundredths of the width, turn in degrees. */
const BACK = [
  { card: "KS", left: 50, top: 14, turn: -30 },
  { card: "AH", left: 74, top: 14, turn: 30 },
  { card: "2S", left: 62, top: 6, turn: 0 },
] as const;

function Shoe({ x, y, turn, colour }: { x: number; y: number; turn: number; colour: string }) {
  return <path d="M-10 6c-3-10 3-18 13-17 11 1 21 8 21 17z" transform={`translate(${x} ${y}) rotate(${turn}) scale(-1.25 1.25)`} fill={colour} {...line} />;
}

/** One arm of the throne: a stack of cards, seen from the side. */
function Stack({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 172)`}>
      <rect width="34" height="122" rx="7" fill="#fffdf6" {...line} />
      <path d="M4 14h26M4 26h26M4 38h26M4 50h26M4 62h26M4 74h26M4 86h26M4 98h26M4 110h26" stroke="#c9bfe2" strokeWidth="3" />
    </g>
  );
}

function Suds({ at }: { at: readonly (readonly [number, number, number])[] }) {
  return (
    <g fill="#fff" {...line} strokeWidth="4">
      {at.map(([x, y, r]) => (
        <circle key={`${x},${y}`} cx={x} cy={y} r={r} />
      ))}
    </g>
  );
}

/** The one who got rid of the cards first, and the one who didn't. */
export default function Tile() {
  const boss = memberOf(15);
  const cleaner = memberOf(20);
  return (
    <div className="relative size-full overflow-hidden" style={{ containerType: "size", background: "#ff7ac6" }}>
      {/* A box of four by three that covers whatever shape the shelf gives it. Inside, 1em is a hundredth of its width. */}
      <div className="absolute top-1/2 left-1/2 aspect-[4/3] -translate-x-1/2 -translate-y-1/2" style={{ width: cq("max(100cqw, 133.34cqh)"), fontSize: cq("max(1cqw, 1.3334cqh)") }}>
        <svg viewBox="0 0 400 300" aria-hidden className="absolute inset-0 size-full">
          <path d="M-60 -60H460V360H-60Z" fill="#e0449c" />
          <path d="M290 110L-60 -60V60ZM290 110L70 -60H190ZM290 110L300 -60H420ZM290 110L460 0V120ZM290 110L-60 170V260Z" fill="#ff7ac6" />
          <path d="M-60 214H460V360H-60Z" fill="#6b2fa8" {...line} strokeWidth={6} />
          <path d="M-60 214H40L-20 300H-60ZM100 214H180L150 300H60ZM240 214H320L330 300H240ZM380 214H460V300H420Z" fill="#8a48c8" opacity="0.7" />
        </svg>
        {BACK.map(({ card, left, top, turn }) => (
          <span key={card} className="absolute block" style={{ left: `${left}em`, top: `${top}em`, transform: `rotate(${turn}deg)`, transformOrigin: "50% 95%" }}>
            <CardFace card={card} decorative style={{ fontSize: "24em" }} />
          </span>
        ))}
        <span className="absolute block" style={{ left: "61.5em", top: "46em", transform: "rotate(90deg)" }}>
          <CardBack style={{ fontSize: "26em" }} />
        </span>
        <svg viewBox="0 0 400 300" aria-hidden className="absolute inset-0 size-full" overflow="visible">
          <Stack x={340} />
          {/* The boss, with both legs over the arm of the throne. */}
          <g transform="translate(188 34) rotate(12 100 180)">
            <Hose colour={boss.limb} d="M160 150Q204 128 184 88" />
            {boss.body}
            <FaceArt member={boss} mood="sly" lively={false} />
            <Glove x={176} y={78} turn={-40} flip />
            <g transform="translate(108 50) rotate(6)">
              <path d="M-34 6-42-34-20-18 0-42 20-18 42-34 34 6Q0 15-34 6Z" fill="#ffcc3d" {...line} />
              <circle cx="-42" cy="-36" r="6" fill="#ff5470" {...line} strokeWidth={4} />
              <circle cx="0" cy="-45" r="7" fill="#34e8ad" {...line} strokeWidth={4} />
              <circle cx="42" cy="-36" r="6" fill="#62d2ff" {...line} strokeWidth={4} />
            </g>
          </g>
          <Stack x={206} />
          <Hose colour={boss.limb} d="M256 206Q206 142 192 196" />
          <Shoe x={190} y={206} turn={8} colour={boss.shoes} />
          <Hose colour={boss.limb} d="M268 214Q222 150 206 214" />
          <Shoe x={204} y={226} turn={-6} colour={boss.shoes} />
          <Hose colour={boss.limb} d="M232 150Q200 128 172 134" />
          <Glove x={162} y={138} turn={150} finger />

          {/* The other one, on his knees, with a brush. */}
          <path d="M-10 300Q10 262 80 268T196 300Z" fill="#b9e9ff" opacity="0.75" />
          <g transform="translate(5 -9)">
            <g transform="translate(-6 112) scale(0.86) rotate(-14 100 186)">
              {cleaner.body}
              <FaceArt member={cleaner} mood="sad" lively={false} />
            </g>
            <path d="M22 280h92v13h-92z" fill="#fff3c4" {...line} strokeWidth={4} />
            <path d="M34 280v13M48 280v13M62 280v13M76 280v13M90 280v13M102 280v13" stroke="#c9a24a" strokeWidth="3" />
            <path d="M14 270q54-14 108 0v13h-108z" fill="#ff9d5c" {...line} />
            <Hose colour={cleaner.limb} d="M30 240Q10 262 44 266" />
            <Glove x={48} y={264} turn={150} flip />
            <Hose colour={cleaner.limb} d="M112 232Q136 254 98 264" />
            <Glove x={92} y={262} turn={-160} />
            <Suds at={[[8, 288, 10], [22, 297, 6], [126, 290, 11], [143, 297, 7], [140, 280, 5]]} />
          </g>
        </svg>
        <p className="font-display absolute text-center font-extrabold whitespace-nowrap text-[#22143f]" style={{ left: "3.5em", top: "3.5em" }}>
          <span className="block rounded-[0.42em] border-[0.09em] border-[#22143f] bg-white leading-[1.02]" style={{ fontSize: "10.5em", padding: "0.12em 0.4em 0.2em", transform: "rotate(-4deg)" }}>
            Missed
            <br />a spot!
          </span>
        </p>
      </div>
    </div>
  );
}
