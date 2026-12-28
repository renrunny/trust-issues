/**
 * Who does what at which moment: faces and hands. Whatever moves in between is
 * worked out in stage.ts from the same times. Pure.
 */

import type { PlayerId } from "@/hub/contract";
import type { Kind } from "./engine";
import { wearOf, type Arms, type Look, type Wear } from "./people";
import type { Show, View } from "./rules";
import { EYE, EYES, STUCK, type Plan, type Reel } from "./stage";

export interface Part {
  look: Look;
  arms: Arms;
  wear: Wear;
  /** Under the cream: how many of their eyes haven't come through yet. */
  shut?: 1 | 2;
  /** Tins on their head: that many came at once. */
  tins: number;
}

interface Moment {
  name: string;
  at: number;
}

/** Everything in a show that is not a movement. */
export function momentsOf(reel: Reel): Moment[] {
  const { times } = reel;
  const list: Moment[] = [
    { name: "acts", at: times.acts },
    { name: "hush", at: times.hush },
    ...reel.landings.flatMap((_, i) => [
      { name: `land:${i}`, at: times.lands[i] },
      { name: `slide:${i}`, at: times.lands[i] + STUCK },
      { name: `eye:${i}`, at: times.lands[i] + EYE },
      { name: `eyes:${i}`, at: times.lands[i] + EYES },
    ]),
    { name: "peek", at: times.peek },
    { name: "right", at: times.peek + 0.48 },
    { name: "line", at: times.line },
    { name: "lick", at: times.line + 0.6 },
    { name: "points", at: times.points },
  ];
  return list.sort((a, b) => a.at - b.at);
}

const together = (a: readonly Kind[] | undefined, b: readonly Kind[] | undefined): Kind[] => [...(a ?? []), ...(b ?? [])];

/** Everybody's part in the show, once `past` says what has been. */
export function showPart(id: PlayerId, { view, show, plan, past }: { view: View; show: Show; plan: Plan; past: (name: string) => boolean }): Part {
  const did = show.did[id] ?? "nothing";
  const nth = show.landings.findIndex((l) => l.at === id && l.how === "hit");
  const hit = nth >= 0 ? show.landings[nth] : null;
  const landed = hit !== null && past(`land:${nth}`);
  /** What they had on their face when this began, and what has come since. */
  const wear = wearOf(landed ? together(view.worn[id], hit.pies.map((p) => p.kind)) : view.worn[id]);
  const part = (look: Look, arms: Arms, more?: Partial<Part>): Part => ({ look, arms, wear, tins: landed && hit.pies.length > 1 ? hit.pies.length : 0, ...more });
  if (!past("acts")) return part("easy", "table");

  if (did === "duck") {
    const dodged = show.landings.some((l) => l.at === id && l.how === "ducked");
    if (!past("peek")) return part("brace", "grip");
    if (dodged) return past("points") ? part("happy", "table") : past("line") ? part("back", "table") : part(past("right") ? "back" : "left", "grip");
    if (!past("line")) return part(past("right") ? "right" : "left", "grip");
    return part(past("points") ? "sore" : "blank", "grip");
  }

  /** What their hands are at while everybody looks up. */
  const busy: Arms = did === "throw" ? "thrown" : did === "snack" ? "halfway" : "table";
  if (hit) {
    if (!past("hush")) return part(did === "nothing" ? "easy" : "happy", did === "snack" ? "bite" : busy);
    if (!landed) return part("happy", busy);
    const frozen = !wear.cream;
    const hands = past("points") ? "table" : busy;
    if (past("lick")) return part(frozen ? "sore" : "lick", hands);
    return frozen ? part("dazed", hands) : part("blank", hands, { shut: past(`eyes:${nth}`) ? undefined : past(`eye:${nth}`) ? 1 : 2 });
  }

  if (!past("hush")) return part(did === "throw" ? "happy" : "easy", did === "snack" ? "bite" : busy);
  const threw = show.landings.some((l) => l.how === "hit" && l.pies.some((p) => p.by === id));
  if (!show.landings.length) return past("peek") ? part(show.flinched.length ? "laugh" : "easy", did === "snack" ? "bite" : "table") : part("up", busy);
  if (!past("peek")) return part(threw ? "innocent" : "up", busy);
  if (threw) return part("sly", "scheme");
  if (!past("line")) return part(toward(id, show, plan), "table");
  return part(show.landings.some((l) => l.how === "hit") ? "laugh" : "happy", did === "snack" && past("points") ? "bite" : "table");
}

/** Everybody turns to whoever it was. */
function toward(id: PlayerId, show: Show, plan: Plan): Look {
  const by = [...show.landings].reverse().find((l) => l.how === "hit")?.pies[0]?.by ?? show.landings[0]?.at;
  const x = (who: PlayerId | undefined) => plan.spots.find((s) => s.id === who)?.x;
  const [me, them] = [x(id), x(by)];
  if (me === undefined || them === undefined || me === them) return "wide";
  return them < me ? "left" : "right";
}

/** While somebody chooses. The same for everybody who looks, whatever is up there. */
export function pickPart(id: PlayerId, view: View): Part {
  const wear = wearOf(view.worn[id]);
  if (view.knees.includes(id)) return { look: "sore", arms: "knees", wear, tins: 0 };
  return { look: "easy", arms: view.phase === "lock" ? "table" : "nibble", wear, tins: 0 };
}

/** Who gets the ribbon, and who doesn't believe that it is over. */
export function endOf(view: View, ids: readonly PlayerId[]): { first: PlayerId[]; under: PlayerId | null } {
  const best = Math.max(0, ...ids.map((id) => view.scores[id] ?? 0));
  const first = best > 0 ? ids.filter((id) => view.scores[id] === best) : [];
  const most = Math.max(0, ...ids.map((id) => view.flinches[id] ?? 0));
  const jumpy = most > 0 ? ids.filter((id) => view.flinches[id] === most && !first.includes(id)) : [];
  return { first, under: jumpy.length === 1 ? jumpy[0] : null };
}

export function endPart(id: PlayerId, view: View, end: ReturnType<typeof endOf>): Part {
  const wear = wearOf(view.worn[id]);
  if (end.first.includes(id)) return { look: "laugh", arms: "up", wear, tins: 0 };
  if (end.under === id) return { look: "left", arms: "grip", wear, tins: 0 };
  return { look: wear.cream ? "lick" : "happy", arms: "table", wear, tins: 0 };
}
