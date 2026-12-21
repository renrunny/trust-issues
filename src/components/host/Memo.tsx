"use client";

/**
 * Wrong Memo: everyone answers the same question, except one person who was
 * quietly given a different one. The TV shows the question only after the
 * answers are in, so the odd one out finds out along with everybody else.
 */

import { POINTS } from "@/game/constants";
import type { Beat, MemoView, PlayerId, RoundView } from "@/game/types";
import { GameBadge } from "@/components/games";
import { Avatar, cx, fmt } from "@/components/ui";
import { Actor, after, DoomMark, Mini, Name, Names, PhoneCue, sizeFor, Stamp, TimedHead, useTv, vars } from "./bits";
import { BEAT_TIMING } from "./hooks";
import { Scores } from "./Scores";

type MemoRoundView = RoundView & MemoView;
type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;

/** How big the figures can be so that everyone fits on one row. */
export function castSize(n: number, biggest = 10): number {
  return Math.min(biggest, 62 / Math.max(1, n) - 0.4);
}

function Write({ round }: { round: MemoRoundView }) {
  const done = new Set(round.done);
  const size = castSize(round.participants.length);
  return (
    <div className="flex flex-1 flex-col gap-3">
      <TimedHead>
        <h1 className="font-display animate-drop flex items-center gap-5 text-[5.4rem] font-extrabold">
          <GameBadge kind="memo" />
          Check your phone.
        </h1>
        <p className="font-display animate-rise mt-2 text-[2.7rem] leading-tight font-extrabold text-balance" style={after(0.4)}>
          You all got the same question. <span className="text-coral">Except one of you.</span>
        </p>
      </TimedHead>
      <ul className="my-auto flex items-end justify-center" aria-label="Who has answered">
        {round.participants.map((id, i) => (
          <li key={id} className="animate-pop stagger min-w-0" style={vars({ "--i": i })}>
            <Actor
              id={id}
              size={size}
              mood={done.has(id) ? "sly" : "think"}
              note={<span className={cx("text-[1.25rem] leading-none font-bold", done.has(id) ? "text-mint" : "text-mute")}>{done.has(id) ? "handed in" : "writing…"}</span>}
            />
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-5">
        <PhoneCue size={2}>Answer on your phone. Don&apos;t read anything out.</PhoneCue>
        <p className="text-mute text-[1.4rem] font-bold">The odd one out has no idea it&apos;s them.</p>
      </div>
    </div>
  );
}

/** Everyone's answer, side by side. */
function Answers({ round, mark }: { round: MemoRoundView; mark?: { odd: PlayerId } }) {
  const { who } = useTv();
  const answers = round.answers ?? {};
  const n = round.participants.length;
  const cols = n <= 4 ? 2 : n <= 9 ? 3 : 4;
  const longest = Math.max(0, ...Object.values(answers).map((a) => a.length));
  const size = n <= 6 ? sizeFor(longest, [[16, 2.4], [26, 2]], 1.75) : sizeFor(longest, [[16, 1.9], [26, 1.6]], 1.4);
  return (
    <ul className="grid auto-rows-fr gap-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }} aria-label="The answers">
      {round.participants.map((id, i) => {
        const p = who(id);
        const text = answers[id];
        return (
          <li
            key={id}
            className="tv-tile animate-pop stagger"
            style={{ padding: "0.55rem 0.9rem", ...(mark?.odd === id ? { borderColor: "var(--color-coral)" } : {}), ...vars({ "--i": i, "--step": "110ms" }) }}
          >
            <Avatar index={p.avatar} className="text-[1.7rem]" />
            <span className="flex min-w-0 flex-col">
              <span className="text-mute truncate text-[1.25rem] leading-tight font-bold">
                {p.name}
                {p.doomed && <DoomMark />}
              </span>
              <span className={cx("leading-tight font-extrabold", !text && "text-mute italic")} style={{ fontSize: size, overflowWrap: "anywhere" }}>
                {text ?? "said nothing"}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function Vote({ round }: { round: MemoRoundView }) {
  const question = round.question ?? "";
  return (
    <div className="flex flex-1 flex-col gap-4">
      <TimedHead>
        <p className="tv-eyebrow">The question was</p>
        <h1
          className="font-display animate-rise mt-1 font-extrabold text-balance"
          style={{ fontSize: sizeFor(question.length, [[45, 4], [75, 3.3]], 2.7), lineHeight: 1.1 }}
        >
          {question}
        </h1>
      </TimedHead>
      <div className="my-auto">
        <Answers round={round} />
      </div>
      <div className="flex items-center gap-5">
        <PhoneCue className="shrink-0" size={1.9}>
          Argue out loud. Then accuse someone.
        </PhoneCue>
        <p className="text-[1.5rem] leading-snug font-bold">
          One of these people <span className="text-coral">answered something else.</span>
        </p>
      </div>
    </div>
  );
}

/** Accusers pile up under whoever they pointed at. */
function VotesBeat({ round, beat }: { round: MemoRoundView; beat: BeatOf<"memoVotes"> }) {
  const against = new Map<PlayerId, PlayerId[]>();
  for (const [voter, target] of Object.entries(beat.votes)) against.set(target, [...(against.get(target) ?? []), voter]);
  const most = Math.max(0, ...[...against.values()].map((v) => v.length));
  const size = castSize(round.participants.length, 9);
  let order = 0;
  return (
    <div className="flex flex-1 flex-col gap-3">
      <h1 className="font-display animate-drop text-center text-[4rem] font-extrabold">
        {most === 0 ? "Nobody accused anybody." : "The fingers point at…"}
      </h1>
      <ul className="my-auto flex items-end justify-center" aria-label="Who was accused">
        {round.participants.map((id, i) => {
          const accusers = against.get(id) ?? [];
          const hot = most > 0 && accusers.length === most;
          return (
            <li key={id} className="flex min-w-0 flex-col items-center gap-2">
              <span className="flex min-h-[2.6rem] flex-wrap-reverse items-end justify-center gap-1" style={{ maxWidth: `${size + 1}rem` }}>
                {accusers.map((a) => (
                  <Mini key={a} id={a} size={1.3} mood="point" className="animate-drop" style={after(0.5 + order++ * 0.16)} />
                ))}
              </span>
              <span className="animate-pop stagger" style={vars({ "--i": i })}>
                <Actor
                  id={id}
                  size={size}
                  mood={hot ? "shock" : accusers.length ? "think" : "idle"}
                  note={
                    <span className={cx("font-display tabular text-[1.7rem] leading-none font-extrabold", hot ? "text-coral" : "text-mute")}>
                      {accusers.length === 0 ? "clear" : accusers.length === 1 ? "1 finger" : `${accusers.length} fingers`}
                    </span>
                  }
                />
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function RevealBeat({ round, beat }: { round: MemoRoundView; beat: BeatOf<"memoReveal"> }) {
  const T = BEAT_TIMING;
  const { oddId, spotted, fooled } = beat;
  if (oddId === null) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <GameBadge kind="memo" style={{ fontSize: "8rem" }} />
        <h1 className="font-display animate-drop text-[4.5rem] font-extrabold text-balance">The odd one out has left the building.</h1>
        <p className="animate-rise text-[2rem] font-bold">Suspicious to the end. No points this time.</p>
      </div>
    );
  }
  const answer = round.answers?.[oddId];
  const away = fooled.length > spotted.length;
  const voters = spotted.length + fooled.length;
  const blend = answer && fooled.length ? Math.round((POINTS.memoBlend * fooled.length) / voters / 10) * 10 * round.mult : 0;
  return (
    <div className="flex flex-1 flex-col">
    <h1 className="font-display animate-drop text-[2.9rem] font-extrabold">The wrong memo went to…</h1>
    <div className="grid flex-1 grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] items-center gap-8">
      <div className="flex flex-col items-center gap-1 text-center">
        <div className="animate-pop relative" style={after(T.memoName)}>
          <Actor id={oddId} size={14} nameSize={3} mood={away ? "win" : "shock"} />
        </div>
        <Stamp tone={away ? "coral" : "mint"} at={T.memoStamp} size={2.9} tilt="-5deg" className="relative -mt-2">
          {away ? "Got away" : "Busted"}
        </Stamp>
      </div>
      <div className="flex flex-col gap-4">
        <section className="card animate-rise flex flex-col gap-1 p-6" style={{ borderColor: "var(--color-coral)", ...after(T.memoStamp + 0.5) }}>
          <h2 className="tv-eyebrow" style={{ color: "var(--color-coral)" }}>
            Their question was
          </h2>
          <p className="font-display text-[2.7rem] leading-tight font-extrabold text-balance">{beat.question}</p>
          <p className="mt-1 text-[1.8rem] leading-snug font-bold">
            {answer ? (
              <>
                Hence “<span className="text-gold">{answer}</span>”.
              </>
            ) : (
              <span className="text-mute">They wrote nothing at all.</span>
            )}
          </p>
        </section>
        <div className="animate-rise flex flex-col gap-3 text-[1.7rem] font-bold" style={after(T.memoStamp + 1.1)}>
          {spotted.length > 0 ? (
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {spotted.map((id) => (
                <Mini key={id} id={id} size={1.5} mood="happy" ring="var(--color-mint)" />
              ))}
              <span>
                <Names ids={spotted} /> saw it
              </span>
              <span className="font-display text-mint font-extrabold">+{fmt(POINTS.memoSpot * round.mult)}</span>
            </p>
          ) : (
            <p>Not one of you spotted it.</p>
          )}
          {blend > 0 && (
            <p>
              <Name id={oddId} /> fooled {fooled.length} of {voters} <span className="font-display text-mint font-extrabold">+{fmt(blend)}</span>
            </p>
          )}
        </div>
      </div>
    </div>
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
  if (beat.t === "memoReveal") return <RevealBeat key={view.seq} round={round} beat={beat} />;
  return null;
}
