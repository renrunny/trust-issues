"use client";

/** The sounds this show needs and the hub doesn't have, on top of the hub's own cues. */

import { cue, type Cue as HubCue } from "@/hub/kit";
import { bell, fx, hiss, tone } from "@/party";

const OWN = {
  /** Speed Lying: ding ding. */
  bell: () => {
    bell(84, 0, 0.4);
    bell(84, 0.16, 0.4);
  },
  /** A price tag flips. */
  tag: () => {
    fx.pop(0, 0.24);
    tone({ f: 1250, at: 0.05, len: 0.16, type: "sine", gain: 0.13, attack: 0.002 });
  },
  /** Money changes hands. */
  cash: () => {
    fx.ding(0, 0.3);
    fx.coins(0.12, 4, 0.2);
  },
  /** A lot of money, on fire. */
  burn: () => {
    hiss({ len: 2.2, f: 420, to: 900, gain: 0.34, q: 0.5, attack: 0.5 });
    for (let i = 0; i < 9; i++) hiss({ at: 0.2 + ((i * 37) % 19) / 10, len: 0.03, f: 2600, gain: 0.22 });
    fx.fall(0.3, 1.6, 0.14);
  },
} as const;

export type Cue = HubCue | keyof typeof OWN;

export function play(name: Cue): void {
  if (name in OWN) OWN[name as keyof typeof OWN]();
  else cue(name as HubCue);
}
