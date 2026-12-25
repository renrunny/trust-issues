"use client";

/**
 * White Lie Elephant: everybody has a box, everybody has something to say
 * about it, and nobody gets to keep their own.
 */

import type { ReactNode } from "react";
import { POINTS } from "@/game/constants";
import type { Beat, GiftView, PlayerId, RoundView } from "@/game/types";
import { Character, memberOf, type Mood } from "@/components/cast/Character";
import { BoxArt } from "@/components/props";
import { cx, fmt } from "@/components/ui";
import { after, ems, FitName, Mini, PhoneCue, Stamp, TimedHead, useLater, useTv } from "./bits";
import { BEAT_TIMING } from "../timing";
import { Scores } from "./Scores";
import { cellFor, Crowd, fill, Person, Plate, snug, Statements, useTurns } from "./words";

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
  const crowded = ids.length > 6;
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
                <span className="w-say animate-pop z-1 px-3 py-2" data-tail={crowded ? "down" : "side"} style={crowded ? { marginBottom: "0.7rem" } : { position: "absolute", top: "-1rem", left: "68%" }}>
                  <svg viewBox="0 0 70 26" aria-hidden style={{ width: `${Math.min(4.6, cell * 0.42)}rem` }}>
                    <path d="M4 8q5-6 10 0t10 0 10 0 10 0 10 0 10 0M4 20q5-6 10 0t10 0 10 0 10 0" fill="none" stroke="#6a5a92" strokeWidth={4.5} strokeLinecap="round" />
                  </svg>
                </span>
              )}
              <Character index={p.avatar} mood={!p.connected ? "asleep" : ready ? "sly" : (face(id) ?? "think")} style={{ fontSize: `${size}rem`, marginBottom: `${-0.44 * size}rem`, flex: "none" }} />
              <span className={cx("relative", busy === id && "w-rattle")}>
                <BoxArt color={wrap(id)} style={{ fontSize: `${box}rem` }} />
              </span>
              <Plate id={id} room={cell} style={{ marginTop: "-1.2rem" }} />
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

const STAR = Array.from({ length: 24 }, (_, i) => {
  const r = i % 2 ? 37 : 48;
  const a = (i * Math.PI) / 12;
  return `${(50 + r * Math.sin(a)).toFixed(1)},${(50 - r * Math.cos(a)).toFixed(1)}`;
}).join(" ");

/** A box, and what jumps out of it: on gold if it was worth having, on grey if it wasn't. Keeps the room above it that the jump takes. */
function Surprise({ color, open, emoji, good, size, className }: { color: string; open: boolean; emoji: string; good: boolean; size: number; className?: string }) {
  return (
    <span className={cx("relative isolate block", className)} style={{ fontSize: `${size}rem`, width: "1em", height: "1.07em", marginTop: "0.27em" }}>
      {open && (
        <span aria-hidden className="w-jump-out absolute left-0 -z-1 flex justify-center leading-none" style={{ top: "-0.12em", right: "0.14em" }}>
          <svg viewBox="0 0 100 100" className="absolute" style={{ width: "0.86em", height: "0.86em", top: "-0.17em", overflow: "visible" }}>
            <polygon points={STAR} fill={good ? "#ffcc3d" : "#8d86a8"} stroke="#150c2c" strokeWidth={3.4} strokeLinejoin="round" />
          </svg>
          <span className="relative" style={{ fontSize: "0.52em" }}>
            {emoji}
          </span>
        </span>
      )}
      <BoxArt color={color} open={open} />
    </span>
  );
}

/**
 * Whoever ends up with it, with what it does to their score under their own
 * name: the way it is on the strip below. Too many for names stand there without.
 */
function Owners({ ids, width, size, mood, tag, money }: { ids: readonly PlayerId[]; width: number; size: number; mood: Mood; /** Instead of a name. */ tag?: string; money: ReactNode }) {
  const { who } = useTv();
  const n = ids.length;
  const cell = Math.min(n > 1 ? 9 : 12, width / n);
  const named = ids.every((id) => tag || Math.max(...who(id).name.split(" ").map(ems)) * 1.1 <= cell - 1);
  return (
    <span className="flex flex-col items-center">
      {named ? (
        <span className="flex items-end justify-center">
          {ids.map((id) => (
            <span key={id} className="w-cast" style={{ width: `${cell}rem` }}>
              <Person id={id} bare mood={mood} size={Math.min(size, cell / 1.24)} width={cell} />
              <span className={tag ? "text-[1.5rem] leading-tight font-bold whitespace-nowrap" : "w-plate"} style={{ marginTop: `${(tag ? -0.05 : -0.22) * size}rem` }}>
                {tag ?? <FitName name={who(id).name} width={cell - 1} most={1.5} least={1.1} split={1.15} lines={ems(who(id).name) * 1.15 > cell - 1 ? 2 : 1} />}
              </span>
            </span>
          ))}
        </span>
      ) : (
        <Crowd ids={ids} width={width} max={size} plates={false} mood={() => mood} />
      )}
      <span className="flex h-[2.3rem] items-end">{money}</span>
    </span>
  );
}

function OpenBox({ round, gift, i, width, packed, kept }: { round: GiftRoundView; gift: BeatOf<"giftOpen">["gifts"][number]; i: number; width: number; packed: boolean; /** Nobody took it, and that counts for its owner. */ kept: boolean }) {
  const T = BEAT_TIMING;
  const wrap = useWrap();
  const next = useLater(i === 0 ? 0.3 : T.giftFirst + (i - 1) * T.giftEach + 0.15);
  const opened = useLater(T.giftFirst + i * T.giftEach);
  const { from, takers, good } = gift;
  const said = round.pitches?.[from];
  const pitch = said ? `“${said}”` : "No comment";
  const box = packed ? 4.5 : 4.9;
  // Four of them or fewer: what was said takes fewer lines, and that leaves more room for people.
  const wide = width > 15;
  const mood = !opened ? "happy" : good ? "win" : "sad";
  const result = opened && (takers.length > 0 || kept) && (
    <span className={cx("animate-pop font-display tabular leading-none font-extrabold whitespace-nowrap", good ? "text-mint" : "text-coral")} style={{ fontSize: packed ? (takers.length === 1 ? "2rem" : "1.7rem") : "2.3rem" }}>
      {worthOf(good, round.mult)}
      {takers.length > 1 && <span className="text-[0.62em]"> each</span>}
    </span>
  );
  const unwanted = !opened || !kept ? "No takers" : good ? "Kept it" : "Stuck with it";
  const name = opened && (
    <span className="animate-rise font-extrabold text-balance" style={{ fontSize: fill(gift.name, width - 1, 4.1, packed ? 1.8 : 2.1, 1.35), lineHeight: 1.1 }}>
      {gift.name}
    </span>
  );
  const boxed = (
    <span className="flex flex-col items-center">
      <Surprise color={wrap(from)} open={opened} emoji={gift.emoji} good={good} size={box} className={cx(next && !opened && "w-rattle")} />
      <Plate id={from} room={width - 0.6} most={packed ? 1.5 : 1.7} style={{ marginTop: "-0.9rem" }} />
    </span>
  );
  if (packed) {
    // Up to four faces, or three and a number.
    const faces = takers.length > 4 ? takers.slice(0, 3) : takers;
    return (
      <li className="flex flex-col items-center gap-[0.3rem]" style={{ width: `${width}rem` }}>
        <span className="relative flex h-[4.2rem] w-full flex-col items-center justify-end text-center">
          {/* No room for both, so what is in it takes the place of what they said about it. */}
          {name || (
            <span className={cx("w-paper absolute -bottom-[0.9rem] px-2 py-1 text-balance", !said && "italic")} style={{ fontSize: fill(pitch, width - 1.6, 4.3, 1.5, 1.05), maxWidth: "100%" }}>
              {pitch}
            </span>
          )}
        </span>
        {boxed}
        <span className="flex h-[2.4rem] items-center justify-center gap-2 whitespace-nowrap">
          {!takers.length && <span className="text-mute text-[1.5rem] font-bold">{unwanted}</span>}
          <span className="flex items-center">
            {faces.map((id, k) => (
              <Mini key={id} id={id} size={takers.length > 2 ? 1.3 : 1.45} mood={mood} style={{ marginLeft: k && takers.length > 2 ? "-0.9rem" : undefined }} />
            ))}
            {faces.length < takers.length && <span className="ml-1 text-[1.5rem] font-extrabold">+{takers.length - faces.length}</span>}
          </span>
          {result}
        </span>
      </li>
    );
  }
  return (
    <li className="flex flex-col items-center" style={{ width: `${width}rem` }}>
      <span className="flex h-[4.1rem] w-full flex-col items-center justify-end text-center">{name}</span>
      {boxed}
      {/* What they said about it stays with their name, for as long as it takes to sink in. */}
      <span className="mt-[0.3rem] flex w-full items-start justify-center" style={{ height: wide ? "5.8rem" : "6.1rem" }}>
        <span className={cx("w-paper px-2 py-1 text-center text-balance", !said && "italic")} style={{ fontSize: fill(pitch, width - 1.7, wide ? 4.9 : 5.2, 1.7, 1.1), maxWidth: "100%" }}>
          {pitch}
        </span>
      </span>
      <span className="flex items-end justify-center" style={{ height: wide ? "9.1rem" : "8.7rem" }}>
        {takers.length ? <Owners ids={takers} width={width} size={wide ? 4.4 : 3.6} mood={mood} money={result} /> : opened && kept ? <Owners ids={[from]} width={width} size={wide ? 4.4 : 3.6} mood={mood} tag={unwanted} money={result} /> : <span className="text-mute pb-6 text-[1.7rem] font-bold">{unwanted}</span>}
      </span>
    </li>
  );
}

function OpenBeat({ round, beat }: { round: GiftRoundView; beat: BeatOf<"giftOpen"> }) {
  const n = beat.gifts.length;
  const packed = n > 6;
  const took = new Set(beat.gifts.flatMap((g) => g.takers));
  const cols = packed ? Math.ceil(n / 2) : n;
  const width = Math.min(19, 75 / cols - 1);
  return (
    <div className="flex flex-1 flex-col">
      <h1 className={cx("font-display animate-drop leading-none font-extrabold", packed ? "sr-only" : "text-center text-[3.1rem]")}>Open them up.</h1>
      <ul className="mt-auto flex flex-wrap items-end justify-center gap-x-4 gap-y-1" aria-label="What was in the boxes">
        {beat.gifts.map((g, i) => (
          // Junk that nobody wanted costs its owner. Treasure is theirs to keep, if they took a box as well.
          <OpenBox key={g.from} round={round} gift={g} i={i} packed={packed} width={width} kept={g.takers.length === 0 && (!g.good || took.has(g.from))} />
        ))}
      </ul>
    </div>
  );
}

function BestBeat({ round, beat }: { round: GiftRoundView; beat: BeatOf<"giftBest"> }) {
  const wrap = useWrap();
  const opened = round.beats.find((b): b is BeatOf<"giftOpen"> => b.t === "giftOpen");
  // Selling only pays whoever took a box as well.
  const sold = opened?.gifts.some((g) => g.takers.includes(beat.from)) ? Math.min(beat.takers.length, POINTS.giftSoldMax) : 0;
  const open = useLater(1.6);
  const stamped = useLater(BEAT_TIMING.giftStamp + 0.1);
  const pitch = beat.pitch ? `“${beat.pitch}”` : "…";
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex items-baseline gap-6">
        <h1 className="font-display animate-drop text-[4rem] leading-none font-extrabold">Best sale</h1>
        {!beat.pitch && <p className="text-mute text-[2.2rem] font-bold">Without saying a word.</p>}
      </div>
      <div className="mt-3 ml-[5rem] flex">
        <p className="w-say animate-pop px-3 py-3 text-center" data-tail="seller" style={{ ...snug(pitch, 56, 4.6, 3.6, 2), boxSizing: "content-box", ...after(0.4) }}>
          {pitch}
        </p>
      </div>
      <div className="w-floor mt-auto grid grid-cols-[18rem_minmax(0,1fr)_33rem] items-end gap-2">
        <Person
          id={beat.from}
          size={12.6}
          width={18}
          tone="gold"
          mood={stamped ? "win" : "sly"}
          over={
            sold > 0 && (
              <span className="font-display text-mint animate-pop absolute top-[2.4rem] left-[16rem] text-[3.2rem] leading-none font-extrabold" style={after(2.9)}>
                +{fmt(POINTS.giftSold * sold * round.mult)}
              </span>
            )
          }
        />
        <div className="relative flex flex-col items-center">
          <Surprise color={wrap(beat.from)} open={open} emoji={beat.emoji} good={false} size={9.8} className={cx(!open && "w-rattle")} />
          <span className="absolute top-[7.6rem] left-1/2 z-1">
            <Stamp tone="coral" at={BEAT_TIMING.giftStamp} size={3.4} tilt="9deg">
              Junk
            </Stamp>
          </span>
          <span className="flex h-[4.6rem] items-end">
            {open && (
              <span className="w-paper animate-rise px-4 py-1 text-center text-balance" style={{ fontSize: fill(beat.name, 20, 3.9, 2.4, 1.5) }}>
                {beat.name}
              </span>
            )}
          </span>
        </div>
        <div className="flex flex-col items-center">
          <p className="text-coral animate-pop mb-1 text-[2.2rem] leading-tight font-extrabold" style={after(2.9)}>
            {beat.takers.length === 1 ? "Believed it" : `${beat.takers.length} believed it`}
          </p>
          <Crowd ids={beat.takers} width={33} max={10} mood={() => (stamped ? "sad" : "happy")} enter={(i) => ({ className: "w-up", style: after(0.9 + i * 0.1) })} />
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
