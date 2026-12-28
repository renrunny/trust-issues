"use client";

/** Everything made of newsprint, and the peanuts. */

import { INK } from "@/components/cast/ink";

const PAPER = "#e6dcc0";
const PAPER_DARK = "#c9bc99";
/** What nobody can read: columns, seen from too far away. */
const PRINT = "#a3977a";
export const LAMP = "#f7d154";

const ink = { stroke: INK, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** Lines of small print, one below the other, the last one short. */
function column(x: number, y: number, w: number, n: number, gap = 8): string {
  return Array.from({ length: n }, (_, i) => `M${x} ${y + i * gap}h${i === n - 1 ? w * 0.6 : w}`).join("");
}

/** What the outside of somebody's newspaper shows: nothing that would help. */
const PICTURES = [
  <path key="hill" d="M0 30l12 -16l10 9l9 -14l13 21z" />,
  <path key="ship" d="M4 20h36l-7 11h-22zM20 18v-15l14 13z" />,
  <path key="cup" d="M9 8h22v14q0 8 -11 8t-11 -8zM31 12q9 0 8 6t-9 6" />,
  <path key="hat" d="M3 24q19 8 38 0q-4 -4 -9 -5l-3 -13q-7 4 -14 0l-3 13q-5 1 -9 5z" />,
];

/** An open newspaper from the outside, held at both ends: 184 wide, its top edge at y = -134 in a station. */
export function SheetFront({ art }: { art: number }) {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d="M-92 -139Q-46 -141 0 -132Q46 -141 92 -139L89 -43Q46 -45 0 -36Q-46 -45 -89 -43z" fill={PAPER} stroke={INK} strokeWidth="5" />
      <path d="M0 -132Q-20 -137 -40 -138L-38 -43Q-18 -41 0 -36z" fill={PAPER_DARK} opacity=".7" />
      <path d={column(-80, -122, 28, 9) + column(-43, -120, 30, 9)} stroke={PRINT} strokeWidth="3" fill="none" />
      <path d="M13 -121H79" stroke={INK} strokeWidth="6" />
      <path d="M13 -110H62" stroke={INK} strokeWidth="6" />
      <path d={column(54, -96, 26, 6)} stroke={PRINT} strokeWidth="3" fill="none" />
      <path d="M12 -98h34v36h-34z" fill={PRINT} />
      <g transform="translate(9 -96) scale(.9)" fill={PAPER_DARK}>{PICTURES[art % PICTURES.length]}</g>
    </g>
  );
}

/** Folded in half, on a table. 160 x 104 around its middle. */
export function Folded({ dim }: { dim?: boolean }) {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d="M-74 -40L78 -44L80 48L-72 52z" fill={PAPER_DARK} stroke={INK} strokeWidth="4" />
      <path d="M-78 -46L76 -50L78 42L-76 46z" fill={dim ? PAPER_DARK : PAPER} stroke={INK} strokeWidth="4" />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Peanuts                                                             */
/* ------------------------------------------------------------------ */

const SHELL = "#dfa75c";
const SHELL_DARK = "#b67a37";

/** One peanut in its shell, lying down: 34 x 17 around its middle. */
export function Nut() {
  return (
    <g {...ink}>
      <path d="M-16 1C-17 -8 -7 -10 -1 -6C4 -10 16 -9 16 0C16 9 5 9 0 6C-6 10 -15 9 -16 1z" fill={SHELL} strokeWidth="3.4" />
      <path d="M-10 -2l2 5M8 -3l-1 5M2 -2l0 3" fill="none" stroke={SHELL_DARK} strokeWidth="2.4" />
    </g>
  );
}

/** More than this many peanuts look like this many. */
const HEAP_MOST = 28;

/** A pile of `n` peanuts on (0, 0), one drawn for each as long as they can be told apart. */
export function Heap({ n }: { n: number }) {
  // A small pile grows upwards too, so that three peanuts are a heap and not a row.
  const wide = n <= 3 ? 2 : n <= 8 ? 4 : n <= 15 ? 5 : 7;
  const lies: [number, number, number][] = [];
  for (let row = 0, left = Math.min(n, HEAP_MOST); left > 0 && row < 7; row++) {
    const here = Math.min(left, Math.max(1, wide - row));
    for (let i = 0; i < here; i++) lies.push([(i - (here - 1) / 2) * 17 + ((row * 7 + i * 5) % 5) - 2, -row * 10, ((i * 53 + row * 37) % 70) - 35]);
    left -= here;
  }
  return (
    <>
      {lies.map(([x, y, turn], i) => (
        <g key={i} transform={`translate(${x} ${y - 7}) rotate(${turn})`}>
          <Nut />
        </g>
      ))}
    </>
  );
}
