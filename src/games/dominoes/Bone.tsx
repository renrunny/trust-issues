/** A tile of either set. The shared drawing has the dots up to six; seven, eight and nine are laid over it here. */

import { Domino, type DominoProps } from "@/games/_shared/Die";
import { cx } from "@/hub/kit";

/** Every number has a colour of its own, the same on a tile and at an open end. */
export const TONES = ["#1b1330", "#2f7de1", "#1f9d62", "#d9203f", "#7a4be0", "#e07a12", "#0f8f9c", "#d6399b", "#8a5524", "#53627a"];

/** On a grid of three by three. */
const DOTS: Record<number, readonly (readonly [number, number])[]> = {
  7: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [2, 2]],
  8: [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]],
  9: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]],
};

export function Bone({ className, ...tile }: Omit<DominoProps, "style">) {
  const { a, b, lying, dim } = tile;
  return (
    <span className={cx("dm-pk-bone", className)}>
      <Domino {...tile} />
      {(a > 6 || b > 6) && (
        <svg viewBox={lying ? "0 0 200 100" : "0 0 100 200"} aria-hidden opacity={dim ? 0.6 : undefined}>
          <g transform={lying ? "rotate(-90) translate(-100 0)" : undefined}>
            {[a, b].map((n, half) => DOTS[n]?.map(([x, y]) => <circle key={`${half}${x}${y}`} cx={26 + x * 24} cy={26 + half * 100 + y * 24} r="9.4" fill={TONES[n]} />))}
          </g>
        </svg>
      )}
    </span>
  );
}
