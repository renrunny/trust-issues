"use client";

/** Before the first question: the prophecy vote, its result, and the one-minute rules. */

import type { PlayerId } from "@/game/types";
import { Avatar, cx } from "@/components/ui";
import { after, Face, PhoneCue, Stamp, TimedHead, useTv, vars } from "./bits";
import { BEAT_TIMING } from "./hooks";

/* ------------------------------------------------------------------ */
/* The Prophecy                                                        */
/* ------------------------------------------------------------------ */

export function ProphecyVote() {
  const { view } = useTv();
  const voted = new Set(view.prophecy?.voted ?? []);
  const players = view.players.filter((p) => p.role === "player");
  const many = players.length > 6;
  return (
    <div className="flex flex-1 flex-col gap-4">
      <TimedHead>
        <h1 className="font-display text-gold text-[5.5rem] font-extrabold">
          <span aria-hidden>📜 </span>The Prophecy
        </h1>
        <p className="font-display mt-3 text-[2.9rem] font-extrabold text-balance">Before we begin: who is doomed to finish last?</p>
      </TimedHead>
      <div>
        <PhoneCue>Vote on your phone.</PhoneCue>
      </div>
      <ul className="my-auto flex flex-wrap items-start justify-center gap-x-7 gap-y-3" aria-label="Who has voted">
        {players.map((p, i) => (
          <li key={p.id} className="animate-pop stagger" style={vars({ "--i": i })}>
            <Face
              id={p.id}
              size={many ? 2.2 : 2.9}
              nameSize={many ? 1.25 : 1.5}
              tick={voted.has(p.id)}
              ring={voted.has(p.id) ? "var(--color-mint)" : undefined}
              note={
                <span className={cx("text-[1.25rem] leading-none font-bold", voted.has(p.id) ? "text-mint" : "text-mute")}>
                  {voted.has(p.id) ? "voted" : "thinking…"}
                </span>
              }
            />
          </li>
        ))}
      </ul>
      <p className="text-mute text-center text-[1.35rem]">It is only a prediction. Everyone plays the same fair game.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Who is doomed                                                       */
/* ------------------------------------------------------------------ */

export function DoomedBeat({ ids }: { ids: PlayerId[] }) {
  const { who } = useTv();
  const T = BEAT_TIMING;

  if (ids.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
        <p className="animate-drop text-[6rem] leading-none" aria-hidden>
          🤷
        </p>
        <h1 className="font-display animate-rise max-w-[60rem] text-[4.5rem] font-extrabold text-balance">
          The room could not agree on a victim.
        </h1>
        <p className="font-display text-gold animate-rise text-[3.5rem] font-extrabold" style={after(0.6)}>
          Nobody is doomed. Yet.
        </p>
      </div>
    );
  }

  const two = ids.length > 1;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <p className="animate-drop text-mute text-[2.75rem] font-bold">The room has spoken.</p>
      <div className="flex items-center justify-center gap-10">
        {ids.map((id, i) => (
          <Avatar
            key={id}
            index={who(id).avatar}
            ring="var(--color-coral)"
            className="animate-pop stagger"
            style={{ fontSize: two ? "3.8rem" : "5rem", ...vars({ "--i": i * 2 + 3 }) }}
          />
        ))}
      </div>
      <h1 className="font-display flex flex-wrap items-center justify-center gap-x-[0.35em] gap-y-2 font-extrabold" style={{ fontSize: two ? "3.8rem" : "5.5rem" }}>
        <span className="animate-rise" style={after(0.4)}>
          {ids.map((id, i) => (
            <span key={id}>
              {i > 0 && " and "}
              {who(id).name}
            </span>
          ))}{" "}
          {two ? "are" : "is"}
        </span>
        <Stamp tone="coral" at={T.doomStamp} size={two ? 4.2 : 6}>
          Doomed
        </Stamp>
      </h1>
      <p className="font-display text-gold animate-rise text-[2.9rem] font-extrabold" style={after(T.doomStamp + 0.7)}>
        Prove them wrong.
      </p>
      <p className="text-mute animate-fade text-[1.35rem]" style={after(T.doomStamp + 1.1)}>
        The 💀 badge is only for show. It never changes anyone&apos;s score.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* How to play                                                         */
/* ------------------------------------------------------------------ */

const ROUNDS = [
  { emoji: "🤥", name: "Fib", line: "Invent a fake answer. Then spot the real one.", tone: "var(--color-coral)" },
  { emoji: "🔮", name: "Read the Room", line: "Answer honestly. Then guess what the room said.", tone: "var(--color-violet)" },
  { emoji: "🧠", name: "Trust Fall", line: "See the category. Bet on a brain. Then answer.", tone: "var(--color-sky)" },
  { emoji: "🗡️", name: "The Dilemma", line: "One secret choice each. Play nice, or stab.", tone: "var(--color-gold)" },
] as const;

/** The four rounds as tiles plus the two things everyone must know. Used by the opening and the menu. */
export function HowToTiles() {
  const { view } = useTv();
  const points =
    view.settings.length === "short" ? "Points double in the final round." : "Points double in round 2 and triple in the final.";
  return (
    <div className="flex flex-col gap-5">
      <ol className="grid grid-cols-4 gap-4">
        {ROUNDS.map((r, i) => (
          <li
            key={r.name}
            className="card animate-rise stagger flex flex-col items-center gap-2 px-4 py-5 text-center"
            style={{ borderColor: r.tone, ...vars({ "--i": i * 2 }) }}
          >
            <span className="text-[4.6rem] leading-none" aria-hidden>
              {r.emoji}
            </span>
            <h3 className="font-display text-[2.2rem] font-extrabold">{r.name}</h3>
            <p className="text-[1.5rem] leading-snug text-balance">{r.line}</p>
          </li>
        ))}
      </ol>
      <div className="grid grid-cols-2 gap-4">
        <p className="animate-rise flex items-center gap-4 rounded-[1.2rem] bg-white/10 px-5 py-3 text-[1.7rem] leading-tight font-bold" style={after(0.9)}>
          <span className="text-[2.4rem]" aria-hidden>
            📈
          </span>
          {points}
        </p>
        <p className="animate-rise flex items-center gap-4 rounded-[1.2rem] bg-white/10 px-5 py-3 text-[1.7rem] leading-tight font-bold" style={after(1.0)}>
          <span className="text-[2.4rem]" aria-hidden>
            🤫
          </span>
          Your phone is secret. Keep it to yourself.
        </p>
      </div>
    </div>
  );
}

export function HowToBeat() {
  return (
    <div className="flex flex-1 flex-col justify-center gap-6">
      <div className="flex items-end justify-between gap-6">
        <h1 className="font-display animate-drop shrink-0 text-[3.6rem] font-extrabold whitespace-nowrap">How this works</h1>
        <p className="text-mute animate-fade pb-1 text-right text-[1.6rem] leading-snug text-balance">
          Four kinds of round. One question behind all of them: <strong className="text-paper">who do you believe?</strong>
        </p>
      </div>
      <HowToTiles />
    </div>
  );
}
