"use client";

/** The wooden tray with the dice in it, and the shelf for the ones set aside. The same thing on the TV and on a phone. */

import type { CSSProperties, ReactNode } from "react";
import { Die } from "@/games/_shared/Die";
import { fmt } from "@/hub/kit";
import { Flame } from "./art";
import type { DieView, View } from "./view";

/** Any number between -1 and 1 that is always the same for the same roll and die. */
function jitter(roll: number, i: number, salt: number): number {
  const x = Math.sin(roll * 12.9898 + i * 78.233 + salt * 37.719) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

/** How a die came to lie in this roll: a bit crooked, and never twice the same. */
export function lie(roll: number, i: number): CSSProperties {
  return {
    "--i": i,
    "--turn": `${Math.round(jitter(roll, i, 1) * 17)}deg`,
    "--dx": jitter(roll, i, 2).toFixed(2),
    "--dy": jitter(roll, i, 3).toFixed(2),
    "--spin": jitter(roll, i, 4) > 0 ? 1 : -1,
  } as CSSProperties;
}

/**
 * A die that tumbles in once and then lies still. Two other sides flash by on
 * the way. Give it a key that changes with every roll.
 */
export function Tumbler({ value, ring, dim }: { value: number; ring?: string; dim?: boolean }) {
  return (
    <span className="tenk-tumbler die-roll">
      <Die value={value} ring={ring} dim={dim} />
      {[1, 2].map((n) => (
        <span key={n} className="tenk-side" data-n={n} aria-hidden>
          <Die decorative value={((value + n * 2) % 6) + 1} />
        </span>
      ))}
    </span>
  );
}

/** The dice that are in play: not in the cup and not on the shelf. With the place that each one keeps. */
export function looseOf(dice: readonly DieView[]): { i: number; die: DieView & { value: number } }[] {
  return dice.flatMap((die, i) => (die.value === null || die.aside ? [] : [{ i, die: { ...die, value: die.value } }]));
}

export function Tray({ children, shelf, className }: { children: ReactNode; shelf: ReactNode; className?: string }) {
  return (
    <div className={`tenk-tray ${className ?? ""}`}>
      <div className="tenk-felt">{children}</div>
      {shelf}
    </div>
  );
}

/** Six hollows, one for each die that has scored, with what they brought under them. All six full: roll them all again. */
export function Shelf({ view }: { view: View }) {
  const kept = view.groups.flatMap((g) => g.dice.map((i) => view.dice[i].value));
  return (
    <div className="tenk-shelf" role="group" aria-label="Set aside">
      {view.laps > 0 && !kept.length && (
        <p key={view.laps} className="tenk-hot">
          <Flame /> Hot dice! <Flame />
        </p>
      )}
      <div className="tenk-hollows">
        {view.dice.map((_, n) => (
          <span key={n} className="tenk-hollow">
            {kept[n] ? <Die key={`${n}${kept[n]}`} value={kept[n]} className="tenk-kept" /> : null}
          </span>
        ))}
      </div>
      <div className="tenk-worths">
        {view.groups.map((g) => (
          <b key={g.dice.join()} style={{ gridColumn: `span ${g.dice.length}` }}>
            {fmt(g.points)}
          </b>
        ))}
      </div>
    </div>
  );
}
