"use client";

/**
 * The wall between two readings: teams find each other in front of it, run off
 * and come back with covered frames, and then the lights go out while the last
 * photos develop. While people are out hunting it holds still, except for
 * whoever has just come in to hang something up.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PlayerId, TableView, TvProps } from "@/hub/contract";
import { cue, cx, ems, listNames } from "@/hub/kit";
import { easeInOut, easeOut, fx, place, Puppet, ramp, useBeats, useFrames, useT } from "@/party";
import { LINES } from "./lines";
import { Guest, Holder, Walker } from "./people";
import type { View } from "./rules";
import { admirer, FLOOR, huntersAt, outside, PLAQUE, plaqueHigh, stretches, tall, type Place, type Stretch } from "./stage";
import { Headline, linesOf } from "./words";
import { Cloth, Frame, Lamp } from "./world";

/** Somebody coming in with a frame. */
interface Errand {
  key: string;
  team: number;
  slot: number;
  who: PlayerId;
}

/** Seconds: in, up it goes, a look at it from further away, straighten it, off again. */
const IN = 0.9;
const UP = 1.3;
const BACK = 1.75;
const STRAIGHT = 2.25;
const OFF = 2.6;
const DONE = 3.4;

export function Hunt({ view, table }: TvProps<View>) {
  const { phase, teams } = view;
  const calm = table.calm;
  const dark = phase === "develop";
  const letters = teams.map((t) => t.filled.length).join("");
  const wall = useMemo(() => stretches([...letters].map(Number)), [letters]);
  const most = Math.max(...teams.map((t) => t.who.length));

  /* ---- whoever comes in to hang something ---- */
  const [errands, setErrands] = useState<readonly Errand[]>([]);
  const filled = teams.map((t) => t.filled.map((f) => (f ? "1" : "0")).join("")).join(" ");
  const seen = useRef(filled);
  const roster = useRef(teams);
  useEffect(() => {
    roster.current = teams;
  });
  useEffect(() => {
    const before = seen.current.split(" ");
    seen.current = filled;
    const fresh = filled.split(" ").flatMap((row, team) =>
      [...row].flatMap((f, slot) => {
        if (f !== "1" || before[team]?.[slot] === "1") return [];
        return [{ key: `${team}:${slot}`, team, slot, from: slot < row.length / 2 ? 0 : 1 }];
      }),
    );
    if (!fresh.length) return;
    setErrands((was) => {
      const all = [...was];
      for (const { from, ...errand } of fresh) {
        const { who } = roster.current[errand.team];
        const load = (id: PlayerId) => all.filter((e) => e.who === id).length;
        // The first of them works from the left, the second from the right, so most likely this is whose it is. Unless they still have their hands full.
        const [a, b] = from && who.length > 1 ? [who[1], who[0]] : [who[0], who[1] ?? who[0]];
        all.push({ ...errand, who: load(a) > load(b) ? b : a });
      }
      return all;
    });
  }, [filled]);
  const finish = useCallback((key: string) => setErrands((was) => was.filter((e) => e.key !== key)), []);
  const busy = (team: number, slot?: number) => errands.some((e) => e.team === team && (slot === undefined || e.slot === slot));
  const back = (team: number) => teams[team].filled.every(Boolean) && !busy(team);

  /* ---- the clock ---- */
  const total = table.clock ? table.clock.total / 1000 : 0;
  const hunting = phase === "hunt";
  const last = hunting && !view.settling && total > 20;
  const beat = useBeats(table, last ? [10, ...Array.from({ length: 10 }, (_, i) => total - 10 + i)] : [], (i) => i > 0 && i < 6 && cue("tick"), `${view.round}:${phase}:${view.settling}`);
  const ending = last ? Math.max(0, beat - 1) : 0;
  useEffect(() => {
    if (dark) cue("timeup");
  }, [dark]);
  useBeats(table, dark ? [1.1, 2.3, 3.5] : [], () => fx.pop(0, 0.12), phase);

  const line =
    phase === "pairs"
      ? view.bare
        ? LINES.bare
        : view.kind === "bodies"
          ? LINES.bodies
          : LINES.pairs
      : dark
        ? LINES.developing
        : view.settling
          ? LINES.settled
          : ending
            ? LINES.lastTen
            : beat && view.kind !== "bodies"
              ? LINES.noWriting
              : view.kind === "bodies"
                ? LINES.bodies
                : LINES.things;

  /** Teams that are done come back and look innocent. Somebody who isn't on a team has always loved that thermostat. */
  const idle = table.seats.find((s) => !s.gone && !teams.some((t) => t.who.includes(s.id)))?.id ?? (hunting ? teams.find((t, i) => back(i) && t.who.length > 1)?.who[1] : undefined);
  let lamps = 0;

  return (
    <div className="party-scene">
      <Headline key={line} calm={calm} tone={ending && hunting && !view.settling ? "gold" : undefined} extra={phase === "pairs" ? <span className="c-is-for-sofa-round">{`Round ${view.round} of ${view.rounds}`}</span> : null}>
        {line}
      </Headline>
      {view.times > 1 && !dark && (
        <span className={cx("c-is-for-sofa-triple", calm ? "animate-fade" : "animate-stamp")} aria-label="Triple points">
          x{view.times}
        </span>
      )}

      {teams.map((team, i) => (
        <section key={i} data-testid={`team-${i}`}>
          <Plaque names={listNames(team.who.map((id) => whole(table.who(id).name)))} limit={team.limit} stretch={wall[i]} teams={teams.length} dark={dark} />
          {wall[i].spots.map((spot, slot) => {
            const lamp = lamps++;
            const here = team.filled[slot] && (dark || !busy(i, slot));
            return (
              <div key={slot} className="c-is-for-sofa-slot" style={{ transform: place(spot.x, spot.y), zIndex: 4 }} data-testid={`frame-${i}-${slot}`}>
                {teams.length < 4 && !dark && <Lamp w={wall[i].frame} spread={teams.length < 3 ? 8 : 4} off={ending > lamp} />}
                <span className="c-is-for-sofa-spot" data-dark={dark ? "" : undefined} style={{ fontSize: `${wall[i].frame / 16}rem`, marginLeft: "-0.5em" }}>
                  {!here && <span className="c-is-for-sofa-nail" />}
                </span>
                {here && (
                  <span className={cx("c-is-for-sofa-kept", calm && "animate-fade")} data-dark={dark ? "" : undefined} style={{ fontSize: `${wall[i].frame / 16}rem`, marginLeft: "-0.5em" }}>
                    <Covered />
                    {dark && i === 0 && slot === team.filled.indexOf(true) && <span className={cx("c-is-for-sofa-drip", calm && "hidden")} />}
                  </span>
                )}
              </div>
            );
          })}
        </section>
      ))}

      {/* One thing at a time: whoever has two frames walks twice. */}
      {!dark &&
        errands
          .filter((e, i) => errands.findIndex((x) => x.who === e.who) === i)
          .map((e) => <Hanger key={e.key} table={table} errand={e} stretch={wall[e.team]} hurry={errands.length > teams.length} onDone={finish} />)}

      {dark ? (
        <Eyes teams={teams.map((t) => t.who)} wall={wall} most={most} table={table} />
      ) : (
        teams.map((team, i) => {
          const spots = huntersAt(wall[i], team.who.length, most);
          const found = team.who.map((id) => view.found.includes(id));
          const holding = phase === "pairs" && view.kind !== "bodies";
          return (
            <div key={i}>
              {holding && (
                <Walker table={table} z={32} to={between(spots)} from={outside(between(spots))}>
                  <span className="c-is-for-sofa-held" style={{ fontSize: "0.5em" }}>
                    <Frame photo={null} code={table.code} className="c-is-for-sofa-hollow" />
                  </span>
                </Walker>
              )}
              {team.who.map((id, k) => {
                const { avatar, gone } = table.who(id);
                if (gone) return null;
                const home = id === idle ? admirer(teams.length > 2 ? 98 : spots[k].size) : spots[k];
                const stay = phase === "pairs" || back(i);
                return (
                  <Walker key={id} table={table} z={30 + k} to={stay ? home : outside(home)} from={phase === "pairs" ? outside(home) : undefined}>
                    {phase !== "pairs" ? (
                      <Guest index={avatar} mood={id === idle ? "think" : k ? "deadpan" : "sly"} still={calm} />
                    ) : view.kind === "bodies" ? (
                      <Poser index={avatar} k={k} found={found[k]} table={table} alone={team.who.length === 1} />
                    ) : k === 2 ? (
                      <Guest index={avatar} mood={found[k] ? "happy" : "idle"} flip still={calm} />
                    ) : (
                      <Holder index={avatar} side={team.who.length === 1 ? "alone" : k ? "r" : "l"} mood={found[k] ? "happy" : team.who.length === 1 ? "deadpan" : "idle"} still={calm} />
                    )}
                  </Walker>
                );
              })}
            </div>
          );
        })
      )}
      {idle && !teams.some((t) => t.who.includes(idle)) && !dark && (
        <Walker table={table} to={admirer(120)}>
          <Guest index={table.who(idle).avatar} mood="think" still={calm} />
        </Walker>
      )}
    </div>
  );
}

const between = (spots: readonly Place[]): Place => ({ x: spots.length === 1 ? spots[0].x : (spots[0].x + spots[1].x) / 2, y: FLOOR + 2, size: spots[0].size });

function Covered() {
  return (
    <Frame photo={{ by: null }} code="">
      <Cloth />
    </Frame>
  );
}

/** "Grandma Jo" stays on one line. */
const whole = (name: string) => name.replace(/ /g, "\u00a0");

/** Names and the catch, in the largest type that fits the team's stretch of wall. */
function Plaque({ names, limit, stretch, teams, dark }: { names: string; limit: string; stretch: Stretch; teams: number; dark: boolean }) {
  // Border and padding, and a little for what an estimate gets wrong.
  const inner = (stretch.w / 16 - 1.8) * 0.96;
  const high = plaqueHigh(teams) / 16;
  const room = high - 1.1;
  // The names stay small, the catch gets whatever room is left.
  const small = Math.max(1.4, Math.min(1.6, (inner * 0.97) / ems(names)));
  const left = room - linesOf(names, small, inner) * small * 1.1;
  let large = teams <= 2 ? 2.15 : 1.8;
  while (large > 1.4 && linesOf(limit, large * 1.04, inner) * large * 1.08 > left) large -= 0.05;
  return (
    <div className="c-is-for-sofa-plaque" data-dark={dark ? "" : undefined} style={{ transform: place(stretch.x - stretch.w / 2, PLAQUE.top), width: `${stretch.w / 16}rem`, height: `${high}rem` }}>
      <b style={{ fontSize: `${small}rem` }}>{names}</b>
      <span style={{ fontSize: `${large}rem` }}>{limit}</span>
    </div>
  );
}

/** Before the round of the bodies: a stretch, a doubt, and the arms come down again. */
function Poser({ index, k, found, table, alone }: { index: number; k: number; found: boolean; table: TableView; alone: boolean }) {
  const t = useT(table, 2, !table.calm);
  const part = table.calm ? 0 : Math.floor(t / 1.5 + k * 1.5) % 4;
  const arms = (["out", "up", "hang", "hang"] as const)[part];
  if (k % 2 && !alone) return <Guest index={index} mood={part < 2 ? "think" : found ? "happy" : "idle"} flip still={table.calm} />;
  return <Puppet index={index} l={arms} r={part === 1 ? "out" : arms} mood={part < 2 ? "deadpan" : part === 2 ? "think" : found ? "happy" : "idle"} still={table.calm} shadow className="c-is-for-sofa-puppet" />;
}

/** One errand: trots in with a covered frame, hangs it, finds it crooked, straightens it, is gone. */
function Hanger({ table, errand, stretch, hurry, onDone }: { table: TableView; errand: Errand; stretch: Stretch; hurry: boolean; onDone: (key: string) => void }) {
  const { calm } = table;
  const spot = stretch.spots[errand.slot];
  const size = stretch.w < 300 ? 104 : 150;
  const fromLeft = spot.x < 560;
  const edge = fromLeft ? -160 : 1376;
  const began = useRef(0);
  const person = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [part, setPart] = useState(0);
  const over = useRef(false);
  const [pace] = useState(hurry ? 1.7 : 1);

  useFrames(table, () => {
    began.current ||= performance.now() / 1000;
    const t = (performance.now() / 1000 - began.current) * pace;
    if (t >= (calm ? 0.1 : DONE)) {
      if (!over.current) {
        over.current = true;
        if (calm) fx.knock(0, 0.4);
        onDone(errand.key);
      }
      return;
    }
    if (calm) return;
    const next = t < IN ? 0 : t < UP ? 1 : t < BACK ? 2 : t < OFF ? (t < STRAIGHT + 0.2 ? 3 : 2) : 4;
    if (next !== part) {
      setPart(next);
      if (next === 2 && part === 1) fx.knock(0, 0.45);
      if (next === 3) fx.creak(0.05, 0.2, 0.07);
    }
    const k = t < IN ? easeOut(ramp(t, 0, IN)) : 1 - easeInOut(ramp(t, OFF, DONE));
    const aside = (fromLeft ? -1 : 1) * 34 * easeInOut(ramp(t, UP + 0.05, BACK)) * (1 - ramp(t, BACK, STRAIGHT));
    const x = edge + (spot.x - edge) * k + aside;
    // Hands reach about 1.1 em up; a hop does the rest.
    const reach = Math.max(0, FLOOR - size * 1.02 - (spot.y + tall(stretch.frame)));
    const hop = Math.sin(ramp(t, IN, UP + 0.2) * Math.PI) * (reach + 14);
    const again = Math.sin(ramp(t, BACK, STRAIGHT + 0.1) * Math.PI) * reach;
    const trot = t < IN || t > OFF ? Math.sin(t * 17) : 0;
    if (person.current) person.current.style.transform = place(x, FLOOR - hop - again - Math.abs(trot) * 9, `rotate(${trot * 5}deg)`);
    const lift = easeOut(ramp(t, IN, UP - 0.08));
    const carried = { x, y: FLOOR - Math.abs(trot) * 9 - size * 0.42 - tall(stretch.frame) / 2 };
    const tilt = t < UP ? 0 : 8 * (1 - easeInOut(ramp(t, BACK + 0.15, STRAIGHT)));
    if (frame.current) frame.current.style.transform = place(carried.x + (spot.x - carried.x) * lift, carried.y + (spot.y - carried.y) * lift, `rotate(${tilt}deg)`);
  });

  if (calm) return null;
  const { avatar } = table.who(errand.who);
  const up = part === 1;
  return (
    <>
      <div ref={person} className="party-at" style={{ zIndex: 40 }}>
        <div className="c-is-for-sofa-walker" style={{ fontSize: `${size / 16}rem` }}>
          <Puppet
            index={avatar}
            mood={part === 0 || part === 1 ? "idle" : part === 4 ? "happy" : "think"}
            l={part === 0 ? { x: 46, y: 148, bend: -20 } : up ? "up" : "hip"}
            r={part === 0 ? { x: 154, y: 148, bend: 20 } : up || part === 3 ? "up" : "hang"}
            shadow
            className="c-is-for-sofa-puppet"
          />
        </div>
      </div>
      <div ref={frame} className="party-at" style={{ zIndex: part === 0 ? 41 : 6 }}>
        <div className="absolute" style={{ fontSize: `${stretch.frame / 16}rem`, left: "-0.5em", width: "1em" }}>
          <Covered />
        </div>
      </div>
    </>
  );
}

/** Lights off. Everybody is still there. */
function Eyes({ teams, wall, most, table }: { teams: readonly PlayerId[][]; wall: readonly Stretch[]; most: number; table: TableView }) {
  return (
    <>
      {teams.flatMap((who, i) =>
        huntersAt(wall[i], who.length, most).map((p, k) =>
          table.who(who[k]).gone ? null : (
            <div key={who[k]} className="party-at" style={{ transform: place(p.x + (k % 2 ? -12 : 12), p.y - p.size * 0.74), zIndex: 30 }}>
              <span className={cx("c-is-for-sofa-eyes", table.calm && "c-is-for-sofa-still")} style={{ fontSize: `${p.size / 16}rem`, animationDelay: `${-((i * 1.7 + k * 0.9) % 3)}s` }}>
                <i />
                <i />
              </span>
            </div>
          ),
        ),
      )}
    </>
  );
}
