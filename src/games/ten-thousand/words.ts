/** Ten Thousand: small sentences that both screens need. */

import { fmt } from "@/components/ui";
import type { Meaning, View } from "./view";

/** 28 becomes "1 in 4", 67 "2 in 3". Close enough to feel, and easier than a percentage. */
export function oneIn(percent: number): string {
  if (percent < 34) return `1 in ${Math.round(100 / Math.max(1, percent))}`;
  const named = [
    { at: 44, say: "nearly 1 in 2" },
    { at: 50, say: "1 in 2" },
    { at: 67, say: "2 in 3" },
    { at: 75, say: "3 in 4" },
    { at: 80, say: "4 in 5" },
    { at: 90, say: "9 in 10" },
  ];
  return named.reduce((best, x) => (Math.abs(x.at - percent) < Math.abs(best.at - percent) ? x : best)).say;
}

/** With all six dice a bust is so rare that a number would only worry people. */
export const RARE = 5;

/** What the roll button says about the danger. */
export function riskLine(bust: number): string {
  if (bust <= RARE) return "Hardly any risk";
  const odds = oneIn(bust);
  return `${odds.charAt(0).toUpperCase()}${odds.slice(1)} that you bust`;
}

/** "Roll 3 dice", "Roll the last die", "Roll all six again" */
export function rollLabel(dice: number): string {
  return dice === 6 ? "Roll all six again" : dice === 1 ? "Roll the last die" : `Roll ${dice} dice again`;
}

/** What happens if these points go to the bank, small on the button. */
export function bankLine(view: View, after: { total: number; means: Meaning }, nameOf: (id: string) => string): string {
  if (after.means === "safe") return `Then you have ${fmt(after.total)}`;
  if (after.means === "target" || !view.lastRound) return "Starts the last round";
  const { lead, leaders, toGo } = view.lastRound;
  if (after.means === "short") return `Still ${fmt(lead - after.total)} behind`;
  if (after.means === "level") return leaders.length === 1 ? `Level with ${nameOf(leaders[0])}` : "Level with the best";
  return toGo.length === 1 ? "And you win!" : "Puts you in front";
}

const PLACES = ["", "In front", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"];

/** How somebody is doing: "2nd", "450 behind Maya". */
export function standing(view: View, me: string, nameOf: (id: string) => string): [string, string] {
  const all = Object.values(view.players);
  const { score, place } = view.players[me];
  const best = all.filter((p) => p.id !== me).reduce((a, b) => (b.score > a.score ? b : a));
  if (!score && !best.score) return ["All at zero", `First to ${fmt(view.target)} starts the last round`];
  if (score === best.score) return ["Level", `with ${nameOf(best.id)}, ${fmt(score)} each`];
  if (place === 1) return [PLACES[1], `${fmt(score - best.score)} ahead of ${nameOf(best.id)}`];
  return [PLACES[place], `${fmt(best.score - score)} behind ${nameOf(best.id)}`];
}

/** "Bust. You lose 650." as a headline with a smaller line under it. */
export function twoLines(note: string): [string, string | undefined] {
  const cut = note.indexOf(". ");
  return cut < 0 ? [note.replace(/\.$/, ""), undefined] : [note.slice(0, cut), note.slice(cut + 2)];
}

/** The number of the newest roll, so that dice tumble once for each and then lie still. */
export function rollNo(view: View): number {
  return view.news.findLast((x) => x.sound === "dice")?.n ?? 0;
}
