"use client";

/** People and things to tap in the quick games, drawn the same way as on the TV. */

import type { ReactNode } from "react";
import type { PublicPlayer } from "@/game/types";
import { Character, type Costume, type Mood } from "@/components/cast/Character";
import type { Member } from "@/components/cast/members";
import { Avatar, cx } from "@/components/ui";
import { Spinner, Tick } from "./parts";
import "./quick.css";

/** Fills whatever the question leaves over, so that the buttons are as big as they can be and end up under the thumb. */
export function People({ count, children }: { count: number; children: ReactNode }) {
  return (
    <div className="people" data-size={count <= 4 ? "big" : count <= 6 ? "mid" : "row"} data-count={count} style={{ "--rows": Math.ceil(count / 2) } as React.CSSProperties}>
      {children}
    </div>
  );
}

/** Somebody to pick. Full length while there is room, and just a face in a big room. */
export function Person({
  player,
  testId,
  label,
  crowd,
  mood = "idle",
  dress,
  selected,
  busy,
  disabled,
  onClick,
}: {
  player: PublicPlayer;
  testId: string;
  label?: ReactNode;
  /** How many there are to pick from. */
  crowd: number;
  mood?: Mood;
  dress?: (m: Member) => Costume;
  /** For toggles: true or false. Leave undefined for tap-once choices. */
  selected?: boolean;
  busy?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      className={cx("btn person", selected && "is-on")}
      disabled={disabled && !busy}
      aria-busy={busy || undefined}
      aria-pressed={selected}
      onClick={busy ? undefined : onClick}
    >
      {crowd <= 6 ? <Character index={player.avatar} mood={selected ? "shock" : mood} costume={dress} still className="person-figure" /> : <Avatar index={player.avatar} className="text-[1.25rem]" />}
      <span className="person-name" data-long={player.name.split(" ").some((word) => word.length > 9) || undefined}>{label ?? player.name}</span>
      {(busy || selected) && <span className="person-mark">{busy ? <Spinner /> : <Tick />}</span>}
    </button>
  );
}
