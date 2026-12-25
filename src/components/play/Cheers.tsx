"use client";

/** The reaction buttons under every "eyes up" screen. What you tap pops up on the TV, beside your character. */

import { useEffect, useRef, useState } from "react";
import { useCalm } from "@/client/storage";
import { CHEER_LIMIT, CHEERS } from "@/game/constants";
import type { ScreenProps } from "./parts";

const NAMES = ["Laugh", "Clap", "Gasp", "Roll your eyes", "Fire", "Love it"];

/** The server counts from when a reaction arrives, which can be a little closer together than when it was sent. */
const REST_MS = CHEER_LIMIT.perMs + 400;
const FLIGHT_MS = 750;

export function CheerBar({ room, view }: Pick<ScreenProps, "room" | "view">) {
  const calm = useCalm();
  const [flying, setFlying] = useState<{ no: number; e: number }[]>([]);
  const [spent, setSpent] = useState(false);
  const [used, setUsed] = useState(false);
  const sent = useRef<number[]>([]);
  const count = useRef(0);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);
  const later = (ms: number, then: () => void) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      then();
    }, ms);
    timers.current.add(timer);
  };

  function cheer(e: number, now: number) {
    sent.current = sent.current.filter((t) => now - t < REST_MS);
    // The server lets a few through and quietly drops the rest, so the buttons rest before that happens.
    if (sent.current.length >= CHEER_LIMIT.count) return;
    sent.current.push(now);
    if (sent.current.length >= CHEER_LIMIT.count) {
      setSpent(true);
      later(REST_MS - (now - sent.current[0]), () => setSpent(false));
    }
    const no = count.current++;
    setUsed(true);
    setFlying((all) => [...all, { no, e }]);
    later(FLIGHT_MS, () => setFlying((all) => all.filter((x) => x.no !== no)));
    // Nobody waits for this one, and nothing on this phone depends on it.
    if (room.online) void room.send({ type: "cheer", e });
  }

  return (
    <div className="phone-bottom cheers" role="group" aria-label="React on the TV" data-spent={spent || undefined}>
      {view.stage === "lobby" && !used && <p className="cheers-hint">Go on, tap one. It pops up on the TV.</p>}
      <div className="cheers-row">
        {CHEERS.map((emoji, e) => (
          <button key={emoji} type="button" data-testid={`cheer-${e}`} className="cheer" aria-label={NAMES[e]} aria-disabled={spent || undefined} onClick={(tap) => cheer(e, tap.timeStamp)}>
            <span className="cheer-face" aria-hidden>
              {emoji}
            </span>
            {flying.map(
              (x) =>
                x.e === e && (
                  <span key={x.no} className="cheer-fly" data-calm={calm || undefined} aria-hidden>
                    {emoji}
                  </span>
                ),
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
