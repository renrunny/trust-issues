/** Small things that both screens say or work out in the same way. */

import { useEffect, useState } from "react";
import type { Card } from "@/cards/cards";
import { cap } from "@/games/_shared/play";
import type { TableView } from "@/hub/contract";
import { fmt, listNames } from "@/hub/kit";
import type { Direction, View } from "./rules";

export const QUEEN: Card = "QS";
export const JACK: Card = "JD";

/** "9", or "−3" with a proper minus. */
const number = (n: number): string => fmt(n).replace("-", "\u2212");

/** "1 point", "12 points" */
export const points = (n: number): string => `${number(n)} ${Math.abs(n) === 1 ? "point" : "points"}`;

/** What a hand has cost so far: "+5", or "−10" with the jack. */
export const cost = (n: number): string => (n > 0 ? `+${n}` : number(n));

/** Where the three cards go, after "three cards" or "pass three". */
export const WAY: Record<Direction, string> = { left: "to the left", right: "to the right", across: "across", keep: "nowhere" };

/** The card that starts the first trick. With five players or more the lowest clubs stay in the box. */
export function opening(view: View): string {
  const name = { 5: "three", 6: "four", 7: "three", 8: "four" }[view.seats.length] ?? "two";
  return `the ${name} of clubs`;
}

/** What nobody has caught yet: "9 hearts and the queen still to come". The jack only counts when it is worth something. */
export function stillToCome({ heartsLeft: n, queenWith, jack, jackWith }: View): string {
  const out = [n ? `${n} ${n === 1 ? "heart" : "hearts"}` : "", queenWith ? "" : "the queen", jack && !jackWith ? "the jack" : ""].filter(Boolean);
  return out.length ? `${cap(listNames(out))} still to come` : "Nothing left to catch";
}

/** Who has the fewest points: "Maya is ahead with 4 points". */
export function aheadLine(view: View, table: Pick<TableView, "who">): string {
  const first = view.seats.filter((s) => s.place === 1);
  if (first.length === view.seats.length) return "All square";
  return `${listNames(first.map((s) => table.who(s.id).name))} ${first.length === 1 ? "is" : "are"} ahead with ${points(first[0].total)}`;
}

/** Whether the queen is lying on the table right now. */
export const queenDown = (view: View): boolean => view.trick.some((p) => p.card === QUEEN);

/**
 * False at first, true `ms` after `moment` began: a beat for the couch to see
 * the cards before the screen makes something of them. True at once when `ms` is 0.
 */
export function useBeat(moment: string, ms: number): boolean {
  const [past, setPast] = useState("");
  useEffect(() => {
    if (!ms) return;
    const timer = setTimeout(() => setPast(moment), ms);
    return () => clearTimeout(timer);
  }, [moment, ms]);
  return !ms || past === moment;
}
