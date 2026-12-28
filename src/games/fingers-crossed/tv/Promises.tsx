"use client";

/** The two moments every promise has: saying it, and "hands out". */

import type { Beat, PlayerId } from "../types";
import { STAGGER } from "../pacing";
import { Hand } from "../cast/Hand";
import { Prop } from "../props";
import { cx, listNames } from "../ui";
import { Actor, Kicker, Mini, Names, Stamp, useLater, useTv } from "./bits";
import { BEAT_TIMING, landed } from "./hooks";

type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;

const WORDS: Record<string, string> = {
  button: "I will not press that button.",
  dive: "I am really, honestly going to try.",
  cut: "I'm voting yes.",
};

export function VowsBeat({ beat }: { beat: BeatOf<"vows"> }) {
  const n = beat.rows.length;
  const size = n <= 2 ? 12 : n <= 4 ? 9.4 : n <= 6 ? 7.6 : 6;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 px-[5rem] text-center">
      <div className="flex flex-col items-center gap-2">
        <Kicker>{n ? "Look at them and say it" : "No promises"}</Kicker>
        <h1 className="fc-font-display animate-drop text-[3.9rem] leading-none text-balance">
          {n ? <>&ldquo;{WORDS[beat.kind]}&rdquo;</> : "Nobody has promised anybody anything."}
        </h1>
      </div>
      {n > 0 && (
        <ul className="flex flex-wrap items-end justify-center gap-x-10 gap-y-3">
          {beat.rows.map((row, i) => (
            <li key={row.from} className="animate-rise flex items-end gap-1" style={{ animationDelay: `${0.5 + i * 0.5}s` }}>
              <Actor id={row.from} pose="pinky" mood="glam" size={size} cuff={50} idle />
              <span className="mb-[2.6rem] flex flex-col items-center gap-1 text-[1.3rem] font-black">
                to
                <Mini id={row.to} size={size * 0.24} />
                <span className="fc-plate text-[1.2rem]">
                  <Names ids={[row.to]} />
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {beat.silent.length > 0 && n > 0 && (
        <p className="text-[1.5rem] font-bold">
          <Names ids={beat.silent} /> promised nothing. Make of that what you will.
        </p>
      )}
      {n === 0 && <Hand host pose="open" mood="shock" style={{ fontSize: "12rem" }} />}
    </div>
  );
}

function Outcome({ beat }: { beat: BeatOf<"hands"> }) {
  const { who } = useTv();
  const name = (id: PlayerId) => who(id).name;
  const grudges = beat.grudges.map((g) => `${name(g.holder)} now holds a Grudge against ${name(g.against)}.`);
  const kept = beat.rows.filter((r) => r.kept).length;
  if (grudges.length) {
    return (
      <>
        <Prop name="grudge" style={{ fontSize: "1.5em" }} />
        {grudges.length <= 2 ? grudges.join(" ") : `${listNames([...new Set(beat.grudges.map((g) => name(g.holder)))])} now hold Grudges.`}
      </>
    );
  }
  if (kept) return <>{kept === 1 ? "One promise kept" : `${kept} promises kept`}. 100 each for whoever made them, and whoever believed them.</>;
  return beat.count ? <>No promise broken. Just the one thumb.</> : <>Not a single promise was made. Not a single one was broken.</>;
}

export function HandsBeat({ beat, title }: { beat: BeatOf<"hands">; title?: string }) {
  const n = beat.rows.length;
  const size = n <= 4 ? 13 : n <= 6 ? 10 : 7;
  const { calm } = useTv();
  const over = useLater(landed(BEAT_TIMING.handFirst, STAGGER.hand, n) + 1);
  return (
    <div className="flex flex-1 flex-col items-center justify-between gap-3 px-[5rem] pt-1 text-center">
      <h1 className="fc-font-display animate-drop text-[3.7rem] leading-none">{title ?? "Hands out, everybody"}</h1>
      <ul className={cx("flex items-start justify-center", n <= 6 ? "gap-6" : "gap-3")}>
        {beat.rows.map((row, i) => {
          const at = BEAT_TIMING.handFirst + i * STAGGER.hand;
          const crossed = row.hand === "crossed";
          return (
            <li key={row.id} className="relative overflow-visible">
              <Actor
                id={row.id}
                pose={crossed ? "cross" : "open"}
                mood={crossed ? "sly" : row.kept ? "grin" : "flat"}
                size={size}
                cuff={70}
                handClass="fc-hand-up"
                handStyle={calm ? undefined : { animationDelay: `${at}s` }}
                note={
                  <span className="mt-2 block min-h-[1.6em] text-[1.3rem] font-bold">
                    {row.to ? (
                      <>
                        promised{" "}
                        <span className="whitespace-nowrap">
                          <Names ids={[row.to]} />
                        </span>
                      </>
                    ) : (
                      "promised nobody"
                    )}
                  </span>
                }
              />
              {row.kept !== null && (
                <span className="absolute right-[-0.6rem]" style={{ top: `${size * 1.33 - (n <= 4 ? 5.4 : 4.1)}rem` }}>
                  <Stamp tone={row.kept ? "teal" : "red"} size={n <= 4 ? 2 : 1.5} at={at + BEAT_TIMING.handStamp}>
                    {row.kept ? "Kept" : "Broken"}
                  </Stamp>
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex min-h-[3.4rem] items-center">
        {over && (
          <p className="fc-ribbon animate-pop text-[1.55rem]" role="status">
            <Outcome beat={beat} />
          </p>
        )}
      </div>
    </div>
  );
}
