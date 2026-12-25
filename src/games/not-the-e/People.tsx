"use client";

/** The players, behind the counter. Everybody is always there; most of the time they are ducking. */

import { useState } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TableView } from "@/hub/contract";
import { Character, memberOf, type Mood } from "@/hub/kit";
import { place, Puppet } from "@/party";
import { COUNTER, CROWD, type Spot } from "./stage";
import { PAPER } from "./world";

export interface Person {
  id: PlayerId;
  spot: Spot;
  up: boolean;
  /** Only looks over the edge of the counter. */
  peek?: boolean;
  mood: Mood;
  /** Looks and points the other way. */
  flip?: boolean;
  /** One hand holds something here, in scene units. */
  hand?: { x: number; y: number };
  crowned?: boolean;
  z?: number;
}

/** Somebody trying to look as if none of this was about them. */
function Sweat() {
  return (
    <g fill="#62d2ff" stroke={INK} strokeWidth="4">
      <path className="cast-tear" d="M40 58c7 10 9 20 0 21s-9 -11 0 -21z" />
      <path className="cast-tear" style={{ animationDelay: "1.1s" }} d="M164 46c7 10 9 20 0 21s-9 -11 0 -21z" />
    </g>
  );
}

function Holding({ person, avatar, still }: { person: Person; avatar: number; still: boolean }) {
  const { spot, hand, flip, mood } = person;
  const k = spot.size / 200;
  const x = 100 + ((hand!.x - spot.x) / k) * (flip ? -1 : 1);
  const y = FEET + (hand!.y - spot.y) / k;
  return (
    <Puppet index={avatar} mood={mood} flip={flip} still={still} l="hip" r={{ x, y }} className="not-the-e-puppet">
      <Sweat />
    </Puppet>
  );
}

/** Where a figure stands, in its own units. */
const FEET = 222;

/** How far down somebody has to go, in figure units, until the counter ends right below their eyes. Everybody wears theirs somewhere else. */
function crouch(avatar: number, { y, size }: Spot): number {
  const { face } = memberOf(avatar);
  const edge = FEET - (y - COUNTER) / (size / 200);
  return Math.max(0, edge - (face.y + 20 * face.s));
}
/** Comes up where they are needed, and goes down where they stood. */
function Figure({ table, person, still }: { table: TableView; person: Person; still: boolean }) {
  const { peek, spot, hand, mood, flip, crowned } = person;
  const up = person.up || !!peek;
  const { avatar } = table.who(person.id);
  /** Where they were last seen, and where they came up: they must not slide there under everybody's eyes. */
  const [seen, setSeen] = useState({ up, spot, from: spot });
  if (seen.up !== up || (up && (seen.spot.x !== spot.x || seen.spot.y !== spot.y || seen.spot.size !== spot.size))) setSeen({ up, spot: up ? spot : seen.spot, from: up && !seen.up ? spot : seen.from });
  const at = up ? spot : seen.spot;
  return (
    <div className="party-at not-the-e-person" data-jump={at.x === seen.from.x && at.size === seen.from.size ? "" : undefined} style={{ zIndex: person.z ?? Math.round(at.y), transform: place(at.x, at.y, `scale(${at.size / 200})`) }}>
      <div className="not-the-e-duck" data-down={up ? undefined : ""} data-next={hand ? "" : undefined} style={peek ? { transform: `translateY(${crouch(avatar, spot) / 16}rem)` } : undefined}>
        <div data-kind={hand ? "puppet" : "figure"}>{hand ? <Holding person={person} avatar={avatar} still={still} /> : <Character index={avatar} mood={mood} flip={flip} still={still} crowned={crowned} />}</div>
      </div>
    </div>
  );
}

export function People({ table, people }: { table: TableView; people: readonly Person[] }) {
  return (
    <div className="not-the-e-people">
      {people.map((p) => (
        <Figure key={p.id} table={table} person={p} still={table.calm || !(p.up || p.peek) || people.length >= CROWD} />
      ))}
    </div>
  );
}

/** A folded note standing on the counter: they are done. `turn` it over, and it is gone. */
export function Note({ spot, turn }: { spot: Spot; turn?: boolean }) {
  const w = spot.size * 0.36;
  return (
    <div className="party-at" style={{ zIndex: 14 + Math.round(spot.y / 100), transform: place(spot.x, Math.min(COUNTER + 8, spot.y - spot.size * 0.13)) }}>
      <svg viewBox="0 0 80 60" className={turn ? "not-the-e-note-turn" : "not-the-e-pop"} style={{ position: "absolute", left: `${-w / 32}rem`, bottom: 0, width: `${w / 16}rem`, overflow: "visible", transformOrigin: "50% 100%" }} aria-hidden>
        <path d="M6 58L12 8H68L74 58z" fill={PAPER} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
        <path d="M24 24q6 -7 12 0t12 0t10 0M22 40q6 -7 12 0t12 0" fill="none" stroke={INK} strokeOpacity="0.55" strokeWidth="5" strokeLinecap="round" />
      </svg>
    </div>
  );
}
