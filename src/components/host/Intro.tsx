"use client";

/**
 * Title cards between games, and the standings board between acts.
 *
 * A card is a sign let down from above the stage, with Polly beside it. A game
 * somebody hasn't met gets its how-to strip instead, a round with a rule of its
 * own has a second board fold out from under the first, and the last game of
 * the night has its name in lights and everybody on stage for it.
 */

import type { ReactNode } from "react";
import type { IntroView, PlayerId, RoundKind, TwistId } from "@/game/types";
import { TWISTS } from "@/game/twists";
import { Character } from "@/components/cast/Character";
import { GameBadge, GAMES } from "@/components/games";
import { HowtoStrip, type GameKey } from "@/components/howto";
import { TwistBadge, twistTone } from "@/components/twists";
import { Avatar, cx, fmt, listNames } from "@/components/ui";
import { after, DoomMark, FitName, fitLines, Mini, multWord, Names, useClock, useTv, vars } from "./bits";
import { Bubble, PollyNow } from "./host-voice";

const BOARD_TONE = "#3fb8ee";

/** The curtain takes this long to clear the screen, so the card behind it waits. */
const CURTAIN = 0.9;
/** Long enough to have read the name of the game before its rules change. */
const TWIST_AT = 1.9;

/** Thin bar that empties while a card waits to move on by itself. Nothing at all when the host drives. */
export function AutoBar({ className }: { className?: string }) {
  const clock = useClock();
  if (clock.seconds === null) return null;
  // One glide a second, to where it will be when that second is over (see Draining in Frame.tsx).
  const left = clock.total ? Math.min(1, Math.max(0, clock.seconds - 1) / clock.total) : 0;
  return (
    <div className={cx("h-[0.6rem] overflow-hidden rounded-full bg-white/15", className)} role="timer" aria-label={clock.paused ? "Paused" : `Moving on in ${clock.seconds} seconds`}>
      <div className={cx("h-full rounded-full", clock.paused ? "bg-mute" : "bg-gold")} style={{ transform: `translateX(${(left - 1) * 100}%)`, transition: "transform 1s linear" }} />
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

/* ------------------------------------------------------------------ */
/* Scenery for the cards                                               */
/* ------------------------------------------------------------------ */

/** Let down on two ropes. */
function Hung({ children, className, rope = "14%" }: { children: ReactNode; className?: string; /** How far in from the sides. */ rope?: string }) {
  return (
    <div className={cx("tv-hung relative", className)} style={after(CURTAIN - 0.15)}>
      <i className="tv-rope" style={{ left: rope }} aria-hidden />
      <i className="tv-rope" style={{ right: rope }} aria-hidden />
      {children}
    </div>
  );
}

/** What the points are worth, as a gold seal on the corner of something. */
function Seal({ mult, at, size = 7.4, className }: { mult: number; at: number; size?: number; className?: string }) {
  if (mult <= 1) return null;
  const spikes = 18;
  const points = Array.from({ length: spikes * 2 }, (_, i) => {
    const r = i % 2 ? 41 : 48;
    const a = (i / (spikes * 2)) * Math.PI * 2;
    return `${(50 + Math.cos(a) * r).toFixed(1)},${(50 + Math.sin(a) * r).toFixed(1)}`;
  }).join(" ");
  return (
    <span className={cx("tv-seal animate-stamp", className)} style={{ width: `${size}rem`, height: `${size}rem`, ...after(at), ...vars({ "--stamp-tilt": "9deg" }) }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" aria-hidden>
        <polygon points={points} fill="var(--color-gold)" stroke="#22143f" strokeWidth="3.4" strokeLinejoin="round" />
      </svg>
      <span className="font-display relative flex flex-col items-center leading-[0.9] font-extrabold" style={{ fontSize: `${size * 0.42}rem` }}>
        x{mult}
        <span style={{ fontSize: `${Math.max(1.15, size * 0.18)}rem` }}>points</span>
      </span>
    </span>
  );
}

/** A frame of light bulbs taking turns. Decoration only. */
function Bulbs({ count }: { count: number }) {
  return (
    <svg className="tv-lamps" aria-hidden>
      {/* All of them dark. The lit ones lie on top. */}
      <rect width="100%" height="100%" rx="14" pathLength={count} strokeDasharray="0 0.5" data-turn="dark" />
      {[0, 0.5].map((shift) => (
        <rect key={shift} width="100%" height="100%" rx="14" pathLength={count} strokeDasharray="0 1" strokeDashoffset={-shift} data-turn={shift ? "b" : "a"} />
      ))}
    </svg>
  );
}

/** A name in lights. */
export function Marquee({ children, bulbs, className }: { children: ReactNode; bulbs: number; className?: string }) {
  return (
    <div className={cx("tv-marquee", className)}>
      <Bulbs count={bulbs} />
      <div className="tv-marquee-face">{children}</div>
    </div>
  );
}

/** "White Lie Elephant" is two lines, "Fib" is one. */
function titleRows(title: string): string[] {
  const words = title.split(" ");
  if (words.length === 1 || title.length <= 9) return [title];
  const splits = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
  return splits.reduce((a, b) => (Math.max(...b.map((r) => r.length)) < Math.max(...a.map((r) => r.length)) ? b : a));
}

/* ------------------------------------------------------------------ */
/* The cards                                                           */
/* ------------------------------------------------------------------ */

/** What stands above the name of the game. */
function eyebrow(intro: IntroView, otherwise: string): string {
  if (intro.final) return intro.run ? "The very last round" : "The last act";
  if (intro.run && intro.run.no > 1) return `${intro.run.no} of ${intro.run.of} in a row`;
  const name = intro.kind === "dilemma" ? "The Dilemma" : otherwise;
  return intro.run ? `${name}, ${intro.run.of} rounds in a row` : name;
}

/** The how-to: three panels, played once for whoever hasn't met this game before, starring them. */
function HowtoCard({ intro, kind }: { intro: IntroView; kind: RoundKind }) {
  const { view, who } = useTv();
  const seated = view.players.filter((p) => p.role === "player");
  const learners = (intro.newTo ?? []).filter((id) => seated.some((p) => p.id === id));
  const ready = new Set(intro.ready ?? []);
  const cast = [...learners.map((id) => who(id).avatar), ...seated.map((p) => p.avatar)];
  const everyone = learners.length === seated.length;
  const forWhom = !everyone && learners.length > 0 && (
    <>
      {" "}
      for <Names ids={learners} />
    </>
  );
  return (
    <div className="flex flex-1 flex-col justify-between">
      {intro.final ? (
        <Hung rope="37%">
          <Marquee bulbs={64} className="tv-marquee-low tv-marquee-wide">
            <GameBadge kind={kind} style={{ fontSize: "4.4rem" }} />
            <p className="text-[1.7rem] leading-[1.1] font-extrabold whitespace-nowrap">{eyebrow(intro, "")}</p>
            <h1 className="font-display text-gold text-[4.4rem] leading-none font-extrabold whitespace-nowrap">{intro.title}</h1>
          </Marquee>
          <Seal mult={intro.mult} at={CURTAIN + 0.8} size={7.4} className="absolute top-[-0.5rem] right-[8.4rem]" />
          <PollyNow className="absolute right-[0.4rem] bottom-[-0.7rem]" style={{ fontSize: "6.4rem" }} />
        </Hung>
      ) : (
        <div className="flex items-end gap-5">
          <GameBadge kind={kind} className="animate-pop" style={{ fontSize: "6rem", ...after(CURTAIN - 0.3) }} />
          <div className="min-w-0 flex-1 pb-1">
            <p className="tv-eyebrow text-[1.6rem] leading-tight">
              {eyebrow(intro, "New game")}
              <span className="text-mute">{forWhom}</span>
            </p>
            <h1 className={cx("font-display animate-drop flex items-center gap-5 leading-none font-extrabold whitespace-nowrap", intro.topic ? "text-[4rem]" : "text-[4.4rem]")} style={after(CURTAIN)}>
              {intro.title}
              {intro.topic && <span className="text-gold min-w-0 flex-1 text-[1.75rem] leading-[1.08] text-balance whitespace-normal">{intro.topic}</span>}
            </h1>
          </div>
          <Seal mult={intro.mult} at={CURTAIN + 0.6} size={6.4} className="mb-[-0.4rem]" />
          <PollyNow className="shrink-0" style={{ fontSize: "6rem" }} />
        </div>
      )}
      <div className="relative">
        <div className="tv-howto-slots" aria-hidden>
          {[1, 2, 3].map((no) => (
            <span key={no}>{no}</span>
          ))}
        </div>
        <HowtoStrip game={(intro.key ?? "fib") as GameKey} param={intro.param} cast={cast} tone={GAMES[kind].tone} told from={CURTAIN} className="tv-howto relative text-[1.42rem]" />
      </div>
      <div className="flex h-[2.4rem] items-center gap-6">
        <AutoBar className="w-[24rem]" />
        <p className="text-mute text-[1.5rem] leading-none font-bold whitespace-nowrap">
          Know it already? Tap <strong className="text-paper">Got it</strong> on your phone.
        </p>
        <span className="ml-auto flex gap-[0.35rem]" role="img" aria-label={`${ready.size} of ${learners.length} have got it`}>
          {learners.map((id) => (
            <span key={id} className={cx("relative transition-opacity", !ready.has(id) && "opacity-45")}>
              <Mini id={id} size={1.35} mood={ready.has(id) ? "happy" : "think"} ring={ready.has(id) ? "var(--color-mint)" : undefined} />
            </span>
          ))}
        </span>
      </div>
    </div>
  );
}

/** The sign with the name of the game. Large on its own; small when there is bigger news to come. */
function GameSign({ intro, kind, small }: { intro: IntroView; kind: RoundKind; small?: boolean }) {
  const rows = small ? [intro.title] : titleRows(intro.title);
  const field = small ? 9.5 : 16.5;
  const size = fitLines(rows, 47.5 - field - (small ? 9 : 3), small ? 4.6 : rows.length > 1 ? 6.6 : 9, 3);
  return (
    <div className="tv-poster" data-small={small || undefined} style={{ gridTemplateColumns: `${field}rem minmax(0, 1fr)`, ...vars({ "--tone": GAMES[kind].tone }) }}>
      <span className="tv-poster-field">
        <GameBadge kind={kind} style={{ fontSize: small ? "6.6rem" : "11.5rem" }} />
      </span>
      <div className="tv-poster-text">
        <p className="tv-poster-eyebrow">{eyebrow(intro, "Next up")}</p>
        <h1 className="font-display leading-[0.95] font-extrabold" style={{ fontSize: `${size}rem` }}>
          {rows.map((row, i) => (
            <span key={i} className="block whitespace-nowrap">
              {row}{" "}
            </span>
          ))}
        </h1>
        {!small && (
          <p className={cx("text-balance", intro.topic ? "font-display text-[2.8rem] leading-tight font-extrabold" : "text-[2rem] leading-snug font-bold")}>
            {intro.topic ?? GAMES[kind].line}
          </p>
        )}
      </div>
    </div>
  );
}

/** Who the rule is good for, by name. The rest of the room can look it up in the scores. */
function twistRule(id: TwistId, mult: number, underdogs: string[]): string {
  if (id === "golden") return mult > 1 ? `Everything counts double. So that's x${mult * 2}.` : TWISTS.golden.rule;
  if (id !== "underdog" || underdogs.length === 0) return TWISTS[id].rule;
  if (underdogs.length === 1) return `Last place has its perks: ${underdogs[0]} earns double.`;
  if (underdogs.length > 3) return `${underdogs.length} of you are last. You all earn double.`;
  return `Tied for last, so ${listNames(underdogs)} earn double.`;
}

/** The rule that has just been added, folding out from under the name of the game. */
function TwistBoard({ id, mult, underdogs = [] }: { id: TwistId; mult: number; underdogs?: readonly PlayerId[] }) {
  const { who } = useTv();
  const { name } = TWISTS[id];
  const helped = id === "underdog" ? underdogs.slice(0, 6) : [];
  const field = helped.length > 1 ? 18.4 : 14.5;
  return (
    <div className="tv-flap" style={{ gridTemplateColumns: `${field}rem minmax(0, 1fr)`, ...vars({ "--twist": twistTone(id) }), ...after(TWIST_AT) }}>
      <i className="tv-hinge" style={{ left: "16%" }} aria-hidden />
      <i className="tv-hinge" style={{ right: "16%" }} aria-hidden />
      <span className="relative flex items-end justify-center self-stretch">
        {helped.length > 2 ? (
          <span className="flex flex-wrap items-center justify-center gap-[0.7rem] self-center" style={{ maxWidth: helped.length > 4 ? "16rem" : "14.5rem" }} aria-hidden>
            {helped.map((pid, i) => (
              <Avatar key={pid} index={who(pid).avatar} mood={i % 2 ? "happy" : "win"} ring="#22143f" className="animate-pop" style={{ fontSize: `${helped.length > 4 ? 2.5 : 3.5}rem`, ...after(TWIST_AT + 0.5 + i * 0.08) }} />
            ))}
          </span>
        ) : helped.length > 0 ? (
          <span className="tv-helped" aria-hidden>
            {helped.map((pid, i) => (
              <Character key={pid} index={who(pid).avatar} mood={i ? "happy" : "win"} style={{ fontSize: `${helped.length > 1 ? 7 : 11}rem` }} />
            ))}
          </span>
        ) : (
          <TwistBadge id={id} className="tv-flap-badge self-center" style={{ fontSize: "10.5rem", ...after(TWIST_AT + 0.45) }} />
        )}
      </span>
      <div className="flex min-w-0 flex-col justify-center gap-2 pr-6">
        <p className="text-[1.6rem] leading-none font-extrabold">This round only</p>
        <h2 className="font-display leading-[0.95] font-extrabold whitespace-nowrap" style={{ fontSize: `${fitLines([name], 48 - field - 2.5, 6)}rem` }}>
          {name}
        </h2>
        <p className="text-[2.2rem] leading-[1.15] font-bold text-balance">{twistRule(id, mult, underdogs.map((pid) => who(pid).name))}</p>
      </div>
    </div>
  );
}

/** The last game of the night: its name in lights, and the whole company on stage. */
function LastAct({ intro, kind }: { intro: IntroView; kind: RoundKind }) {
  const { view } = useTv();
  const cast = view.players.filter((p) => p.role === "player");
  const half = Math.ceil(cast.length / 2);
  // The stage without Polly and the gaps, in characters of 1.24em.
  const size = Math.min(8, (63 - cast.length * 0.25) / (cast.length * 1.24));
  const stand = (list: typeof cast, from: number) =>
    list.map((p, i) => (
      <Character
        key={p.id}
        index={p.avatar}
        mood={!p.connected ? "asleep" : (["sly", "happy", "think", "shock"] as const)[(from + i) % 4]}
        flip={from > 0}
        className="tv-hop-on"
        style={{ fontSize: `${size}rem`, ...after(CURTAIN + 0.9 + 0.09 * Math.abs(half - 0.5 - (from + i))) }}
      />
    ));
  return (
    <div className="flex flex-1 flex-col items-center justify-between">
      <Hung rope="27%">
        <Marquee bulbs={56} className="tv-marquee-high">
          <GameBadge kind={kind} style={{ fontSize: "8.4rem" }} />
          <div className="min-w-0 text-center">
            <p className="text-[1.9rem] leading-none font-extrabold">{intro.topic ? `${eyebrow(intro, "")}: ${intro.topic}` : eyebrow(intro, "")}</p>
            <h1 className="font-display text-gold mt-2 leading-none font-extrabold whitespace-nowrap" style={{ fontSize: `${fitLines([intro.title], 42, 7)}rem` }}>
              {intro.title}
            </h1>
          </div>
        </Marquee>
        <Seal mult={intro.mult} at={CURTAIN + 1} size={8.4} className="absolute top-[-1rem] right-[-5.4rem]" />
      </Hung>
      <div className="flex min-h-[3.6rem] items-end">
        <Bubble tail="down" className="max-w-[66rem] text-center text-[1.7rem]" />
      </div>
      <div className="flex w-full items-end justify-center gap-1">
        {stand(cast.slice(0, half), 0)}
        <PollyNow className="tv-hop-on mx-3" style={{ fontSize: "8.8rem", ...after(CURTAIN + 0.5) }} />
        {stand(cast.slice(half), half)}
      </div>
    </div>
  );
}

export function IntroCard() {
  const { view } = useTv();
  const intro = view.intro;
  if (!intro || intro.kind === "board") return null;
  const kind = intro.kind;
  if (intro.first) return <HowtoCard intro={intro} kind={kind} />;
  if (intro.final) return <LastAct intro={intro} kind={kind} />;
  const { twist } = intro;
  return (
    // The seal hangs over the edge of the sign, so without a second board the sign keeps clear of the side.
    <div className={cx("flex flex-1 items-stretch justify-between", !twist && "pr-[2.1rem]")}>
      <div className="flex w-[23rem] shrink-0 flex-col items-center justify-end">
        <Bubble tail="down" className="mb-6 text-center text-[1.8rem]" />
        <PollyNow style={{ fontSize: "13rem" }} />
      </div>
      <div className={cx("flex w-[50rem] shrink-0 flex-col", twist ? "justify-start" : "justify-center pb-4")}>
        <Hung>
          <GameSign intro={intro} kind={kind} small={!!twist} />
          <Seal
            mult={intro.mult}
            at={CURTAIN + 0.7}
            size={twist ? 6.4 : 8.6}
            className={cx("absolute", twist ? "top-[1.4rem] right-[1.2rem]" : "top-[-2rem] right-[-1.4rem]")}
          />
          {twist && <TwistBoard id={twist} mult={intro.mult} underdogs={intro.underdogs} />}
          {!twist && <AutoBar className="tv-poster-bar" />}
        </Hung>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Standings between acts                                              */
/* ------------------------------------------------------------------ */

/** Everyone standing on their score, with the news about the next act beside them. */
export function Board() {
  const { view } = useTv();
  const intro = view.intro;
  if (!intro) return null;
  const ranked = view.players.filter((p) => p.role === "player").sort((a, b) => a.rank - b.rank);
  const n = ranked.length;
  const best = Math.max(1, ...ranked.map((p) => p.score));
  const lastRank = Math.max(1, ...ranked.map((p) => p.rank));
  const last = lastRank > 1 ? ranked.filter((p) => p.rank === lastRank) : [];
  const ending = `The last game is worth ${multWord(view.progress.finale)}.`;
  const hope =
    last.length === 1 ? `Still anyone's game, ${last[0].name}. ${ending}` : last.length > 1 ? `Still anyone's game. ${ending}` : `All level. Suspicious. ${ending}`;
  // A big family needs the room for its names more than the title does.
  const many = n > 8;
  const aside = many ? 21.5 : 24;
  const each = Math.min(13, (75 - aside) / n);
  const size = Math.min(9.4, each * (many ? 0.86 : 0.92));
  // A character is wider than its column. The two at the ends keep their arms on the screen.
  const elbows = Math.max(0, size * 1.24 - each) / 2 + 0.15;
  const names = n > 5 ? 2.6 : 2.1;
  // Whatever the figures, their names and the crown leave over.
  const tallest = 30.3 - size * 1.22 - names - size * 0.2;
  const floor = 3.4;

  return (
    <div className="flex flex-1 items-stretch gap-5">
      <div className="flex shrink-0 flex-col justify-center gap-3 pb-4" style={{ width: `${aside}rem` }}>
        <p className="tv-eyebrow text-[1.7rem]">The story so far</p>
        <h1 className="font-display animate-drop leading-[0.9] font-extrabold whitespace-nowrap" style={{ fontSize: `${fitLines([intro.title], aside - 1, 6.4)}rem`, ...after(CURTAIN) }}>
          {intro.title}
        </h1>
        <p className="tv-plate animate-stamp self-start" style={{ ...after(CURTAIN + 1.3), ...vars({ "--stamp-tilt": "-3deg" }) }}>
          Points now <span className="text-[3.6rem]">x{intro.mult}</span>
        </p>
        <p className="animate-fade mt-1 text-[1.9rem] leading-snug font-bold text-pretty" style={after(CURTAIN + 1.9)}>
          {hope}
        </p>
        <AutoBar className="mt-2 w-[20rem]" />
      </div>
      <ol className={cx("flex min-w-0 flex-1 items-end justify-center", many ? "gap-[0.15rem]" : "gap-[0.35rem]")} style={{ paddingInline: `${elbows}rem` }} aria-label="Standings">
        {ranked.map((p, i) => {
          const lead = p.rank === 1 && p.score > 0;
          const trailing = lastRank > 1 && p.rank === lastRank;
          // Third place arrives before second. The leader is last, as always.
          const at = CURTAIN + 0.1 + (n - 1 - i) * Math.min(0.14, 0.9 / n);
          return (
            <li key={p.id} className="flex min-w-0 flex-1 flex-col items-center" style={{ maxWidth: `${each}rem` }}>
              <span className="animate-drop flex w-full flex-col items-center" style={after(at + 0.45)}>
                {lead && <span className="sr-only">In the lead: </span>}
                <Character
                  index={p.avatar}
                  crowned={lead}
                  mood={!p.connected ? "asleep" : lead ? "win" : trailing ? "sad" : i === 1 ? "sly" : "idle"}
                  style={{ fontSize: `${size}rem` }}
                />
                <span className="flex w-full items-center justify-center text-center font-bold" style={{ height: `${names}rem` }}>
                  <FitName name={p.name} width={each - (many ? 0.2 : 0.7) - (p.doomed ? 1.6 : 0)} most={1.8} />
                  {p.doomed && <DoomMark />}
                </span>
              </span>
              <span
                className="tv-riser tv-block flex w-full flex-col items-center pt-[0.7rem]"
                data-top={lead}
                style={{ height: `${floor + (Math.max(0, p.score) / best) * (tallest - floor)}rem`, ...after(at) }}
              >
                <span className={cx("font-display tabular leading-none font-extrabold", lead ? "text-gold-ink" : "text-paper")} style={{ fontSize: `${fitLines([fmt(p.score)], each - 1, 2.6)}rem` }}>
                  {fmt(p.score)}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
