"use client";

/** Title cards between games, and the standings board between acts. */

import type { ReactNode } from "react";
import { DOORS, FINALE_MULT, POINTS, SORT_COUNT } from "@/game/constants";
import { introHasRules } from "@/game/pacing";
import type { IntroView } from "@/game/types";
import { GameBadge, GAMES } from "@/components/games";
import { cx, fmt } from "@/components/ui";
import { Actor, after, multWord, sizeFor, useClock, useTv, vars } from "./bits";
import { Bubble, PollyNow } from "./host-voice";
import { castSize } from "./Memo";

const P = POINTS;
const BOARD_TONE = "#3fb8ee";

/** The curtain takes this long to clear the screen, so the card behind it waits. */
const CURTAIN = 0.9;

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
    case "memo":
      return [
        <>Everyone answers the same question. One of you quietly gets a different one, and isn&apos;t told.</>,
        <>
          Read the answers together, then accuse. Spot the odd one out: <Pts>{P.memoSpot}</Pts>.
        </>,
        <>
          The odd one out earns up to <Pts>{P.memoBlend}</Pts> for blending in.
        </>,
      ];
    case "face":
      return [
        <>
          Finish the thought. Every vote your joke gets: <Pts>{P.faceVote}</Pts>. The best one adds <Pts>{P.faceWin}</Pts>.
        </>,
        <>
          Then guess who wrote the winner: <Pts>{P.faceSpot}</Pts>.
        </>,
        <>
          If it was you, keep a straight face: <Pts>{P.faceHide}</Pts> for everyone who gets it wrong.
        </>,
      ];
    case "doors":
      return [
        <>
          Behind every door there&apos;s more loot, from <Pts>{DOORS.loot[0]}</Pts> up to <Pts>{DOORS.loot[DOORS.loot.length - 1]}</Pts>.
        </>,
        <>Before each one, choose in secret: run with your bag, or stay for more.</>,
        <>If the alarm goes off, everyone still inside loses the lot. The more of you stay, the likelier it gets.</>,
      ];
    case "sort":
      return [
        <>{SORT_COUNT} things land on your phone, one by one. Left pile or right pile?</>,
        <>
          Right: <Pts>{`+${P.sortRight}`}</Pts>. Wrong: <Pts>{`\u2212${P.sortWrong}`}</Pts>.
        </>,
        <>You have half a minute. Anything you don&apos;t reach costs nothing.</>,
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

/** Thin bar that empties while a card waits to move on by itself. Nothing at all when the host drives. */
export function AutoBar({ className }: { className?: string }) {
  const clock = useClock();
  if (clock.seconds === null) return null;
  const fraction = clock.total ? Math.min(1, Math.max(0, (clock.ms ?? 0) / (clock.total * 1000))) : 0;
  return (
    <div className={cx("h-[0.6rem] overflow-hidden rounded-full bg-white/15", className)} role="timer" aria-label={clock.paused ? "Paused" : `Moving on in ${clock.seconds} seconds`}>
      <div className={cx("h-full rounded-full", clock.paused ? "bg-mute" : "bg-gold")} style={{ width: `${fraction * 100}%`, transition: "width 200ms linear" }} />
    </div>
  );
}

/** Drops in over everything as a game begins, then sweeps up out of the way. */
export function Curtain() {
  const { view, calm } = useTv();
  const intro = view.intro;
  if (!intro || calm) return null;
  const tone = intro.kind === "board" ? BOARD_TONE : GAMES[intro.kind].tone;
  return (
    <div className="tv-curtain" style={vars({ "--tone": tone })} aria-hidden>
      <GameBadge kind={intro.kind} className="tv-curtain-badge" style={{ fontSize: "19rem" }} />
    </div>
  );
}

export function IntroCard() {
  const { view } = useTv();
  const intro = view.intro;
  if (!intro || intro.kind === "board") return null;
  // The stakes of a dilemma are always spelled out, even on a card the room has seen before.
  const rules = introHasRules(intro.kind, intro.first) ? rulesFor(intro) : [];
  const eyebrow = intro.final ? "The last game" : intro.kind === "dilemma" ? "The Dilemma" : intro.first ? "New game" : "Next up";
  const drama = intro.final
    ? `${intro.mult > 1 ? `${multWord(intro.mult)[0].toUpperCase()}${multWord(intro.mult).slice(1)} points. ` : ""}Everything can still change.`
    : null;
  const tone = GAMES[intro.kind].tone;
  // Dilemma rules run longer than the others, so their card is set a little tighter.
  const dense = intro.kind === "dilemma" || intro.kind === "doors";
  const topic = intro.topic && (
    <p className="font-display text-gold animate-rise font-extrabold text-balance" style={{ fontSize: rules.length ? "2.4rem" : "3.6rem", ...after(CURTAIN + 0.4) }}>
      {intro.topic}
    </p>
  );

  if (rules.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center gap-14">
        <div className="flex flex-col items-center gap-3 text-center">
          <GameBadge kind={intro.kind} className="animate-wobble" style={{ fontSize: "9.5rem" }} />
          <p className="tv-eyebrow">{eyebrow}</p>
          <h1
            className={cx("font-display animate-drop font-extrabold", intro.final && "text-gold")}
            style={{ fontSize: sizeFor(intro.title.length, [[10, 8.6], [13, 7.4]], 5.8), ...after(CURTAIN) }}
          >
            {intro.title}
          </h1>
          {topic}
          {drama && (
            <p className="font-display animate-rise text-[2.8rem] font-extrabold" style={after(CURTAIN + 0.4)}>
              {drama}
            </p>
          )}
          {!intro.final && <MultBadge mult={intro.mult} />}
          <AutoBar className="mt-3 w-[34rem]" />
        </div>
        <div className="animate-rise flex w-[24rem] shrink-0 flex-col items-center" style={after(CURTAIN)}>
          <div className="flex min-h-[8rem] items-end pb-4">
            <Bubble tail="down" className="text-center text-[1.8rem]" />
          </div>
          <PollyNow style={{ fontSize: "13rem" }} />
        </div>
      </div>
    );
  }

  return (
    <div className="grid flex-1 grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] items-center gap-10">
      <div className="flex flex-col items-start gap-3">
        <div className="flex items-center gap-5">
          <GameBadge kind={intro.kind} style={{ fontSize: "7.5rem" }} />
          <p className="tv-eyebrow">{eyebrow}</p>
        </div>
        <h1
          className={cx("font-display animate-drop font-extrabold text-balance", intro.final && "text-gold")}
          style={{ fontSize: sizeFor(intro.title.length, [[4, 9], [8, 7], [10, 6]], 5), ...after(CURTAIN) }}
        >
          {intro.title}
        </h1>
        {topic}
        {drama && <p className="font-display animate-rise text-[2.2rem] font-extrabold">{drama}</p>}
        {!intro.final && <MultBadge mult={intro.mult} className="mt-2" />}
        <div className="animate-rise -mb-2 self-center" style={after(CURTAIN + 0.1)}>
          <PollyNow style={{ fontSize: "10rem" }} />
        </div>
      </div>
      <div className={cx("card animate-rise flex flex-col", dense ? "gap-4 p-6" : "gap-5 p-8")} style={{ borderColor: tone, ...after(CURTAIN + 0.1) }}>
        <h2 className="tv-eyebrow">How it works</h2>
        <ol className={cx("flex flex-col", dense ? "gap-4" : "gap-5")}>
          {rules.map((line, i) => (
            <li
              key={i}
              className={cx("animate-rise flex items-start gap-4 leading-snug font-bold", dense ? "text-[1.7rem]" : "text-[1.9rem]")}
              style={after(CURTAIN + 0.4 + i * 0.6)}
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
            Base values shown. Everything counts <span className="text-gold">x{intro.mult}</span> this time.
          </p>
        )}
        <AutoBar className="w-full" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Standings between acts                                              */
/* ------------------------------------------------------------------ */

/** Everyone standing on their score. */
export function Board() {
  const { view } = useTv();
  const intro = view.intro;
  if (!intro) return null;
  const ranked = view.players.filter((p) => p.role === "player").sort((a, b) => a.rank - b.rank);
  const n = ranked.length;
  const best = Math.max(1, ...ranked.map((p) => p.score));
  const lastRank = Math.max(1, ...ranked.map((p) => p.rank));
  const last = lastRank > 1 ? ranked.filter((p) => p.rank === lastRank) : [];
  const hope = `points are ${multWord(intro.mult)} now, and the last game is worth ${multWord(FINALE_MULT[view.settings.length])}.`;
  const size = castSize(n, 7.2);

  return (
    <div className="flex flex-1 flex-col gap-2">
      <div className="flex items-start justify-between gap-8">
        <div>
          <p className="tv-eyebrow">The story so far</p>
          <h1 className="font-display animate-drop text-[4.6rem] font-extrabold" style={after(CURTAIN)}>
            {intro.title}
          </h1>
          <p className="animate-fade text-[1.6rem] leading-snug font-bold text-pretty" style={after(CURTAIN + 1.4)}>
            {last.length === 1 ? `Still anyone's game, ${last[0].name}: ${hope}` : last.length > 1 ? `Still anyone's game: ${hope}` : `All level. Suspicious. And ${hope}`}
          </p>
        </div>
        <span className="stamp text-gold bg-ink/70 animate-stamp mt-3 shrink-0 text-[3rem] leading-none" style={after(CURTAIN + 1.2)}>
          Points now x{intro.mult}
        </span>
      </div>
      <ol className="mt-auto flex items-end justify-center gap-2" aria-label="Standings">
        {ranked.map((p, i) => {
          const lead = p.rank === 1 && p.score > 0;
          const trailing = lastRank > 1 && p.rank === lastRank;
          return (
            <li key={p.id} className="flex min-w-0 flex-1 flex-col items-center" style={{ maxWidth: "13rem" }}>
              <span className="animate-drop relative flex flex-col items-center" style={after(CURTAIN + 0.7 + i * 0.08)}>
                {lead && <span className="sr-only">In the lead: </span>}
                <Actor id={p.id} size={size} crowned={lead} mood={lead ? "win" : trailing ? "sad" : i === 1 ? "sly" : "idle"} nameSize={n > 8 ? 1.25 : 1.5} />
              </span>
              <span
                className="tv-riser mt-1 flex w-full flex-col items-center pt-2"
                data-top={lead}
                style={{ height: `${3.6 + (Math.max(0, p.score) / best) * 5.6}rem`, ...after(CURTAIN + i * 0.08) }}
              >
                <span className={cx("font-display tabular leading-none font-extrabold", lead ? "text-gold-ink" : "text-paper")} style={{ fontSize: n > 8 ? "1.5rem" : "1.9rem" }}>
                  {fmt(p.score)}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
      <AutoBar className="mx-auto w-[34rem]" />
    </div>
  );
}
