"use client";

/**
 * Sort Yourself Out: a race on the phones. The TV is the racetrack: it shows
 * the two piles and how far along everyone is, never the things being sorted.
 */

import { POINTS } from "@/game/constants";
import type { Beat, PlayerId, RoundView, SortView } from "@/game/types";
import { Avatar, cx, fmt } from "@/components/ui";
import { after, DoomMark, PhoneCue, sizeFor, TimedHead, useTv, vars } from "./bits";
import { Scores } from "./Scores";

type SortRoundView = RoundView & SortView;
type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;

const PILE = ["var(--color-violet)", "var(--color-mint)"] as const;

function Pile({ side, label, emoji, className }: { side: 0 | 1; label: string; emoji: string; className?: string }) {
  return (
    <span
      className={cx("card font-display flex items-center justify-center gap-[0.4em] px-6 py-3 leading-tight font-extrabold", className)}
      style={{ borderColor: PILE[side], borderWidth: "0.25rem", fontSize: sizeFor(label.length, [[12, 3], [20, 2.4]], 1.9) }}
    >
      {side === 0 && <span className="text-mute" aria-hidden>←</span>}
      <span aria-hidden className="text-[1.2em]">{emoji}</span>
      <span className="text-balance">{label}</span>
      {side === 1 && <span className="text-mute" aria-hidden>→</span>}
    </span>
  );
}

function Race({ round }: { round: SortRoundView }) {
  const { who } = useTv();
  const n = round.participants.length;
  const lane = n <= 4 ? 3.9 : n <= 6 ? 3 : n <= 8 ? 2.3 : 1.85;
  const lead = Math.max(...round.participants.map((id) => round.progress[id] ?? 0));
  return (
    <div className="flex flex-1 flex-col gap-4">
      <TimedHead clock={n > 6 ? 6 : undefined}>
        {/* A full sofa needs the height for its lanes. */}
        <h1 className="font-display animate-drop font-extrabold text-balance" style={{ fontSize: n > 6 ? "3.2rem" : "4.8rem", lineHeight: 1.08 }}>
          {round.title}
        </h1>
        <PhoneCue className="mt-3" size={n > 6 ? 1.4 : 1.8}>
          {round.count} things. Two piles. Go, go, go!
        </PhoneCue>
      </TimedHead>
      <div className="grid grid-cols-2 gap-5">
        <Pile side={0} {...round.left} />
        <Pile side={1} {...round.right} />
      </div>
      <ol className="my-auto flex flex-col" style={{ gap: n > 6 ? "0.3rem" : "0.6rem" }} aria-label="The race">
        {round.participants.map((id, i) => {
          const p = who(id);
          const at = round.progress[id] ?? 0;
          const home = at >= round.count;
          const ahead = lead > 0 && at === lead;
          return (
            <li key={id} className="animate-slide-in stagger flex items-center gap-4" style={{ height: `${lane}rem`, ...vars({ "--i": i }) }}>
              <span className="w-[13rem] truncate text-right leading-tight font-bold" style={{ fontSize: `${Math.max(1.25, Math.min(1.8, lane * 0.55))}rem` }}>
                {p.name}
                {p.doomed && <DoomMark />}
              </span>
              <span className="relative h-full flex-1" style={{ marginInline: `${lane / 2}rem` }}>
                <span className="absolute inset-x-0 top-1/2 h-[38%] -translate-y-1/2 overflow-hidden rounded-full bg-black/35">
                  <span
                    className={cx("block h-full rounded-full", home ? "bg-mint" : "bg-violet")}
                    style={{ width: `${(at / round.count) * 100}%`, transition: "width 0.7s cubic-bezier(0.3, 1.2, 0.5, 1)" }}
                  />
                </span>
                <span
                  className="absolute top-1/2"
                  style={{ left: `${(at / round.count) * 100}%`, transform: "translate(-50%, -50%)", transition: "left 0.7s cubic-bezier(0.3, 1.2, 0.5, 1)" }}
                >
                  <Avatar index={p.avatar} mood={home ? "win" : ahead ? "happy" : at === 0 ? "think" : "idle"} style={{ fontSize: `${lane / 1.8}rem` }} />
                </span>
              </span>
              <span className={cx("font-display tabular w-[7rem] pl-3 leading-none font-extrabold", home ? "text-mint text-[1.7rem]" : "text-mute text-[1.6rem]")}>
                {home ? "Done!" : `${at}/${round.count}`}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="text-mute text-center text-[1.4rem] font-bold">
        Right: <strong className="text-mint">+{fmt(POINTS.sortRight * round.mult)}</strong>. Wrong: <strong className="text-coral">−{fmt(POINTS.sortWrong * round.mult)}</strong>. Anything you
        don&apos;t reach costs nothing.
      </p>
    </div>
  );
}

function ResultBeat({ round, beat }: { round: SortRoundView; beat: BeatOf<"sortResult"> }) {
  const { who } = useTv();
  const net = (id: PlayerId) => Math.max(0, (beat.right[id] ?? 0) - (beat.wrong[id] ?? 0));
  const rows = round.participants.slice().sort((a, b) => net(b) - net(a) || (beat.right[b] ?? 0) - (beat.right[a] ?? 0));
  const best = net(rows[0]);
  const worst = net(rows[rows.length - 1]);
  const n = rows.length;
  const lane = n <= 4 ? 4.2 : n <= 6 ? 3.3 : n <= 8 ? 2.6 : 2.1;
  return (
    <div className="flex flex-1 flex-col justify-center gap-5">
      <h1 className="font-display animate-drop text-[4rem] font-extrabold">Pencils down. Let&apos;s mark it.</h1>
      <ol className="flex flex-col" style={{ gap: n > 6 ? "0.35rem" : "0.7rem" }} aria-label="How everyone sorted">
        {rows.map((id, i) => {
          const p = who(id);
          const right = beat.right[id] ?? 0;
          const wrong = beat.wrong[id] ?? 0;
          const score = net(id);
          return (
            <li key={id} className="animate-slide-in stagger flex items-center gap-4" style={{ height: `${lane}rem`, ...vars({ "--i": i }) }}>
              <Avatar
                index={p.avatar}
                mood={best > 0 && score === best ? "win" : score === worst ? "sad" : "happy"}
                style={{ fontSize: `${lane / 1.8}rem` }}
              />
              <span className="w-[11.5rem] truncate leading-tight font-bold" style={{ fontSize: `${Math.max(1.25, Math.min(1.9, lane * 0.5))}rem` }}>
                {p.name}
                {p.doomed && <DoomMark />}
              </span>
              <span className="flex h-[62%] flex-1 overflow-hidden rounded-full bg-black/35">
                <span className="tv-grow flex h-full" style={{ width: `${((right + wrong) / round.count) * 100}%`, ...after(0.35 + i * 0.09) }}>
                  <span className="bg-mint text-mint-ink flex items-center justify-center text-[1.35rem] font-extrabold" style={{ flexGrow: right }}>
                    {right > 0 && right}
                  </span>
                  <span className="bg-coral flex items-center justify-center text-[1.35rem] font-extrabold text-white" style={{ flexGrow: wrong }}>
                    {wrong > 0 && wrong}
                  </span>
                </span>
              </span>
              <span
                className={cx("font-display animate-pop tabular w-[7rem] text-right leading-none font-extrabold", score > 0 ? "text-gold" : "text-mute")}
                style={{ fontSize: `${Math.max(1.6, Math.min(2.5, lane * 0.62))}rem`, ...after(1.2 + i * 0.09) }}
              >
                {score > 0 ? `+${fmt(score * POINTS.sortRight * round.mult)}` : "0"}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="flex items-center justify-center gap-8 text-[1.4rem] font-bold">
        <span className="flex items-center gap-2">
          <span className="bg-mint size-[1.1rem] rounded-full" aria-hidden /> right
        </span>
        <span className="flex items-center gap-2">
          <span className="bg-coral size-[1.1rem] rounded-full" aria-hidden /> wrong
        </span>
        <span className="text-mute">Each wrong one cancels a right one.</span>
      </p>
    </div>
  );
}

/** The things that caught the most people out, each dropping onto the pile it belongs to. */
function TrickyBeat({ round, beat }: { round: SortRoundView; beat: BeatOf<"sortTricky"> }) {
  const sides = [round.left, round.right] as const;
  return (
    <div className="flex flex-1 flex-col justify-center gap-6">
      <h1 className="font-display animate-drop text-[3.8rem] font-extrabold">The ones that got you</h1>
      <ul className="flex flex-col gap-4">
        {beat.items.map((item, i) => (
          <li key={item.text} className="card animate-rise stagger flex items-center gap-6 px-7 py-4" style={{ borderColor: PILE[item.side], ...vars({ "--i": i, "--step": "700ms" }) }}>
            <span className="min-w-0 flex-1">
              <span className="font-display block text-[2.8rem] leading-tight font-extrabold">{item.text}</span>
              {item.note && <span className="block text-[1.5rem] leading-snug font-bold text-pretty">{item.note}</span>}
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1">
              <span className="animate-stamp pill text-[1.8rem]" style={{ color: PILE[item.side], ...after(0.7 * i + 0.4), ...vars({ "--stamp-tilt": "-2deg" }) }}>
                <span aria-hidden>{sides[item.side].emoji}</span> {sides[item.side].label}
              </span>
              <span className="text-mute text-[1.35rem] font-bold">
                {item.wrong} of {item.of} got it wrong
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SortRound({ round }: { round: SortRoundView }) {
  const { view } = useTv();
  if (round.step === "sort") return <Race round={round} />;
  const beat = round.beats.at(-1);
  if (!beat) return null;
  if (beat.t === "scores") return <Scores key={view.seq} deltas={beat.deltas} />;
  if (beat.t === "sortResult") return <ResultBeat key={view.seq} round={round} beat={beat} />;
  if (beat.t === "sortTricky") return <TrickyBeat key={view.seq} round={round} beat={beat} />;
  return null;
}
