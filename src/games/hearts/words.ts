/** Small things that both screens say or work out in the same way. */

import { useEffect, useState } from "react";
import type { Card } from "@/cards/cards";
import { fmt } from "@/hub/kit";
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

/** The card that starts the first trick. With five or six players the lowest clubs stay in the box. */
export function opening(view: View): string {
  const name = { 5: "three", 6: "four" }[view.seats.length] ?? "two";
  return `the ${name} of clubs`;
}

/** What nobody has caught yet: "9 hearts and the queen still to come". */
export function stillToCome({ heartsLeft: n, queenWith }: View): string {
  const hearts = n ? `${n} ${n === 1 ? "heart" : "hearts"}` : "";
  const both = [hearts, queenWith ? "" : `${n ? "the" : "The"} queen`].filter(Boolean).join(" and ");
  return both ? `${both} still to come` : "Nothing left to catch";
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
