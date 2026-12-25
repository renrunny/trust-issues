"use client";

/**
 * Wrong Memo: everyone answers the same question, except one person who was
 * quietly given a different one. The TV shows the question only after the
 * answers are in, so the odd one out finds out along with everybody else.
 */

import { useEffect, useState } from "react";
import { NOBODY, POINTS } from "@/game/constants";
import type { Beat, MemoView, PlayerId, RoundView } from "@/game/types";
import { fmt } from "@/components/ui";
import type { Mood } from "@/components/cast/Character";
import { after, Name, PhoneCue, Stamp, TimedHead, useLater, useTv, vars } from "./bits";
import { BEAT_TIMING } from "../timing";
import { Scores } from "./Scores";
import { another, cellFor, Desks, fill, FingerArt, MemoArt, Person, Spot, Statements } from "./words";

type MemoRoundView = RoundView & MemoView;
type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;

/** How big the figures can be so that everyone fits on one row. */
export function castSize(n: number, biggest = 10): number {
  return Math.min(biggest, 62 / Math.max(1, n) - 0.4);
}

/** Goes from one person to the next, in no order at all, but never to the same one twice running. */
function useWandering(ids: readonly PlayerId[], every: number, on = true): PlayerId | null {
  const { calm } = useTv();
  const [at, setAt] = useState(1);
  const n = ids.length;
  useEffect(() => {
    if (calm || !on) return;
    const timer = setInterval(() => setAt((last) => another(last, n)), every);
    return () => clearInterval(timer);
  }, [calm, on, every, n]);
  return calm || !on || n === 0 ? null : ids[at % n];
}

function Write({ round }: { round: MemoRoundView }) {
  const ids = round.participants;
  const done = new Set(round.done);
  // The wrong memo is on somebody's desk. It won't say whose.
  const holder = useWandering(ids, 1900);
  return (
    <div className="flex flex-1 flex-col">
      <TimedHead>
        <PhoneCue size={1.6}>Answer it. Read nothing out.</PhoneCue>
        <h1 className="font-display animate-drop mt-4 text-[5.8rem] leading-none font-extrabold">Check your phone.</h1>
        <p className="font-display animate-rise mt-3 text-[2.6rem] leading-[1.1] font-extrabold" style={after(0.4)}>
          You all got the same question. <span className="text-coral">{round.twist === "clean" ? "Or did you?" : "Except one of you."}</span>
        </p>
      </TimedHead>
      <Desks
        ids={ids}
        done={done}
        biggest={8.8}
        look={(id) => (id === holder ? "shock" : undefined)}
        card={(id, _, size) => <MemoArt wrong={id === holder} done={done.has(id)} style={{ fontSize: `${size}rem` }} />}
      />
    </div>
  );
}

function Vote({ round }: { round: MemoRoundView }) {
  const question = round.question ?? "";
  return (
    <div className="flex flex-1 flex-col gap-3">
      <TimedHead clock={6.4}>
        <PhoneCue size={1.6}>{round.twist === "clean" ? "Did somebody answer something else? Or did nobody? Argue. Then accuse." : "One of you answered something else. Argue. Then accuse."}</PhoneCue>
        <h1 className="font-display animate-rise mt-3 font-extrabold text-balance" style={{ fontSize: fill(question, 66, 4.6, 4.2, 2.6, 1.08), lineHeight: 1.08 }}>
          {question}
        </h1>
      </TimedHead>
      <Statements ids={round.participants} texts={round.answers ?? {}} height={round.participants.length > 5 ? 21 : 20.4} silent="Said nothing" mood="sly" />
    </div>
  );
}

/** Somebody waiting for a finger. With a clean slate the stack of memos is there too, and pointing at it says it was nobody. */
function Accused({ id, hits, hot, last, cell, size, hand }: { id: PlayerId; hits: { by: PlayerId; at: number }[]; hot: boolean; last: number; cell: number; size: number; hand: number }) {
  const hit = useLater(hits.length ? hits[0].at + 0.3 : last);
  const over = useLater(last);
  // Three to a row, the first ones nearest.
  const rows = Array.from({ length: Math.ceil(hits.length / 3) }, (_, k) => hits.slice(k * 3, k * 3 + 3)).reverse();
  const mood: Mood = !hit ? "think" : hot && over ? "shock" : hits.length ? "sad" : "happy";
  return (
    <li className="flex flex-col items-center" style={{ width: `${cell}rem` }}>
      <span className="flex flex-col items-center" style={{ marginBottom: `${-0.07 * size}rem` }}>
        {rows.map((row, k) => (
          <span key={k} className="relative flex justify-center" style={{ zIndex: k, gap: "0.15rem", marginTop: k ? `${-hand * 1.35}rem` : undefined, left: rows.length > 1 && k % 2 ? `${hand * 0.4}rem` : undefined }}>
            {row.map(({ by, at }) => (
              <FingerArt key={by} id={by} size={hand} className="w-accuse" style={after(at)} />
            ))}
          </span>
        ))}
      </span>
      {id === NOBODY ? (
        <span className="w-cast" style={{ width: `${cell}rem` }}>
          <MemoArt style={{ fontSize: `${size * 0.8}rem`, marginBottom: "0.5rem" }} />
          <span className="w-plate" data-tone={hot && over ? "coral" : undefined} style={{ fontSize: `${Math.max(1.25, Math.min(2, cell * 0.135))}rem` }}>
            Nobody
          </span>
        </span>
      ) : (
        <Person id={id} mood={mood} size={size} width={cell} tone={hot && over ? "coral" : undefined} />
      )}
      <span className="sr-only">{hits.length === 0 ? "nobody accused them" : hits.length === 1 ? "accused by one" : `accused by ${hits.length}`}</span>
    </li>
  );
}

/**
 * The biggest hand, in rem, at which the piles stay clear of each other and of
 * the headline. `piles` is how many fingers point at each person in the row.
 */
function handSize(piles: readonly number[], cell: number, room: number): number {
  const wide = (n: number) => Math.min(3, n) + 0.1;
  const rows = Math.ceil(Math.max(1, ...piles) / 3);
  let size = Math.min(5.4, room / (2.3 + (rows - 1) * 0.95));
  piles.forEach((a, i) => {
    // Not over the edge of the stage either.
    if (a && (i === 0 || i === piles.length - 1)) size = Math.min(size, (cell + 1) / wide(a));
    piles.forEach((b, k) => {
      if (k > i && a && b) size = Math.min(size, ((k - i) * cell) / ((wide(a) + wide(b)) / 2));
    });
  });
  return size;
}

/** Hands come down out of nowhere and point. */
function VotesBeat({ round, beat }: { round: MemoRoundView; beat: BeatOf<"memoVotes"> }) {
  const ids = round.twist === "clean" ? [...round.participants, NOBODY] : round.participants;
  const against = new Map<PlayerId, { by: PlayerId; at: number }[]>();
  Object.entries(beat.votes).forEach(([by, target], k) => against.set(target, [...(against.get(target) ?? []), { by, at: 0.5 + k * 0.16 }]));
  const count = Object.keys(beat.votes).length;
  const most = Math.max(0, ...[...against.values()].map((v) => v.length));
  const cell = cellFor(ids.length, 18);
  const size = Math.min(11, cell);
  const hand = handSize(
    ids.map((id) => against.get(id)?.length ?? 0),
    cell,
    24.6 - size * 1.03 - 2.4,
  );
  return (
    <div className="flex flex-1 flex-col">
      <h1 className="font-display animate-drop text-center text-[4.4rem] leading-none font-extrabold">{most === 0 ? "Not one finger went up." : "The fingers point at…"}</h1>
      <ul className="w-floor mt-auto flex items-end justify-center" aria-label="Who was accused">
        {ids.map((id) => {
          const hits = against.get(id) ?? [];
          return <Accused key={id} id={id} hits={hits} hot={most > 0 && hits.length === most} last={0.6 + count * 0.16} cell={cell} size={size} hand={hand} />;
        })}
      </ul>
    </div>
  );
}

function RevealBeat({ round, beat, oddId }: { round: MemoRoundView; beat: BeatOf<"memoReveal">; oddId: PlayerId }) {
  const T = BEAT_TIMING;
  const { who } = useTv();
  const odd = who(oddId);
  const { spotted, fooled } = beat;
  const ids = round.participants;
  const found = useLater(T.memoName);
  const judged = useLater(T.memoStamp + 0.1);
  // The light goes round the room, and stops.
  const lit = useWandering(ids, 190, !found) ?? oddId;
  const answer = round.answers?.[oddId];
  // A room that didn't accuse anybody didn't catch anybody either.
  const away = fooled.length > spotted.length || spotted.length === 0;
  const voters = spotted.length + fooled.length;
  const blend = answer && fooled.length ? Math.round((POINTS.memoBlend * fooled.length) / voters / 10) * 10 * round.mult : 0;
  const spot = POINTS.memoSpot * round.mult;
  const cell = cellFor(ids.length, 16);
  // Two long memos need the wall more than the people need the floor.
  const long = (round.question?.length ?? 0) > 40 || beat.question.length + (answer?.length ?? 0) > 60;
  const size = Math.min(long ? 7.6 : 9.6, cell * 0.98);
  // What is left for the two memos once everybody is standing there.
  const room = 31 - 6 - (size * 1.03 + 2.4 + 2.6) - 4.6;
  const pay = (id: PlayerId) => (id === oddId ? blend : spotted.includes(id) ? spot : 0);
  const mood = (id: PlayerId): Mood => {
    if (!found) return id === lit ? "shock" : "think";
    if (id === oddId) return !judged ? "shock" : away ? "win" : "sad";
    if (!judged) return "shock";
    return spotted.includes(id) ? "win" : fooled.includes(id) ? "sad" : "idle";
  };
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex h-[6rem] items-center justify-center gap-6">
        <h1 className="font-display animate-drop flex items-baseline gap-4 text-[3.4rem] leading-none font-extrabold whitespace-nowrap">
          The wrong memo went to
          {found ? (
            <span className="animate-pop text-coral" style={{ fontSize: fill(`${odd.name}${odd.doomed ? " WW" : ""}`, 33, 5, 4.4, 2.6) }}>
              <Name id={oddId} />
            </span>
          ) : (
            "…"
          )}
        </h1>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center gap-5">
        <section className="w-paper animate-rise flex-1 self-stretch px-6 py-3" style={{ maxWidth: "30rem", ...after(T.memoStamp + 0.5) }}>
          <h2 className="w-paper-head">Everybody else was asked</h2>
          <p className="mt-1 text-balance" style={{ fontSize: fill(round.question ?? "", 25, room, 3.2, 1.6) }}>
            {round.question}
          </p>
        </section>
        <section className="w-paper animate-rise flex-1 self-stretch px-6 py-3" data-tone="coral" style={{ maxWidth: "36rem", ...after(T.memoStamp + 0.5) }}>
          <h2 className="w-paper-head">
            <Name id={oddId} /> was asked
          </h2>
          <p className="mt-1 text-balance" style={{ fontSize: fill(beat.question, 31, (room - 0.8) * 0.58, 2.8, 1.5) }}>
            {beat.question}
          </p>
          <p className="mt-1 border-t-[0.18rem] border-[#5c0a1f]/35 pt-1 text-balance" style={{ fontSize: fill(`And wrote “${answer || "nothing at all"}”`, 31, (room - 0.8) * 0.42, 2.2, 1.35) }}>
            {answer ? <>And wrote “{answer}”</> : "And wrote nothing at all."}
          </p>
        </section>
      </div>
      <ul className="w-floor mt-[2.6rem] flex items-end justify-center" aria-label="Who saw it">
        {ids.map((id) => {
          const here = id === lit;
          const money = pay(id);
          return (
            <li key={id} className="relative" style={{ zIndex: here ? 1 : undefined }}>
              {here && !judged && <Spot width={cell * 1.25} />}
              <Person
                id={id}
                mood={mood(id)}
                size={size}
                width={cell}
                shade={!here && !judged}
                tone={found && id === oddId ? "coral" : undefined}
                covered={judged && id === oddId}
                over={
                  money > 0 ? (
                    <span className="font-display text-mint animate-pop absolute -top-[2.4rem] z-2 leading-none font-extrabold whitespace-nowrap" style={{ fontSize: `${Math.min(2.6, cell * 0.24)}rem`, ...after(T.memoStamp + 0.9) }}>
                      +{fmt(money)}
                    </span>
                  ) : null
                }
              />
              {id === oddId && (
                <span className="absolute inset-x-0 bottom-[0.5rem] z-3 flex justify-center">
                  <Stamp tone={away ? "coral" : "mint"} at={T.memoStamp} size={Math.min(3, Math.max(1.9, cell * 0.19))} tilt="-7deg" className="whitespace-nowrap">
                    {away ? "Got away" : "Busted"}
                  </Stamp>
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The light looks for somebody, and there is nobody to find. */
function CleanBeat({ round, beat }: { round: MemoRoundView; beat: BeatOf<"memoReveal"> }) {
  const T = BEAT_TIMING;
  const ids = round.participants;
  const { spotted, fooled } = beat;
  const found = useLater(T.memoName);
  const judged = useLater(T.memoStamp + 0.1);
  const lit = useWandering(ids, 190, !found);
  const cell = cellFor(ids.length, 16);
  const size = Math.min(8.2, cell * 0.98);
  const spot = POINTS.memoSpot * round.mult;
  const line = !spotted.length ? (fooled.length ? "And you pointed at somebody anyway." : "And nobody said a word about it.") : fooled.length ? "Some of you accused the innocent." : "And nobody fell for it.";
  return (
    <div className="flex flex-1 flex-col">
      <h1 className="font-display animate-drop flex h-[6rem] items-center justify-center gap-4 text-[3.4rem] leading-none font-extrabold whitespace-nowrap">
        The wrong memo went to{found ? <span className="animate-pop text-mint text-[4.6rem]">nobody.</span> : "…"}
      </h1>
      <section className="w-paper animate-rise mx-auto my-auto px-8 py-4 text-center" style={{ maxWidth: "48rem", ...after(T.memoStamp) }}>
        <h2 className="w-paper-head">You were all asked</h2>
        <p className="mt-1 text-balance" style={{ fontSize: fill(beat.question, 42, 7, 3.4, 2) }}>
          {beat.question}
        </p>
        <p className="mt-2 text-[1.9rem] font-bold">{line}</p>
      </section>
      <ul className="w-floor mt-[2.6rem] flex items-end justify-center" aria-label="Who saw it">
        {ids.map((id) => {
          const right = spotted.includes(id);
          const mood: Mood = !found ? (id === lit ? "shock" : "think") : !judged ? "shock" : right ? "win" : fooled.includes(id) ? "sad" : "deadpan";
          return (
            <li key={id} className="relative">
              {id === lit && !found && <Spot width={cell * 1.25} />}
              <Person
                id={id}
                mood={mood}
                size={size}
                width={cell}
                shade={!found && id !== lit}
                over={
                  judged && right ? (
                    <span className="font-display text-mint animate-pop absolute -top-[2.4rem] z-2 leading-none font-extrabold whitespace-nowrap" style={{ fontSize: `${Math.min(2.6, cell * 0.24)}rem`, ...after(0.8) }}>
                      +{fmt(spot)}
                    </span>
                  ) : null
                }
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function GoneBeat({ ids }: { ids: readonly PlayerId[] }) {
  const cell = cellFor(ids.length, 17);
  return (
    <div className="flex flex-1 flex-col">
      <div className="my-auto text-center">
        <h1 className="font-display animate-drop text-[5rem] leading-none font-extrabold text-balance">The odd one out has left the building.</h1>
        <p className="animate-rise mt-4 text-[2.4rem] font-bold" style={after(0.8)}>
          Suspicious to the end. No points this time.
        </p>
      </div>
      <ul className="w-floor flex items-end justify-center">
        {ids.map((id, i) => (
          <li key={id} className="w-up stagger" style={vars({ "--i": i })}>
            <Person id={id} mood={i % 2 ? "think" : "shock"} size={Math.min(11, cell)} width={cell} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MemoRound({ round }: { round: MemoRoundView }) {
  const { view } = useTv();
  if (round.step === "write") return <Write round={round} />;
  if (round.step === "vote") return <Vote round={round} />;
  const beat = round.beats.at(-1);
  if (!beat) return null;
  if (beat.t === "scores") return <Scores key={view.seq} deltas={beat.deltas} />;
  if (beat.t === "memoVotes") return <VotesBeat key={view.seq} round={round} beat={beat} />;
  if (beat.t === "memoReveal" && beat.clean) return <CleanBeat key={view.seq} round={round} beat={beat} />;
  if (beat.t === "memoReveal") return beat.oddId === null ? <GoneBeat key={view.seq} ids={round.participants} /> : <RevealBeat key={view.seq} round={round} beat={beat} oddId={beat.oddId} />;
  return null;
}
