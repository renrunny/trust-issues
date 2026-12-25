import { easeOut, ramp } from "@/party";
import { current } from "./stage";

/** 1 with the fist in the air, 0 on the wood. It hits exactly on each of `at`, and rests on the wood once it has nothing left to do. */
export function swing(at: readonly number[], t: number, wide: (gap: number) => number, rest = 1): number {
  const i = current(at, t);
  const hit = at[i] ?? -Infinity;
  const next = at[i + 1];
  const gap = (next ?? hit + 1) - (i < 0 ? at[0] - 0.8 : hit);
  const up = wide(Math.min(1.2, gap));
  const lift = i < 0 ? 1 : easeOut(ramp(t, hit + 0.03, hit + 0.03 + Math.min(0.2, gap * 0.5)));
  if (next === undefined) return i < 0 ? rest : lift * up * (1 - ramp(t, hit + 0.3, hit + 0.7));
  const drop = ramp(t, next - Math.min(0.11, gap * 0.4), next);
  return lift * up * (1 - drop * drop);
}
