"use client";

/**
 * The whole game on one phone, for a bar without a TV. Everybody's phone shows
 * the same fair at the same moment; what differs is which racer is mine, and
 * which way the signs point.
 */

import { useEffect, useState } from "react";
import type { PocketProps } from "@/hub/contract";
import "./fix-is-in.css";
import "./pocket.css";
import { PocketBoard } from "./pocket-board";
import { PocketHedge } from "./pocket-hedge";
import { PocketPaddock } from "./pocket-paddock";
import { PocketRace } from "./pocket-race";
import { PocketTalk } from "./pocket-talk";
import { PocketTape } from "./pocket-tape";
import type { Move, View } from "./rules";
import { WEATHER } from "./world";

export type Props = PocketProps<View, Move>;

/** Half the time a cloth takes to go by. Whatever changes, changes behind it. */
const HALF = 0.24;

type Scene = "paddock" | "talk" | "hedge" | "race" | "tape" | "board";

function sceneOf({ phase, backers }: View): Scene {
  switch (phase) {
    case "pick":
    case "deal":
      return "paddock";
    case "lock":
      return backers ? "hedge" : "paddock";
    case "fix":
      return "hedge";
    case "replay":
      return "tape";
    case "points":
    case "over":
      return "board";
    default:
      return phase;
  }
}
/** These bring their own change of scene: a hedge comes up, a hedge falls over, a tape runs backwards. */
const BY_ITSELF: readonly Scene[] = ["hedge", "race", "tape"];

/** When the next scene has begun, this goes on giving the last one until the cloth covers everything. */
function useCloth(props: Props): { now: Props; scene: Scene; cloth: string | null } {
  const scene = sceneOf(props.view);
  const key = `${scene}:${props.view.race}`;
  const [seen, setSeen] = useState({ props, key });
  const [old, setOld] = useState<Props | null>(null);
  const [cloth, setCloth] = useState<string | null>(null);
  if (seen.props.view !== props.view || seen.props.table !== props.table) {
    if (seen.key !== key) {
      const wipes = !BY_ITSELF.includes(scene);
      setOld(wipes ? seen.props : null);
      setCloth(wipes ? key : null);
    }
    setSeen({ props, key });
  }
  useEffect(() => {
    if (!old) return;
    const timer = setTimeout(() => setOld(null), HALF * 1000);
    return () => clearTimeout(timer);
  }, [old]);
  const now = old ?? props;
  return { now, scene: sceneOf(now.view), cloth };
}

export function Pocket(props: Props) {
  const { now, scene, cloth } = useCloth(props);
  const { race, course, phase, off } = now.view;
  /** The hub puts "Carry on" under these. */
  const reading = phase === "talk" || (phase === "points" && !off);
  return (
    <>
      {/* Not <PocketPlace>: that is under the page's own background, and nobody sees it. */}
      <div className="fix-p-place" style={{ background: WEATHER[course.id].front }} aria-hidden />
      <div className="fix-p" data-scene={scene} data-reading={reading ? "" : undefined}>
        {scene === "paddock" && <PocketPaddock key={race} {...now} />}
        {scene === "talk" && <PocketTalk key={race} {...now} />}
        {scene === "hedge" && <PocketHedge key={race} {...now} />}
        {scene === "race" && <PocketRace key={race} {...now} />}
        {scene === "tape" && <PocketTape key={race} {...now} />}
        {scene === "board" && <PocketBoard key={race} {...now} />}
        {/* A sack goes by, and behind it everything changes. */}
        {cloth && <div key={cloth} className="fix-p-cloth" />}
      </div>
    </>
  );
}
