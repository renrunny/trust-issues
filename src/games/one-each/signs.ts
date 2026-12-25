/** Every piece of cardboard in a show: who carries it, where it hangs, and when. Pure arithmetic, like stage.ts. */

import type { PlayerId } from "@/hub/contract";
import { easeBack, easeOut, ramp } from "@/party/time";
import { UNROLL } from "./engine";
import { onHeap, type Cast, type Floor, type Pose, type Script, type ShowBeat, type Spot } from "./stage";

interface Sign {
  key: string;
  /** sat: carried out and hung up. carried: until somebody else turns up with the same one. dropped: on the heap. */
  kind: "sat" | "carried" | "dropped" | "empty" | "blank";
  beat: number;
  label: string;
  face?: PlayerId;
  who?: PlayerId;
  chair: number;
  /** For an empty chair: when its name unrolls. */
  opens?: number;
}

/** Every sign of the show except the gold one, which hangs there from the start. */
export function signsOf(beats: readonly ShowBeat[], script: Script, gold: string | undefined): Sign[] {
  return beats.flatMap((b, beat): Sign[] => {
    if (b.kind === "noise") return b.who.map((who) => ({ key: `blank:${who}`, kind: "blank", beat, label: "", who, chair: 0 }));
    return b.labels.flatMap((label, i): Sign[] => {
      const face = b.faces[i];
      const chair = b.chairs[i];
      if (label === gold) return [];
      if (b.kind === "sit") return [{ key: `sat:${beat}`, kind: "sat", beat, label, face, who: b.who[0], chair }];
      if (b.kind === "empty") return [{ key: `empty:${i}`, kind: "empty", beat, label, face, chair, opens: script.turns[beat].hit + i * UNROLL }];
      return [...b.who.map((who): Sign => ({ key: `carried:${who}`, kind: "carried", beat, label, face, who, chair })), { key: `dropped:${beat}`, kind: "dropped", beat, label, face, chair }];
    });
  });
}

/** How wide the sign over each chair may be: as far as the next one that hangs at the same height. The gold one hangs there before anybody crashes for it. */
export function signRooms(beats: readonly ShowBeat[], floor: Floor): number[] {
  const hung = beats.flatMap((b) => (b.kind === "sit" || b.kind === "empty" || (b.kind === "crash" && b.gold) ? b.chairs.slice(0, b.labels.length) : []));
  return floor.chairs.map((c, i) => {
    const near = hung.filter((j) => j !== i && (floor.lines === 2 || (i - j) % 2 === 0)).map((j) => Math.abs(floor.chairs[j].x - c.x) - 8);
    return Math.max(floor.sign, Math.min(330, 2 * (c.x + 16), 2 * (1232 - c.x), ...near));
  });
}

/** Its middle, how much it leans, its size, and how far it is unrolled: 0 to 1, or less than 0 when we see its back. */
type Hung = Spot & { turn: number; k: number; open: number };

interface Around {
  poses: Record<PlayerId, Pose>;
  cast: Cast;
  script: Script;
  calm: boolean;
  idle: number;
}

/** Null while there is nothing to see. */
export function signAt(s: Sign, t: number, { poses, cast, script, calm, idle }: Around): Hung | null {
  const { floor } = cast;
  const turn = script.turns[s.beat];
  const act = s.who ? script.acts[s.who] : undefined;
  const overhead = (id: PlayerId): Spot => {
    const p = poses[id];
    const b = cast.body(id);
    return { x: p.x + Math.sin((p.turn * Math.PI) / 180) * floor.size, y: p.y - ((b.hip - b.crown) / 200) * floor.size - 22 };
  };
  const hook = { x: floor.chairs[s.chair]?.x ?? 0, y: floor.hook(s.chair) };
  if (s.kind === "sat") {
    if (act?.kind !== "sit" || t < act.go) return null;
    if (calm) return t < act.land ? null : { ...hook, turn: 0, k: 1, open: 1 };
    const k = easeBack(ramp(t, act.go, act.go + 0.16));
    const up = easeOut(ramp(t, act.land - 0.16, act.land + 0.1));
    const over = overhead(s.who!);
    const since = t - act.land;
    return { x: over.x + (hook.x - over.x) * up, y: over.y + (hook.y - over.y) * up, turn: since < 0 ? Math.sin(t * 18) * 4 : Math.sin(since * 9) * Math.exp(-since * 2.4) * 8 + Math.sin(idle * 1.3 + hook.x) * 0.8, k, open: 1 };
  }
  if (s.kind === "carried") {
    if (act?.kind !== "crash" || calm || t < act.go || t >= act.hit) return null;
    return { ...overhead(s.who!), turn: Math.sin(t * 18) * 5, k: easeBack(ramp(t, act.go, act.go + 0.16)), open: 1 };
  }
  if (s.kind === "dropped") {
    if (t < turn.hit) return null;
    return { ...dropSign({ x: hook.x, y: floor.chairs[s.chair].y - floor.size * 1.45, turn: 0 }, s.beat, false, cast, script, t, calm), k: 1, open: 1 };
  }
  if (s.kind === "empty") {
    const k = calm ? (t >= s.opens! ? 1 : 0) : ramp(t, s.opens! - 0.1, s.opens! + 0.16);
    return k === 0 ? null : { ...hook, turn: calm ? 0 : Math.sin(idle * 1.3 + hook.x) * 1.2, k: 1, open: calm ? 1 : easeBack(k) };
  }
  // Nothing on this side. Nothing on the other side either. They look again.
  if (act?.kind !== "noise" || t < (calm ? act.land : act.go)) return null;
  const p = poses[s.who!];
  const look = calm ? 1 : Math.cos(ramp(t, act.land + 0.05, act.back - 0.15) * Math.PI * 4);
  return { x: p.x, y: p.y - floor.size * 0.16, turn: 4, k: floor.k * 0.95, open: Math.abs(look) < 0.12 ? 0.12 : look };
}

/** The sign everybody wanted: up it goes when they collide, out of their faces, and it comes down on top of them when the last one is down. */
export function dropSign(from: Spot & { turn: number }, beat: number, laps: boolean, cast: Cast, script: Script, t: number, calm: boolean): Spot & { turn: number } {
  const { floor } = cast;
  const { hit, down } = script.turns[beat];
  const crashed = Object.values(script.acts).filter((a) => "chair" in a && a.beat === beat);
  const chair = crashed.map((a) => ("chair" in a ? a.chair : 0))[0] ?? 0;
  const rest = onHeap(floor, chair, crashed.length, laps, cast.shift(beat));
  if (calm) return rest;
  const last = down ?? hit + 0.3;
  const high = Math.min(70, floor.size * 0.4) * easeOut(ramp(t, hit, hit + 0.16));
  const j = ramp(t, last, last + 0.2);
  const since = t - last - 0.2;
  return { x: from.x + (rest.x - from.x) * j, y: from.y - high + (rest.y - from.y + high) * j * j, turn: from.turn * (1 - j) + rest.turn * j + (since > 0 ? Math.sin(since * 22) * Math.exp(-since * 6) * 7 : Math.sin((t - hit) * 20) * 9 * Math.exp(-(t - hit) * 2.5) * (1 - j)) };
}
