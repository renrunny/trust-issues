"use client";

/**
 * White Lie Elephant: everybody has a box, everybody has something to say
 * about it, and nobody gets to keep their own.
 */

import { POINTS } from "@/game/constants";
import type { Beat, GiftView, PlayerId, RoundView } from "@/game/types";
import { Character, memberOf } from "@/components/cast/Character";
import { BoxArt } from "@/components/props";
import { cx, fmt } from "@/components/ui";
import { after, Mini, Name, PhoneCue, Stamp, TimedHead, useLater, useTv } from "./bits";
import { BEAT_TIMING } from "../timing";
import { Scores } from "./Scores";
import { cellFor, Crowd, fill, Person, snug, Statements, useTurns } from "./words";

type GiftRoundView = RoundView & GiftView;
type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;

function useWrap(): (id: PlayerId) => string {
  const { who } = useTv();
  return (id) => memberOf(who(id).avatar).color;
}

function PitchStep({ round }: { round: GiftRoundView }) {
  const wrap = useWrap();
  const { who } = useTv();
  const ids = round.participants;
  const done = new Set(round.done);
  const { busy, face } = useTurns(
    ids.filter((id) => !done.has(id)),
    ["shock", "sly", "sad", "happy", "deadpan"],
  );
  const cell = cellFor(ids.length, 18);
  const size = Math.min(8.8, cell);
  const box = Math.min(6.5, cell * 0.78);
  return (
    <div className="flex flex-1 flex-col">
      <TimedHead>
        <PhoneCue size={1.6}>Peek at your box. Then talk it up. Or down.</PhoneCue>
        <h1 className="font-display animate-drop mt-3 text-[5rem] leading-none font-extrabold">What&apos;s in your box?</h1>
        <p className="font-display animate-rise mt-2 text-[2.4rem] leading-[1.1] font-extrabold" style={after(0.4)}>
          Treasure or junk. <span className="text-coral">Only you know.</span>
        </p>
      </TimedHead>
      <ul className="w-floor mt-auto flex items-end justify-center" aria-label="Who has had their say">
        {ids.map((id, i) => {
          const p = who(id);
          const ready = done.has(id);
          return (
            <li key={id} className="w-up relative flex flex-col items-center" style={{ width: `${cell}rem`, ...after(0.1 + i * 0.07) }}>
              {/* They have said it. It just can't be heard yet. */}
              {ready && (
                <span className={cx("w-say animate-pop z-1 px-3 py-2", ids.length > 6 ? "mb-[0.7rem]" : "absolute top-[1.2rem] left-[66%]")} data-tail={ids.length > 6 ? "down" : "side"}>
                  <svg viewBox="0 0 70 26" aria-hidden style={{ width: `${Math.min(4.6, cell * 0.42)}rem` }}>
                    <path d="M4 8q5-6 10 0t10 0 10 0 10 0 10 0 10 0M4 20q5-6 10 0t10 0 10 0 10 0" fill="none" stroke="#6a5a92" strokeWidth={4.5} strokeLinecap="round" />
                  </svg>
                </span>
              )}
              <Character index={p.avatar} mood={!p.connected ? "asleep" : ready ? "sly" : (face(id) ?? "think")} style={{ fontSize: `${size}rem`, marginBottom: `${-0.44 * size}rem`, flex: "none" }} />
              <span className={cx("relative", busy === id && "w-rattle")}>
                <BoxArt color={wrap(id)} style={{ fontSize: `${box}rem` }} />
              </span>
              <span className="w-plate" style={{ fontSize: `${Math.max(1.3, Math.min(2, cell * 0.135))}rem`, marginTop: "-1.2rem" }}>
                <Name id={id} />
              </span>
              <span className="sr-only">{ready ? "done" : "still thinking"}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function TakeStep({ round }: { round: GiftRoundView }) {
  const wrap = useWrap();
  const many = round.participants.length > 5;
  return (
    <div className="flex flex-1 flex-col gap-3">
      <TimedHead clock={6.4}>
        <h1 className="font-display animate-drop text-[4.4rem] leading-none font-extrabold">Whose box do you want?</h1>
        <div className="mt-3 flex items-center gap-5 text-[1.7rem] font-bold">
          <PhoneCue size={1.6}>Ask questions. Then take one.</PhoneCue>
          <span>
            Treasure <strong className="font-display text-mint">+{fmt(POINTS.giftGood * round.mult)}</strong>, junk <strong className="font-display text-coral">{`\u2212${fmt(POINTS.giftJunk * round.mult)}`}</strong>
          </span>
        </div>
      </TimedHead>
      <Statements
        ids={round.participants}
        texts={Object.fromEntries(Object.entries(round.pitches ?? {}).map(([id, t]) => [id, t && `“${t}”`]))}
        height={many ? 21.6 : 20.6}
        silent="No comment"
        mood="sly"
        prop={(id, size) => <BoxArt color={wrap(id)} style={{ fontSize: `${size}rem` }} />}
      />
    </div>
  );
}

const worthOf = (good: boolean, mult: number) => (good ? `+${fmt(POINTS.giftGood * mult)}` : `\u2212${fmt(POINTS.giftJunk * mult)}`);

/** A box, and what jumps out of it. */
function Surprise({ color, open, emoji, size, className }: { color: string; open: boolean; emoji: string; size: number; className?: string }) {
  return (
    <span className={cx("relative isolate block", className)} style={{ fontSize: `${size}rem`, width: "1em", height: "1.07em" }}>
      {open && (
        <span aria-hidden className="w-jump-out absolute inset-x-0 -z-1 block text-center leading-none" style={{ top: "-0.2em" }}>
          <span style={{ fontSize: "0.62em" }}>{emoji}</span>
        </span>
      )}
      <BoxArt color={color} open={open} />
    </span>
  );
}

function OpenBox({ round, gift, i, width, packed }: { round: GiftRoundView; gift: BeatOf<"giftOpen">["gifts"][number]; i: number; width: number; packed: boolean }) {
  const T = BEAT_TIMING;
  const wrap = useWrap();
  const next = useLater(i === 0 ? 0.3 : T.giftFirst + (i - 1) * T.giftEach + 0.15);
  const opened = useLater(T.giftFirst + i * T.giftEach);
  const { takers, good } = gift;
  const box = packed ? 5.2 : Math.min(8.6, width * 0.6);
  const mood = !opened ? "happy" : good ? "win" : "sad";
  const result = opened && takers.length > 0 && (
    <span className={cx("animate-pop font-display tabular leading-none font-extrabold", good ? "text-mint" : "text-coral")} style={{ fontSize: packed ? "2rem" : "2.9rem" }}>
      {worthOf(good, round.mult)}
    </span>
  );
  const words = (
    <span className="flex w-full flex-col items-center justify-end gap-1 text-center" style={{ height: packed ? "3.3rem" : "4.6rem" }}>
      {opened && (
        <span className="animate-rise font-extrabold text-balance" style={{ fontSize: fill(gift.name, width - 1, packed ? 3.3 : 4.5, packed ? 1.8 : 2.2, 1.35), lineHeight: 1.1 }}>
          {gift.name}
        </span>
      )}
    </span>
  );
  const boxed = (
    <span className="flex flex-col items-center">
      <Surprise color={wrap(gift.from)} open={opened} emoji={gift.emoji} size={box} className={cx(next && !opened && "w-rattle")} />
      <span className="w-plate" style={{ fontSize: packed ? "1.5rem" : "1.7rem", marginTop: "-0.9rem", maxWidth: `${width - 0.6}rem` }}>
        <Name id={gift.from} />
      </span>
    </span>
  );
  if (packed) {
    return (
      <li className="flex flex-col items-center gap-[0.3rem]" style={{ width: `${width}rem` }}>
        {words}
        {boxed}
        <span className="flex h-[2.6rem] items-center justify-center gap-2 whitespace-nowrap">
          {takers.length === 0 && <span className="text-mute text-[1.5rem] font-bold">no takers</span>}
          <span className="flex">
            {takers.map((id, k) => (
              <Mini key={id} id={id} size={1.45} mood={mood} style={{ marginLeft: k && takers.length > 3 ? "-0.9rem" : undefined }} />
            ))}
          </span>
          {result}
        </span>
      </li>
    );
  }
  return (
    <li className="flex flex-col items-center gap-2" style={{ width: `${width}rem` }}>
      {words}
      {boxed}
      <span className="mt-1 flex h-[2.6rem] items-center">{result}</span>
      <span className="flex h-[7rem] items-end justify-center">
        {takers.length ? <Crowd ids={takers} width={width} max={6} plates={false} mood={() => mood} /> : <span className="text-mute pb-6 text-[1.7rem] font-bold">No takers</span>}
      </span>
    </li>
  );
}

function OpenBeat({ round, beat }: { round: GiftRoundView; beat: BeatOf<"giftOpen"> }) {
  const n = beat.gifts.length;
  const packed = n > 6;
  const cols = packed ? Math.ceil(n / 2) : n;
  const width = Math.min(19, 75 / cols - 1);
  return (
    <div className="flex flex-1 flex-col">
      <h1 className={cx("font-display animate-drop leading-none font-extrabold", packed ? "text-[3rem]" : "text-center text-[4rem]")}>Open them up.</h1>
      <ul className="mt-auto flex flex-wrap items-end justify-center gap-x-4 gap-y-1" aria-label="What was in the boxes">
        {beat.gifts.map((g, i) => (
          <OpenBox key={g.from} round={round} gift={g} i={i} packed={packed} width={width} />
        ))}
      </ul>
    </div>
  );
}

function BestBeat({ round, beat }: { round: GiftRoundView; beat: BeatOf<"giftBest"> }) {
  const wrap = useWrap();
  const sold = Math.min(beat.takers.length, POINTS.giftSoldMax);
  const open = useLater(1.6);
  const stamped = useLater(2.4);
  const pitch = beat.pitch ? `“${beat.pitch}”` : "Didn't even say a word about it";
  return (
    <div className="flex flex-1 flex-col">
      <h1 className="font-display animate-drop text-[4rem] leading-none font-extrabold">Sale of the night</h1>
      <div className="mt-4 ml-[5rem] flex">
        <p className="w-say animate-pop px-3 py-3 text-center" data-tail="seller" style={{ ...snug(pitch, 56, 5.2, 3.8, 2), boxSizing: "content-box", ...after(0.4) }}>
          {pitch}
        </p>
      </div>
      <div className="w-floor mt-auto grid grid-cols-[20rem_minmax(0,1fr)_28rem] items-end gap-2">
        <Person
          id={beat.from}
          size={13}
          width={20}
          tone="gold"
          mood={stamped ? "win" : "sly"}
          over={
            <span className="font-display text-mint animate-pop absolute top-[2.4rem] left-[17.4rem] text-[3.2rem] leading-none font-extrabold" style={after(2.9)}>
              +{fmt(POINTS.giftSold * sold * round.mult)}
            </span>
          }
        />
        <div className="relative flex flex-col items-center">
          <Surprise color={wrap(beat.from)} open={open} emoji={beat.emoji} size={11.5} className={cx(!open && "w-rattle")} />
          <span className="absolute top-[6.2rem] left-1/2 z-1">
            <Stamp tone="coral" at={2.3} size={3.4} tilt="9deg">
              Junk
            </Stamp>
          </span>
          <span className="flex h-[4.6rem] items-end">
            {open && (
              <span className="w-paper animate-rise px-4 py-1 text-center text-balance" style={{ fontSize: fill(beat.name, 23, 3.9, 2.4, 1.5) }}>
                {beat.name}
              </span>
            )}
          </span>
        </div>
        <div className="flex flex-col items-center">
          <p className="text-coral animate-pop mb-1 text-[2.2rem] leading-tight font-extrabold" style={after(2.9)}>
            {beat.takers.length === 1 ? "Believed it" : `${beat.takers.length} believed it`}
          </p>
          <Crowd ids={beat.takers} width={26} max={10} mood={() => (stamped ? "sad" : "happy")} enter={(i) => ({ className: "w-up", style: after(0.9 + i * 0.1) })} />
        </div>
      </div>
    </div>
  );
}

export function GiftRound({ round }: { round: GiftRoundView }) {
  const { view } = useTv();
  if (round.step === "pitch") return <PitchStep round={round} />;
  if (round.step === "take") return <TakeStep round={round} />;
  const beat = round.beats.at(-1);
  if (!beat) return null;
  if (beat.t === "scores") return <Scores key={view.seq} deltas={beat.deltas} />;
  if (beat.t === "giftOpen") return <OpenBeat key={view.seq} round={round} beat={beat} />;
  if (beat.t === "giftBest") return <BestBeat key={view.seq} round={round} beat={beat} />;
  return null;
}
