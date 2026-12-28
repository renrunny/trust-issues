/** Setting ordinary type as large as it goes: for what has to be read from a phone that lies flat. Pure. */

import { ems } from "@/hub/kit";

/**
 * The largest size, in stage units, at which `text` fits into a box, and how many lines that takes. Words are never cut.
 * `pad`: what the box keeps free around it, at each side and above and below together, in ems.
 */
export function fitType(text: string, wide: number, high: number, { max = 60, min = 15, lead = 1.06, pad = [0, 0] }: { max?: number; min?: number; lead?: number; pad?: readonly [number, number] } = {}): { size: number; lines: number } {
  const words = text.split(" ").map((w) => ems(w));
  const space = 0.26;
  const linesAt = (size: number): number => {
    let [n, at] = [1, 0];
    for (const w of words) {
      if (at > 0 && (at + space + w + 2 * pad[0]) * size > wide) {
        n++;
        at = w;
      } else at += (at > 0 ? space : 0) + w;
    }
    return n;
  };
  const longest = Math.max(...words);
  for (let size = max; size > min; size -= 0.5) {
    const lines = linesAt(size * 1.03);
    if ((longest + 2 * pad[0]) * size <= wide && (lines * lead + pad[1]) * size <= high) return { size, lines };
  }
  return { size: min, lines: linesAt(min) };
}
