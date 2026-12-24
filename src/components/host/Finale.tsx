"use client";

/** The finale: awards, the prophecy recap, places from the bottom up, the podium, the winner. Then the results. */

import Link from "next/link";
import type { Beat, PlayerId, ProphecyVerdict, StandingRow } from "@/game/types";
import { RooLockup } from "@/components/brand/DataRoo";
import { Character } from "@/components/cast/Character";
import { Avatar, cx, fmt } from "@/components/ui";
import { Actor, after, DoomMark, Mini, Name, Names, ordinal, ordinalWord, sizeFor, Stamp, useTv, vars } from "./bits";
import { BEAT_TIMING, type HostActions } from "./hooks";
import { BondsBeat, QuoteBeat } from "./Night";

type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;

/* ------------------------------------------------------------------ */
/* Awards                                                              */
/* ------------------------------------------------------------------ */

function AwardBeat({ beat, index }: { beat: BeatOf<"award">; index: number }) {
  const T = BEAT_TIMING;
  // A four-way tie still has to fit on one row.
  const crowd = beat.winners.length > 3;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
      <p className="tv-eyebrow animate-fade">Award number {index + 1}</p>
      <p className="animate-pop text-[4.4rem] leading-none" aria-hidden>
        {beat.emoji}
      </p>
      <h1 className="font-display animate-drop text-gold text-[4.6rem] font-extrabold" style={{ lineHeight: 1.05 }}>
        {beat.title}
      </h1>
      <p className="text-mute animate-fade text-[1.7rem] font-bold" style={after(0.4)}>
        goes to…
      </p>
      <ul className={cx("flex max-w-full items-start justify-center", crowd ? "gap-6" : "gap-12")}>
        {beat.winners.map((id, i) => (
          <li key={id} className="animate-pop min-w-0" style={after(T.drumRoll + i * 0.15)}>
            <Actor id={id} mood="win" size={crowd ? 6 : 8.5} nameSize={crowd ? 1.7 : 2.3} />
          </li>
        ))}
      </ul>
      <p className="animate-rise max-w-[60rem] text-[2rem] leading-snug font-bold text-balance" style={after(T.drumRoll + 0.5)}>
        {beat.blurb}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The Prophecy, revisited                                             */
/* ------------------------------------------------------------------ */

function ProphecyBeat({ beat }: { beat: BeatOf<"prophecyVotes"> }) {
  const voters = Object.keys(beat.votes);
  const many = voters.length > 6;
  return (
    <div className="grid flex-1 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-8">
      <div className="flex flex-col items-start gap-3">
        <h1 className="font-display text-gold animate-drop text-[4.2rem] font-extrabold whitespace-nowrap">
          <span aria-hidden>📜 </span>The Prophecy
        </h1>
        <p className="animate-rise text-[2rem] leading-snug font-bold text-pretty" style={after(0.3)}>
          Before the first question, this room decided who would finish last.
        </p>
        <div className="flex max-w-full flex-wrap items-center gap-x-6 gap-y-2">
          {beat.doomed.map((id) => (
            <Actor key={id} id={id} mood="sad" size={beat.doomed.length > 2 ? 6 : 8.5} nameSize={beat.doomed.length > 2 ? 1.4 : 1.9} className="animate-pop" style={after(0.7)} />
          ))}
          <Stamp tone="coral" at={1.1} size={2.4} className="relative shrink-0">
            Doomed
          </Stamp>
        </div>
        <p className="font-display animate-rise text-[3.6rem] font-extrabold whitespace-nowrap" style={after(1.8)}>
          Did it come true?
        </p>
      </div>

      <section className="card animate-rise flex flex-col gap-3 p-6" style={after(0.5)} aria-label="Who voted for whom">
        <h2 className="tv-eyebrow">Who voted for whom</h2>
        <ul className={cx("grid gap-x-5", many ? "grid-cols-2 gap-y-2" : "grid-cols-1 gap-y-3")} style={{ fontSize: many ? "1.3rem" : "1.7rem" }}>
          {voters.map((voter) => {
            const hit = beat.doomed.includes(beat.votes[voter]);
            return (
              <li key={voter} className="flex min-w-0 items-center gap-[0.5em] font-bold">
                <Mini id={voter} size={many ? 1.1 : 1.4} />
                <span className="min-w-0 truncate">
                  <Name id={voter} />
                </span>
                <span aria-hidden className="text-mute">
                  →
                </span>
                <span className="sr-only">voted for</span>
                <span className={cx("min-w-0 truncate", hit ? "text-coral" : "text-mute")}>
                  <Name id={beat.votes[voter]} />
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Places                                                              */
/* ------------------------------------------------------------------ */

function StandingLine({ row, size, delay, pop, tight, last }: { row: StandingRow; size: number; delay?: number; pop?: boolean; tight?: boolean; last?: boolean }) {
  const { who } = useTv();
  const p = who(row.id);
  return (
    <li
      className={cx("tv-line gap-[0.6em] px-[0.7em] py-[0.2em]", pop && "animate-slide-in")}
      data-top={row.place === 1}
      style={{ fontSize: `${size}rem`, ...(delay !== undefined ? after(delay) : {}) }}
    >
      <span className="font-display tabular w-[2.4em] shrink-0 font-extrabold">{ordinal(row.place)}</span>
      <Avatar index={p.avatar} mood={row.place === 1 ? "win" : last ? "sad" : "idle"} className={tight ? "text-[0.8em]" : "text-[0.95em]"} />
      <span className="flex min-w-0 flex-1 items-center font-bold">
        <span className="truncate">{p.name}</span>
        {p.doomed && <DoomMark />}
        {row.place === 1 && (
          <span role="img" aria-label="winner" className="ml-[0.3em]">
            👑
          </span>
        )}
      </span>
      <span className="font-display text-gold tabular font-extrabold">{fmt(row.score)}</span>
    </li>
  );
}

function PlacesBeat({ beat }: { beat: BeatOf<"places"> }) {
  const n = beat.rows.length;
  const many = n > 5;
  const size = n <= 3 ? 2.4 : n <= 5 ? 2 : n <= 6 ? 1.65 : 1.45;
  return (
    <div className={cx("flex flex-1 flex-col justify-center", many ? "gap-3" : "gap-5")}>
      <div className="flex items-baseline gap-5">
        <h1 className="font-display animate-drop font-extrabold" style={{ fontSize: many ? "3.2rem" : "4.2rem" }}>
          Off the podium
        </h1>
        <p className="text-mute animate-fade text-[1.7rem] font-bold">Brave. Entertaining. Not quite enough.</p>
      </div>
      <ol className="mx-auto flex w-[52rem] flex-col" style={{ gap: many ? "0.45rem" : "0.75rem" }}>
        {beat.rows.map((row, i) => (
          // Read out from the bottom up: last place lands first.
          <StandingLine key={row.id} row={row} size={size} pop delay={0.3 + (n - 1 - i) * 0.35} tight={many} last={i === n - 1} />
        ))}
      </ol>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Podium                                                              */
/* ------------------------------------------------------------------ */

const STEP = { 1: 9.5, 2: 6.8, 3: 4.6 } as const;

function PodiumBeat({ beat, all }: { beat: BeatOf<"podium">; all: Beat[] }) {
  const T = BEAT_TIMING;
  const shown = new Map<number, StandingRow[]>();
  for (const b of all) if (b.t === "podium") shown.set(b.place, b.rows);
  const order = [2, 1, 3] as const;
  return (
    <div className="flex flex-1 flex-col gap-2">
      <h1 className="font-display animate-drop text-center text-[4rem] font-extrabold">
        In {ordinalWord(beat.place)} place…
      </h1>
      <div className="mt-auto grid grid-cols-3 items-end gap-5 px-10">
        {order.map((place) => {
          const rows = shown.get(place);
          const current = place === beat.place;
          const many = (rows?.length ?? 0) > 1;
          return (
            <div key={place} className="flex min-w-0 flex-col items-center gap-3">
              {rows ? (
                <ul className={cx("flex flex-wrap items-start justify-center gap-x-5 gap-y-2", current && "animate-pop")} style={current ? after(T.drumRoll) : undefined}>
                  {rows.map((row) => (
                    <li key={row.id}>
                      <Actor
                        id={row.id}
                        mood={current ? "win" : "happy"}
                        size={many ? 5.5 : 8}
                        nameSize={many ? 1.5 : 2.2}
                        note={<span className="font-display text-gold tabular text-[1.9rem] leading-none font-extrabold">{fmt(row.score)}</span>}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-mute font-display text-[5rem] leading-none font-extrabold" aria-label="Not revealed yet">
                  ?
                </p>
              )}
              <div className="tv-step w-full pt-3" style={{ height: `${STEP[place]}rem`, borderColor: current ? "var(--color-gold)" : undefined }}>
                <span className={cx("font-display text-[3.2rem] leading-none font-extrabold", current ? "text-gold" : "text-mute")}>{ordinal(place)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Winner                                                              */
/* ------------------------------------------------------------------ */

const CONFETTI_COLOURS = ["var(--color-gold)", "var(--color-coral)", "var(--color-mint)", "var(--color-sky)", "var(--color-violet)"];

/** Confetti over the whole screen. Left out entirely when motion is reduced. */
export function Confetti() {
  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden" aria-hidden>
      {Array.from({ length: 72 }, (_, i) => (
        <span
          key={i}
          className="tv-confetti"
          style={{
            left: `${(i * 37 + 11) % 100}%`,
            background: CONFETTI_COLOURS[i % CONFETTI_COLOURS.length],
            animationDelay: `${BEAT_TIMING.drumRoll + ((i * 53) % 34) / 10}s`,
            ...vars({ "--drift": `${((i * 29) % 21) - 10}vw`, "--spin": `${360 + ((i * 97) % 720)}deg` }),
          }}
        />
      ))}
    </div>
  );
}

function VerdictLine({ verdict, delay }: { verdict: ProphecyVerdict; delay: number }) {
  if (verdict.outcome === "defied") {
    // The biggest moment the prophecy can produce: the stamp says it, the line spells it out.
    return (
      <li className="animate-rise flex flex-col items-center gap-5" style={after(delay)}>
        <Stamp tone="gold" at={delay + 0.3} size={3.6} tilt="-2deg" className="relative">
          Defied the prophecy
        </Stamp>
        <p className="text-[2rem] leading-snug font-extrabold text-balance">
          <span aria-hidden>📜 </span>
          <Name id={verdict.id} /> was doomed to finish last, and won the whole thing.
        </p>
      </li>
    );
  }
  return (
    <li className="animate-rise rounded-[1.1rem] bg-white/10 px-6 py-2 text-[1.8rem] leading-snug font-bold text-balance" style={after(delay)}>
      <span aria-hidden>📜 </span>
      {verdict.outcome === "fulfilled" ? (
        <>
          The prophecy is fulfilled. <Name id={verdict.id} /> finished last, exactly as foretold.
        </>
      ) : (
        <>
          <Name id={verdict.id} /> escaped the prophecy and finished {ordinalWord(verdict.place)}.
        </>
      )}
    </li>
  );
}

function WinnerBeat({ beat }: { beat: BeatOf<"winner"> }) {
  const { who } = useTv();
  const T = BEAT_TIMING;
  const many = beat.rows.length > 1;
  const crowd = beat.rows.length > 3;
  const solo = many ? null : beat.rows[0];
  const champ = solo ? who(solo.id) : null;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      {!solo && <p className="font-display animate-drop text-[2.6rem] font-extrabold">Your co-champions…</p>}
      {solo && champ ? (
        // One champion: crowned portrait on the left, the name as big as the screen allows.
        <div className="flex max-w-full items-center justify-center gap-8">
          <span className="animate-pop flex shrink-0 flex-col items-center" style={after(T.drumRoll)}>
            <Character index={champ.avatar} mood="win" crowned label={`${champ.name}, wearing a crown`} style={{ fontSize: "15rem", marginTop: "1.5rem" }} />
          </span>
          <span className="flex min-w-0 flex-col items-start gap-1 text-left">
            <span className="font-display animate-drop text-[2.4rem] font-extrabold">And your champion is…</span>
            <span
              className="font-display animate-pop flex max-w-full items-center leading-none font-extrabold"
              style={{ ...after(T.drumRoll), transformOrigin: "left center", fontSize: sizeFor(champ.name.length, [[8, 7.5], [11, 6.2]], 5) }}
            >
              <span className="truncate py-[0.06em]">{champ.name}</span>
              {champ.doomed && (
                <span className="text-[0.5em]">
                  <DoomMark />
                </span>
              )}
            </span>
            <span className="font-display animate-rise text-gold tabular text-[3.2rem] leading-none font-extrabold" style={after(T.drumRoll + 0.3)}>
              {fmt(solo.score)} <span className="text-[0.6em]">points</span>
            </span>
          </span>
        </div>
      ) : (
        <ul className="animate-pop flex flex-wrap items-start justify-center gap-x-12 gap-y-3" style={after(T.drumRoll)}>
          {beat.rows.map((row) => (
            <li key={row.id} className="flex flex-col items-center gap-1">
              <Actor id={row.id} mood="win" crowned size={crowd ? 6.4 : 9.5} nameSize={crowd ? 1.9 : 2.8} />
              <span className="font-display text-gold tabular leading-none font-extrabold" style={{ fontSize: crowd ? "1.9rem" : "2.4rem" }}>
                {fmt(row.score)} <span className="text-[0.6em]">points</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {beat.verdicts.length > 0 && (
        <ul className="mt-1 flex flex-col items-center gap-3">
          {beat.verdicts.map((v, i) => (
            <VerdictLine key={v.id} verdict={v} delay={T.verdicts + i * 0.5} />
          ))}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function Finale() {
  const { view } = useTv();
  const beat = view.beats.at(-1);
  if (!beat) return null;
  const seq = view.seq;
  switch (beat.t) {
    case "quote":
      return <QuoteBeat key={view.seq} beat={beat} />;
    case "bonds":
      return <BondsBeat key={view.seq} beat={beat} />;
    case "award":
      return <AwardBeat key={seq} beat={beat} index={view.beats.filter((b) => b.t === "award").length - 1} />;
    case "prophecyVotes":
      return <ProphecyBeat key={seq} beat={beat} />;
    case "places":
      return <PlacesBeat key={seq} beat={beat} />;
    case "podium":
      return <PodiumBeat key={seq} beat={beat} all={view.beats} />;
    case "winner":
      return <WinnerBeat key={seq} beat={beat} />;
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/* Done                                                                */
/* ------------------------------------------------------------------ */

const OUTCOME_WORDS: Record<ProphecyVerdict["outcome"], string> = {
  fulfilled: "came last, as foretold",
  escaped: "escaped it",
  defied: "defied it and won",
};

export function Done({ actions, onShelf }: { actions: HostActions; onShelf?: () => void }) {
  const { view, isHost } = useTv();
  const rows: StandingRow[] = [];
  const awards: BeatOf<"award">[] = [];
  let verdicts: ProphecyVerdict[] = [];
  for (const b of view.beats) {
    if (b.t === "places" || b.t === "podium" || b.t === "winner") rows.push(...b.rows);
    if (b.t === "award") awards.push(b);
    if (b.t === "winner") verdicts = b.verdicts;
  }
  rows.sort((a, b) => a.place - b.place);
  const n = rows.length;
  const size = n <= 4 ? 2.1 : n <= 6 ? 1.75 : n <= 8 ? 1.45 : 1.25;
  const winners = rows.filter((r) => r.place === 1).map((r) => r.id as PlayerId);

  return (
    <div className="grid flex-1 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-8">
      <section className="flex flex-col gap-3" aria-label="Final standings">
        <h1 className="font-display animate-drop font-extrabold" style={{ fontSize: n > 8 ? "2.1rem" : "3rem" }}>
          {winners.length > 0 ? (
            <>
              <Names ids={winners} className="text-gold" /> {winners.length > 1 ? "win" : "wins"}.
            </>
          ) : (
            "Final standings"
          )}
        </h1>
        <ol className="flex flex-col" style={{ gap: n > 8 ? "0.28rem" : n > 6 ? "0.4rem" : "0.55rem" }}>
          {rows.map((row) => (
            <StandingLine key={row.id} row={row} size={size} tight={n > 8} last={n > 2 && row === rows[n - 1]} />
          ))}
        </ol>
      </section>

      <div className="flex flex-col gap-4">
        {(awards.length > 0 || verdicts.length > 0) && (
          <section className="card flex flex-col gap-2 p-5" aria-label="Awards">
            <h2 className="tv-eyebrow">Tonight&apos;s honours</h2>
            <ul className="flex flex-col gap-[0.45rem] text-[1.3rem] leading-tight">
              {awards.map((a) => (
                <li key={a.id} className="flex items-baseline gap-2">
                  <span aria-hidden>{a.emoji}</span>
                  <span className="font-extrabold whitespace-nowrap">{a.title}</span>
                  <span className="text-mute min-w-0">
                    <Names ids={a.winners} />
                  </span>
                </li>
              ))}
              {verdicts.map((v) => (
                <li key={v.id} className="flex items-baseline gap-2">
                  <span aria-hidden>📜</span>
                  <span className="font-extrabold whitespace-nowrap">The Prophecy</span>
                  <span className="text-mute min-w-0">
                    <Name id={v.id} /> {OUTCOME_WORDS[v.outcome]}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="flex flex-col gap-3">
          {isHost && (
            <button
              type="button"
              data-testid="host-again"
              className="btn btn-gold btn-block tv-big"
              disabled={actions.busy.has("again")}
              onClick={() => void actions.act({ type: "again" })}
            >
              Play again, same players
            </button>
          )}
          {onShelf ? (
            <button type="button" data-testid="host-shelf" className="btn btn-ghost btn-block" style={{ fontSize: "1.25rem" }} onClick={onShelf}>
              Play something else
            </button>
          ) : (
            <Link href="/" className="btn btn-ghost btn-block" style={{ fontSize: "1.25rem" }}>
              Back to the start
            </Link>
          )}
          <div className="flex items-center justify-between gap-6">
            <p className="text-mute text-[1.3rem] leading-snug">New questions next time. The game remembers what it has asked you.</p>
            <RooLockup className="shrink-0 text-[1.35rem]" />
          </div>
        </div>
      </div>
    </div>
  );
}
