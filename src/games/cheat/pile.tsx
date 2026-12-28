/**
 * Backs of cards, many of them: the untidy pile in the middle of the table, and
 * the fans that everybody holds. The back is drawn once and used everywhere,
 * because there can be a hundred on the screen.
 */

import type { CSSProperties } from "react";
import { CardBack } from "@/components/cards/CardFace";

/** Goes on the screen once, before anything that uses a back. */
export function BackArt() {
  return (
    <svg width="0" height="0" aria-hidden className="absolute">
      <defs>
        <g id="cht-back" style={{ fontSize: 200 }}>
          <CardBack />
        </g>
      </defs>
    </svg>
  );
}

/** Always the same "chance" for the same card, so that the pile lies still. */
function chance(i: number, salt: number): number {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Where card `i` came to lie, in rem from the middle. The more there are, the further they slide. */
function resting(i: number): CSSProperties {
  const angle = chance(i, 1) * 2 * Math.PI;
  const far = Math.sqrt(chance(i, 2)) * (2.6 + Math.min(5, i * 0.17));
  const x = Math.cos(angle) * far * 1.75;
  const y = Math.sin(angle) * far * 0.85 - 0.6 - Math.min(i, 70) * 0.05;
  return { transform: `translate(${x.toFixed(2)}rem, ${y.toFixed(2)}rem) rotate(${Math.round(chance(i, 3) * 360)}deg)` };
}

/** The cards that were just put down lie in front, side by side, so that everybody can count them. */
function presented(i: number, count: number, front: number): CSSProperties {
  const middle = i - (count - 1) / 2;
  return { transform: `translate(${(middle * Math.min(4.4, 17 / count)).toFixed(2)}rem, ${front}rem) rotate(${(middle * 3 + (chance(i, 4) - 0.5) * 8).toFixed(1)}deg)` };
}

/**
 * The pile. `fresh` cards on top have just been put down by somebody sitting
 * `from` rem to the right of the middle. A `share` of [0, 3] is every third card
 * of it, so that three shares look like the whole pile until they part. The
 * fresh ones lie `front` rem nearer than the rest.
 */
export function Pile({ size, fresh = 0, from = 0, front = 4.9, share: [nth, of] = [0, 1] }: { size: number; fresh?: number; from?: number; front?: number; share?: readonly [nth: number, of: number] }) {
  return (
    <div className="cht-pile" role="img" aria-label={`${size} ${size === 1 ? "card" : "cards"}, face down`}>
      {Array.from({ length: size }, (_, i) => {
        if (i % of !== nth) return null;
        const k = i - (size - fresh);
        return (
          <svg key={i} viewBox="0 0 200 280" className={k >= 0 ? "cht-put" : undefined} style={{ ...(k >= 0 ? presented(k, fresh, front) : resting(i)), "--from": `${from}rem`, "--i": Math.max(0, k) } as CSSProperties}>
            <use href="#cht-back" />
          </svg>
        );
      })}
    </div>
  );
}

const MOST_SEEN = 16;

/** Somebody's cards from the front. Somebody with forty of them looks it. */
export function Fan({ n }: { n: number }) {
  const seen = Math.min(n, MOST_SEEN);
  const step = Math.min(10, 84 / Math.max(1, seen));
  return (
    <span className="cht-fan" role="img" aria-label={`${n} ${n === 1 ? "card" : "cards"}`}>
      {Array.from({ length: seen }, (_, i) => (
        <svg key={i} viewBox="0 0 200 280" style={{ transform: `rotate(${((i - (seen - 1) / 2) * step).toFixed(1)}deg)` }}>
          <use href="#cht-back" />
        </svg>
      ))}
      <b>{n}</b>
    </span>
  );
}
