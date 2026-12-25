import { BirdArt } from "./Bird";

/** Box art: the only professional in the forest, on the only key it needs. */
export default function Tile() {
  const ink = { stroke: "#22143f", strokeWidth: 6, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#d9774f" />
      <circle cx="196" cy="126" r="112" fill="#f6e7c8" />
      {/* The piano */}
      <rect x="-20" y="222" width="440" height="100" fill="#fff8ec" {...ink} />
      <path d="M264 222h60v52h-60z" fill="#ffcc3d" {...ink} />
      <path d="M24 222v52M84 222v52M144 222v52M204 222v52M264 222v52M324 222v52M384 222v52" fill="none" {...ink} strokeWidth="5" />
      <path d="M12 222h24v28H12zM72 222h24v28H72zM192 222h24v28h-24zM372 222h24v28h-24z" fill="#22143f" />
      <rect x="-20" y="274" width="440" height="60" fill="#2f2350" {...ink} />
      <g transform="translate(134 229) scale(1.8)">
        <BirdArt pose="bow" eye="half" />
      </g>
      {/* One note */}
      <g transform="translate(330 128) rotate(8)">
        <path d="M22 30V-56q30 8 32 42" fill="none" {...ink} strokeWidth="21" />
        <ellipse cy="32" rx="28" ry="21" transform="rotate(-18 0 32)" fill="#ffcc3d" {...ink} />
        <path d="M22 30V-56q30 8 32 42" fill="none" stroke="#ffcc3d" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}
