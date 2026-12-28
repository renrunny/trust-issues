/** The box: everybody has voted against it, the others have gone over backward, and it stays. */

import { INK } from "@/components/cast/ink";

const LAMP = "#ffd23f";
const PAPER = "#fbf0d4";
const WOOD = "#dba662";
const line = { stroke: INK, strokeWidth: 7, strokeLinejoin: "round", strokeLinecap: "round" } as const;

const Leaf = ({ d, dark }: { d: string; dark?: boolean }) => <path d={d} fill={dark ? "#3b7443" : "#5a9a55"} {...line} />;

/** Heel to the left, toe to the right, the sole on y = 0. */
const Shoe = () => (
  <>
    <path d="M-17 0V-14Q-17 -24 -7 -24H12Q19 -15 31 -13Q42 -11 42 0z" fill="#2f2156" {...line} />
    <path d="M-16 -8Q-18 -31 -11 -38H12Q13 -22 26 -15Q15 -5 2 -6z" fill={PAPER} {...line} strokeWidth="6" />
    <path d="M6 -28v.1M9 -18v.1" {...line} strokeWidth="5.500" />
  </>
);

const Ball = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r="15.500" fill="#2f2156" stroke={INK} strokeWidth="5" />
    <circle cx="-5" cy="-6" r="4" fill="#a592c9" />
  </g>
);

/** Somebody who has gone over. */
const Sole = ({ x, turn }: { x: number; turn: number }) => (
  <g transform={`translate(${x} 236) rotate(${turn})`}>
    <path d="M-12 12V-9Q-19 -28 -16 -44Q-11 -60 2 -60Q17 -58 17 -40Q17 -24 12 -9V12z" fill={PAPER} {...line} strokeWidth="6" />
    <path d="M-12 -7Q0 -1 12 -7V12H-12z" fill="#b8394c" {...line} strokeWidth="6" />
    <path d="M-7 -40q7 5 15 0M-7 -27q7 5 14 0" fill="none" {...line} strokeWidth="4" />
  </g>
);

export default function Tile() {
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <path d="M0 0H400V300H0z" fill="#7b2033" />
      <circle cx="176" cy="122" r="150" fill="#a3402f" />
      <circle cx="176" cy="122" r="116" fill="#d9822f" />
      <g transform="translate(0 9)">
        <Sole x={318} turn={-9} />
        <Sole x={360} turn={11} />
        <path d="M-10 236H410V310H-10z" fill={WOOD} {...line} />
        <path d="M-10 264H410V310H-10z" fill="#aa6c3b" {...line} />
        <path d="M24 250q40 -4 70 0M262 251q50 4 104 -1" fill="none" stroke="#b9803f" strokeWidth="4" strokeLinecap="round" />

        {/* One leg to stand on, and the other one is tapping: it has all night */}
        <g fill="none" stroke={INK} strokeWidth="13" strokeLinecap="round" strokeLinejoin="round">
          <path d="M142 176L138 226" />
          <path d="M198 176L210 226" />
        </g>
        <g transform="translate(138 252) scale(-1 1)">
          <Shoe />
        </g>
        <g transform="translate(196 252) rotate(-24) translate(17 0)">
          <Shoe />
        </g>

        <g transform="translate(174 178) rotate(-3)">
          <g transform="translate(-3 -112) scale(1.02)">
            <Leaf dark d="M-6 6C-28 0 -46 -12 -56 -32C-34 -32 -14 -22 -4 -4z" />
            <Leaf dark d="M6 6C28 0 46 -12 56 -32C34 -32 14 -22 4 -4z" />
            <Leaf d="M-9 6C-27 -12 -34 -34 -30 -56C-12 -46 2 -24 3 2z" />
            <Leaf d="M9 6C27 -12 34 -34 30 -56C12 -46 -2 -24 -3 2z" />
            <Leaf d="M-13 8C-16 -22 -10 -48 0 -66C10 -48 16 -22 13 8z" />
          </g>
          <path d="M94 -114L118 -8L100 0z" fill="#dcc592" {...line} />
          <path d="M-94 -114L93 -117L101 0L-103 2z" fill={PAPER} {...line} strokeWidth="8" />
          <path d="M-82 -104Q0 -107 82 -106" stroke="#fffaf0" strokeWidth="7" fill="none" strokeLinecap="round" />
          {/* The rest of it is only painted on */}
          <g transform="translate(-3 -57)">
            <path d="M0 -46C29 -46 47 -24 46 4C44 30 26 47 0 47S-44 30 -46 4C-47 -24 -29 -46 0 -46z" fill={LAMP} />
            <path d="M-42 -18L20 42M-22 -39L41 23M8 -45L45 -8M-45 8L-8 44M42 -18L-20 42M22 -39L-41 23M-8 -45L-45 -8M45 8L8 44" stroke="#cf951f" strokeWidth="5.500" strokeLinecap="round" />
            <path d="M0 -46C29 -46 47 -24 46 4C44 30 26 47 0 47S-44 30 -46 4C-47 -24 -29 -46 0 -46z" fill="none" {...line} />
            <path d="M-33 -6C-33 -20 -27 -29 -19 -33" fill="none" stroke="#fff6cf" strokeWidth="6" strokeLinecap="round" />
          </g>
        </g>

        <Ball x={44} y={238} />
        <Ball x={76} y={240} />
        <Ball x={60} y={212} />
        <Ball x={286} y={242} />
        <Ball x={16} y={246} />
      </g>
    </svg>
  );
}
