import { INK } from "@/components/cast/ink";
import { CowArt } from "./cow";

/** The curve of the bridge: every plank is a piece of it. */
const deck = (x: number): number => 96 + 164 * (1 - Math.abs((x - 200) / 236) ** 2.5);
const PLANKS = 9;
const FROM = -28;
const WIDE = 456 / PLANKS;

function curve(dy: number): string {
  let d = "";
  for (let x = -36; x <= 436; x += 8) d += `${d ? "L" : "M"}${x} ${(deck(x) + dy).toFixed(1)}`;
  return d;
}

/** The box: a rope bridge that has nearly had it, and the reason. */
export default function Tile() {
  const rope = (d: string, w: number, c: string) => (
    <g fill="none" strokeLinejoin="round">
      <path d={d} stroke={INK} strokeWidth={w + 7} />
      <path d={d} stroke={c} strokeWidth={w} />
    </g>
  );
  const posts = Array.from({ length: PLANKS }, (_, i) => FROM + i * WIDE + 4);
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#c5d99f" />
      <path d="M0 120L70 104L130 128L210 112L290 134L400 96V300H0z" fill="#8dbb95" />
      <path d="M0 176L60 164L110 206L168 232H240L300 204L340 168L400 158V300H0z" fill="#4f8c80" />
      <path d="M0 300V244Q60 224 110 252T220 262T330 250T400 240V300z" fill="#1f5a5c" />
      {posts.slice(1).map((x) => (
        <g key={x} strokeLinecap="round">
          <path d={`M${x} ${deck(x) - 60}V${deck(x)}`} stroke={INK} strokeWidth="11" />
          <path d={`M${x} ${deck(x) - 60}V${deck(x)}`} stroke="#b8955a" strokeWidth="4.5" />
        </g>
      ))}
      {rope(curve(-62), 6, "#b8955a")}
      <g transform="translate(194 254)">
        <CowArt still />
      </g>
      {rope(curve(8), 9, "#d9b878")}
      {posts.map((x, i) => {
        const a = (Math.atan2(deck(x + WIDE) - deck(x), WIDE) * 180) / Math.PI;
        return <rect key={x} transform={`translate(${x.toFixed(1)} ${deck(x).toFixed(1)}) rotate(${a.toFixed(1)})`} x="3" y="-3" width={WIDE - 3} height="19" rx="5" fill={i % 3 === 1 ? "#d99a55" : "#e8b26c"} stroke={INK} strokeWidth="6" />;
      })}
    </svg>
  );
}
