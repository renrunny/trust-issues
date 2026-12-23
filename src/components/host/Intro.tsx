"use client";

/** Title cards between games, and the standings board between acts. */

import type { IntroView } from "@/game/types";
import { GameBadge, GAMES } from "@/components/games";
import { HowtoStrip, type GameKey } from "@/components/howto";
import { cx, fmt } from "@/components/ui";
import { Actor, after, Mini, multWord, Names, sizeFor, useClock, useTv, vars } from "./bits";
import { Bubble, PollyNow } from "./host-voice";
import { castSize } from "./Memo";

const BOARD_TONE = "#3fb8ee";

/** The curtain takes this long to clear the screen, so the card behind it waits. */
const CURTAIN = 0.9;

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

/** Closed as a game begins, with its badge on the front. Then it parts, gathering its folds to the sides. */
export function Curtain() {
  const { view, calm } = useTv();
  const intro = view.intro;
  if (!intro || calm) return null;
  const tone = intro.kind === "board" ? BOARD_TONE : GAMES[intro.kind].tone;
  return (
    <div className="tv-curtain" style={vars({ "--tone": tone })} aria-hidden>
      <span className="tv-curtain-half" />
      <span className="tv-curtain-half" data-side="right" />
      <GameBadge kind={intro.kind} className="tv-curtain-badge" style={{ fontSize: "19rem" }} />
    </div>
  );
}

/** The how-to: three panels, played once for whoever hasn't met this game before, starring them. */
function HowtoCard({ intro }: { intro: IntroView }) {
  const { view, who } = useTv();
  const seated = view.players.filter((p) => p.role === "player");
  const learners = (intro.newTo ?? []).filter((id) => seated.some((p) => p.id === id));
  const ready = new Set(intro.ready ?? []);
  const cast = [...learners.map((id) => who(id).avatar), ...seated.map((p) => p.avatar)];
  const everyone = learners.length === seated.length;
  const kind = intro.kind === "board" ? "fib" : intro.kind;
  return (
    <div className="flex flex-1 flex-col justify-center gap-4">
      <div className="flex items-center gap-5">
        <GameBadge kind={kind} style={{ fontSize: "5.8rem" }} />
        <div className="min-w-0 flex-1">
          <p className="tv-eyebrow">
            {eyebrow(intro, "New game")}
            {!everyone && learners.length > 0 && (
              <span className="text-mute">
                {" "}
                for <Names ids={learners} />
              </span>
            )}
          </p>
          <h1 className={cx("font-display animate-drop text-[4.4rem] leading-none font-extrabold", intro.final && "text-gold")} style={after(CURTAIN)}>
            {intro.title}
          </h1>
          {intro.topic && (
            <p className="font-display text-gold animate-rise text-[1.8rem] leading-tight font-extrabold" style={after(CURTAIN + 0.3)}>
              {intro.topic}
            </p>
          )}
        </div>
        <MultBadge mult={intro.mult} />
        <PollyNow className="shrink-0" style={{ fontSize: "5.6rem" }} />
      </div>
      <HowtoStrip game={(intro.key ?? "fib") as GameKey} param={intro.param} cast={cast} tone={GAMES[kind].tone} told from={CURTAIN} className="text-[1.45rem]" />
      <div className="flex items-center gap-6">
        <AutoBar className="w-[26rem]" />
        <p className="text-mute text-[1.35rem] font-bold">
          {intro.mult > 1 ? `Everything counts x${intro.mult} this time. ` : ""}Know it already? Tap <strong className="text-paper">Got it</strong> on your phone.
        </p>
        <span className="ml-auto flex gap-1" role="img" aria-label={`${ready.size} of ${learners.length} have got it`}>
          {learners.map((id) => (
            <span key={id} className={cx("relative transition-opacity", !ready.has(id) && "opacity-40")}>
              <Mini id={id} size={1.3} mood={ready.has(id) ? "happy" : "think"} ring={ready.has(id) ? "var(--color-mint)" : undefined} />
            </span>
          ))}
        </span>
      </div>
    </div>
  );
}

/** What stands above the name of the game. */
function eyebrow(intro: IntroView, otherwise: string): string {
  if (intro.final) return intro.run ? "The very last round" : "The last game";
  if (intro.run && intro.run.no > 1) return `${intro.run.no} of ${intro.run.of} in a row`;
  const name = intro.kind === "dilemma" ? "The Dilemma" : otherwise;
  return intro.run ? `${name}, ${intro.run.of} rounds in a row` : name;
}

export function IntroCard() {
  const { view } = useTv();
  const intro = view.intro;
  if (!intro || intro.kind === "board") return null;
  if (intro.first) return <HowtoCard intro={intro} />;
  const drama = intro.final
    ? `${intro.mult > 1 ? `${multWord(intro.mult)[0].toUpperCase()}${multWord(intro.mult).slice(1)} points. ` : ""}Everything can still change.`
    : null;
  return (
    <div className="flex flex-1 items-center justify-center gap-14">
      <div className="flex flex-col items-center gap-3 text-center">
        <GameBadge kind={intro.kind} className="animate-wobble" style={{ fontSize: "9.5rem" }} />
        <p className="tv-eyebrow">{eyebrow(intro, "Next up")}</p>
        <h1
          className={cx("font-display animate-drop font-extrabold", intro.final && "text-gold")}
          style={{ fontSize: sizeFor(intro.title.length, [[10, 8.6], [13, 7.4]], 5.8), ...after(CURTAIN) }}
        >
          {intro.title}
        </h1>
        <p className={cx("animate-rise text-balance", intro.topic || drama ? "font-display text-gold text-[2.8rem] font-extrabold" : "text-mute max-w-[40rem] text-[1.9rem] font-bold")} style={after(CURTAIN + 0.4)}>
          {intro.topic ?? drama ?? GAMES[intro.kind].line}
        </p>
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
  const hope = `points are ${multWord(intro.mult)} now, and the last game is worth ${multWord(view.progress.finale)}.`;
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
