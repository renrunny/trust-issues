"use client";

/** The title card for each game: its name, how it works the first time round, and a moment for people with a Grudge. */

import { Hand } from "../cast/Hand";
import { GAMES } from "../games";
import { Prop } from "../props";
import { plural } from "../ui";
import { Kicker, PhoneCue, useClock, useTv } from "./bits";
import { HostCorner } from "./Opening";

const INK = "#1d1530";

function Drape({ away }: { away: string }) {
  return (
    <div className="fc-drape" style={{ "--away": away } as React.CSSProperties}>
      <svg viewBox="0 0 800 900" preserveAspectRatio="none">
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} d={`M${i * 92 - 14} -10h102v925q-51 20-102 0z`} fill={i % 2 ? "#b3152a" : "#e0263c"} stroke={INK} strokeWidth={7} />
        ))}
      </svg>
    </div>
  );
}

/** Closes over the last game, and opens on the next. */
export function Curtain() {
  return (
    <div className="fc-cover fc-curtain" aria-hidden>
      <Drape away="-103%" />
      <Drape away="103%" />
    </div>
  );
}

/** "Two people here hold a Grudge. One of them may be about to use it." */
function GrudgeNote() {
  const { view } = useTv();
  const holders = view.intro?.strikers.length ?? 0;
  if (!holders) return null;
  return (
    <p className="animate-rise flex items-center gap-3 text-[1.5rem] font-bold" style={{ animationDelay: "1.2s" }}>
      <Prop name="grudge" style={{ fontSize: "2.6rem" }} />
      <span>
        {plural(holders, "person", "people")} here {holders === 1 ? "holds" : "hold"} a Grudge.{" "}
        {view.intro?.final ? "They all go off tonight. This is the night." : "It could go off in this game. You won't be told."}
      </span>
    </p>
  );
}

function Remaining() {
  const clock = useClock();
  if (clock.seconds === null || clock.paused) return null;
  return <span className="tabular">{clock.seconds}</span>;
}

export function IntroCard() {
  const { view } = useTv();
  const intro = view.intro;
  if (!intro) return null;
  const g = GAMES[intro.kind];

  if (intro.first) {
    return (
      <div className="flex flex-1 flex-col justify-center gap-4">
        <div className="flex items-center gap-5">
          <Prop name={g.prop} className="animate-pop" style={{ fontSize: "7rem" }} />
          <div className="min-w-0 flex-1">
            <Kicker>
              Game {view.progress.game} of {view.progress.of}
            </Kicker>
            <h1 className="fc-font-display text-[4.4rem] leading-none">{g.name}</h1>
          </div>
          <HostCorner size={8} bubble="max-w-[27rem] text-[1.3rem]" />
        </div>
        <ol className="grid grid-cols-3 gap-5" aria-label="How it works">
          {g.steps.map((step, i) => (
            <li key={i} className="fc-card animate-rise flex flex-col overflow-hidden" style={{ animationDelay: `${1 + i * 0.5}s` }}>
              <div className="flex h-[11.4rem] items-end justify-center overflow-hidden border-b-[0.18rem] border-ink fc-bg-sand pt-2 text-[8.4rem]">{step.art}</div>
              <p className="flex gap-3 px-4 py-3 text-[1.45rem] leading-snug font-bold text-pretty">
                <span className="fc-font-display fc-text-red text-[2.2rem] leading-none">{i + 1}</span>
                <span>{step.text}</span>
              </p>
            </li>
          ))}
        </ol>
        <div className="flex items-center justify-between gap-4">
          <PhoneCue>
            Tap &ldquo;Got it&rdquo; to start sooner. <Remaining />
          </PhoneCue>
          <GrudgeNote />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 items-center gap-8">
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <Kicker>
          {intro.final ? "The last game" : `Game ${view.progress.game} of ${view.progress.of}`}
        </Kicker>
        <h1 className="fc-font-display animate-drop text-[6rem] leading-[0.98]">{g.name}</h1>
        <p className="text-[2.2rem] font-bold">{g.line}</p>
        <GrudgeNote />
        <HostCorner size={8} />
      </div>
      <div className="relative flex w-[25rem] shrink-0 items-end justify-center">
        <Prop name={g.prop} className="animate-pop" style={{ fontSize: "23rem", animationDelay: "0.7s" }} />
        <Hand index={4} pose="point" mood="sly" className="fc-hand-idle absolute -right-2 -bottom-6" style={{ fontSize: "9rem", height: "auto" }} />
      </div>
    </div>
  );
}
