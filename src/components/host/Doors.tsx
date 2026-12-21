"use client";

/**
 * One More Door: a heist down a corridor of five doors. Everyone inside picks
 * run or stay in secret, then the whole room finds out together.
 */

import { DOORS } from "@/game/constants";
import { doorRisk } from "@/game/scoring";
import type { Beat, DoorsView, PlayerId, RoundView } from "@/game/types";
import { INK } from "@/components/cast/members";
import { cx, fmt } from "@/components/ui";
import { Actor, after, Mini, Names, PhoneCue, plural, Stamp, TimedHead, useLater, useTv, vars } from "./bits";
import { BEAT_TIMING } from "./hooks";
import { castSize } from "./Memo";
import { Scores } from "./Scores";

type DoorsRoundView = RoundView & DoorsView;
type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;

/** The points in a bag, as they will count on the leaderboard. */
function Loot({ value, className }: { value: number; className?: string }) {
  return <span className={cx("font-display tabular leading-none font-extrabold", className)}>{fmt(value)}</span>;
}

/* ------------------------------------------------------------------ */
/* The corridor                                                        */
/* ------------------------------------------------------------------ */

type DoorState = "cleared" | "now" | "ahead" | "alarm";

const SLAB: Record<DoorState, string> = { cleared: "#1fbf8f", now: "#ffcc3d", ahead: "#4a3d8f", alarm: "#ff5470" };

function DoorArt({ state }: { state: DoorState }) {
  const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  return (
    <svg viewBox="0 0 100 132" aria-hidden className="h-full w-auto overflow-visible">
      <path d="M8 128V16c0-7 4-11 11-11h62c7 0 11 4 11 11v112z" fill="#2a2058" {...line} />
      {state === "cleared" ? (
        <>
          <path d="M18 126V18h64v108z" fill="#120d2b" />
          <path d="M18 18l27 12v104l-27-8z" fill={SLAB.cleared} {...line} />
          <circle cx="37" cy="80" r="4" fill={INK} />
        </>
      ) : (
        <>
          <path d="M18 126V18h64v108z" fill={SLAB[state]} {...line} />
          <path d="M29 30h42v32H29zM29 74h42v40H29z" fill="#000" fillOpacity=".14" />
          <circle cx="72" cy="70" r="5.5" fill={state === "ahead" ? "#9d8cff" : "#fff8ec"} {...line} strokeWidth={4} />
        </>
      )}
    </svg>
  );
}

function Corridor({ door, alarm, cleared }: { door: number; alarm?: boolean; cleared?: boolean }) {
  const { view } = useTv();
  const mult = view.round?.mult ?? 1;
  return (
    <ol className="flex items-end justify-center gap-5" aria-label="The corridor">
      {DOORS.loot.map((loot, i) => {
        const state: DoorState = i < door || (i === door && cleared) ? "cleared" : i > door ? "ahead" : alarm ? "alarm" : "now";
        const current = i === door;
        return (
          <li
            key={i}
            className="animate-pop stagger flex flex-col items-center gap-1"
            style={vars({ "--i": i, "--step": "60ms" })}
            aria-current={current ? "step" : undefined}
          >
            <span className={cx("block", current && state === "alarm" && "animate-shake")} style={{ height: current ? "10rem" : "6.6rem", transition: "height 0.4s" }}>
              <DoorArt state={state} />
            </span>
            <span className={cx(current ? "text-gold text-[2.2rem]" : state === "cleared" ? "text-mint text-[1.4rem]" : "text-mute text-[1.4rem]")}>
              <Loot value={loot * mult} />
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/* ------------------------------------------------------------------ */
/* Choosing                                                            */
/* ------------------------------------------------------------------ */

function Choose({ round }: { round: DoorsRoundView }) {
  const { mult, door, inside, bags, crew } = round;
  const done = new Set(round.done);
  const worst = doorRisk(door, inside.length, crew);
  const best = doorRisk(door, 1, crew);
  const out = round.participants.filter((id) => !inside.includes(id) && bags[id] > 0);
  const size = castSize(inside.length, 7.5);
  return (
    <div className="flex flex-1 flex-col gap-3">
      <TimedHead>
        <p className="tv-eyebrow">
          Door {door + 1} of {DOORS.loot.length}
        </p>
        <h1 className="font-display animate-drop mt-1 text-[4.6rem] font-extrabold">{door === 0 ? "One more door?" : "One more door…?"}</h1>
        <p className="mt-2 text-[1.8rem] leading-snug font-bold">
          {inside.length > 1 ? (
            <>
              If you all go in: <strong className="text-coral">{worst}% chance of the alarm.</strong>{" "}
              <span className="text-mute">Alone, only {best}%.</span>
            </>
          ) : (
            <>
              All alone in there. <strong className="text-coral">{best}% chance of the alarm.</strong>
            </>
          )}
        </p>
      </TimedHead>
      <Corridor door={door} />
      <div className="my-auto flex items-end gap-8">
        <ul className="flex flex-1 items-end justify-center" aria-label="Still inside">
          {inside.map((id, i) => (
            <li key={id} className="animate-pop stagger min-w-0" style={vars({ "--i": i })}>
              <Actor
                id={id}
                size={size}
                mood={done.has(id) ? "sly" : "think"}
                note={
                  <span className="text-gold text-[1.5rem]">
                    <Loot value={(bags[id] ?? 0) * mult} />
                  </span>
                }
              />
            </li>
          ))}
        </ul>
        {out.length > 0 && (
          <div className="card flex shrink-0 flex-col items-center gap-2 px-5 py-3" style={{ borderColor: "var(--color-mint)" }}>
            <p className="tv-eyebrow" style={{ color: "var(--color-mint)" }}>
              Got away
            </p>
            <ul className="flex max-w-[18rem] flex-wrap justify-center gap-x-3 gap-y-1">
              {out.map((id) => (
                <li key={id} className="flex flex-col items-center">
                  <Mini id={id} size={1.5} mood="happy" />
                  <span className="text-mint text-[1.25rem]">
                    <Loot value={bags[id] * mult} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <div className="flex items-center gap-5">
        <PhoneCue size={1.9}>Stay or run? Choose in secret.</PhoneCue>
        <p className="text-mute text-[1.4rem] font-bold">If the alarm goes off, everyone still inside loses the lot.</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* What happened                                                       */
/* ------------------------------------------------------------------ */

/** The chance of an alarm as a bar, with a marker that dithers before it lands. */
function RiskBar({ risk, alarm, landed }: { risk: number; alarm: boolean; landed: boolean }) {
  // Lands clearly inside the zone it belongs to, whichever side that is.
  const at = alarm ? risk / 2 : risk + (100 - risk) / 2;
  return (
    <div className="flex w-full max-w-[52rem] flex-col gap-2" role="img" aria-label={`${risk}% chance of the alarm`}>
      <div className="relative h-[2.6rem] overflow-hidden rounded-full border-[0.25rem] border-ink bg-mint">
        <div className="bg-coral h-full" style={{ width: `${risk}%` }} />
        <span
          className={cx("absolute top-[-0.25rem] bottom-[-0.25rem] w-[0.8rem] -translate-x-1/2 rounded-full border-[0.2rem] border-ink bg-paper", !landed && "door-needle")}
          style={{ left: `${at}%`, transition: "left 0.2s" }}
        />
      </div>
      <p className="flex justify-between text-[1.35rem] font-extrabold">
        <span className="text-coral">Alarm {risk}%</span>
        <span className="text-mint">Safe {100 - risk}%</span>
      </p>
    </div>
  );
}

function TurnBeat({ round, beat }: { round: DoorsRoundView; beat: BeatOf<"doorsTurn"> }) {
  const landed = useLater(BEAT_TIMING.doorResult);
  const { mult } = round;
  const { ran, stayed, froze, alarm, bags } = beat;
  const caught = alarm && landed;
  const loot = DOORS.loot[beat.door] * mult;
  const last = beat.door === DOORS.loot.length - 1;
  // The two groups share the width by headcount, so ten people fit in one line.
  const inside = Math.max(stayed.length, 3);
  const outside = ran.length || froze.length ? Math.max(ran.length, 2) : 0;
  const each = 72 / (inside + outside);
  const size = Math.min(8.5, each / 1.3);
  const nobody = stayed.length === 0;

  return (
    <div className="flex flex-1 flex-col gap-3">
      {caught && <div className="animate-alarm pointer-events-none fixed inset-0" aria-hidden />}
      <div className="flex items-start justify-between gap-6">
        <h1 className="font-display animate-drop text-[4rem] font-extrabold">
          {nobody ? "Everybody ran!" : ran.length === 0 && froze.length === 0 ? "Nobody ran." : `${plural(ran.length, "runner")}. ${stayed.length} still inside.`}
        </h1>
        <Corridor door={beat.door} alarm={caught} cleared={!nobody && landed && !alarm} />
      </div>

      <div className="my-auto grid items-end gap-4" style={{ gridTemplateColumns: outside ? `minmax(0, ${inside}fr) minmax(0, ${outside}fr)` : "1fr" }}>
        <section aria-label="Stayed inside" className="flex flex-col items-center gap-2">
          {nobody ? (
            <p className="font-display text-mute animate-rise py-10 text-center text-[2.6rem] font-extrabold text-balance">
              The loot sits there. Untouched. Judging you.
            </p>
          ) : (
            <>
              <ul className="flex items-end justify-center">
                {stayed.map((id, i) => (
                  <li key={id} className="animate-pop stagger min-w-0" style={vars({ "--i": i })}>
                    <Actor
                      id={id}
                      size={size}
                      nameSize={size < 6 ? 1.25 : 1.5}
                      mood={!landed ? "think" : alarm ? "shock" : "win"}
                      note={
                        <span className={cx("text-[1.6rem]", caught ? "text-coral line-through" : "text-gold")}>
                          {/* A bag that was lost shows what was in it. */}
                          <Loot value={alarm ? bagBefore(round, id, beat.door) * mult : (bags[id] - (landed ? 0 : DOORS.loot[beat.door])) * mult} />
                        </span>
                      }
                    />
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
        <section aria-label="Ran" className="flex flex-col items-center gap-2">
          {ran.length > 0 && (
            <>
              <ul className="flex items-end justify-center">
                {ran.map((id, i) => (
                  <li key={id} className="door-dash" style={after(0.2 + i * 0.12)}>
                    <Actor
                      id={id}
                      size={Math.min(7, size)}
                      nameSize={1.3}
                      mood={landed && !alarm && !nobody ? "sad" : landed ? "win" : "wave"}
                      note={
                        <span className="text-mint text-[1.5rem]">
                          <Loot value={bags[id] * mult} />
                        </span>
                      }
                    />
                  </li>
                ))}
              </ul>
              <p className="text-mint text-[1.4rem] font-extrabold">Out, with the money</p>
            </>
          )}
          {froze.length > 0 && (
            <p className="text-mute text-center text-[1.35rem] font-bold">
              <Names ids={froze} /> froze and left empty-handed.
            </p>
          )}
        </section>
      </div>

      {!nobody && (
        <div className="flex min-h-[6.5rem] items-center justify-between gap-8">
          <div className="animate-fade flex-1" style={after(0.4)}>
            <RiskBar risk={beat.risk} alarm={alarm} landed={landed} />
          </div>
          <div className="flex w-[27rem] flex-col items-center gap-2 text-center">
            {landed && (
              <>
                <Stamp tone={alarm ? "coral" : "mint"} size={3.6} tilt="-3deg">
                  {alarm ? "Alarm!" : "All clear"}
                </Stamp>
                <p className="animate-rise text-[1.6rem] leading-tight font-extrabold" style={after(0.3)}>
                  {alarm ? (
                    <>{stayed.length === 1 ? "The bag is" : "The bags are"} gone.</>
                  ) : last ? (
                    <>
                      The last door! <span className="text-gold">+{fmt(loot)}</span> and out they stroll.
                    </>
                  ) : (
                    <>
                      <span className="text-gold">+{fmt(loot)}</span>
                      {stayed.length > 1 ? " each. " : ". "}
                      <span className="text-mute">But there&apos;s another door…</span>
                    </>
                  )}
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** What a player was carrying when they opened this door: everyone inside has survived every door before it. */
function bagBefore(round: DoorsRoundView, id: PlayerId, door: number): number {
  const earlier = round.beats.findLast((b): b is BeatOf<"doorsTurn"> => b.t === "doorsTurn" && b.door < door);
  return earlier?.bags[id] ?? DOORS.start;
}

export function DoorsRound({ round }: { round: DoorsRoundView }) {
  const { view } = useTv();
  if (round.step === "choose") return <Choose key={round.door} round={round} />;
  const beat = round.beats.at(-1);
  if (!beat) return null;
  if (beat.t === "scores") return <Scores key={view.seq} deltas={beat.deltas} />;
  if (beat.t === "doorsTurn") return <TurnBeat key={view.seq} round={round} beat={beat} />;
  return null;
}
