"use client";

/** Before the first game: tonight's company takes a bow, and Miss Direction explains the one rule. */

import type { ReactNode } from "react";
import { Hand, type Mood, type Pose } from "../cast/Hand";
import { Prop } from "../props";
import { Actor, aliasOf, Kicker, Stamp, useTv, vars } from "./bits";
import { Bubble, HostNow } from "./host-voice";

const BOWS: { pose: Pose; mood: Mood }[] = [
  { pose: "jazz", mood: "laugh" },
  { pose: "open", mood: "sly" },
  { pose: "two", mood: "grin" },
  { pose: "pinky", mood: "glam" },
  { pose: "thumb", mood: "laugh" },
  { pose: "open", mood: "shock" },
  { pose: "point", mood: "sly" },
  { pose: "jazz", mood: "grin" },
];

function CastBeat() {
  const { view } = useTv();
  const players = view.players.filter((p) => p.role === "player");
  const n = players.length;
  const size = Math.min(12.5, 60 / n - 0.6);
  return (
    <div className="flex flex-1 flex-col items-center justify-between gap-3 pt-2">
      <div className="flex flex-col items-center gap-2 text-center">
        <Kicker>Live at The Palm</Kicker>
        <h1 className="fc-font-display animate-drop text-[4.2rem] leading-none">Tonight&apos;s hands</h1>
      </div>
      <ul className="flex items-end justify-center gap-[0.6rem]">
        {players.map((p, i) => (
          <li key={p.id} className="overflow-hidden">
            <Actor
              id={p.id}
              {...BOWS[i % BOWS.length]}
              size={size}
              cuff={70}
              idle
              handClass="fc-hand-up"
              handStyle={{ animationDelay: `${0.5 + i * 0.5}s` }}
              note={<span className="mt-1 mb-1 block text-[1.2rem] font-bold">{aliasOf(p)}</span>}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

const RULE: { art: ReactNode; title: string; text: string }[] = [
  {
    art: (
      <span className="flex items-end justify-center">
        <Hand index={0} pose="pinky" mood="glam" cuff={40} />
        <Hand index={1} pose="pinky" mood="grin" cuff={40} flip />
      </span>
    ),
    title: "Promise. Out loud.",
    text: "Your phone asks who you're promising. Look at them and say it.",
  },
  {
    art: (
      <span className="relative flex items-end justify-center">
        <Hand index={0} pose="cross" mood="sly" cuff={40} />
        <Stamp tone="red" size={1.7} className="absolute right-[-1.2rem] bottom-[0.6rem]">
          Broken
        </Stamp>
      </span>
    ),
    title: "Hands out.",
    text: "Fingers crossed means you lied. Keep your word and you both get 100.",
  },
  {
    art: (
      <span className="flex items-end justify-center gap-[0.05em]">
        <Prop name="grudge" className="mb-[0.15em]" style={{ fontSize: "0.62em" }} />
        <Hand index={1} pose="fist" mood="angry" cuff={40} />
      </span>
    ),
    title: "Hold a Grudge.",
    text: "Break a promise and they get a Grudge: half of what you win in one game. They pick which. In secret.",
  },
];

/** The rule in three pictures. Also on the "how to play" overlay. */
export function RulePanels({ staged }: { staged?: boolean }) {
  return (
    <ol className="grid grid-cols-3 gap-5">
      {RULE.map((panel, i) => (
        <li key={panel.title} className={staged ? "fc-card animate-rise flex flex-col overflow-hidden" : "fc-card flex flex-col overflow-hidden"} style={staged ? { animationDelay: `${0.5 + i * 3.4}s` } : undefined}>
          <div className="relative flex h-[12.6rem] items-end justify-center overflow-hidden border-b-[0.18rem] border-ink fc-bg-sand text-[9.6rem]">{panel.art}</div>
          <div className="flex flex-col gap-1 px-5 py-4">
            <h3 className="fc-font-display text-[1.9rem]">{panel.title}</h3>
            <p className="text-[1.4rem] leading-snug font-bold text-pretty">{panel.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function RuleBeat() {
  return (
    <div className="flex flex-1 flex-col justify-center gap-5 px-[4.5rem]">
      <div className="flex items-end gap-6">
        <HostNow cuff={30} style={{ fontSize: "9.5rem" }} />
        <div className="flex flex-1 flex-col gap-3 pb-3">
          <Kicker>Miss Direction explains</Kicker>
          <h1 className="fc-font-display animate-drop text-[3.6rem] leading-none">There is one rule tonight.</h1>
        </div>
      </div>
      <RulePanels staged />
    </div>
  );
}

export function Opening() {
  const { view } = useTv();
  const beat = view.beats.at(-1);
  return beat?.t === "rule" ? <RuleBeat /> : <CastBeat />;
}

/** The host with her speech bubble, for scenes that have room for both. */
export function HostCorner({ size = 9, bubble = "max-w-[30rem] text-[1.6rem]" }: { size?: number; bubble?: string }) {
  return (
    <div className="flex items-center gap-4" style={vars({ "--i": 0 })}>
      <HostNow cuff={40} className="shrink-0" style={{ fontSize: `${size}rem` }} />
      <Bubble tail="left" className={bubble} />
    </div>
  );
}
