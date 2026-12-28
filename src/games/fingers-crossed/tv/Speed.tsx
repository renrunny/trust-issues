"use client";

/** Speed Lying on the TV: who sits with whom, the clock, and afterwards the little black book. */

import type { BookCell, PlayerId, SpeedView } from "../types";
import { STAGGER } from "../pacing";
import { Prop } from "../props";
import { cx } from "../ui";
import { Actor, Clock, Kicker, Mini, PhoneCue, Tag, useTv } from "./bits";
import { Scores } from "./Scores";

const HEADS: Record<Exclude<SpeedView["step"], "reveal">, { title: string; cue: string }> = {
  meet: { title: "Find your partner", cue: "Tap when you're sitting face to face" },
  first: { title: "Talk!", cue: "Listeners: true, or a lie? Tap it when you know" },
  second: { title: "Swap!", cue: "Listeners: true, or a lie? Tap it when you know" },
  bell: { title: "Ding ding!", cue: "Your phone says who was lying" },
};

function Pair({ pair, talking, size, done }: { pair: [PlayerId, PlayerId]; talking: 0 | 1 | null; size: number; done: string[] }) {
  return (
    <li className="animate-pop flex items-end">
      {pair.map((id, i) => {
        const speaks = talking === i;
        return (
          <Actor
            key={id}
            id={id}
            flip={i === 1}
            size={size}
            cuff={50}
            idle={!speaks}
            handClass={speaks ? "fc-hand-talk" : undefined}
            pose={speaks ? "jazz" : talking === null ? "open" : done.includes(id) ? "thumb" : "point"}
            mood={speaks ? "laugh" : talking === null ? "grin" : "sly"}
            className={i === 1 ? "-ml-[0.5rem]" : undefined}
          />
        );
      })}
    </li>
  );
}

function Floor({ round }: { round: SpeedView }) {
  const step = round.step as Exclude<SpeedView["step"], "reveal">;
  const head = HEADS[step];
  const n = round.pairs.length;
  const size = n <= 2 ? 12.5 : n === 3 ? 9.6 : 7.4;
  const talking = step === "first" ? 0 : step === "second" ? 1 : null;
  return (
    <div className="flex flex-1 flex-col justify-between gap-3">
      <div className="flex items-start gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Kicker>
            Speed Lying · Partner {round.bell + 1} of {round.bells}
          </Kicker>
          <h1 className="fc-font-display animate-drop text-[5.4rem] leading-none">{head.title}</h1>
        </div>
        <Clock size={8.5} />
      </div>
      <ul className="flex flex-wrap items-end justify-center gap-x-[4.5rem] gap-y-2">
        {round.pairs.map((pair) => (
          <Pair key={pair.join()} pair={pair} talking={talking} size={size} done={round.done} />
        ))}
      </ul>
      <div className="flex items-center justify-center gap-6">
        <PhoneCue>{head.cue}</PhoneCue>
        {round.spare && (
          <p className="flex items-center gap-2 text-[1.4rem] font-bold">
            <Tag id={round.spare.id} /> is eavesdropping on <Tag id={round.spare.watches[0]} /> and <Tag id={round.spare.watches[1]} />
          </p>
        )}
      </div>
    </div>
  );
}

/** How it went, for a cell of two lines and for a slim one. */
function verdictOf(cell: BookCell): { text: string; short: string; tone: string } {
  if (cell.disputed) return { text: "struck out", short: "struck out", tone: "text-mute" };
  if (cell.said === null) return { text: "no answer", short: "no answer", tone: "text-mute" };
  const right = (cell.said === "lie") === cell.lie;
  if (right) return { ...(cell.lie ? { text: "and got caught", short: "got caught" } : { text: "and was believed", short: "believed" }), tone: "fc-text-teal-deep" };
  return { ...(cell.lie ? { text: "and got away with it", short: "got away" } : { text: "and was called a liar", short: "called a liar" }), tone: "fc-text-red-deep" };
}

function Book({ cells }: { cells: BookCell[] }) {
  const { view } = useTv();
  const tellers = view.players.filter((p) => cells.some((c) => c.who === p.id)).map((p) => p.id);
  const n = tellers.length;
  // A big table gets one line each, so that the letters can stay large.
  const slim = n > 5;
  const size = n <= 4 ? 1.35 : n === 5 ? 1.15 : n <= 8 ? 1.4 : 1.25;
  const rows = tellers.map((id) => ({ id, cells: cells.filter((c) => c.who === id) }));
  const most = Math.max(...rows.map((r) => r.cells.length));
  return (
    <div className="flex flex-1 flex-col justify-center gap-4">
      <div className="flex items-center gap-4">
        <Prop name="book" className="animate-pop" style={{ fontSize: "5.4rem" }} />
        <div>
          <Kicker>Speed Lying</Kicker>
          <h1 className="fc-font-display text-[3.4rem] leading-none">The little black book</h1>
        </div>
      </div>
      <ul className={cx("flex flex-col", slim ? "gap-1.5" : "gap-3")} style={{ fontSize: `${size}rem` }}>
        {rows.map((row, i) => (
          <li key={row.id} className={cx("fc-card animate-rise grid items-center gap-3 px-4", slim ? "py-[0.2rem]" : "py-2")} style={{ gridTemplateColumns: `${slim ? 9 : 11}em repeat(${most}, minmax(0, 1fr))`, animationDelay: `${0.4 + i * STAGGER.book}s` }}>
            <Tag id={row.id} className={slim ? "text-[1.1em]" : "text-[1.35em]"} />
            {row.cells.map((cell, k) => {
              const verdict = verdictOf(cell);
              const tone = cell.lie ? "fc-text-red-deep" : "fc-text-teal-deep";
              return (
                <span key={`${cell.judge}${cell.bell}`} className="animate-fade flex min-w-0 items-center gap-2 border-l-[0.14rem] border-ink/20 pl-3" style={{ animationDelay: `${0.8 + i * STAGGER.book + k * 0.5}s` }}>
                  <Mini id={cell.judge} size={slim ? size * 0.9 : size * 1.15} />
                  {slim ? (
                    <span className="truncate font-bold">
                      <span className={cx("font-black", tone)}>{cell.lie ? "Lied," : "Truth,"}</span> <span className={verdict.tone}>{verdict.short}</span>
                    </span>
                  ) : (
                    <span className="min-w-0 leading-tight font-bold">
                      <span className={cx("mr-1 font-black", tone)}>{cell.lie ? "Lied" : "Told the truth"}</span>
                      <span className={cx("block", verdict.tone)}>{verdict.text}</span>
                    </span>
                  )}
                </span>
              );
            })}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SpeedRound({ round }: { round: SpeedView }) {
  const beat = round.beats.at(-1);
  if (round.step !== "reveal") return <Floor key={`${round.bell}${round.step}`} round={round} />;
  if (beat?.t === "book") return <Book cells={beat.cells} />;
  if (beat?.t === "scores") return <Scores deltas={beat.deltas} grudges={beat.grudges} />;
  return null;
}
