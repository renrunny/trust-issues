"use client";

/**
 * Straight Face: write the funniest answer, vote for the best, then work out
 * who wrote the winner while they try very hard not to smile.
 */

import { POINTS } from "@/game/constants";
import type { Beat, FaceView, PlayerId, RoundView } from "@/game/types";
import { GameBadge } from "@/components/games";
import { fmt } from "@/components/ui";
import { Actor, after, Letter, Mini, Name, Names, PhoneCue, plural, sizeFor, Stamp, TimedHead, useTv, vars } from "./bits";
import { BEAT_TIMING } from "./hooks";
import { castSize } from "./Memo";
import { Scores } from "./Scores";

type FaceRoundView = RoundView & FaceView;
type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;

function Setup({ prompt, big }: { prompt: string; big?: boolean }) {
  return (
    <h1
      className="font-display animate-rise font-extrabold text-balance"
      style={{
        fontSize: big ? sizeFor(prompt.length, [[45, 5], [75, 4.2]], 3.5) : sizeFor(prompt.length, [[60, 2.6], [90, 2.2]], 1.9),
        lineHeight: 1.1,
      }}
    >
      {prompt}
    </h1>
  );
}

function Write({ round }: { round: FaceRoundView }) {
  const done = new Set(round.done);
  return (
    <div className="flex flex-1 flex-col gap-3">
      <TimedHead>
        <p className="tv-eyebrow">Finish the thought</p>
        <div className="mt-2">
          <Setup prompt={round.prompt} big />
        </div>
      </TimedHead>
      <ul className="my-auto flex items-end justify-center" aria-label="Who has written something">
        {round.participants.map((id, i) => (
          <li key={id} className="animate-pop stagger min-w-0" style={vars({ "--i": i })}>
            <Actor id={id} size={castSize(round.participants.length, 8.5)} mood={done.has(id) ? "happy" : "think"} />
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-5">
        <PhoneCue size={2}>Write something funny on your phone.</PhoneCue>
        <p className="text-mute text-[1.4rem] font-bold">
          Every laugh pays <strong className="text-gold">{fmt(POINTS.faceVote * round.mult)}</strong>. Don&apos;t let on which one is yours.
        </p>
      </div>
    </div>
  );
}

/** A joke on its card. The letter matches the phones. */
function Vote({ round }: { round: FaceRoundView }) {
  const options = round.options ?? [];
  const n = options.length;
  const longest = Math.max(0, ...options.map((o) => o.text.length));
  const cols = n <= 3 ? 1 : 2;
  const size =
    n <= 4 ? sizeFor(longest, [[30, 2.7], [50, 2.2]], 1.95) : n <= 6 ? sizeFor(longest, [[30, 2.2], [50, 1.85]], 1.6) : sizeFor(longest, [[30, 1.8], [50, 1.55]], 1.38);
  return (
    <div className="flex flex-1 flex-col gap-4">
      <TimedHead clock={6}>
        <Setup prompt={round.prompt} />
      </TimedHead>
      <ol className="grid flex-1 auto-rows-fr gap-x-4 gap-y-[0.6rem]" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, fontSize: size }}>
        {options.map((o, i) => (
          <li key={o.id} className="tv-tile animate-pop stagger" style={{ padding: "0.35em 0.7em", ...vars({ "--i": i, "--step": "160ms" }) }}>
            <Letter i={i} />
            <span className="min-w-0 text-balance">{o.text}</span>
          </li>
        ))}
      </ol>
      <div>
        <PhoneCue size={1.7}>Vote for the one that got you. Not your own.</PhoneCue>
      </div>
    </div>
  );
}

function Joke({ text, size = 1 }: { text: string; size?: number }) {
  return (
    <blockquote
      className="card font-display relative px-10 py-6 text-center font-extrabold text-balance"
      style={{ fontSize: `calc(${sizeFor(text.length, [[24, 4.6], [45, 3.7]], 3)} * ${size})`, lineHeight: 1.12, borderColor: "var(--color-gold)", maxWidth: "66rem" }}
    >
      {text}
    </blockquote>
  );
}

function TopBeat({ round, beat }: { round: FaceRoundView; beat: BeatOf<"faceTop"> }) {
  const n = beat.voters.length;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5">
      <p className="text-mute text-center text-[1.8rem] font-bold text-balance">{round.prompt}</p>
      <div className="animate-stamp" style={vars({ "--stamp-tilt": "-1.5deg" })}>
        <Joke text={beat.text} />
      </div>
      {n > 0 ? (
        <div className="flex flex-col items-center gap-2">
          <ul className="flex flex-wrap items-end justify-center gap-x-3">
            {beat.voters.map((id, i) => (
              <li key={id} className="animate-pop" style={after(0.8 + i * 0.15)}>
                <Actor id={id} mood="win" size={n > 6 ? 5 : 6.5} nameSize={1.4} />
              </li>
            ))}
          </ul>
          <p className="font-display text-gold animate-rise text-[2.4rem] font-extrabold" style={after(1)}>
            {plural(n, "laugh")}
          </p>
        </div>
      ) : (
        <p className="animate-rise text-[2rem] font-bold" style={after(0.8)}>
          The only entry. It wins by turning up.
        </p>
      )}
    </div>
  );
}

function Guess({ round }: { round: FaceRoundView }) {
  const top = round.beats.find((b): b is BeatOf<"faceTop"> => b.t === "faceTop");
  return (
    <div className="flex flex-1 flex-col gap-3">
      <TimedHead>
        <h1 className="font-display text-[5rem] font-extrabold">Who wrote it?</h1>
        <p className="text-gold mt-1 text-[2rem] leading-snug font-extrabold text-balance">“{top?.text}”</p>
      </TimedHead>
      <ul className="my-auto flex items-end justify-center" aria-label="The suspects">
        {round.participants.map((id, i) => (
          <li key={id} className="animate-pop stagger min-w-0" style={vars({ "--i": i })}>
            <Actor id={id} size={castSize(round.participants.length)} mood="deadpan" />
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-5">
        <PhoneCue size={2}>Look around the room. Then point.</PhoneCue>
        <p className="text-mute text-[1.4rem] font-bold">If you wrote it: nothing to see here. Straight face.</p>
      </div>
    </div>
  );
}

function UnmaskBeat({ round, beat }: { round: FaceRoundView; beat: BeatOf<"faceUnmask"> }) {
  const T = BEAT_TIMING;
  const guessers = Object.keys(beat.guesses);
  const wrong = guessers.filter((id) => !beat.right.includes(id));
  const cracked = beat.right.length > wrong.length;
  const hide = POINTS.faceHide * round.mult * Math.min(wrong.length, POINTS.faceHideMax);
  return (
    <div className="flex flex-1 flex-col gap-3">
      <p className="text-gold text-center text-[1.9rem] font-extrabold text-balance">“{beat.text}”</p>
      <div className="grid flex-1 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-8">
        <div className="flex flex-col items-center gap-1 text-center">
          <p className="font-display animate-drop text-[3rem] font-extrabold">It was…</p>
          <div className="animate-pop flex items-end justify-center gap-4" style={after(T.faceName)}>
            {beat.authors.map((id) => (
              <Actor key={id} id={id} size={beat.authors.length > 1 ? 10 : 14} nameSize={beat.authors.length > 1 ? 2.4 : 3.6} mood="win" />
            ))}
          </div>
        </div>
        <div className="flex flex-col items-start gap-5">
          <Stamp tone={cracked ? "coral" : "gold"} at={T.faceStamp} size={3.2} tilt="-4deg">
            {cracked ? "Cracked" : "Stone cold"}
          </Stamp>
          <div className="animate-rise flex flex-col gap-4 text-[1.7rem] font-bold" style={after(T.faceStamp + 0.4)}>
            {beat.right.length > 0 ? (
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {beat.right.map((id) => (
                  <Mini key={id} id={id} size={1.5} mood="happy" ring="var(--color-mint)" />
                ))}
                <span>
                  <Names ids={beat.right} /> knew
                </span>
                <span className="font-display text-mint font-extrabold">+{fmt(POINTS.faceSpot * round.mult)}</span>
              </p>
            ) : (
              <p>Nobody saw it coming.</p>
            )}
            {wrong.length > 0 && (
              <ul className="text-mute flex flex-col gap-1 text-[1.4rem]">
                {wrong.slice(0, 5).map((id) => (
                  <li key={id}>
                    <Name id={id} className="text-paper" /> blamed <Name id={beat.guesses[id] as PlayerId} className="text-paper" />
                  </li>
                ))}
              </ul>
            )}
            {hide > 0 && (
              <p>
                Keeping a straight face: <span className="font-display text-mint font-extrabold">+{fmt(hide)}</span>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function RestBeat({ beat }: { beat: BeatOf<"faceRest"> }) {
  const n = beat.items.length;
  const two = n > 4;
  const size = two ? 1.55 : 2;
  return (
    <div className="flex flex-1 flex-col justify-center gap-4">
      <h1 className="font-display animate-drop text-[3.2rem] font-extrabold">And the rest</h1>
      <ul className={two ? "grid grid-cols-2 gap-x-5 gap-y-3" : "flex flex-col gap-3"}>
        {beat.items.map((item, i) => (
          <li key={i} className="tv-line animate-rise stagger gap-4 px-4 py-2" style={vars({ "--i": i, "--step": "450ms" })}>
            <span className="flex shrink-0 gap-1">
              {item.authors.map((id) => (
                <Mini key={id} id={id} size={1.6} mood={item.votes ? "happy" : "sad"} />
              ))}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block leading-tight font-extrabold" style={{ fontSize: `${size}rem`, overflowWrap: "anywhere" }}>
                {item.text}
              </span>
              <span className="text-mute block text-[1.25rem] font-bold">
                <Names ids={item.authors} />
              </span>
            </span>
            <span className={item.votes ? "pill tv-gold shrink-0 text-[1.35rem]" : "text-mute shrink-0 text-[1.25rem] font-bold"}>
              {item.votes ? plural(item.votes, "laugh") : "tough crowd"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SilenceBeat() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <GameBadge kind="face" className="animate-wobble" style={{ fontSize: "9rem" }} />
      <h1 className="font-display animate-drop text-[5.5rem] font-extrabold">…</h1>
      <p className="animate-rise text-[2.4rem] font-bold" style={after(0.6)}>
        Not one joke. The straightest faces in show business.
      </p>
    </div>
  );
}

export function FaceRound({ round }: { round: FaceRoundView }) {
  const { view } = useTv();
  if (round.step === "write") return <Write round={round} />;
  if (round.step === "vote") return <Vote round={round} />;
  if (round.step === "guess") return <Guess round={round} />;
  const beat = round.beats.at(-1);
  if (!beat) return null;
  switch (beat.t) {
    case "faceTop":
      return <TopBeat key={view.seq} round={round} beat={beat} />;
    case "faceUnmask":
      return <UnmaskBeat key={view.seq} round={round} beat={beat} />;
    case "faceRest":
      return <RestBeat key={view.seq} beat={beat} />;
    case "faceSilence":
      return <SilenceBeat key={view.seq} />;
    case "scores":
      return <Scores key={view.seq} deltas={beat.deltas} />;
    default:
      return null;
  }
}
