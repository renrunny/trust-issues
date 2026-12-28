/** What each game is called, how it looks, and how it is explained. */

import type { ReactNode } from "react";
import { Hand } from "./cast/Hand";
import { Prop, type PropName } from "./props";
import type { GameKind } from "./types";

export interface Backdrop {
  a: string;
  b: string;
  /** Type on it is white rather than ink. */
  dark?: boolean;
}

export interface GameInfo {
  name: string;
  /** Under the name, on the title card. */
  line: string;
  prop: PropName;
  backdrop: Backdrop;
  steps: { art: ReactNode; text: string }[];
}

const pair = (a: ReactNode, b: ReactNode) => (
  <span className="flex items-end justify-center gap-[0.1em]">
    {a}
    {b}
  </span>
);
const prop = (name: PropName) => <Prop name={name} style={{ fontSize: "0.78em" }} />;

export const GAMES: Record<GameKind, GameInfo> = {
  speed: {
    name: "Speed Lying",
    line: "Speed dating for liars.",
    prop: "bell",
    backdrop: { a: "#ffb1c6", b: "#ffc4d4" },
    steps: [
      { art: pair(<Hand index={0} pose="two" mood="grin" />, <Hand index={1} pose="open" mood="flat" flip />), text: "Sit face to face. One of you gets a question, and a secret order: tell the truth, or lie." },
      { art: pair(<Hand index={3} pose="jazz" mood="sly" />, <Hand index={2} pose="point" mood="angry" flip />), text: "Answer out loud. Your partner can ask anything, then decides: true, or a lie? 200 points to whoever wins that." },
      { art: prop("bell"), text: "Then swap. When the bell goes, move on to somebody new." },
    ],
  },
  price: {
    name: "Everyone Has a Price",
    line: "The question is how low.",
    prop: "tag",
    backdrop: { a: "#ffd98a", b: "#ffe7ae" },
    steps: [
      { art: pair(<Prop name="tag" style={{ fontSize: "0.6em" }} />, <Hand index={3} pose="fist" mood="sly" />), text: "A dare goes up. Secretly name the price you'd do it for. Or say no way." },
      { art: pair(<Hand index={0} pose="jazz" mood="laugh" />, <Prop name="cash" style={{ fontSize: "0.6em" }} />), text: "The cheapest person has to do it. They get paid the next price up, so just be honest." },
      { art: pair(<Hand index={5} pose="point" mood="grin" />, <Hand index={1} pose="open" mood="shock" flip />), text: "Guess who will be cheapest and pocket 150." },
    ],
  },
  button: {
    name: "Big Red Regret",
    line: "Nobody press anything.",
    prop: "button",
    backdrop: { a: "#0f8b8d", b: "#13999b", dark: true },
    steps: [
      { art: pair(<Hand index={4} pose="pinky" mood="grin" />, <Hand index={2} pose="pinky" mood="sly" flip />), text: "First, promise somebody you won't press your button. Out loud." },
      { art: pair(<Prop name="bomb" style={{ fontSize: "0.68em" }} />, <Prop name="button" style={{ fontSize: "0.68em" }} />), text: "Then a fuse burns. Nobody knows how long. All that counts is what your thumb is doing at the bang." },
      { art: pair(<Hand index={0} pose="cross" mood="sly" />, <Prop name="cash" style={{ fontSize: "0.6em" }} />), text: "Nobody presses: 300 each. One person presses: 1,000 for them, nothing for you. Two or more: they pay." },
    ],
  },
  identity: {
    name: "Identity Theft",
    line: "Tonight you are somebody else.",
    prop: "mask",
    backdrop: { a: "#8a5fe0", b: "#9871e8", dark: true },
    steps: [
      { art: pair(<Hand index={5} pose="open" mood="sly" />, <Prop name="mask" style={{ fontSize: "0.6em" }} />), text: "Your phone names somebody in this room. You are them now. Tell nobody." },
      { art: <Hand index={3} pose="jazz" mood="glam" />, text: "One at a time, answer the question exactly the way they would." },
      { art: pair(<Hand index={1} pose="point" mood="laugh" />, <Hand index={2} pose="point" mood="shock" flip />), text: "Who was who? 100 for every right guess, and 100 for being guessed. 200 if you spot yourself." },
    ],
  },
  dive: {
    name: "Taking a Dive",
    line: "Nobody is really that bad. Are they?",
    prop: "whistle",
    backdrop: { a: "#7cc9ec", b: "#95d6f2" },
    steps: [
      { art: pair(<Hand index={0} pose="jazz" mood="shock" />, <Prop name="whistle" style={{ fontSize: "0.6em" }} />), text: "One person gets a silly challenge. Secretly, they choose: try hard, or fail on purpose." },
      { art: pair(<Hand index={4} pose="pinky" mood="glam" />, <Hand index={1} pose="open" mood="flat" flip />), text: "They promise somebody they'll really try. Everyone else bets on whether they make it." },
      { art: pair(<Hand index={2} pose="point" mood="angry" />, <Hand index={0} pose="cross" mood="sly" flip />), text: "If they fail, you decide: honest miss, or a dive? Getting away with a dive pays 600." },
    ],
  },
  cut: {
    name: "Cut Me In",
    line: "One pot. One driver. Everybody shouting.",
    prop: "cash",
    backdrop: { a: "#8ccf87", b: "#a1dc9b" },
    steps: [
      { art: pair(<Hand index={3} pose="point" mood="glam" />, <Prop name="cash" style={{ fontSize: "0.68em" }} />), text: "One person divides the pot, live, while everyone else demands more. Last place goes first." },
      { art: pair(<Hand index={0} pose="thumb" mood="grin" />, <Hand index={2} pose="fist" mood="angry" flip />), text: "More than half of the others must vote yes. If not, a quarter of the pot burns and somebody else drives." },
      { art: pair(<Prop name="grudge" style={{ fontSize: "0.68em" }} />, <Hand index={5} pose="cross" mood="sly" />), text: "Three failed deals and it's all gone. And every Grudge goes off when the money is paid." },
    ],
  },
};
