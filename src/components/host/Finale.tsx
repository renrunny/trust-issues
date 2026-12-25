"use client";

/**
 * The finale: what the night will be remembered for (Night.tsx), the awards,
 * the prophecy, and then the envelope, opened place by place until one card is
 * left in it. After that, the closing screen.
 */

import Link from "next/link";
import { createContext, useContext, useState, type ReactNode } from "react";
import type { Beat, ClientView, PlayerId, ProphecyVerdict, PublicPlayer, StandingRow } from "@/game/types";
import { RooLockup } from "@/components/brand/DataRoo";
import { Character, memberOf, type Mood } from "@/components/cast/Character";
import { Avatar, cx, fmt } from "@/components/ui";
import { after, ordinal, sizeFor, Stamp, useCountUp, useLater, useTv, vars } from "./bits";
import { BurstArt, CrownArt, CushionArt, Envelope, ScoreCard, TrophyArt } from "./FinaleArt";
import { placeAt } from "../timing";
import { type HostActions } from "./hooks";
import { BEAT_TIMING } from "../timing";
import { BondsBeat, fan, listOf, QuoteBeat, SealedStrip } from "./Night";
import "./finale.css";

type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;

/* ------------------------------------------------------------------ */
/* Before and after the last round                                     */
/* ------------------------------------------------------------------ */

const opens = (b: Beat): b is BeatOf<"places" | "podium" | "winner"> => b.t === "places" || b.t === "podium" || b.t === "winner";

/** Where everybody stood when the envelope was sealed. Nothing, if some of it has been opened already. */
function placesBefore(view: ClientView): Map<PlayerId, number> {
  const cast = view.players.filter((p) => p.role === "player");
  if (!view.sealed || view.beats.some(opens) || cast.every((p) => p.score === cast[0].score)) return new Map();
  return new Map(cast.map((p) => [p.id, 1 + cast.filter((o) => o.score > p.score).length]));
}

const Before = createContext<ReadonlyMap<PlayerId, number>>(new Map());

/** "from 1st": what the last round did to somebody. Silent for those who stayed where they were. */
function Moved({ row, className, brief }: { row: StandingRow; className?: string; brief?: boolean }) {
  const was = useContext(Before).get(row.id);
  if (!was || was === row.place) return null;
  const up = was > row.place;
  return (
    <span className={cx("fin-moved", className)} data-up={up} data-brief={brief || undefined}>
      <span aria-hidden>{up ? "\u25b2" : "\u25bc"} </span>
      {brief ? "was" : up ? "up from" : "down from"} {ordinal(was)}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Awards                                                              */
/* ------------------------------------------------------------------ */

const NTH = ["First", "Second", "Third"];

/** The trophy is on stage from the start. Whose it is takes a drum roll. */
function AwardBeat({ beat, index }: { beat: BeatOf<"award">; index: number }) {
  const { who } = useTv();
  const at = BEAT_TIMING.drumRoll;
  const n = beat.winners.length;
  const names = listOf(beat.winners.map((id) => who(id).name));
  return (
    <div className="grid flex-1 grid-cols-[36rem_minmax(0,1fr)] items-end gap-6">
      <div className="flex items-end justify-center">
        <div className="fin-land relative z-10 flex shrink-0 flex-col items-center" style={{ marginRight: n > 1 ? "-2.5rem" : "-1.5rem" }}>
          <TrophyArt emoji={beat.emoji} style={{ fontSize: n > 1 ? "11rem" : "14rem" }} />
          <span className="fin-plinth" style={{ width: n > 1 ? "11rem" : "14rem", height: "6rem" }} />
        </div>
        {beat.winners.slice(0, 3).map((id, i) => (
          <span key={id} className="fin-enter" style={{ marginLeft: i ? "-3.5rem" : undefined, ...after(at + i * 0.15) }}>
            <Character index={who(id).avatar} mood="win" label={who(id).name} style={{ fontSize: n > 2 ? "9rem" : n > 1 ? "12.4rem" : "18rem" }} />
          </span>
        ))}
      </div>
      <div className="flex min-w-0 flex-col gap-4 self-center">
        <div>
          <p className="tv-eyebrow animate-fade" style={{ fontSize: "1.9rem" }}>
            {NTH[index] ?? "Next"} award
          </p>
          <h1 className="font-display animate-drop text-gold font-extrabold text-balance" style={{ fontSize: sizeFor(beat.title.length, [[13, 5.6]], 4.7) }}>
            {beat.title}
          </h1>
        </div>
        <p
          className="font-display fin-slap font-extrabold text-balance [overflow-wrap:anywhere]"
          style={{
            lineHeight: 1.04,
            transformOrigin: "left center",
            fontSize: sizeFor(
              names.length,
              [
                [8, 6.4],
                [12, 5],
              ],
              3.9,
            ),
            ...after(at),
          }}
        >
          {names}
        </p>
        <p className="animate-rise text-[2.1rem] leading-snug font-bold text-balance" style={after(at + 0.7)}>
          {beat.blurb}
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The Prophecy, revisited                                             */
/* ------------------------------------------------------------------ */

/** Whoever voted for them stands there pointing at them. The answer is in the envelope. */
function ProphecyBeat({ beat }: { beat: BeatOf<"prophecyVotes"> }) {
  const { who } = useTv();
  const voters = Object.keys(beat.votes);
  const two = beat.doomed.length > 1;
  const doomed = listOf(beat.doomed.map((id) => who(id).name));
  const accusers = voters.filter((v) => beat.doomed.includes(beat.votes[v]) && beat.votes[v] !== v);
  const others = voters.filter((v) => !accusers.includes(v));
  const n = accusers.length;
  // As many of them in one row as there is room for. More than that, and there are two.
  const stacked = n > (two ? 3 : 5);
  const size = stacked ? 5.4 : two && n > 1 ? 7 : ([14, 12.5, 9.6, 7.8, 6.6][n - 1] ?? 0);
  const row = stacked ? Math.ceil(n / 2) : Math.max(n, 1);
  const each = size * 1.2;
  return (
    <div className="flex flex-1 flex-col gap-2">
      <div className="flex items-start justify-between gap-6">
        <div>
          <h1 className="font-display animate-drop text-gold text-[4.4rem] font-extrabold">The Prophecy</h1>
          <p
            className="animate-rise leading-snug font-bold whitespace-nowrap"
            style={{
              fontSize: sizeFor(
                doomed.length,
                [
                  [16, 2.1],
                  [22, 1.85],
                ],
                1.6,
              ),
              ...after(0.3),
            }}
          >
            This room said <span className="text-coral font-extrabold">{doomed}</span> would come last.
          </p>
        </div>
        <p className="font-display animate-rise shrink-0 pt-2 text-right text-[2.5rem] leading-[1.08] font-extrabold" style={after(2.6)}>
          Were you right?
          <br />
          <span className="text-gold">Ask the envelope.</span>
        </p>
      </div>
      <div className="mt-auto flex items-end justify-center gap-6">
        <ul className="flex shrink-0 flex-wrap items-start justify-end gap-y-1" style={{ width: `${row * each + 0.1}rem` }} aria-label="Who said so">
          {accusers.map((id, i) => (
            <li key={id} className="fin-enter flex flex-col items-center text-center" style={{ width: `${each}rem`, ...after(0.9 + i * 0.12), ...vars({ "--from": "-10rem", "--lean": "-7deg" }) }}>
              <Character index={who(id).avatar} mood="point" style={{ fontSize: `${size}rem` }} />
              <span className="-mb-[0.12em] line-clamp-2 pb-[0.12em] leading-[1.05] font-bold [overflow-wrap:anywhere]" style={{ fontSize: `${nameSize(who(id).name, n > 3 ? 1.4 : 1.7, each - 0.3)}rem` }}>
                {who(id).name}
              </span>
              {two && (
                // A face, because a second name would not fit.
                <span className="text-mute mt-1 flex items-center gap-[0.35em] text-[1.25rem] leading-none font-bold">
                  said <Avatar index={who(beat.votes[id]).avatar} className="text-[0.9rem]" />
                  <span className="sr-only">{who(beat.votes[id]).name}</span>
                </span>
              )}
            </li>
          ))}
        </ul>
        <div className="relative flex shrink-0 items-end">
          {beat.doomed.map((id, i) => (
            <span key={id} className="fin-land relative flex flex-col items-center" style={{ marginLeft: i ? "-1rem" : undefined, ...after(0.6 + i * 0.15) }}>
              <Character index={who(id).avatar} mood="shock" style={{ fontSize: two ? "11.5rem" : n < 4 ? "16.5rem" : "14.5rem" }} />
              <Stamp tone="coral" at={1.7 + i * 0.25} size={two ? 1.9 : 2.9} tilt="-8deg" className="absolute top-[54%] left-1/2 -translate-x-1/2">
                Doomed
              </Stamp>
            </span>
          ))}
        </div>
        {others.length > 0 && (
          <ul
            className="animate-rise flex min-w-[12rem] flex-col self-center font-bold"
            style={{ fontSize: others.length > 5 ? "1.35rem" : "1.55rem", gap: others.length > 5 ? "0.35rem" : "0.7rem", ...after(1.4) }}
            aria-label="Everyone else"
          >
            {others.map((id) => (
              <li key={id} className="flex min-w-0 items-center gap-[0.5em]">
                <Avatar index={who(id).avatar} className={others.length > 5 ? "text-[1.05em]" : "text-[1.35em]"} />
                <span className="min-w-0 truncate leading-[1.12]">
                  <span className="font-extrabold">{who(id).name}</span> {others.length <= 5 && <br />}
                  <span className="text-mute">said</span> {beat.votes[id] === id ? "\u201cme\u201d" : who(beat.votes[id]).name}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Out of the envelope                                                 */
/* ------------------------------------------------------------------ */

/** Nerves, until their card comes out. */
const NERVES: Mood[] = ["think", "shock", "deadpan", "sly"];

/** The envelope on its side of the stage, with everybody who is still in it looking out. */
function StillInside({ outs, opening, size, last }: { outs: ReadonlyMap<PlayerId, number>; opening?: boolean; size: number; last?: boolean }) {
  const { view } = useTv();
  const gone = new Set(view.beats.slice(0, -1).flatMap((b) => (opens(b) ? b.rows.map((r) => r.id) : [])));
  const inside = view.players.filter((p) => p.role === "player" && !gone.has(p.id));
  const n = inside.length;
  const card = n <= 2 ? 0.36 : n <= 3 ? 0.3 : n <= 4 ? 0.25 : n <= 6 ? 0.21 : 0.17;
  return (
    <Envelope state={opening ? "opening" : "open"} style={{ fontSize: `${size}rem` }}>
      {inside.map((p, i) => {
        const at = outs.get(p.id);
        const left = last && at === undefined;
        return (
          <span
            key={p.id}
            className="env-slot"
            data-out={at === undefined ? undefined : ""}
            data-last={left || undefined}
            style={{ fontSize: `${card}em`, ...vars({ ...fan(i, n), ...(at === undefined ? {} : { "--at": `${at}s` }) }) }}
          >
            <ScoreCard avatar={p.avatar} mood={left ? "win" : NERVES[i % NERVES.length]} />
          </span>
        );
      })}
    </Envelope>
  );
}

/** A size at which a name fits on two lines without breaking a word, on something this many rem wide. (Fourteen capital Ms still break.) */
function nameSize(name: string, most: number, wide: number): number {
  const words = name.split(" ");
  const splits = words.map((_, i) => Math.max(words.slice(0, i).join(" ").length, words.slice(i).join(" ").length));
  return Math.max(0.84, Math.min(most, wide / (Math.min(...splits) * 0.6)));
}

/** For a name on somebody's step: on one line if that doesn't make it small, on two otherwise. */
function stepName(name: string, most: number, wide: number): { size: number; lines: 1 | 2 } {
  const inOne = Math.min(most, wide / (name.length * 0.64));
  if (inOne >= Math.max(1.4, most * 0.72)) return { size: inOne, lines: 1 };
  return { size: nameSize(name, most, wide), lines: name.includes(" ") ? 2 : 1 };
}

/** What is painted on the front of somebody's step. */
function StepFront({ row, at, big, wide, brief }: { row: StandingRow; at: number; big: number; wide: number; brief?: boolean }) {
  const { who } = useTv();
  const p = who(row.id);
  return (
    <span className="animate-fade flex w-full min-w-0 flex-col items-center px-[0.2rem] text-center leading-none" style={after(at)}>
      <span className="-mb-[0.12em] line-clamp-2 max-w-full pb-[0.12em] leading-[1.05] font-extrabold [overflow-wrap:anywhere]" style={{ fontSize: `${stepName(p.name, big, wide).size}rem` }}>
        {p.name}
      </span>
      <span className="font-display text-gold tabular mt-[0.25em] font-extrabold" style={{ fontSize: `${big * 1.05}rem` }}>
        {fmt(row.score)}
      </span>
      <Moved row={row} brief={brief} className="mt-[0.4rem]" />
    </span>
  );
}

/** The two halves of the stage from here on: what is said above the envelope, and the steps beside it. */
function BesideEnvelope({ title, envelope, left = 24, children }: { title: ReactNode; envelope: ReactNode; left?: number; children: ReactNode }) {
  return (
    <div className="grid flex-1 items-stretch gap-5" style={{ gridTemplateColumns: `${left}rem minmax(0, 1fr)` }}>
      <div className="flex flex-col justify-between">
        <div>{title}</div>
        <div className="flex justify-center">{envelope}</div>
      </div>
      {children}
    </div>
  );
}

function PlacesBeat({ beat }: { beat: BeatOf<"places"> }) {
  const { view, who } = useTv();
  const before = useContext(Before);
  const n = beat.rows.length;
  const at = (i: number) => placeAt(i, n);
  const outs = new Map(beat.rows.map((r, i) => [r.id, at(i) - 0.2]));
  const lastPlace = Math.max(...beat.rows.map((r) => r.place));
  const seats = view.players.filter((p) => p.role === "player").length;
  const size = [12.6, 12, 11, 9.8, 8.4, 7.2, 6.1][n - 1] ?? 5.4;
  const wide = Math.min([25, 21, 17, 13.5][n - 1] ?? 99, (n > 5 ? 55.5 : n > 3 ? 53.5 : 48) / n);
  const big = n === 1 ? 2.5 : n <= 3 ? 2.1 : n <= 5 ? 1.6 : 1.4;
  // The lowest step has room for whatever is written on any of them, or last place could end up standing higher than the one before.
  const lines = Math.max(...beat.rows.map((r) => stepName(who(r.id).name, big, wide - 1.4).lines));
  const moved = beat.rows.some((r) => (before.get(r.id) ?? r.place) !== r.place);
  const low = 3.2 + big * (2.6 + lines * 1.05) + (moved ? 2.2 : 0);
  return (
    <BesideEnvelope
      left={n > 5 ? 17 : n > 3 ? 19 : 24}
      title={
        <>
          <h1 className="font-display animate-drop leading-none font-extrabold" style={{ fontSize: n > 3 ? "3.4rem" : "4.2rem" }}>
            Off the podium
          </h1>
          <p className="animate-fade mt-2 text-[1.7rem] leading-tight font-bold" style={after(0.3)}>
            Brave. Not enough.
          </p>
        </>
      }
      envelope={<StillInside outs={outs} opening size={n > 5 ? 16 : n > 3 ? 17.5 : 19} />}
    >
      <ol className="flex min-w-0 items-end justify-center gap-[0.5rem]">
        {beat.rows.map((row, i) => (
          // Read out from the bottom up: last place lands first.
          <li key={row.id} className="flex min-w-0 flex-1 flex-col items-center" style={{ maxWidth: `${wide}rem` }}>
            <span className="fin-land relative" style={after(at(i))}>
              <Character index={who(row.id).avatar} mood={row.place === lastPlace ? "sad" : i % 2 ? "deadpan" : "idle"} label={`${ordinal(row.place)}: ${who(row.id).name}`} style={{ fontSize: `${size}rem` }} />
              {who(row.id).doomed && row.place === lastPlace && seats > 1 && <Foretold at={at(i) + 0.9} size={n > 4 ? 1.4 : n > 2 ? 1.8 : 2.2} brief={n > 4} />}
            </span>
            <span className="fin-step" data-tone={row.place === lastPlace ? "low" : undefined} style={{ minHeight: `${low + (lastPlace - row.place) * (n > 3 ? 1.5 : 2)}rem`, ...after(at(i) - 0.35) }}>
              <span className="font-display leading-none font-extrabold opacity-70" style={{ fontSize: `${big * 1.25}rem` }}>
                {ordinal(row.place)}
              </span>
              <StepFront row={row} at={at(i) + 0.2} big={big} wide={wide - 1.4} brief={n > 3} />
            </span>
          </li>
        ))}
      </ol>
    </BesideEnvelope>
  );
}

/** The room said they would come last. The room was right. */
function Foretold({ at, size, brief }: { at: number; size: number; brief?: boolean }) {
  return (
    <Stamp tone="coral" at={at} size={size} tilt="-7deg" className={cx("absolute top-[60%] z-10 -translate-x-1/2 whitespace-nowrap", brief ? "left-[36%]" : "left-1/2")}>
      {brief ? "Foretold" : "As foretold"}
    </Stamp>
  );
}

/* ------------------------------------------------------------------ */
/* Podium                                                              */
/* ------------------------------------------------------------------ */

const RISE = { 1: 17.2, 2: 14.8, 3: 12.6 } as const;

function PodiumBeat({ beat, all }: { beat: BeatOf<"podium">; all: Beat[] }) {
  const { view, who } = useTv();
  const at = BEAT_TIMING.drumRoll;
  const second = beat.place === 2;
  const sinks = useLater(at + 1.3) && second;
  const shown = new Map<number, StandingRow[]>();
  for (const b of all) if (b.t === "podium") shown.set(b.place, b.rows);
  const outs = new Map(beat.rows.map((r) => [r.id, at - 0.25]));
  const opened = new Set(all.flatMap((b) => (opens(b) ? b.rows.map((r) => r.id) : [])));
  const left = view.players.filter((p) => p.role === "player" && !opened.has(p.id)).length;
  // Nobody has come out before: the seal is still on, and whoever comes out now is last. (Not always 3rd. Two can share 2nd.)
  const lastOfAll = !all.slice(0, -1).some(opens);
  return (
    <BesideEnvelope
      title={
        <h1 key={`${sinks}`} className={cx("font-display animate-drop text-[4.2rem] leading-none font-extrabold", sinks && "text-gold")}>
          {sinks ? left === 1 ? <>Which means&hellip;</> : <>Which leaves&hellip;</> : second ? <>In second place&hellip;</> : <>In third place&hellip;</>}
        </h1>
      }
      envelope={<StillInside key={`${sinks}`} outs={sinks ? new Map(beat.rows.map((r) => [r.id, -1])) : outs} opening={lastOfAll && !sinks} size={22.5} last={sinks} />}
    >
      <ol className="grid min-w-0 grid-cols-3 items-end gap-[0.6rem]">
        {([2, 1, 3] as const).map((place) => {
          const rows = shown.get(place);
          const now = place === beat.place;
          const n = rows?.length ?? 0;
          const size = n > 2 ? 5.4 : n > 1 ? 7.8 : 12.2;
          return (
            <li key={place} className="flex min-w-0 flex-col items-center">
              {rows ? (
                <span className="flex flex-wrap-reverse items-end justify-center">
                  {rows.map((row, i) => (
                    <span key={row.id} className={cx("relative", now && "fin-land", who(row.id).doomed && "z-10")} style={now ? after(at + i * 0.12) : undefined}>
                      <Character
                        index={who(row.id).avatar}
                        mood={place === 2 ? "deadpan" : "happy"}
                        label={`${ordinal(place)}: ${who(row.id).name}`}
                        style={{ fontSize: `${size}rem`, marginInline: n > 1 ? `${size * (n > 2 ? -0.14 : -0.1)}rem` : undefined }}
                      />
                      {now && lastOfAll && who(row.id).doomed && <Foretold at={at + 0.9} size={n > 1 ? 1.5 : 1.9} brief={n > 1} />}
                    </span>
                  ))}
                </span>
              ) : place === 1 ? (
                <CushionArt style={{ fontSize: "10.5rem", marginBottom: "-0.9rem" }} />
              ) : place === 3 ? null : (
                <span className="text-mute font-display pb-2 text-[4.6rem] leading-none font-extrabold" aria-label="Not opened yet">
                  ?
                </span>
              )}
              <span className="fin-step fin-still" data-tone={place === 1 ? "gold" : undefined} style={{ minHeight: `${RISE[place]}rem` }}>
                <span className={cx("font-display leading-none font-extrabold", place === 1 ? "text-[4.8rem]" : "text-[2.5rem]", rows && "opacity-70")}>{ordinal(place)}</span>
                {!rows && place === 3 && <span className="text-[2rem] leading-tight font-extrabold">Nobody</span>}
                {rows &&
                  (n === 1 ? (
                    <StepFront row={rows[0]} at={now ? at + 0.2 : 0} big={2.3} wide={15.5} />
                  ) : (
                    <span className="animate-fade px-2 text-center text-[1.5rem] leading-tight font-extrabold" style={after(now ? at + 0.2 : 0)}>
                      {listOf(rows.map((r) => who(r.id).name))}
                      <span className="font-display text-gold tabular block text-[1.9rem]">{fmt(rows[0].score)}</span>
                    </span>
                  ))}
              </span>
            </li>
          );
        })}
      </ol>
    </BesideEnvelope>
  );
}

/* ------------------------------------------------------------------ */
/* Winner                                                              */
/* ------------------------------------------------------------------ */

const CONFETTI_COLOURS = ["var(--color-gold)", "var(--color-coral)", "var(--color-mint)", "var(--color-sky)", "var(--color-violet)"];

/** Confetti over the whole screen, thinner in the middle, where the winner is. Left out entirely when motion is reduced. */
export function Confetti() {
  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden" aria-hidden>
      {Array.from({ length: 72 }, (_, i) => {
        const across = (i * 37 + 11) % 100;
        const left = i % 3 ? (across < 50 ? across * 0.56 : 100 - (100 - across) * 0.56) : across;
        return (
          <span
            key={i}
            className="tv-confetti"
            data-shape={i % 4 === 0 ? "dot" : i % 4 === 1 ? "strip" : undefined}
            style={{
              left: `${left}%`,
              background: CONFETTI_COLOURS[i % CONFETTI_COLOURS.length],
              animationDelay: `${BEAT_TIMING.drumRoll + ((i * 53) % 34) / 10}s`,
              ...vars({ "--drift": `${((i * 29) % 21) - 10}vw`, "--spin": `${360 + ((i * 97) % 720)}deg` }),
            }}
          />
        );
      })}
    </div>
  );
}

/** One thing worth knowing about how it was won: something big, and what it means. */
function Aside({ big, children, at, tone }: { big: ReactNode; children: ReactNode; at: number; tone?: "coral" | "mint" }) {
  return (
    <li className="animate-rise flex flex-col gap-1" style={after(at)}>
      <span className={cx("font-display text-[3.1rem] leading-none font-extrabold", tone === "coral" ? "text-coral" : tone === "mint" ? "text-mint" : "text-gold")}>{big}</span>
      <span className="text-[1.7rem] leading-[1.2] font-bold text-balance">{children}</span>
    </li>
  );
}

/** How often they have won, if it's more than this once. Whoever has won every show here has won them all in a row. */
export function streakOf(p: PublicPlayer, shows: number): { big: string; line: string } | null {
  if (p.wins < 2) return null;
  if (p.wins === shows) return { big: `${p.wins} in a row`, line: "Will somebody please stop them?" };
  return { big: `${p.wins} wins`, line: "in this room, and still not tired of it." };
}

const REACTIONS: Mood[] = ["deadpan", "happy", "shock", "wave", "sly", "happy", "sad", "think", "happy"];

function Score({ to }: { to: number }) {
  const { calm } = useTv();
  const value = useCountUp(0, to, { calm, delay: (BEAT_TIMING.drumRoll + 0.4) * 1000, duration: 1100 });
  return <>{fmt(calm ? to : value)}</>;
}

/** Everybody else, on both sides of the winner. More than two a side, and the rest stand on a bench behind. */
function Crowd({ rows, side, at, small }: { rows: StandingRow[]; side: -1 | 1; at: number; small?: boolean }) {
  const { who } = useTv();
  const n = rows.length;
  const front = n > 2 ? rows.slice(0, Math.floor(n / 2)) : rows;
  const back = rows.slice(front.length);
  const line = (some: StandingRow[], from: number, size: number) => (
    <ul className={cx("flex items-end", side > 0 && "flex-row-reverse")} style={some.length > 1 ? { paddingInline: `${size * 0.09}rem` } : undefined}>
      {some.map((row, i) => (
        <li key={row.id} className="fin-enter" style={{ ...after(at + (from + i) * 0.14), ...vars({ "--from": `${side * 12}rem`, "--lean": `${side * 7}deg` }) }}>
          <Character
            index={who(row.id).avatar}
            mood={REACTIONS[(row.place - 2) % REACTIONS.length]}
            flip={side > 0}
            label={`${ordinal(row.place)}: ${who(row.id).name}`}
            style={{ fontSize: `${size}rem`, marginInline: some.length > 1 ? `${size * -0.09}rem` : undefined }}
          />
        </li>
      ))}
    </ul>
  );
  if (!n) return null;
  return (
    <div className={cx("relative flex flex-col", side < 0 ? "items-start" : "items-end")}>
      {back.length > 0 && (
        <>
          {line(back, front.length, back.length > 2 ? 6 : 7)}
          <span className="fin-plinth fin-bench w-full" data-tone="low" style={{ height: "6rem", ...after(at - 0.2) }} />
        </>
      )}
      <div className={cx(back.length > 0 && "absolute bottom-[-0.35rem]", side < 0 ? "left-0" : "right-0")} style={n === 3 ? { marginInline: "3.7rem" } : undefined}>
        {line(front, 0, n === 1 && !small ? 9.8 : n < 3 ? 8.4 : 7.6)}
      </div>
    </div>
  );
}

/** What became of the prophecy. Who merely got away with it is only worth a mention if nothing better happened. */
function fatesOf(verdicts: readonly ProphecyVerdict[]): { outcome: ProphecyVerdict["outcome"]; rows: ProphecyVerdict[] }[] {
  const all = (["defied", "fulfilled", "escaped"] as const).map((outcome) => ({ outcome, rows: verdicts.filter((v) => v.outcome === outcome) })).filter((f) => f.rows.length);
  return all.length > 1 ? all.filter((f) => f.outcome !== "escaped") : all;
}

function WinnerBeat({ beat }: { beat: BeatOf<"winner"> }) {
  const { view, who } = useTv();
  const before = useContext(Before);
  const at = BEAT_TIMING.drumRoll;
  const n = beat.rows.length;
  const solo = n === 1 ? beat.rows[0] : null;
  const champ = who(beat.rows[0].id);
  const others = view.beats.flatMap((b) => (b.t === "places" || b.t === "podium" ? b.rows : [])).sort((a, b) => a.place - b.place);
  const second = others.filter((r) => r.place === 2);
  const lead = solo && second.length ? solo.score - second[0].score : 0;
  const was = solo ? before.get(solo.id) : undefined;
  const streak = solo ? streakOf(champ, view.gameNo) : null;
  // Five or more champions stand in two rows.
  const split = n > 4 ? Math.ceil(n / 2) : n;
  const names = n > 4 && !others.length ? "Everybody" : n > 2 ? listOf(beat.rows.map((r) => who(r.id).name)) : beat.rows.map((r) => who(r.id).name).join(" & ");
  // With more than four others, the crowd takes up half of each side. Then every side gets two short remarks at most.
  const tight = others.length > 4;

  const facts: ReactNode[] = [];
  if (was !== undefined && was > 1) {
    facts.push(
      <Aside key="was" big={`${ordinal(was)} to 1st`} at={at + 1.2} tone="mint">
        in the very last round.
      </Aside>,
    );
  }
  if (lead > 0) {
    facts.push(
      <Aside key="lead" big={`By ${fmt(lead)}`} at={at + 1.5}>
        {second.length > 1 ? "ahead of everybody in second. Yes, plural." : lead <= 300 ? `and ${who(second[0].id).name} will never let it go.` : `ahead of ${who(second[0].id).name}. Rude.`}
      </Aside>,
    );
  } else if (solo && second.length) {
    facts.push(
      <Aside key="lead" big="Dead level" at={at + 1.5}>
        with {listOf(second.map((r) => who(r.id).name))}. It took a tie-break.
      </Aside>,
    );
  }
  const crowns = streak && (
    <Aside
      key="streak"
      at={BEAT_TIMING.verdicts + 0.9}
      big={
        <span className="inline-flex items-center gap-2">
          <CrownArt style={{ fontSize: "3rem" }} />
          {streak.big}
        </span>
      }
    >
      {streak.line}
    </Aside>
  );
  const fates = fatesOf(beat.verdicts).map(({ outcome, rows }, i, all) => {
    const t = BEAT_TIMING.verdicts + i * 0.5;
    const doomed = listOf(rows.map((v) => who(v.id).name));
    return outcome === "defied" ? (
      <li key={outcome} className="flex flex-col items-end gap-3">
        <Stamp tone="gold" at={t} size={2.5} tilt="3deg" className="text-center leading-[1.02]">
          Defied the
          <br />
          prophecy
        </Stamp>
        {/* Which of the champions it was. Said in full if there's nothing else to say. */}
        {(all.length === 1 || rows.length < n) && (
          <span className="animate-rise text-[1.7rem] leading-[1.2] font-bold text-balance" style={after(t + 0.4)}>
            {all.length > 1 ? `${doomed}, of all people.` : rows.length < n ? `You said ${doomed} would come last.` : "You said they\u2019d come last."}
          </span>
        )}
      </li>
    ) : outcome === "fulfilled" ? (
      <Aside key={outcome} big="You called it" at={t} tone="coral">
        {tight || all.length > 1 ? `${doomed} came last.` : `${doomed} came last, exactly as foretold.`}
      </Aside>
    ) : (
      <Aside key={outcome} big="Not doomed" at={t} tone="mint">
        {rows.length > 1 ? `${doomed} got away with it.` : `${doomed} was meant to be last, and came ${ordinal(rows[0].place)}.`}
      </Aside>
    );
  });
  // Two remarks a side. Somebody who keeps winning is worth more than by how much they won.
  if (crowns && facts.length > 1 && fates.length > 1) facts.pop();
  const streakLeft = facts.length < 2 && fates.length > 0;

  return (
    <div className="grid flex-1 grid-cols-[19rem_minmax(0,1fr)_19rem] items-stretch gap-2">
      <div className="z-10 flex flex-col justify-between gap-2">
        <ul className="flex flex-col gap-4">
          {facts}
          {streakLeft && crowns}
        </ul>
        <Crowd rows={others.filter((_, i) => i % 2 === 0)} side={-1} at={at + 0.55} />
      </div>

      <div className="relative flex flex-col items-center justify-end">
        <p className="font-display fin-hush absolute inset-x-[-14rem] top-[34%] text-center text-[5.6rem] font-extrabold whitespace-nowrap">And the winner is…</p>
        <BurstArt color={memberOf(champ.avatar).color} className="fin-burst absolute left-1/2" style={{ fontSize: "30rem", marginLeft: "-15rem", bottom: solo ? "4rem" : "2.6rem", ...after(at) }} />
        <div className="relative flex flex-wrap-reverse items-end justify-center">
          {beat.rows.map((row, i) => (
            <span key={row.id} className="fin-rise" style={{ marginInline: n > 1 ? "-0.7rem" : undefined, marginBottom: i >= split ? "-2.4rem" : undefined, zIndex: i < split ? 1 : undefined, ...after(at + i * 0.1) }}>
              <Character index={who(row.id).avatar} mood="win" crowned label={`${who(row.id).name}, wearing the crown`} style={{ fontSize: `${[14.6, 12.4, 10, 8.4, 8.6, 8.6][n - 1] ?? 6.6}rem` }} />
            </span>
          ))}
        </div>
        <h1 className="fin-throne" style={after(at)}>
          <span className="sr-only">{n > 1 ? "Your co-champions: " : "The winner: "}</span>
          <span
            className="font-display block max-w-full truncate px-4 pb-[0.06em] font-extrabold"
            style={{
              lineHeight: 1.08,
              fontSize: solo
                ? sizeFor(
                    names.length,
                    [
                      [6, 6.6],
                      [8, 5.9],
                      [11, 4.9],
                    ],
                    4.1,
                  )
                : `${Math.max(1.8, Math.min(4.2, 34 / (names.length * 0.6)))}rem`,
              whiteSpace: n > 2 ? "normal" : undefined,
              textWrap: "balance",
            }}
          >
            {names}
          </span>
          <span className="font-display tabular block leading-none font-extrabold" style={{ fontSize: solo ? "2.6rem" : "2.1rem" }}>
            <Score to={beat.rows[0].score} /> points{n > 1 && " each"}
          </span>
        </h1>
      </div>

      <div className="z-10 flex flex-col items-end justify-between gap-2 text-right">
        <ul className="flex flex-col items-end gap-4">
          {fates}
          {!streakLeft && crowns}
        </ul>
        <Crowd rows={others.filter((_, i) => i % 2 === 1)} side={1} at={at + 0.55} small={fates.length > 1} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

/** Keeps the scores in the strip covered until the winner's has been counted out. */
function Unopened({ until }: { until?: number }) {
  const out = useLater(until ?? 0);
  return until !== undefined && out ? null : <SealedStrip />;
}

export function Finale() {
  const { view } = useTv();
  // The finale opens with every score still sealed, which is the moment to remember how things stood.
  const [before] = useState(() => placesBefore(view));
  return (
    <Before.Provider value={before}>
      <Scene key={view.seq} />
      <Unopened key={`strip${view.seq}`} until={view.beats.at(-1)?.t === "winner" ? BEAT_TIMING.drumRoll + 1.4 : undefined} />
    </Before.Provider>
  );
}

function Scene() {
  const { view } = useTv();
  const beat = view.beats.at(-1);
  switch (beat?.t) {
    case "quote":
      return <QuoteBeat beat={beat} />;
    case "bonds":
      return <BondsBeat beat={beat} />;
    case "award":
      return <AwardBeat beat={beat} index={view.beats.filter((b) => b.t === "award").length - 1} />;
    case "prophecyVotes":
      return <ProphecyBeat beat={beat} />;
    case "places":
      return <PlacesBeat beat={beat} />;
    case "podium":
      return <PodiumBeat beat={beat} all={view.beats} />;
    case "winner":
      return <WinnerBeat beat={beat} />;
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/* Done                                                                */
/* ------------------------------------------------------------------ */

/** Best in the middle, the rest falling away on both sides: 4, 2, 1, 3, 5. */
function pyramid<T>(best: readonly T[]): T[] {
  return best.reduce<T[]>((out, x, i) => (i % 2 ? [x, ...out] : [...out, x]), []);
}

/** How they feel about it, for as long as this stays up. Nobody jumps: people are talking. */
const AFTERWARDS: Mood[] = ["happy", "deadpan", "idle", "sly", "think", "idle"];

/** Shows won in this room. Says nothing until there has been more than one. */
function Wins({ p, plain, small }: { p: PublicPlayer; plain?: boolean; small?: boolean }) {
  const { view } = useTv();
  if (!p.wins || view.gameNo < 2) return null;
  return (
    <span className="fin-wins" data-plain={plain || undefined} data-small={small || undefined}>
      <CrownArt style={{ fontSize: small ? "1.25rem" : "1.5rem" }} />
      <span className="sr-only">Shows won in this room: </span>
      <span className="tabular">{p.wins}</span>
    </span>
  );
}

/** The group photo: everybody on their step, or the podium alone when the room is big. */
function LineUp({ rows, podium }: { rows: StandingRow[]; podium?: boolean }) {
  const { who } = useTv();
  const n = rows.length;
  const lastPlace = Math.max(...rows.map((r) => r.place));
  // All of it in rem: how wide a step is, and how high they are, so that the tallest one with a crown on it just fits.
  const step = Math.min(16.5, (podium ? 24.5 : 47.5) / n - 0.4);
  const wide = step - 1.4;
  const oneLine = (name: string) => wide / (name.length * 0.63) >= 1.5;
  const drop = podium ? 1.7 : n <= 4 ? 1.1 : 0.7;
  const low = (rows.every((r) => oneLine(who(r.id).name)) ? 9.1 : 10.4) + (podium ? 1 : 0);
  const top = low + (lastPlace - 1) * drop;
  const size = Math.min(step / 1.1, (24.2 - top) / 1.37);
  return (
    <ol className="flex min-w-0 flex-1 items-end justify-center gap-[0.4rem]" aria-label="Final standings">
      {pyramid(rows).map((row) => {
        const p = who(row.id);
        const first = row.place === 1;
        const mood = first ? "happy" : row.place === lastPlace && n > 3 && !podium ? "sad" : AFTERWARDS[(row.place - 1) % AFTERWARDS.length];
        const name = oneLine(p.name) ? Math.min(2.1, wide / (p.name.length * 0.63)) : nameSize(p.name, 1.6, wide);
        return (
          <li key={row.id} className="flex min-w-0 flex-1 flex-col items-center" style={{ maxWidth: "16.5rem" }}>
            <Character index={p.avatar} mood={mood} crowned={first} label={`${ordinal(row.place)}: ${p.name}`} style={{ fontSize: `${first ? size * 1.08 : size}rem` }} />
            <span className="fin-step fin-still" data-tone={first ? "gold" : undefined} style={{ gap: "0.35rem", paddingTop: "1.3rem", height: `${low + (lastPlace - row.place) * drop}rem` }}>
              <span className="flex shrink-0 items-center gap-[0.35rem]">
                <span className="font-display leading-none font-extrabold opacity-70" style={{ fontSize: step < 9 ? (first ? "2.1rem" : "1.8rem") : first ? "2.4rem" : "2rem" }}>
                  {ordinal(row.place)}
                </span>
                <Wins p={p} small={step < 9} />
              </span>
              <span className="-mb-[0.12em] line-clamp-2 w-full shrink-0 px-[0.2rem] pb-[0.12em] text-center leading-[1.05] font-extrabold [overflow-wrap:anywhere]" style={{ fontSize: `${name}rem` }}>
                {p.name}
              </span>
              <span className={cx("font-display tabular leading-none font-extrabold", !first && "text-gold")} style={{ fontSize: "1.8rem" }}>
                {fmt(row.score)}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function Done({ actions, onShelf }: { actions: HostActions; onShelf?: () => void }) {
  const { view, isHost, who } = useTv();
  const rows = view.beats.flatMap((b) => (opens(b) ? b.rows : [])).sort((a, b) => a.place - b.place);
  const awards = view.beats.flatMap((b) => (b.t === "award" ? [b] : []));
  const quote = view.beats.find((b) => b.t === "quote");
  const winners = rows.filter((r) => r.place === 1).map((r) => r.id);
  const second = rows.filter((r) => r.place === 2);
  // A big room gets its podium in full and everybody else in a list beside it.
  const big = rows.length > 6;
  const stage = big ? rows.filter((r) => r.place <= 3).slice(0, 4) : rows;
  const rest = rows.filter((r) => !stage.includes(r));
  const streak = winners.length === 1 ? streakOf(who(winners[0]), view.gameNo) : null;
  const all = winners.length > 1 && winners.length === rows.length;
  const by = listOf(quote?.by.map((id) => who(id).name) ?? []);
  const champions = all ? "Everybody" : winners.length > 3 ? `${winners.length} of you` : listOf(winners.map((id) => who(id).name));
  const lead = second.length ? rows[0].score - second[0].score : 0;

  return (
    <div className="grid flex-1 grid-cols-[minmax(0,1fr)_27rem] items-stretch gap-5">
      <section className="flex min-w-0 flex-col">
        <h1
          className={cx("font-display animate-drop pb-[0.04em] leading-[1.05] font-extrabold text-balance", champions.length <= 36 && "whitespace-nowrap")}
          style={{ fontSize: `${Math.max(2, Math.min(4.4, 47 / ((champions.length + 6) * 0.57)))}rem` }}
        >
          {winners.length ? (
            <>
              <span className="text-gold">{champions}</span> {winners.length > 1 && !all ? "win." : "wins."}
            </>
          ) : (
            "That's the show."
          )}
        </h1>
        <p className="text-[1.7rem] leading-snug font-bold">
          {rows[0]?.score === 0 ? (
            "On no points at all. Did anybody play?"
          ) : streak ? (
            <>
              {streak.big}
              {/^[A-Z]/.test(streak.line) ? ". " : " "}
              {streak.line}
            </>
          ) : winners.length === 1 && second.length > 0 && lead === 0 ? (
            <>Level on points with {listOf(second.map((r) => who(r.id).name))}. It took a tie-break.</>
          ) : winners.length === 1 && second.length === 1 ? (
            <>
              By {fmt(lead)}. {who(second[0].id).name} would like a recount.
            </>
          ) : winners.length === 1 ? (
            "Everybody else would like a recount."
          ) : (
            "You'll have to share it. Good luck with that."
          )}
        </p>
        <div className="mt-auto flex items-end gap-3">
          <LineUp rows={stage} podium={big} />
          {rest.length > 0 && (
            <ol className="flex w-[22.5rem] shrink-0 flex-col gap-[0.4rem] pb-3" start={rest[0].place}>
              {rest.map((row) => (
                <li key={row.id} className="fin-rest">
                  <span className="font-display tabular w-[1.3em] shrink-0 text-center font-extrabold">
                    {row.place}
                    <span className="sr-only">: </span>
                  </span>
                  <Avatar index={who(row.id).avatar} className="text-[1em]" />
                  <span className="min-w-0 flex-1 truncate font-bold">{who(row.id).name}</span>
                  <Wins p={who(row.id)} plain />
                  <span className="font-display text-gold tabular font-extrabold">{fmt(row.score)}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      <div className="flex min-w-0 flex-col justify-between gap-3 pb-3">
        {quote || awards.length > 0 ? (
          <section className="fin-programme animate-rise" aria-label="The best of the night">
            {quote && (
              <figure className="fin-programme-quote">
                <figcaption className="truncate leading-tight font-medium" style={{ fontSize: by.length > 9 ? "1.28rem" : "1.4rem" }}>
                  {by.length > 14 ? "Best line" : "Line of the night"}, by <b className="font-extrabold">{by}</b>
                </figcaption>
                <blockquote
                  className="font-display leading-[1.06] font-extrabold text-balance [overflow-wrap:anywhere]"
                  style={{
                    fontSize: sizeFor(
                      quote.text.length,
                      [
                        [18, 2.5],
                        [32, 1.9],
                        [44, 1.65],
                      ],
                      1.45,
                    ),
                  }}
                >
                  &ldquo;{quote.text}&rdquo;
                </blockquote>
              </figure>
            )}
            {awards.length > 0 && (
              <ul className="flex flex-col gap-[0.4rem]">
                {awards.map((a) => (
                  <li key={a.id} className="flex items-center gap-3">
                    <span aria-hidden className="fin-medal">
                      {a.emoji}
                    </span>
                    <span className="min-w-0 leading-[1.12]">
                      <span className="-mb-[0.1em] block truncate pb-[0.1em] text-[1.45rem] font-extrabold">{a.title}</span>
                      <span className="-mb-[0.1em] block truncate pb-[0.1em] text-[1.4rem] font-medium">{listOf(a.winners.map((id) => who(id).name))}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : (
          <span />
        )}

        <div className="flex flex-col gap-[0.7rem]">
          {isHost && (
            <button type="button" data-testid="host-again" className="btn btn-gold btn-block fin-again" disabled={actions.busy.has("again")} onClick={() => void actions.act({ type: "again" })}>
              Play again
              <span className="text-[1.3rem] leading-none font-bold tracking-normal whitespace-nowrap">Same players, new questions</span>
            </button>
          )}
          <div className="flex items-center justify-between gap-3">
            {onShelf ? (
              <button type="button" data-testid="host-shelf" className="btn btn-ghost tv-ctl fin-exit" onClick={onShelf}>
                Play something else
              </button>
            ) : (
              <Link href="/" className="btn btn-ghost tv-ctl fin-exit">
                Back to the start
              </Link>
            )}
            <RooLockup className="shrink-0 text-[1.1rem]" />
          </div>
        </div>
      </div>
    </div>
  );
}
