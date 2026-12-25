/**
 * Every sentence on the phone. Pure and safe in the browser: it only says what
 * that phone's own view knows. What the TV says is written in content.ts and
 * arrives in `view.line`.
 *
 * Each sentence has to be true whatever the others did, so change the
 * conditions together with the words. The tests check them against the flock.
 */

import type { PlayerId } from "@/hub/contract";
import { isInPen, whereIs, type Spot } from "./field";
import { echo, reach, tooClose, type Lookout } from "./flock";
import type { View } from "./rules";

type Seen = Pick<View, "phase" | "field" | "bark" | "barks" | "last" | "sheep" | "penned" | "dressed" | "kevin" | "pack" | "settling" | "mine" | "deed">;

const lookout = (v: Seen): Lookout => ({ map: v.field.map, sheep: v.sheep, penned: v.penned, kevin: v.kevin, pack: v.pack, last: v.last });
const kevinIsIn = (v: Seen) => v.kevin !== null && v.penned.includes(v.kevin);
/** He has lost his hat, and this phone is the one that still shows it. */
const onlyMe = (v: Seen) => v.field.scene === "evening" && !v.last && v.kevin !== null && !kevinIsIn(v);

/** "place" and "lock": the question, and what matters in this field. What the last bark pays is on the TV. */
export function ask(v: Seen): { title: string; hint: string } {
  if (v.last) return { title: "Make a row of dogs for Kevin.", hint: "Start inside his circle. End in the pen. Leave no gaps." };
  const title = "Where does your dog go?";
  if (onlyMe(v)) return { title, hint: "Only you can see his hat. Tell them which one he is." };
  if (v.field.scene === "wedding") return { title, hint: "Through the tent counts double." };
  if (v.field.scene === "evening") return { title, hint: kevinIsIn(v) ? "Everything counts double." : "One of them is Kevin. Everything counts double." };
  if (kevinIsIn(v)) return { title, hint: "Sheep run from it. Get the rest to the straw." };
  return { title, hint: v.bark === 1 ? "Chase the sheep into the pen. Kevin runs to dogs." : "Kevin only goes in if the nearest dog is in the pen." };
}

/**
 * Under the map. `at` is where the dog is now, also while it is being dragged.
 * `say` is what the owner should shout, `note` what they ought to know about
 * this spot, or "".
 */
export function underMap(v: Seen, at: Spot | null): { say: string; note: string } {
  if (!at) return v.phase === "lock" ? { say: "Your dog is asleep.", note: "" } : { say: "Tap the field.", note: "No dog, no points." };
  const map = v.field.map;
  const say = `Say it out loud: ${whereIs(map, at)}.`;
  if (tooClose(lookout(v), at)) return { say, note: "Too close. Kevin says hi and runs to somebody else." };
  if (!v.last && !kevinIsIn(v) && echo(v.pack) < 1 && isInPen(map, at[0], at[1])) return { say, note: "There's an echo in here. Kevin hears you better." };
  if (v.phase === "lock") return { say, note: "" };
  return { say, note: v.settling ? "Last chance to move it." : "You can still move it." };
}

const some = (n: number, one: string, many: string) => (n === 1 ? one : many.replace("{n}", String(n)));

/**
 * "bark", from showTimes().line on: what my dog did. Put `deed.points` under
 * it. `name` gives a player's name.
 */
export function afterBark(v: Seen, name: (id: PlayerId) => string): string {
  const { deed: d, mine } = v;
  if (!d || !mine) return "Your dog slept through it.";
  if (v.last) {
    if (d.kevin) return "Kevin said goodnight to you and went home.";
    if (d.called) return "Kevin came to you. He didn't get home.";
    return d.points ? "Kevin got home without you." : "Kevin never got to you.";
  }
  if (d.kevin) return d.called ? "You brought Kevin in." : "You helped bring Kevin in.";
  if (d.called) {
    // The phone turns this into a secret worth having: at the next bark it shows his hat.
    const came = d.met ? "Kevin came to you." : "Kevin ran toward you and got tired.";
    if (v.field.scene === "evening") return `${came} Everybody else is guessing.`;
    return `${came} ${d.helped ? some(d.helped, "And one of yours went in.", "And {n} of yours went in.") : d.met ? "Everybody saw." : "You're still his favorite."}`;
  }
  if (d.helped) return some(d.helped, "One of yours went in.", "{n} of yours went in.");
  if (d.louder) return `${name(d.louder)} barked closer. Your sheep ran from ${name(d.louder)}.`;
  /** The field is counted after this one, so there is no "when they go in" any more. */
  const over = v.bark >= (v.field.no === v.field.of ? v.barks - 1 : v.barks);
  if (d.closer && d.closer >= d.wrong) return over ? some(d.closer, "You sent one the right way. It ran out of time.", "You sent {n} the right way. They ran out of time.") : some(d.closer, "You sent one the right way. It's yours when it goes in.", "You sent {n} the right way. They're yours when they go in.");
  if (d.wrong) return some(d.wrong, "You sent one the wrong way.", "You sent {n} the wrong way.");
  // By now everybody is cheering, and nobody has to hear that he went to somebody else.
  if (d.kevinIn) return isInPen(v.field.map, mine[0], mine[1]) ? "Kevin is in. You were right there." : "Kevin is in. Your dog saw it from outside.";
  if (d.moved) return some(d.moved, "You moved one sheep. Not very far.", "You moved {n}. They're about as far as before.");
  if (isInPen(v.field.map, mine[0], mine[1])) return kevinIsIn(v) ? "Your dog barked in the pen. The hay didn't mind." : "Your dog waited in the pen. Kevin didn't come to you.";
  const near = v.sheep.some(([x, y], i) => !v.penned.includes(i) && Math.sqrt((x - mine[0]) * (x - mine[0]) + (y - mine[1]) * (y - mine[1])) < reach(v.pack));
  return near ? "The ones near you had other plans." : "No sheep near you.";
}

/** Next to the points after a bark: where they come from. "" if there is nothing to explain. */
export function split(d: NonNullable<View["deed"]>): string {
  if (!d.points) return "";
  const all = d.points - d.own;
  return d.own ? `${all} for everybody who barked, ${d.own} for your dog` : "The same for everybody who barked";
}
