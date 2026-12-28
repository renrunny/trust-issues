import { INK } from "@/components/cast/ink";
import { memberOf } from "@/components/cast/Character";
import { Thing, Tray } from "./cargo";
import { poseOf, type Layer } from "./engine";
import { Figure, inTheAir } from "./person";

/** It has just arrived, and it isn't mine. */
const TOWER: readonly Layer[] = [
  { id: "hippo", x: 0.1 },
  { id: "bathtub", x: -0.12 },
  { id: "goose", x: 0.24 },
];
const K = 88;
const WHO = 21;

/** Box art: a tower that leans out over somebody who has two hands and needs four. */
export default function Tile() {
  const { things, trays } = poseOf(TOWER, 25);
  const at = (s: { x: number; y: number; turn: number }) => `translate(${(112 + s.x * K).toFixed(1)} ${(268 - s.y * K).toFixed(1)}) rotate(${s.turn.toFixed(1)}) scale(${K / 100})`;
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#3750a0" />
      <circle cx="240" cy="70" r="50" fill="#fdeec4" />
      <path d="M-4 214L58 150L96 184L160 132L230 196L300 142L352 186L404 156V300H-4z" fill="#6d8fd8" />
      <path d="M160 132L194 163L178 162L164 174L148 160L134 164zM300 142L326 164L312 166L298 160L284 168L276 162z" fill="#c3d8fb" />
      <g transform="translate(312 334) scale(0.96) translate(-100 -222)">
        <Figure index={WHO} mood="shock">
          {inTheAir(memberOf(WHO))}
        </Figure>
      </g>
      <path d="M-10 270H410V310H-10z" fill="#c9824a" stroke={INK} strokeWidth="6" />
      <path d="M-10 288H410V310H-10z" fill="#7b3f34" stroke={INK} strokeWidth="5" />
      {things.map((s, i) => (
        <g key={i}>
          <g transform={at(trays[i])}>
            <Tray w={6} />
          </g>
          <g transform={`${at(s)}${TOWER[i].id === "goose" ? " scale(-1 1)" : ""}`}>
            <Thing id={TOWER[i].id} w={6.500} loaded={i < things.length - 1} />
          </g>
        </g>
      ))}
    </svg>
  );
}
