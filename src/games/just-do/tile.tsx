import { memberOf } from "@/components/cast/Character";
import { Body, HeldPaper, LOOKS } from "./people";

const PIGEON = 13;
const LAMP = "#f7d154";
const SHADE = "#dcab2e";

/** Box art: the light has gone on, and somebody is only reading the paper. */
export default function Tile() {
  const { face } = memberOf(PIGEON);
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill={LAMP} />
      {/* What a light like this throws on the wall */}
      <g transform="translate(36 -14)">
        <path d="M118 320C112 196 118 96 152 60C160 50 166 44 172 40C168 24 172 12 180 4C186 14 190 10 196 0C204 12 206 26 204 38C222 42 240 58 248 84C262 128 264 220 262 320z" fill={SHADE} />
        <path d="M20 196L190 186L372 196V330H20z" fill={SHADE} />
      </g>
      <g transform={`translate(196 118) scale(1.86) translate(${-face.x} ${-face.y})`}>
        <Body avatar={PIGEON} look={LOOKS.caught} gaze={1} legs={false} />
      </g>
      <g transform="translate(196 404) scale(1.78)">
        <HeldPaper avatar={PIGEON} art={3} />
      </g>
    </svg>
  );
}
