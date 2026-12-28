"use client";

/** What the barn sounds like, for whoever has turned it on. Every phone plays the same, also when nothing is coming. */

import { buzz } from "@/client/sound";
import type { PlayerId } from "@/hub/contract";
import { fx, hiss, tone } from "@/party";
import type { Show } from "./rules";

/** Wet. */
const splat = (gain = 0.5) => {
  hiss({ len: 0.16, f: 700, to: 260, gain, q: 0.6 });
  hiss({ at: 0.05, len: 0.34, f: 2300, to: 600, gain: gain * 0.5, q: 0.8 });
  tone({ f: 190, len: 0.16, type: "sine", gain: gain * 0.7, to: 58, attack: 0.003 });
};
/** Hard, with a bit of tin in it. */
const clunk = () => {
  fx.thud(0, 0.5);
  tone({ f: 920, len: 0.28, type: "triangle", gain: 0.2, to: 860, attack: 0.002 });
  tone({ f: 1510, len: 0.16, type: "sine", gain: 0.12, attack: 0.002 });
};
/** An empty tin comes to rest. */
const rattle = () => [0, 0.09, 0.16, 0.21, 0.25].forEach((at, i) => tone({ f: 1250 - i * 40, at: at + 0.4, len: 0.05, type: "square", gain: 0.07 - i * 0.01, attack: 0.001 }));
const chalk = () => hiss({ len: 0.11, f: 4200, to: 3000, gain: 0.16, q: 2.5 });
const crunch = () => [0, 0.09, 0.2].forEach((at) => hiss({ at, len: 0.05, f: 2600, gain: 0.14, q: 1.6 }));

export function play(what: string, show: Show, me: PlayerId): void {
  const [name, nth] = what.split(":");
  const landing = nth === undefined ? undefined : show.landings[Number(nth)];
  if (name === "acts") {
    const did = Object.values(show.did);
    if (did.includes("throw")) fx.whoosh(0, 0.4, 0.2);
    if (did.includes("duck")) fx.creak(0.05, 0.3, 0.07);
    if (did.includes("snack")) crunch();
  } else if (name === "hush") fx.fall(0.05, 0.95, 0.13);
  else if (name === "land" && landing) {
    const cream = landing.pies.some((p) => p.kind === "cream");
    if (cream) splat(landing.pies.length > 1 ? 0.7 : 0.5);
    else clunk();
    if (landing.how === "hit" && landing.at === me) buzz(landing.pies.length > 1 ? [90, 40, 160] : 120);
  } else if (name === "slide" && landing?.how === "hit") rattle();
  else if (name === "peek" && show.flinched.length) chalk();
  else if (name === "points" && Object.values(show.won).some((n) => n > 0)) fx.coins(0, 3, 0.12);
}
