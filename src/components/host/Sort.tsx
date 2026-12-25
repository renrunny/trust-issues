"use client";

/**
 * Sort Yourself Out: a race on the phones, and a building site on the TV.
 * Everybody stands on what they have sorted so far. Then it gets marked, and
 * everything they got wrong is pulled out from under them.
 */

import type { CSSProperties, ReactNode } from "react";
import { POINTS } from "@/game/constants";
import type { Beat, PlayerId, RoundView, SortView } from "@/game/types";
import { Character, type Mood } from "@/components/cast/Character";
import { cx, fmt } from "@/components/ui";
import { after, PhoneCue, sizeFor, TimedHead, useLater, useTv, vars } from "./bits";
import { BEAT_TIMING } from "../timing";
import { Listed, numberWord, Plate, STAGE } from "./quick";
import { Scores } from "./Scores";

type SortRoundView = RoundView & SortView;
type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;

/** Seconds into each beat. */
export const SORT_TIMING = {
  /** The wrong ones go, and everybody drops. */
  mark: BEAT_TIMING.sortMark,
  verdict: BEAT_TIMING.sortVerdict,
  /** From one of the tricky ones to the next. */
  tricky: 1.1,
} as const;

function Sign({ side, label, emoji, size }: { side: 0 | 1; label: string; emoji: string; size?: number }) {
  return (
    <span className="sort-sign font-display" data-side={side} style={{ fontSize: size ? `${size}rem` : sizeFor(label.length, [[12, 2.4]], 2.1) }}>
      {side === 0 && <span aria-hidden>←</span>}
      <span aria-hidden>{emoji}</span>
      <span className="whitespace-nowrap">{label}</span>
      {side === 1 && <span aria-hidden>→</span>}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Towers                                                              */
/* ------------------------------------------------------------------ */

interface Tower {
  id: PlayerId;
  /** From the floor up. */
  slabs: ReadonlyArray<"plain" | "right" | "wrong">;
  /** How many of them the figure is standing on. */
  on: number;
  mood: Mood;
  tone?: "gold" | "mint" | "coral";
  /** A second line on the plate. */
  note?: ReactNode;
  over?: ReactNode;
  /** The same thing in words. */
  said?: string;
}

/** `slab` is the height of one thing, in rem. */
function Towers({ towers, slab, total, children, label, aside = 0 }: { towers: Tower[]; slab: number; total: number; children?: ReactNode; label: string; /** Kept free on the left. */ aside?: number }) {
  const { who } = useTv();
  const cell = Math.min(14, (STAGE - aside) / towers.length);
  const size = Math.min(6.4, cell / 1.05);
  return (
    <div className="quick-stage" style={{ "--slab": `${slab}rem` } as CSSProperties}>
      <div className="relative" style={{ height: `${slab * total + size * 1.24}rem` }}>
        {children}
        <ul className="absolute inset-0 flex items-end justify-center" style={{ paddingLeft: `${aside}rem` }} aria-label={label}>
          {towers.map((t) => {
            const p = who(t.id);
            return (
              <li key={t.id} className="relative h-full" style={{ width: `${cell}rem` }}>
                <span className="sort-tower" style={{ width: `${Math.min(cell - 0.8, 8)}rem` }} aria-hidden>
                  {t.slabs.map((kind, i) => (
                    <span key={i} className="sort-slab" data-kind={kind} data-gone={i >= t.on || undefined} style={vars({ "--k": i % 4, "--shift": `${[0, 0.28, -0.22, 0.12, -0.3][i % 5]}rem` })} />
                  ))}
                </span>
                <span className="sr-only">{t.said}</span>
                <span className="sort-climber" style={{ ...vars({ "--on": t.on }), fontSize: `${size}rem` }}>
                  {t.over}
                  <Character index={p.avatar} mood={p.connected || t.mood !== "think" ? t.mood : "asleep"} />
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      <ul className="relative z-[2] flex justify-center" style={{ paddingLeft: `${aside}rem` }}>
        {towers.map((t) => (
          <li key={t.id} className="flex justify-center" style={{ width: `${cell}rem` }}>
            <Plate id={t.id} width={cell - 0.3} most={1.7} tone={t.tone} style={{ marginTop: 0 }}>
              {t.note && <span className="block text-[1.4rem] leading-tight font-extrabold whitespace-nowrap">{t.note}</span>}
            </Plate>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Race({ round }: { round: SortRoundView }) {
  const half = Math.floor(round.count / 2);
  const swaps = round.twist === "swap";
  const at = (id: PlayerId) => round.progress[id] ?? 0;
  const lead = Math.max(...round.participants.map(at));
  const swapped = swaps ? round.participants.filter((id) => at(id) >= half) : [];
  const slab = 0.55;
  const { who } = useTv();
  // By name while there is room for it on one line.
  const named = swapped.length <= 3 && swapped.map((id) => who(id).name).join(", ").length <= 28;
  return (
    <div className="flex flex-1 flex-col">
      <TimedHead>
        <h1 className="font-display animate-drop leading-[1.05] font-extrabold whitespace-nowrap" style={{ fontSize: sizeFor(round.title.length, [[33, 3.7]], 3.3) }}>
          {round.title}
        </h1>
        <p className="mt-2 flex items-center gap-4">
          <Sign side={0} {...round.left} />
          <span className="text-mute text-[1.7rem] font-extrabold">or</span>
          <Sign side={1} {...round.right} />
        </p>
      </TimedHead>
      <div className="quick-stage mt-1 h-[2.9rem]" role="status">
        {swapped.length > 0 ? (
          <p key="swapped" className="sort-switch animate-stamp">
            Switcheroo!{" "}
            {swapped.length === round.participants.length ? (
              "Everybody's piles have swapped."
            ) : (
              <>
                {!named ? `${numberWord(swapped.length)} of you have` : <><Listed ids={swapped} /> {swapped.length === 1 ? "has" : "have"}</>} the piles the other way around.
              </>
            )}
          </p>
        ) : (
          <PhoneCue size={1.6}>
            {swaps ? "Halfway up, the two piles swap sides." : `On your phone. Right +${fmt(POINTS.sortRight * round.mult)}, wrong −${fmt(POINTS.sortWrong * round.mult)}.`}
          </PhoneCue>
        )}
      </div>
      <div className="mt-auto">
        <Towers
          label="The race"
          // In a big room the first one would stand in front of the signs.
          aside={round.participants.length > 6 ? 5 : 0}
          slab={slab}
          total={round.count}
          towers={round.participants.map((id) => {
            const n = at(id);
            const home = n >= round.count;
            return {
              id,
              slabs: Array.from({ length: n }, () => "plain" as const),
              on: n,
              mood: home ? "win" : swaps && n === half ? "shock" : n === 0 ? "think" : n === lead ? "happy" : "idle",
              tone: home ? "mint" : undefined,
              said: home ? "done" : `${n} of ${round.count}`,
            };
          })}
        >
          <span className="sort-line" style={{ bottom: `${slab * round.count}rem` }} aria-hidden>
            <b>Done</b>
          </span>
          {swaps && (
            <span className="sort-line" data-swap style={{ bottom: `${slab * half}rem` }} aria-hidden>
              <b>Swap</b>
            </span>
          )}
        </Towers>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Marking                                                             */
/* ------------------------------------------------------------------ */

function ResultBeat({ round, beat }: { round: SortRoundView; beat: BeatOf<"sortResult"> }) {
  const { who } = useTv();
  const marked = useLater(SORT_TIMING.mark);
  const told = useLater(SORT_TIMING.verdict);
  const ids = round.participants;
  const net = (id: PlayerId) => Math.max(0, (beat.right[id] ?? 0) - (beat.wrong[id] ?? 0));
  const best = Math.max(0, ...ids.map(net));
  const winners = ids.filter((id) => best > 0 && net(id) === best);
  // Long names make for a long line, so the type gives way before the names do.
  const length = winners.length > 3 ? 0 : winners.map((id) => who(id).name).join(" and ").length + 15;
  const slips = ids.some((id) => (beat.wrong[id] ?? 0) > 0);
  const verdict =
    winners.length === 0 ? "Nobody sorted anything out." : winners.length === ids.length && winners.length > 2 ? "You're all equally organized." : winners.length > 3 ? `${numberWord(winners.length)} of you sorted it out.` : (
      <>
        <span className="text-mint"><Listed ids={winners} /></span> sorted it out.
      </>
    );
  return (
    <div className="flex flex-1 flex-col">
      <h1 className="font-display flex h-[4.4rem] items-center leading-none font-extrabold whitespace-nowrap" style={{ fontSize: sizeFor(told ? length : 0, [[34, 3.8], [44, 3]], 2.3) }} role="status">
        <span key={String(told)} className="animate-pop block min-w-0 truncate py-[0.08em]" style={{ transformOrigin: "0 50%" }}>
          {told ? verdict : "Hands off. Let's mark it."}
        </span>
      </h1>
      <p className="text-mute text-[1.7rem] leading-tight font-bold">{slips && "Every wrong one takes a right one down with it."}</p>
      <div className="mt-auto">
        <Towers
          label="How everybody sorted"
          // Somebody with everything right still has to fit under the headline, points and all.
          slab={9.6 / round.count}
          total={round.count}
          towers={ids.map((id) => {
            const right = beat.right[id] ?? 0;
            const wrong = beat.wrong[id] ?? 0;
            const score = net(id);
            return {
              id,
              // The good ones at the bottom, and the shaky ones on top of them.
              slabs: [...Array.from({ length: right }, () => "right" as const), ...Array.from({ length: wrong }, () => "wrong" as const)],
              on: marked ? score : right + wrong,
              mood: !marked ? "idle" : winners.includes(id) ? "win" : wrong > 0 && score < best / 2 ? "sad" : wrong > 0 ? "shock" : "happy",
              tone: told && winners.includes(id) ? "gold" : undefined,
              note: (
                <>
                  <span aria-label={`${right} right`}>✓ {right}</span> <span aria-label={`${wrong} wrong`} className="ml-[0.4em] text-[#b3123a]">✗ {wrong}</span>
                </>
              ),
              over: told && (
                <span className={cx("quick-points animate-pop", score > 0 ? "tv-mint" : "tv-paper")} style={{ fontSize: ids.length > 6 ? "1.6rem" : "2rem" }}>
                  {score > 0 ? `+${fmt(score * POINTS.sortRight * round.mult)}` : "0"}
                </span>
              ),
            };
          })}
        />
      </div>
    </div>
  );
}

/** The things that caught the most people out, each going to the pile it belongs to. */
function TrickyBeat({ round, beat }: { round: SortRoundView; beat: BeatOf<"sortTricky"> }) {
  const sides = [round.left, round.right] as const;
  // Fewer of them, bigger.
  const big = beat.items.length < 3;
  return (
    <div className="flex flex-1 flex-col">
      <h1 className="font-display animate-drop text-[3rem] leading-none font-extrabold">{beat.items.length === 1 ? "The one that got you" : "The ones that got you"}</h1>
      <div className="mt-3 flex items-center justify-between">
        <Sign side={0} {...sides[0]} />
        <Sign side={1} {...sides[1]} />
      </div>
      <ul className="quick-stage mt-2 flex flex-1 flex-col justify-around gap-1 pb-1">
        {beat.items.map((item, i) => (
          <li key={item.text} className="flex" style={{ justifyContent: item.side === 0 ? "flex-start" : "flex-end" }}>
            <span className="sort-found" data-side={item.side} data-big={big || undefined} style={{ ...vars({ "--way": item.side === 0 ? 1 : -1 }), ...after(0.3 + i * SORT_TIMING.tricky) }}>
              <span className="min-w-0 flex-1">
                <span className="font-display block leading-[1.15] font-extrabold" style={{ fontSize: `${(item.text.length > 20 ? 2.2 : 2.4) * (big ? 1.5 : 1)}rem` }}>
                  {item.text}
                </span>
                {item.note && <span className="block leading-[1.22] font-bold text-pretty" style={{ fontSize: big ? "1.85rem" : "1.5rem" }}>{item.note}</span>}
              </span>
              <span className="sort-fooled">
                {item.wrong >= item.of && item.of > 1 ? (
                  <>
                    fooled
                    <br />
                    everybody
                  </>
                ) : (
                  <>
                    fooled
                    <br />
                    {item.wrong} of {item.of}
                  </>
                )}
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
