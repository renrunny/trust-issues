"use client";

/** What the farm sounds like. The band is quiet as long as anybody might want to hear Kevin. */

import { useEffect } from "react";
import type { TableView } from "@/hub/contract";
import { cue } from "@/hub/kit";
import { bell, brass, fx, hiss, marimba, pluck, tone, tuba } from "@/party";
import { VOICES } from "./dogs";
import type { View } from "./rules";
import { whim } from "./scene";

/** How large the dog behind each voice is, for the TV's bark. The real voices come out of the phones. */
const SIZE: Record<string, number> = { teacup: 0, baritone: 0.85, goose: 0.45, hinge: 0.3, toy: 0.1, library: 0.4, mower: 0.55, wolf: 0.7, unsure: 0.35, large: 1, polite: 0.5, backwards: 0.6 };

/** A sheep that is going somewhere else. `k` is which one, so that no two sound the same. */
function bleat(k: number, gain = 0.05): void {
  const f = 430 + whim(k, 41) * 260;
  const len = 0.28 + whim(k, 42) * 0.2;
  tone({ f, to: f * 0.86, len, type: "sawtooth", gain, vibrato: [15 + whim(k, 43) * 6, f * 0.07], attack: 0.03 });
}

/** Kevin, when he hears a dog and when he gets there. Two notes, low, very pleased. Nobody else on the farm sounds like that. */
function kevins(): void {
  tone({ f: 196, to: 188, len: 0.22, type: "sawtooth", gain: 0.085, vibrato: [11, 9], attack: 0.03 });
  tone({ f: 152, to: 146, at: 0.2, len: 0.34, type: "sawtooth", gain: 0.085, vibrato: [11, 7], attack: 0.03 });
}

/** One note further up the scale for every sheep that goes in. */
const GATE = [67, 69, 71, 72, 74, 76, 78, 79, 81, 83, 84, 86, 88];
/** The same for every dog that Kevin meets on his way home. */
const ROW = [60, 64, 67, 71, 72, 76, 79, 83, 84, 88];

export function noise(view: View, what: string, of: string, calm: boolean): void {
  const { show, last, field } = view;
  if (what === "open" || what === "shut") fx.creak(0, 0.35, 0.1);
  else if (what === "dogs") fx.pop(0, 0.4);
  else if (what === "bark") {
    const voice = VOICES[view.voices[of] ?? 0].id;
    fx.bark(0, SIZE[voice], voice === "library" || voice === "polite" ? 0.1 : 0.3);
  } else if (what === "baa") bleat(Number(of));
  else if (what === "in") {
    const nth = show?.inAt.filter((e) => e.sheep !== view.kevin).findIndex((e) => e.sheep === Number(of)) ?? 0;
    bell(GATE[Math.min(GATE.length - 1, Math.max(0, nth))], 0, 0.22);
    hiss({ len: 0.12, f: 2400, gain: 0.06 });
  } else if (what === "called" || what === "rest") {
    // In the evening it would give him away.
    if (show?.caller && (last ? what === "called" : field.scene !== "evening")) kevins();
  } else if (what === "gate") {
    tuba(31, 0, 0.6);
    tuba(31, 0.2, 0.35);
  } else if (what === "home") {
    if (last) fx.fanfare(0, 0.2);
    else {
      fx.thud(0, 0.35);
      [67, 72, 76].forEach((n, i) => bell(n, 0.05 + i * 0.07, 0.26));
    }
  } else if (what === "tent") hiss({ len: 0.35, f: 500, to: 1700, gain: 0.12, q: 0.7, attack: 0.15 });
  else if (what === "dress") pluck(79, 0, 0.16);
  else if (what === "met") marimba(ROW[Math.min(ROW.length - 1, Number(of))], 0, 0.5);
  else if (what === "listens" || (what === "crickets" && !last)) cue("crickets");
  else if (what === "out") tone({ f: of === "pen" ? 180 : 520 - Number(of) * 30, to: 210, len: 0.2, type: "sine", gain: 0.14 });
  else if (what === "names" && show?.by.some(Boolean)) marimba(55, 0, 0.25);
  else if (what === "shock") {
    brass(56, 0, 0.2);
    brass(51, 0.34, 0.2);
  } else if (what === "pay" && show && show.family > 0) fx.coins(0, Math.min(5, 2 + Math.floor(show.family / 6)), 0.16);
  else if (what === "count") [0, 1, 2, 3, 4].forEach((i) => marimba(60 + i * 2, i * 0.11, 0.24));
  else if (what === "hat") {
    if (field.no === field.of) fx.boing(0, 0.2);
    else tuba(43, 0, 0.4);
  } else if (what === "family") fx.ding(0, 0.26);
  else if (what === "turn" && !calm) fx.whoosh(0, 0.35, 0.1);
  else if (what === "chew") {
    hiss({ len: 0.07, f: 900, gain: 0.09, q: 1.6 });
    hiss({ at: 0.16, len: 0.06, f: 700, gain: 0.07, q: 1.6 });
  } else if (what === "says") tuba(38, 0, 0.34);
}

/** The last bark has no music: crickets, and one owl who has an opinion. */
export function useNight(table: Pick<TableView, "paused">, on: boolean): void {
  const runs = on && !table.paused;
  useEffect(() => {
    if (!runs) return;
    const crickets = () => cue("crickets");
    const owl = () => {
      tone({ f: 392, to: 370, len: 0.22, type: "sine", gain: 0.09, attack: 0.05 });
      tone({ f: 330, to: 311, at: 0.4, len: 0.6, type: "sine", gain: 0.1, attack: 0.08, vibrato: [6, 6] });
    };
    const first = setTimeout(crickets, 900);
    const timers = [setInterval(crickets, 5200), setInterval(owl, 9100)];
    return () => {
      clearTimeout(first);
      timers.forEach(clearInterval);
    };
  }, [runs]);
}
