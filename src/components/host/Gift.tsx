"use client";

/**
 * White Lie Elephant: everybody has a box, everybody has something to say
 * about it, and nobody gets to keep their own.
 */

import { POINTS } from "@/game/constants";
import type { Beat, GiftView, PlayerId, RoundView } from "@/game/types";
import { memberOf } from "@/components/cast/Character";
import { BoxArt } from "@/components/props";
import { cx, fmt } from "@/components/ui";
import { Actor, after, Mini, Name, Names, PhoneCue, plural, sizeFor, Stamp, TimedHead, useLater, useTv, vars } from "./bits";
import { BEAT_TIMING } from "./hooks";
import { castSize } from "./Memo";
import { Scores } from "./Scores";

type GiftRoundView = RoundView & GiftView;
type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;

function useWrap(): (id: PlayerId) => string {
  const { who } = useTv();
  return (id) => memberOf(who(id).avatar).color;
}

function PitchStep({ round }: { round: GiftRoundView }) {
  const wrap = useWrap();
  const done = new Set(round.done);
  const size = castSize(round.participants.length, 8.4);
  return (
    <div className="flex flex-1 flex-col gap-3">
      <TimedHead>
        <h1 className="font-display animate-drop text-[4.8rem] font-extrabold">What&apos;s in your box?</h1>
        <p className="mt-1 text-[1.9rem] leading-snug font-bold">
          Treasure or junk. Only you know. <strong className="text-coral">Say something about it anyway.</strong>
        </p>
      </TimedHead>
      <ul className="my-auto flex items-end justify-center" aria-label="Who has had their say">
        {round.participants.map((id, i) => (
          <li key={id} className="animate-pop stagger flex min-w-0 flex-col items-center" style={vars({ "--i": i })}>
            <Actor id={id} size={size} mood={done.has(id) ? "sly" : "think"} />
            <BoxArt color={wrap(id)} className={cx(!done.has(id) && "gift-peek")} style={{ fontSize: `${size * 0.72}rem`, marginTop: "0.4rem" }} />
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-5">
        <PhoneCue size={1.9}>Peek at your box. Then talk it up. Or down.</PhoneCue>
        <p className="text-mute text-[1.4rem] font-bold">Then you&apos;ll take somebody else&apos;s.</p>
      </div>
    </div>
  );
}

function TakeStep({ round }: { round: GiftRoundView }) {
  const wrap = useWrap();
  const { who } = useTv();
  const pitches = round.pitches ?? {};
  const n = round.participants.length;
  const cols = n <= 4 ? 2 : n <= 6 ? 2 : n <= 9 ? 3 : 4;
  const longest = Math.max(0, ...Object.values(pitches).map((t) => t.length));
  const size = n <= 4 ? sizeFor(longest, [[24, 2.5], [40, 2.1]], 1.8) : n <= 6 ? sizeFor(longest, [[24, 2.1], [40, 1.8]], 1.55) : sizeFor(longest, [[30, 1.6]], 1.4);
  const done = new Set(round.done);
  return (
    <div className="flex flex-1 flex-col gap-3">
      <TimedHead>
        <h1 className="font-display animate-drop text-[4.4rem] font-extrabold">Whose box do you want?</h1>
        <p className="mt-1 text-[1.8rem] leading-snug font-bold">
          Treasure is worth <span className="text-gold">{fmt(POINTS.giftGood * round.mult)}</span>. Junk costs you{" "}
          <span className="text-coral">{fmt(POINTS.giftJunk * round.mult)}</span>, and pays the liar.
        </p>
      </TimedHead>
      <ul className="my-auto grid auto-rows-fr gap-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }} aria-label="What they say">
        {round.participants.map((id, i) => (
          <li key={id} className="tv-tile animate-pop stagger" style={{ padding: "0.5rem 0.9rem", ...vars({ "--i": i, "--step": "110ms" }) }}>
            <BoxArt color={wrap(id)} style={{ fontSize: n <= 6 ? "4.6rem" : "3.6rem" }} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-mute flex items-center gap-2 text-[1.25rem] leading-tight font-bold">
                <Mini id={id} size={1.05} mood="sly" />
                <span className="truncate">{who(id).name}</span>
                {done.has(id) && <span className="text-mint">✓</span>}
              </span>
              <span className={cx("leading-tight font-extrabold", !pitches[id] && "text-mute italic")} style={{ fontSize: size }}>
                {pitches[id] ? `“${pitches[id]}”` : "said nothing"}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-5">
        <PhoneCue size={1.9}>Ask questions. Then take a box.</PhoneCue>
        <p className="text-mute text-[1.4rem] font-bold">Any number of you can take the same one.</p>
      </div>
    </div>
  );
}

function OpenBox({ round, gift, i, size, framed }: { round: GiftRoundView; gift: BeatOf<"giftOpen">["gifts"][number]; i: number; size: number; framed: boolean }) {
  const wrap = useWrap();
  const { who } = useTv();
  const opened = useLater(BEAT_TIMING.giftFirst + i * BEAT_TIMING.giftEach);
  const { takers, good } = gift;
  const worth = (good ? POINTS.giftGood : -POINTS.giftJunk) * round.mult;
  return (
    <li className={cx("flex min-w-0 flex-col items-center text-center", framed ? "rounded-[1.1rem] bg-white/6 px-2" : "gap-1")}>
      <span className="flex min-h-[4.2rem] flex-wrap-reverse items-end justify-center gap-1">
        {takers.length > 0 ? (
          takers.map((id) => <Mini key={id} id={id} size={takers.length > 3 ? 1.15 : 1.5} mood={!opened ? "think" : good ? "win" : "sad"} />)
        ) : (
          <span className="text-mute pb-1 text-[1.25rem] leading-tight font-bold">no takers</span>
        )}
      </span>
      <span className={cx("block", !opened && "gift-peek")}>
        <BoxArt color={wrap(gift.from)} open={opened} inside={gift.emoji} style={{ fontSize: `${size}rem` }} />
      </span>
      <span className="text-mute max-w-full truncate text-[1.25rem] leading-tight font-bold">{who(gift.from).name}&apos;s box</span>
      <span className="flex min-h-[4.6rem] flex-col items-center">
        {opened && (
          <>
            <span className="animate-rise text-[1.35rem] leading-tight font-extrabold text-balance">{gift.name}</span>
            <span className={cx("animate-pop font-display tabular text-[1.7rem] leading-tight font-extrabold", good ? "text-mint" : "text-coral")}>
              {good ? `+${fmt(worth)}` : `\u2212${fmt(-worth)}`}
            </span>
          </>
        )}
      </span>
    </li>
  );
}

function OpenBeat({ round, beat }: { round: GiftRoundView; beat: BeatOf<"giftOpen"> }) {
  const n = beat.gifts.length;
  const rows = n > 6 ? 2 : 1;
  const cols = Math.ceil(n / rows);
  return (
    <div className="flex flex-1 flex-col gap-3">
      <h1 className="font-display animate-drop font-extrabold" style={{ fontSize: rows === 2 ? "3rem" : "4.4rem" }}>
        Open them up.
      </h1>
      <ul className="my-auto grid items-start gap-x-3 gap-y-2" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }} aria-label="What was in the boxes">
        {beat.gifts.map((g, i) => (
          <OpenBox key={g.from} round={round} gift={g} i={i} framed={rows === 2} size={rows === 2 ? 5.4 : Math.min(10.5, 66 / cols)} />
        ))}
      </ul>
    </div>
  );
}

function BestBeat({ round, beat }: { round: GiftRoundView; beat: BeatOf<"giftBest"> }) {
  const wrap = useWrap();
  const sold = Math.min(beat.takers.length, POINTS.giftSoldMax);
  return (
    <div className="flex flex-1 flex-col justify-center gap-4">
      <h1 className="font-display animate-drop text-[3.4rem] font-extrabold">Sale of the night</h1>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-10">
        <Actor id={beat.from} size={15} nameSize={2.6} mood="sly" />
        <div className="flex flex-col gap-5">
          {beat.pitch && (
            <p className="tv-bubble animate-pop self-start text-[2.4rem]" data-tail="left" style={after(0.4)}>
              “{beat.pitch}”
            </p>
          )}
          <div className="animate-rise flex items-center gap-5" style={after(1.6)}>
            <BoxArt color={wrap(beat.from)} open inside={beat.emoji} style={{ fontSize: "8.5rem" }} />
            <div>
              <p className="text-mute text-[1.5rem] font-bold">It was</p>
              <p className="font-display text-[3rem] leading-tight font-extrabold text-balance">{beat.name}</p>
            </div>
            <Stamp tone="coral" at={2.3} size={2.8}>
              Junk
            </Stamp>
          </div>
          <p className="animate-rise flex flex-wrap items-center gap-x-3 gap-y-1 text-[1.7rem] font-bold" style={after(2.9)}>
            {beat.takers.map((id) => (
              <Mini key={id} id={id} size={1.5} mood="sad" />
            ))}
            <span>{beat.takers.length > 3 ? plural(beat.takers.length, "person", "people") : <Names ids={beat.takers} />} believed it.</span>
            <span>
              <Name id={beat.from} /> <span className="font-display text-mint font-extrabold">+{fmt(POINTS.giftSold * sold * round.mult)}</span>
            </span>
          </p>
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
