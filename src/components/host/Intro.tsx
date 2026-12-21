"use client";

/** Title cards between rounds, and the standings board between acts. */

import type { ReactNode } from "react";
import { POINTS } from "@/game/constants";
import type { IntroView } from "@/game/types";
import { Avatar, cx, fmt } from "@/components/ui";
import { after, DoomMark, multWord, sizeFor, useClock, useTv, vars } from "./bits";

const P = POINTS;

const EMOJI: Record<IntroView["kind"], string> = {
  fib: "🤥",
  read: "🔮",
  trust: "🧠",
  dilemma: "🗡️",
  board: "📊",
};

/** A point value, set in gold so the numbers stand out from the sentence. */
function Pts({ children }: { children: number | string }) {
  return <strong className="text-gold font-display tabular font-extrabold whitespace-nowrap">{typeof children === "number" ? fmt(children) : children}</strong>;
}

/** How a round works, in two or three short lines with the real point values (before any multiplier). */
function rulesFor(intro: IntroView): ReactNode[] {
  const n = intro.param ?? 0;
  switch (intro.kind) {
    case "fib":
      return [
        <>Everyone invents a fake answer to a real fact.</>,
        <>
          Then find the real one hiding among the fakes: <Pts>{P.fibTruth}</Pts>.
        </>,
        <>
          Each player your lie fools: <Pts>{P.fibFool}</Pts>. Each ♥ for a funny one: <Pts>{P.fibLike}</Pts>.
        </>,
      ];
    case "read":
      return intro.sub === "scale"
        ? [
            <>First, your honest rating from 1 to 10.</>,
            <>Then guess the room&apos;s average.</>,
            <>
              Within {P.scaleBands[0][0]} of it: <Pts>{P.scaleBands[0][1]}</Pts>. Within {P.scaleBands[1][0]}:{" "}
              <Pts>{P.scaleBands[1][1]}</Pts>. Within {P.scaleBands[2][0]}: <Pts>{P.scaleBands[2][1]}</Pts>.
            </>,
          ]
        : [
            <>First, your honest answer.</>,
            <>Then guess what the room will say.</>,
            <>
              Guess the top answer: <Pts>{P.readTop}</Pts>. The runner-up: <Pts>{P.readNear}</Pts>.
            </>,
          ];
    case "trust":
      return [
        <>You only see the category. Bet on whose brain you trust.</>,
        <>
          Then everyone answers. Get it right: <Pts>{P.trustRight}</Pts>.
        </>,
        <>
          Your chosen brain gets it right: <Pts>{`+${fmt(P.trustPaid)}`}</Pts>. Each player who backed you, if you are right:{" "}
          <Pts>{`+${fmt(P.trustCarry)}`}</Pts>.
        </>,
      ];
    case "dilemma":
      if (intro.sub === "pot") {
        return [
          <>Share or snatch, in secret. Every choice flips at once.</>,
          <>
            All share: <Pts>{P.pot.everyoneShares}</Pts> each. A few snatch: they take <Pts>{P.pot.snatch}</Pts>, sharers get{" "}
            <Pts>{P.pot.sucker}</Pts>.
          </>,
          <>
            If more than {n} of you snatch, the pot collapses: snatchers lose <Pts>{Math.abs(P.pot.collapse)}</Pts>, sharers get{" "}
            <Pts>{P.pot.loyal}</Pts>.
          </>,
        ];
      }
      if (intro.sub === "unique") {
        return [
          <>Pick a number from 1 to {n}. In secret.</>,
          <>
            If nobody else picked it, you score <Pts>{P.unique.per}</Pts> times your number.
          </>,
          <>
            The highest lone number adds <Pts>{P.unique.top}</Pts>. Match someone and you both get nothing.
          </>,
        ];
      }
      return [
        <>
          Rob one player, or stay home for a safe <Pts>{P.rob.home}</Pts>.
        </>,
        <>
          Rob alone: you take <Pts>{P.rob.steal}</Pts> from them.
        </>,
        <>
          Two or more rob the same player: the alarm goes off. Each robber loses <Pts>{Math.abs(P.rob.caught)}</Pts>, the victim gets{" "}
          <Pts>{P.rob.alarm}</Pts>.
        </>,
      ];
    default:
      return [];
  }
}

function MultBadge({ mult, className }: { mult: number; className?: string }) {
  if (mult <= 1) return null;
  return (
    <span className={cx("stamp text-gold bg-ink/70 animate-stamp text-[2.6rem] leading-none", className)} style={after(0.5)}>
      x{mult} points
    </span>
  );
}

/** Thin bar that empties while a title card waits to move on by itself. */
function AutoBar() {
  const clock = useClock();
  if (clock.seconds === null) return null;
  const fraction = clock.total ? Math.min(1, Math.max(0, (clock.ms ?? 0) / (clock.total * 1000))) : 0;
  return (
    <div className="flex w-[34rem] flex-col items-center gap-2" role="timer" aria-label={clock.paused ? "Paused" : `Starting in ${clock.seconds} seconds`}>
      <div className="h-[0.5rem] w-full overflow-hidden rounded-full bg-white/15">
        <div
          className={cx("h-full rounded-full", clock.paused ? "bg-mute" : "bg-gold")}
          style={{ width: `${fraction * 100}%`, transition: "width 200ms linear" }}
        />
      </div>
      <p className="text-mute text-[1.25rem] font-bold">{clock.paused ? "⏸ Paused" : "Here we go…"}</p>
    </div>
  );
}

export function IntroCard() {
  const { view } = useTv();
  const intro = view.intro;
  if (!intro) return null;
  const emoji = EMOJI[intro.kind];
  // The stakes of a dilemma are always spelled out, even on a card that moves on by itself.
  const rules = intro.first || intro.kind === "dilemma" ? rulesFor(intro) : [];
  const eyebrow = intro.kind === "dilemma" ? "The Dilemma" : intro.final ? "Last question" : intro.first ? "New round" : "Next up";
  const drama = intro.final
    ? `${intro.mult > 1 ? `${multWord(intro.mult)[0].toUpperCase()}${multWord(intro.mult).slice(1)} points. ` : ""}Everything can still change.`
    : null;

  // Dilemma rules run longer than the others, so their card is set a little tighter.
  const dense = intro.kind === "dilemma";

  if (rules.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <p className="animate-pop text-[7rem] leading-none" aria-hidden>
          {emoji}
        </p>
        <p className="tv-eyebrow animate-fade">{eyebrow}</p>
        <h1 className={cx("font-display animate-drop text-[9rem] font-extrabold", intro.final && "text-gold")}>{intro.title}</h1>
        {drama && (
          <p className="font-display animate-rise text-[2.8rem] font-extrabold" style={after(0.4)}>
            {drama}
          </p>
        )}
        {!intro.final && <MultBadge mult={intro.mult} />}
        <div className="mt-4">
          <AutoBar />
        </div>
      </div>
    );
  }

  return (
    <div className="grid flex-1 grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] items-center gap-10">
      <div className="flex flex-col items-start gap-4">
        <p className="animate-pop text-[7.5rem] leading-none" aria-hidden>
          {emoji}
        </p>
        <p className="tv-eyebrow animate-fade">{eyebrow}</p>
        <h1
          className={cx("font-display animate-drop font-extrabold text-balance", intro.final && "text-gold")}
          style={{ fontSize: sizeFor(intro.title.length, [[4, 11], [8, 8], [9, 6.4]], 5.6) }}
        >
          {intro.title}
        </h1>
        {drama && <p className="font-display animate-rise text-[2.2rem] font-extrabold">{drama}</p>}
        <MultBadge mult={intro.mult} className="mt-2" />
      </div>
      <div className={cx("card animate-rise flex flex-col", dense ? "gap-4 p-6" : "gap-5 p-8")} style={after(0.25)}>
        <h2 className="tv-eyebrow">How it works</h2>
        <ol className={cx("flex flex-col", dense ? "gap-4" : "gap-5")}>
          {rules.map((line, i) => (
            <li
              key={i}
              className={cx("animate-rise stagger flex items-start gap-4 leading-snug font-bold", dense ? "text-[1.7rem]" : "text-[1.9rem]")}
              style={vars({ "--i": i * 3 + 4 })}
            >
              <span className="tv-letter mt-[0.05em] text-[1.5rem]" aria-hidden>
                {i + 1}
              </span>
              <span className="text-pretty">{line}</span>
            </li>
          ))}
        </ol>
        {intro.mult > 1 && (
          <p className="text-mute text-[1.35rem] font-bold">
            Base values shown. Everything counts <span className="text-gold">x{intro.mult}</span> this round.
          </p>
        )}
        {!intro.first && <AutoBar />}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Standings between acts                                              */
/* ------------------------------------------------------------------ */

export function Board() {
  const { view } = useTv();
  const intro = view.intro;
  if (!intro) return null;
  const players = view.players.filter((p) => p.role === "player");
  const ranked = players.slice().sort((a, b) => a.rank - b.rank);
  const n = ranked.length;
  const lastRank = Math.max(1, ...ranked.map((p) => p.rank));
  const last = lastRank > 1 ? ranked.filter((p) => p.rank === lastRank) : [];
  // The full show has three acts and the short one has two, so the last act's multiplier is known.
  const finalMult = view.settings.length === "full" ? 3 : 2;
  const isFinalAct = intro.mult >= finalMult;
  const hope = isFinalAct
    ? `the final is worth ${multWord(intro.mult)}.`
    : `points are ${multWord(intro.mult)} now, and the final is worth ${multWord(finalMult)}.`;
  const row = n <= 5 ? 1.9 : n <= 7 ? 1.55 : n <= 8 ? 1.3 : 1.25;

  return (
    <div className="grid flex-1 grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-center gap-10">
      <div className="flex flex-col items-start gap-5">
        <p className="tv-eyebrow animate-fade">The story so far</p>
        <h1 className="font-display animate-drop text-[7.5rem] font-extrabold text-balance">{intro.title}</h1>
        <p className="font-display text-gold animate-rise text-[3.2rem] font-extrabold" style={after(0.3)}>
          Points are now x{intro.mult}
        </p>
        <p className="animate-fade text-[1.7rem] leading-snug font-bold text-pretty" style={after(0.8)}>
          {last.length === 1
            ? `Still anyone's game, ${last[0].name}: ${hope}`
            : last.length > 1
              ? `Still anyone's game: ${hope}`
              : `All level. Suspicious. And ${hope}`}
        </p>
      </div>
      <ol className="flex flex-col" style={{ gap: n > 8 ? "0.25rem" : n > 7 ? "0.3rem" : "0.5rem" }} aria-label="Standings">
        {ranked.map((p, i) => {
          const lead = p.rank === 1 && p.score > 0;
          return (
            <li
              key={p.id}
              className="tv-line animate-slide-in stagger gap-[0.6em] px-[0.6em] py-[0.18em]"
              data-top={lead}
              style={{ fontSize: `${row}rem`, ...vars({ "--i": i }) }}
            >
              <span className="font-display tabular w-[1.6em] shrink-0 text-center font-extrabold">{p.rank}</span>
              <Avatar index={p.avatar} className="text-[0.95em]" />
              <span className="flex min-w-0 flex-1 items-center font-bold">
                <span className="truncate">{p.name}</span>
                {p.doomed && <DoomMark />}
                {lead && (
                  <span role="img" aria-label="in the lead" className="ml-[0.3em]">
                    👑
                  </span>
                )}
                {p.doomed && <span className="tv-tag text-coral ml-[0.5em]">DOOMED</span>}
              </span>
              <span className="font-display text-gold tabular font-extrabold">{fmt(p.score)}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
