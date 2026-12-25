"use client";

/**
 * Straight Face: write the funniest answer, vote for the best, then work out
 * who wrote the winner while they try very hard not to smile. Until then the
 * author stands there with a bag over their head.
 */

import { POINTS } from "@/game/constants";
import { wordLimit } from "@/game/twists";
import type { Beat, FaceView, PlayerId, RoundView } from "@/game/types";
import { cx, fmt } from "@/components/ui";
import { after, ems, Mini, Names, PhoneCue, plural, Stamp, TimedHead, useLater, useTv, vars } from "./bits";
import { BEAT_TIMING } from "../timing";
import { listOf } from "./Night";
import { Scores } from "./Scores";
import { askHeight, BagArt, Blame, cellFor, Crowd, Desks, fill, fillEach, Papers, Person, snug, Spot, useTurns } from "./words";

type FaceRoundView = RoundView & FaceView;
type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;

function Write({ round }: { round: FaceRoundView }) {
  const limit = wordLimit(round.twist);
  const ids = round.participants;
  return (
    <div className="flex flex-1 flex-col">
      <TimedHead>
        <PhoneCue size={1.6}>{limit ? "Finish it in three words. Not four." : "Finish the thought. Funnier than that."}</PhoneCue>
        <h1 className="font-display animate-rise mt-4 font-extrabold text-balance" style={{ fontSize: fill(round.prompt, 64, askHeight(ids.length), 6.4, 3, 1.06), lineHeight: 1.06 }}>
          {round.prompt}
        </h1>
      </TimedHead>
      {/* Nobody laughs at a joke like the person who wrote it. */}
      <Desks ids={ids} done={new Set(round.done)} biggest={10} finished="happy" />
    </div>
  );
}

function Vote({ round }: { round: FaceRoundView }) {
  const options = round.options ?? [];
  const n = options.length;
  return (
    <div className="flex flex-1 flex-col gap-4">
      <TimedHead clock={6.4}>
        <h1 className="font-display font-extrabold text-balance" style={{ fontSize: fill(round.prompt, 66, 5.2, 3.8, 2.4, 1.1), lineHeight: 1.1 }}>
          {round.prompt}
        </h1>
      </TimedHead>
      <Papers options={options} cols={n <= 4 ? 1 : 2} height={n > 6 ? 22 : 18.6} max={3} step={160} />
      {n <= 6 && (
        <div className="flex justify-center">
          <PhoneCue size={1.7}>Vote for the one that got you. Not your own.</PhoneCue>
        </div>
      )}
    </div>
  );
}

/** The one that made them laugh, on paper, as big as it goes. */
function Joke({ text, w = 68, h = 9.4, max = 6.4, min = 2 }: { text: string; w?: number; h?: number; max?: number; min?: number }) {
  return (
    <blockquote className="w-paper font-display px-[0.5em] py-[0.24em] text-center text-balance" style={{ ...snug(text, w - max * 1.3, h, max, min, 1.08), lineHeight: 1.08 }}>
      {text}
    </blockquote>
  );
}

function TopBeat({ round, beat }: { round: FaceRoundView; beat: BeatOf<"faceTop"> }) {
  const n = beat.voters.length;
  const only = (round.options?.length ?? 0) < 2;
  return (
    <div className="flex flex-1 flex-col items-center">
      <p className="text-mute font-display animate-fade text-center text-[2.1rem] leading-tight font-extrabold text-balance">{round.prompt}</p>
      <div className="flex flex-1 items-center">
        <div className="animate-stamp" style={{ ...vars({ "--stamp-tilt": "-1.2deg" }), ...after(0.25) }}>
          <Joke text={beat.text} />
        </div>
      </div>
      <div className="w-floor grid grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)] items-end gap-6 self-stretch">
        {n > 0 ? (
          <div className="flex items-end justify-center gap-4">
            <Crowd ids={beat.voters} width={n > 4 ? 32 : 34} max={11} mood={(_, i) => (i % 2 ? "win" : "happy")} enter={(i) => ({ className: "w-up", style: after(0.6 + i * 0.12) })} />
            <p className="font-display text-gold animate-pop mb-[4rem] shrink-0 text-center leading-[0.95] font-extrabold" style={after(1.2)}>
              <span className="block text-[6rem]">{n}</span>
              <span className="block text-[2.4rem]">{n === 1 ? "laugh" : "laughs"}</span>
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <p className="font-display animate-rise text-center text-[2.6rem] leading-tight font-extrabold text-balance" style={after(1)}>
              {only ? "The only entry. It wins by turning up." : "Nobody voted. It wins by luck."}
            </p>
            <Crowd ids={round.participants} width={round.participants.length > 4 ? 34 : 46} max={round.participants.length > 4 ? 8.4 : 9} mood={() => "deadpan"} enter={(i) => ({ className: "w-up", style: after(0.6 + i * 0.08) })} />
          </div>
        )}
        {/* Whoever wrote it. Still in there. */}
        <div className="flex justify-center">
          <span className="w-cast w-up" style={after(1.6)}>
            <BagArt style={{ fontSize: "10.5rem" }} />
            <span className="w-plate text-[2rem]" data-tone="gold" style={{ marginTop: "-2.4rem" }}>
              Wrote it
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

function Guess({ round }: { round: FaceRoundView }) {
  const top = round.beats.find((b): b is BeatOf<"faceTop"> => b.t === "faceTop");
  const ids = round.participants;
  const cell = cellFor(ids.length, 18);
  // They hold it, and hold it, and then one of them nearly doesn't.
  const { face } = useTurns(ids, ["sly", "happy", "sad", "sly", "shock"]);
  return (
    <div className="flex flex-1 flex-col">
      <TimedHead>
        <h1 className="font-display animate-drop text-[5.6rem] leading-none font-extrabold">Who wrote it?</h1>
        <div className="mt-4 flex">
          <Joke text={top?.text ?? ""} w={65} h={ids.length > 8 ? 7.6 : ids.length > 6 ? 6.6 : 3.6} max={ids.length > 6 ? 4.4 : 3} min={1.6} />
        </div>
      </TimedHead>
      <div className="mt-3">
        <PhoneCue size={1.7}>Look around the room. Then point. Straight faces, please.</PhoneCue>
      </div>
      <ul className="w-floor mt-auto flex items-end justify-center" aria-label="The suspects">
        {ids.map((id, i) => (
          <li key={id} className="w-up stagger" style={vars({ "--i": i })}>
            <Person id={id} mood={face(id) ?? "deadpan"} size={Math.min(ids.length > 6 ? 8.9 : 11.8, cell)} width={cell} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function UnmaskBeat({ round, beat }: { round: FaceRoundView; beat: BeatOf<"faceUnmask"> }) {
  const T = BEAT_TIMING;
  const { calm } = useTv();
  const off = useLater(T.faceName);
  const stamped = useLater(T.faceStamp);
  const wrong = Object.keys(beat.guesses).filter((id) => !beat.right.includes(id));
  const cracked = beat.right.length > wrong.length;
  const hide = POINTS.faceHide * round.mult * Math.min(wrong.length, POINTS.faceHideMax);
  const authors = beat.authors;
  const size = authors.length > 1 ? 9.5 : 13.5;
  const known = beat.right.length > 0;
  return (
    <div className="flex flex-1 flex-col items-center">
      <Joke text={beat.text} w={74} h={3.4} max={2.9} min={1.6} />
      <div className={cx("mt-auto grid items-end gap-3 self-stretch", known ? "grid-cols-[minmax(0,1fr)_27rem_minmax(0,1fr)]" : "grid-cols-[34rem_minmax(0,1fr)]")}>
        {known && (
          <div className="animate-rise self-end" style={after(T.faceStamp + 0.4)}>
            <p className="mb-2 text-center text-[2.1rem] leading-tight font-extrabold">
              Knew it <span className="font-display text-mint text-[2.6rem]">+{fmt(POINTS.faceSpot * round.mult)}</span>
            </p>
            <Crowd ids={beat.right} width={23} max={beat.right.length > 2 ? 8 : 9.4} mood={() => "win"} />
          </div>
        )}
        <div className="flex flex-col items-center">
          <div className="flex h-[8.4rem] items-center">
            {stamped ? (
              <Stamp tone={cracked ? "coral" : "gold"} size={cracked ? 4.6 : 3.9} tilt="-5deg" className="whitespace-nowrap">
                {cracked ? "Cracked" : "Stone cold"}
              </Stamp>
            ) : (
              <h1 className="font-display animate-drop text-[4.4rem] font-extrabold">It was…</h1>
            )}
          </div>
          <div className="w-floor flex justify-center self-stretch">
            <Spot width={25} />
            <div className="w-unmasked flex justify-center" style={after(T.faceName + 0.12)}>
              {authors.map((id) => (
                <Person key={id} id={id} tone="gold" size={size} width={Math.min(20, 27 / authors.length)} mood={!stamped ? "deadpan" : cracked ? "shock" : "sly"} />
              ))}
            </div>
            {!calm && (
              <span className="absolute inset-x-0 bottom-[2.2rem] flex justify-center">
                {authors.map((id) => (
                  <BagArt key={id} className={off ? "w-mask-off" : undefined} style={{ fontSize: `${size}rem` }} />
                ))}
              </span>
            )}
          </div>
        </div>
        <div className={cx("animate-rise flex flex-col items-center gap-3", known ? "pb-2" : "self-center")} style={after(T.faceStamp + (known ? 0.8 : 0.4))}>
          {!known && <p className="font-display mb-2 text-center text-[3.6rem] leading-none font-extrabold text-balance">{wrong.length ? "Not one of you knew." : "Nobody even guessed."}</p>}
          {wrong.length > 0 && (
            <>
              {known && <p className="text-[2.1rem] leading-tight font-extrabold">Fooled</p>}
              <Blame votes={beat.guesses} ids={wrong} size={!known ? (wrong.length > 4 ? 2 : 2.4) : wrong.length > 4 ? 1.6 : 2} className="justify-center" />
              <p className="mt-2 text-center text-[1.8rem] leading-tight font-bold">
                Straight face bonus <span className="font-display text-mint text-[2.4rem] font-extrabold">+{fmt(hide)}</span>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function RestBeat({ beat }: { beat: BeatOf<"faceRest"> }) {
  const { who } = useTv();
  const n = beat.items.length;
  const tie = beat.items.some((item) => item.tied && item.votes > 0);
  const cols = n <= 2 ? 1 : n <= 6 ? 2 : 3;
  const rows = Math.ceil(n / cols);
  const width = Math.min(60, 75 / cols - 1);
  const high = Math.min(11.6, 26 / rows - 0.7);
  const figure = Math.min(8, high * 0.72);
  const room = width - figure * 1.1 - 2.6;
  const sizes = fillEach(
    beat.items.map((i) => i.text),
    room,
    high - 3.6,
    3.2,
    1.35,
  );
  return (
    <div className="flex flex-1 flex-col gap-2">
      <h1 className="font-display animate-drop text-[3.6rem] leading-none font-extrabold">{tie ? "It was a tie" : "And the rest"}</h1>
      <ul className="flex flex-1 flex-wrap content-evenly justify-center gap-x-4">
        {beat.items.map((item, i) => {
          // As funny as the one that went first, and paid the same.
          const tied = !!item.tied && item.votes > 0;
          const mood = tied ? "win" : item.votes ? "happy" : "sad";
          const laughs = plural(item.votes, "laugh");
          // Said in full where that leaves room for the name.
          const praise = `${laughs}, just as funny`;
          const roomy = (ems(listOf(item.authors.map((id) => who(id).name))) + ems(praise)) * 1.5 + 2 <= room;
          return (
            <li key={i} className="animate-rise flex items-end" style={{ width: `${width}rem`, height: `${high}rem`, ...after(0.15 + i * 0.45) }}>
              <span className="flex shrink-0 items-end justify-center" style={{ width: `${figure * 1.1}rem` }}>
                {item.authors.length === 1 ? (
                  <Person id={item.authors[0]} bare mood={mood} size={figure} />
                ) : (
                  item.authors.slice(0, 3).map((id) => <Mini key={id} id={id} size={figure * 0.26} mood={mood} />)
                )}
              </span>
              <span className="w-paper relative ml-1 flex min-w-0 flex-1 flex-col justify-center self-stretch px-4 py-2">
                <span className="text-balance" style={{ fontSize: sizes[i] }}>
                  {item.text}
                </span>
                <span className="mt-1 flex items-baseline justify-between gap-3 text-[1.5rem] leading-tight">
                  <span className={cx("min-w-0 truncate", tied ? "bg-gold text-gold-ink rounded-[0.4rem] px-2" : "text-[#6a5a92]")}>
                    <Names ids={item.authors} />
                  </span>
                  <span className={item.votes ? "text-ink shrink-0" : "shrink-0 text-[#6a5a92]"}>{!item.votes ? "tough crowd" : tied && roomy ? praise : laughs}</span>
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** What blows across the stage when nobody has said anything. */
function Tumbleweed() {
  const twigs = [0, 24, 51, 78, 103, 131, 158].map((turn, i) => <ellipse key={turn} cx={50 + (i % 3) - 1} cy={50 - (i % 2)} rx={43 - (i % 3) * 4} ry={14 + ((i * 7) % 17)} transform={`rotate(${turn} 50 50)`} />);
  return (
    <span aria-hidden className="w-tumble">
      <svg viewBox="0 0 100 100" className="w-tumble-roll" fill="none">
        <g stroke="#150c2c" strokeWidth={10}>
          {twigs}
        </g>
        <g stroke="#c08a4a" strokeWidth={4}>
          {twigs}
        </g>
      </svg>
    </span>
  );
}

function SilenceBeat({ ids }: { ids: readonly PlayerId[] }) {
  const cell = cellFor(ids.length, 18);
  return (
    <div className="flex flex-1 flex-col">
      <div className="my-auto text-center">
        <h1 className="font-display animate-drop text-[7rem] leading-none font-extrabold">Not one joke.</h1>
        <p className="animate-rise mt-4 text-[2.4rem] font-bold" style={after(0.8)}>
          The straightest faces in show business.
        </p>
      </div>
      <ul className="w-floor flex items-end justify-center">
        {ids.map((id) => (
          <li key={id}>
            <Person id={id} mood="deadpan" size={Math.min(12, cell)} width={cell} />
          </li>
        ))}
        <Tumbleweed />
      </ul>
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
      return <SilenceBeat key={view.seq} ids={round.participants} />;
    case "scores":
      return <Scores key={view.seq} deltas={beat.deltas} />;
    default:
      return null;
  }
}
