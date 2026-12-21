"use client";

/** Trust Fall: bet on a brain from the category alone, then everyone answers. */

import { POINTS } from "@/game/constants";
import type { Beat, PlayerId, RoundView, TrustView } from "@/game/types";
import { cx, fmt } from "@/components/ui";
import { Actor, after, Letter, Mini, Name, PhoneCue, plural, sizeFor, Tag, TimedHead, useLater, useTv, vars } from "./bits";
import { BEAT_TIMING } from "./hooks";
import { Scores } from "./Scores";

type TrustRoundView = RoundView & TrustView;
type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;

/** Who is counting on whom: each trusted brain with its backers, and the players backing themselves. */
function bets(round: TrustRoundView): { brains: Array<{ id: PlayerId; backers: PlayerId[]; self: boolean }>; solo: PlayerId[] } {
  const trusts = round.trusts ?? {};
  const backers = new Map<PlayerId, PlayerId[]>();
  const selfBet = new Set<PlayerId>();
  for (const p of round.participants) {
    const target = trusts[p] ?? p;
    if (target === p) selfBet.add(p);
    else backers.set(target, [...(backers.get(target) ?? []), p]);
  }
  const brains = [...backers.entries()]
    .map(([id, list]) => ({ id, backers: list, self: selfBet.has(id) }))
    .sort((a, b) => b.backers.length - a.backers.length);
  const solo = round.participants.filter((p) => selfBet.has(p) && !backers.has(p));
  return { brains, solo };
}

function BetBoard({ round, compact }: { round: TrustRoundView; compact?: boolean }) {
  const { brains, solo } = bets(round);
  const size = compact ? 1.25 : 1.3;
  return (
    <section aria-label="Who is counting on whom" className="flex flex-wrap items-center gap-x-3 gap-y-2" style={{ fontSize: `${size}rem` }}>
      <h2 className="tv-eyebrow mr-1" style={{ fontSize: `${size}rem` }}>
        <span aria-hidden>🤝 </span>The bets
      </h2>
      {brains.map((b, i) => (
        <p key={b.id} className="pill tv-bet animate-pop stagger" style={vars({ "--i": i })}>
          <Tag id={b.id} />
          <span className="text-mute font-bold">backed by</span>
          <span className="flex items-center gap-[0.2em]">
            {b.backers.map((id) => (
              <Mini key={id} id={id} size={size * 0.85} />
            ))}
          </span>
          {b.self && <span className="text-mute font-bold">and themselves</span>}
        </p>
      ))}
      {solo.length > 0 && (
        <p className="pill tv-bet animate-pop stagger" style={vars({ "--i": brains.length })}>
          <span className="flex items-center gap-[0.2em]">
            {solo.map((id) => (
              <Mini key={id} id={id} size={size * 0.85} />
            ))}
          </span>
          <span className="font-bold">
            {solo.length === 1 ? (
              <>
                <Name id={solo[0]} /> backs themselves
              </>
            ) : (
              <>back themselves</>
            )}
          </span>
        </p>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Steps                                                               */
/* ------------------------------------------------------------------ */

function Bet({ round }: { round: TrustRoundView }) {
  return (
    <div className="flex flex-1 flex-col gap-4">
      <TimedHead>
        <p className="tv-eyebrow" style={{ fontSize: "2rem", letterSpacing: "0.3em" }}>
          CATEGORY
        </p>
        <h1
          className="font-display text-gold animate-pop mt-3 font-extrabold text-balance"
          style={{ fontSize: sizeFor(round.category.length, [[10, 9], [16, 7.5], [22, 6]], 4.8), transformOrigin: "left center" }}
        >
          {round.category}
        </h1>
      </TimedHead>
      {round.category.length <= 16 && (
        <ul className="flex flex-1 items-center justify-center gap-x-3" aria-label="The brains on offer">
          {round.participants.map((id, i) => (
            <li key={id} className="animate-pop stagger min-w-0" style={vars({ "--i": i })}>
              <Actor
                id={id}
                mood={(["think", "happy", "idle", "sly"] as const)[i % 4]}
                size={round.participants.length > 8 ? 4.6 : round.participants.length > 6 ? 5.6 : 6.8}
                nameSize={round.participants.length > 6 ? 1.25 : 1.5}
              />
            </li>
          ))}
        </ul>
      )}
      <div className="mt-auto flex flex-col items-start gap-3 pb-2">
        <p className="font-display text-[3.4rem] font-extrabold">Whose brain do you trust?</p>
        <PhoneCue size={2.2}>Bet on your phone. You can bet on yourself.</PhoneCue>
      </div>
    </div>
  );
}

function Options({
  round,
  reveal,
}: {
  round: TrustRoundView;
  /** Present once the answer is out. */
  reveal?: BeatOf<"trustAnswer">;
}) {
  const T = BEAT_TIMING;
  const landed = useLater(reveal ? T.trustAnswer : 0);
  const options = round.options ?? [];
  const longest = Math.max(0, ...options.map((o) => o.length));
  // A big room needs the height for its bets, so the tiles give a little back.
  const crowd = round.participants.length > 6;
  return (
    <ol className="grid grid-cols-2 gap-x-4 gap-y-3" style={{ fontSize: sizeFor(longest, crowd ? [[28, 2.05]] : [[18, 2.4], [28, 2.1]], 1.8) }}>
      {options.map((text, i) => {
        const correct = reveal?.correct === i;
        const chose = reveal ? Object.keys(reveal.answers).filter((id) => reveal.answers[id] === i) : [];
        return (
          <li
            key={i}
            className={cx("tv-tile", crowd ? "min-h-[4.1rem]" : "min-h-[4.6rem]", !reveal && "animate-pop stagger", correct && "tv-turn-mint")}
            style={reveal ? after(T.trustAnswer) : vars({ "--i": i })}
          >
            {/* Wrong answers step back, but the faces on them stay bright. */}
            <span
              className={cx("flex min-w-0 flex-1 items-center gap-[0.6em]", reveal && !correct && "tv-step-back")}
              style={reveal ? after(T.trustAnswer) : undefined}
            >
              <Letter i={i} />
              <span className="min-w-0 flex-1">
                {text}
                {correct && <span className="sr-only"> (correct)</span>}
              </span>
            </span>
            {chose.length > 0 && (
              <span className="flex shrink-0 flex-wrap items-center justify-end gap-[0.25rem]" style={{ maxWidth: "13rem" }}>
                {chose.map((id) => (
                  <Mini key={id} id={id} size={chose.length > 5 ? 1.05 : 1.35} mood={!landed ? "think" : correct ? "win" : "sad"} />
                ))}
              </span>
            )}
            {correct && (
              <span className="animate-pop font-display shrink-0 text-[1.1em] font-extrabold" style={after(T.trustAnswer)} aria-hidden>
                ✓
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function Question({ round }: { round: TrustRoundView }) {
  const q = round.question ?? "";
  return (
    <h1 className="font-display font-extrabold text-pretty" style={{ fontSize: sizeFor(q.length, [[60, 3.1], [100, 2.6], [135, 2.3]], 2), lineHeight: 1.14 }}>
      {q}
    </h1>
  );
}

function AnswerStep({ round }: { round: TrustRoundView }) {
  // Ten players can fill three lines with bets, so the instruction moves up beside the category.
  const crowd = round.participants.length > 6;
  return (
    <div className="flex flex-1 flex-col gap-3">
      <BetBoard round={round} />
      <TimedHead clock={6}>
        <p className="tv-eyebrow flex flex-wrap items-baseline gap-x-5">
          <span>{round.category}</span>
          {crowd && (
            <span className="text-paper">
              <span aria-hidden>📱 </span>Answer on your phone. No conferring.
            </span>
          )}
        </p>
        <div className="mt-1">
          <Question round={round} />
        </div>
      </TimedHead>
      <div className="flex flex-1 flex-col justify-center">
        <Options round={round} />
      </div>
      {!crowd && (
        <div>
          <PhoneCue size={1.5}>Answer on your phone. No conferring.</PhoneCue>
        </div>
      )}
    </div>
  );
}

/** "3 people bet on Maya. Maya got it right." for the most trusted brain. */
function Verdict({ round, beat }: { round: TrustRoundView; beat: BeatOf<"trustAnswer"> }) {
  const { who } = useTv();
  const { brains, solo } = bets(round);
  if (brains.length === 0) {
    const right = solo.filter((id) => beat.answers[id] === beat.correct).length;
    return (
      <p>
        Everyone backed themselves. {right === 0 ? "Nobody was right to." : right === solo.length ? "And everyone was right to." : `${right} of ${solo.length} were right to.`}
      </p>
    );
  }
  const most = brains[0].backers.length;
  const stars = brains.filter((b) => b.backers.length === most).slice(0, 2);
  return (
    <>
      {stars.map((b) => {
        const answer = beat.answers[b.id];
        const right = answer === beat.correct;
        return (
          <p key={b.id}>
            {plural(most, "person", "people")} bet on <Name id={b.id} className="text-gold" />.{" "}
            {right ? (
              <span className="text-mint">
                {who(b.id).name} got it right. <span className="font-display">+{fmt(POINTS.trustPaid * round.mult)}</span> for the faithful.
              </span>
            ) : answer === null || answer === undefined ? (
              <span className="text-coral">…and {who(b.id).name} did not answer.</span>
            ) : (
              <span className="text-coral">…and {who(b.id).name} let them down.</span>
            )}
          </p>
        );
      })}
    </>
  );
}

function AnswerBeat({ round, beat }: { round: TrustRoundView; beat: BeatOf<"trustAnswer"> }) {
  const T = BEAT_TIMING;
  const silent = Object.keys(beat.answers).filter((id) => beat.answers[id] === null);
  // The brain most people bet on takes the stage for the verdict.
  const star = bets(round).brains[0];
  return (
    <div className="flex flex-1 flex-col gap-3">
      <div>
        <p className="tv-eyebrow">{round.category}</p>
        <div className="mt-1">
          <Question round={round} />
        </div>
      </div>
      <Options round={round} reveal={beat} />
      <div className="animate-rise flex flex-1 items-center gap-6" style={after(T.trustAnswer + 0.5)}>
        {star && <Actor id={star.id} size={7} nameSize={1.4} mood={beat.answers[star.id] === beat.correct ? "win" : "shock"} className="shrink-0" />}
        <div className="flex min-w-0 flex-1 flex-col gap-2 text-[1.9rem] leading-snug font-extrabold">
        <Verdict round={round} beat={beat} />
        {silent.length > 0 && (
          <p className="text-mute flex flex-wrap items-center gap-x-3 gap-y-1 text-[1.4rem]">
            <span>No answer:</span>
            {silent.map((id) => (
              <Tag key={id} id={id} />
            ))}
          </p>
        )}
        {beat.note && (
          <p className="text-mute text-[1.6rem] leading-snug font-normal italic">
            <span aria-hidden className="not-italic">
              🎙️{" "}
            </span>
            {beat.note}
          </p>
        )}
        </div>
      </div>
      {/* The bets were on screen a moment ago. In a big room the tiles and the verdict carry the story. */}
      {round.participants.length <= 6 && <BetBoard round={round} compact />}
    </div>
  );
}

export function TrustRound({ round }: { round: TrustRoundView }) {
  const { view } = useTv();
  if (round.step === "trust") return <Bet round={round} />;
  if (round.step === "answer") return <AnswerStep round={round} />;
  const beat = round.beats.at(-1);
  if (!beat) return null;
  if (beat.t === "scores") return <Scores key={view.seq} deltas={beat.deltas} />;
  if (beat.t === "trustAnswer") return <AnswerBeat key={view.seq} round={round} beat={beat} />;
  return null;
}
