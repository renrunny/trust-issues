import { FaceArt, memberOf } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import { wayOf } from "./chalk";
import { luck, type Point } from "./letters";

const CREAM = "#f6f1e4";
const YELLOW = "#ffd24f";

const SLATE = "#263534";

/** One line of chalk, as the board has it (chalk.ts) but large: its edges crumble, and there are holes where it has skipped over the slate. */
function chalk(points: Point[], wide: number, corners: number[] = []): { line: string; holes: string } {
  const rng = luck(points.join());
  const way = wayOf({ points, corners }, 5);
  const side = (s: 1 | -1) =>
    way.map(([x, y], i): string => {
      const [a, b] = [way[Math.max(0, i - 1)], way[Math.min(way.length - 1, i + 1)]];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const far = (s * wide * (0.43 + rng() * 0.14)) / long;
      return `${(x - (b[1] - a[1]) * far).toFixed(1)} ${(y + (b[0] - a[0]) * far).toFixed(1)}`;
    });
  const holes = way.flatMap(([x, y]) => Array.from({ length: Math.round(wide / 7 + rng()) }, () => `M${(x + (rng() - 0.5) * wide * 1.1).toFixed(1)} ${(y + (rng() - 0.5) * wide * 1.1).toFixed(1)}l${(rng() * 3.4).toFixed(1)} ${(-rng() * 1.6).toFixed(1)}`));
  return { line: `M${[...side(1), ...side(-1).reverse()].join("L")}z`, holes: holes.join("") };
}

const LINES = [
  // The ring, gone round once and a bit.
  { colour: YELLOW, ...chalk([[118, 24], [62, 58], [28, 130], [44, 196], [102, 240], [166, 248], [236, 226], [284, 172], [288, 104], [246, 44], [180, 16], [124, 24], [90, 44]], 14) },
  // The hat: its brim is filled in with one long scribble.
  { colour: CREAM, ...chalk([[56, 160], [92, 182], [160, 190], [228, 180], [266, 154], [246, 138], [218, 142], [160, 152], [102, 144], [72, 144], [56, 160]], 9, [4]) },
  { colour: CREAM, ...chalk([[70, 162], [88, 150], [86, 174], [116, 152], [110, 182], [146, 158], [138, 186], [176, 160], [170, 186], [206, 154], [200, 182], [232, 148], [226, 174], [252, 150]], 10, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) },
  { colour: CREAM, ...chalk([[99, 138], [98, 92], [112, 62], [128, 62], [146, 72], [162, 62], [184, 58], [206, 74], [218, 104], [222, 136]], 13) },
  { colour: CREAM, ...chalk([[102, 119], [140, 128], [184, 126], [218, 116]], 11) },
  { colour: CREAM, ...chalk([[124, 82], [120, 92], [120, 102]], 7) },
  { colour: CREAM, ...chalk([[194, 80], [199, 90], [201, 101]], 7) },
];

/** Box art: the hat that everybody is waiting for, in its ring, and somebody's coaster on it. */
export default function Tile() {
  const toast = memberOf(2);
  const ghost = memberOf(1);
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill={SLATE} />
      <path d="M-10 210Q120 150 410 190V60Q200 20 -10 90z" fill="#31443f" opacity="0.6" />
      <g fill="none" strokeLinecap="round" stroke="#c9d6cf" opacity="0.09">
        <path d="M20 60Q180 20 380 50M10 112Q200 70 392 118M30 236Q190 200 330 226" strokeWidth="22" />
      </g>

      {LINES.map(({ colour, line }) => (
        <path key={line} d={line} fill={colour} stroke={colour} strokeWidth="1.5" strokeLinejoin="round" />
      ))}
      <path d={LINES.map((l) => l.holes).join("")} stroke={SLATE} strokeWidth="1.8" strokeLinecap="round" opacity="0.55" />

      {/* The ledge with the chalk */}
      <path d="M-10 266H410V310H-10z" fill="#9d6a3f" stroke={INK} strokeWidth="8" />
      <path d="M6 277H180" stroke="#c9965f" strokeWidth="5" strokeLinecap="round" />
      <path d="M30 256l62 -3q7 0 7 8t-7 8l-62 2z" fill={CREAM} stroke={INK} strokeWidth="7" strokeLinejoin="round" />

      {/* Two coasters. They would have to share. */}
      <Coaster x={244} y={222} r={48} colour={ghost.color}>
        <g transform="translate(-52 -48) scale(0.52)">
          {ghost.body}
          <FaceArt member={ghost} mood="deadpan" lively={false} />
        </g>
      </Coaster>
      <Coaster x={318} y={190} r={72} colour={toast.color}>
        <g transform="translate(-80 -78) scale(0.8)">
          {toast.body}
          <FaceArt member={toast} mood="sly" lively={false} />
          {toast.over}
        </g>
      </Coaster>
    </svg>
  );
}

function Coaster({ x, y, r, colour, children }: { x: number; y: number; r: number; colour: string; children: React.ReactNode }) {
  const id = `next-hat-tile-${r}`;
  return (
    <g transform={`translate(${x} ${y})`}>
      <clipPath id={id}>
        <circle r={r - 7} />
      </clipPath>
      <circle cy="9" r={r + 4} fill={INK} />
      <circle r={r + 4} fill={INK} />
      <circle r={r} fill="#f4e6c8" />
      <circle r={r - 7} fill={colour} />
      <g clipPath={`url(#${id})`}>{children}</g>
    </g>
  );
}
