"use client";

/** Before the first question: the prophecy vote, its result, and the one-minute rules. */

import type { ClientView, PlayerId, RoundKind } from "@/game/types";
import { ALL_STYLES } from "@/game/pacing";
import { amountTotal, closes } from "@/game/settings";
import { Character } from "@/components/cast/Character";
import { GameBadge, GAMES } from "@/components/games";
import { cx } from "@/components/ui";
import { after, aliasOf, FitName, PhoneCue, Stamp, TimedHead, useLater, useTv, vars } from "./bits";
import { BEAT_TIMING } from "../timing";
import { PollyNow } from "./host-voice";
import { Marquee } from "./Intro";
import { HushMark, PhoneMark, RisingMark, ScrollMark, SkullMark } from "./marks";

/* ------------------------------------------------------------------ */
/* The Prophecy                                                        */
/* ------------------------------------------------------------------ */

export function ProphecyVote() {
  const { view } = useTv();
  const voted = new Set(view.prophecy?.voted ?? []);
  const players = view.players.filter((p) => p.role === "player");
  const place = Math.min(13, 75 / Math.max(1, players.length));
  return (
    <div className="flex flex-1 flex-col gap-4">
      <TimedHead>
        <h1 className="font-display text-gold flex items-center gap-5 text-[5.5rem] leading-none font-extrabold">
          <ScrollMark style={{ fontSize: "0.95em" }} />
          The Prophecy
        </h1>
        <p className="font-display mt-3 text-[2.9rem] font-extrabold text-balance">Before we begin: who is doomed to finish last?</p>
      </TimedHead>
      <ul className="my-auto flex items-end justify-center" aria-label="Who has voted">
        {players.map((p, i) => (
          <li key={p.id} className="animate-pop stagger flex flex-col items-center text-center" style={{ width: `${place}rem`, ...vars({ "--i": i }) }}>
            <Character index={p.avatar} mood={!p.connected ? "asleep" : voted.has(p.id) ? "sly" : "think"} style={{ fontSize: `${Math.min(9.2, place / 1.14)}rem` }} />
            <span className="mt-1 flex h-[2.6rem] w-full items-center justify-center">
              <FitName name={p.name} width={place - 0.8} most={2.1} className="font-bold" />
            </span>
            <span className={cx("leading-none font-extrabold", voted.has(p.id) ? "text-mint" : "text-mute")} style={{ fontSize: place < 8 ? "1.3rem" : "1.5rem" }}>
              {voted.has(p.id) ? "✓ voted" : "thinking"}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-5">
        <PhoneCue>Vote on your phone.</PhoneCue>
        <p className="text-mute text-[1.5rem] font-bold">Only a prediction. Everyone plays the same fair game.</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Who is doomed                                                       */
/* ------------------------------------------------------------------ */

export function DoomedBeat({ ids }: { ids: PlayerId[] }) {
  const { who } = useTv();
  const T = BEAT_TIMING;
  const landed = useLater(T.doomStamp);

  if (ids.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
        <PollyNow className="animate-drop" style={{ fontSize: "9rem" }} />
        <h1 className="font-display animate-rise max-w-[60rem] text-[4.5rem] font-extrabold text-balance">
          The room could not agree on a victim.
        </h1>
        <p className="font-display text-gold animate-rise text-[3.5rem] font-extrabold" style={after(0.6)}>
          Nobody is doomed. Yet.
        </p>
      </div>
    );
  }

  const two = ids.length > 1;
  return (
    <div className="flex flex-1 flex-col items-center justify-between text-center">
      <p className="animate-drop text-[2.6rem] leading-none font-bold">The room has spoken.</p>
      <div className="flex items-end justify-center gap-10">
        {ids.map((id, i) => (
          <span key={id} className="animate-pop stagger flex flex-col items-center" style={vars({ "--i": i * 2 + 3 })}>
            <Character index={who(id).avatar} mood={landed ? "sad" : "shock"} style={{ fontSize: two ? "9.6rem" : "10.8rem" }} />
            <span className="mt-1 text-[1.8rem] leading-none font-bold">{two ? who(id).name : <span className="text-mute text-[1.5rem]">also known as {aliasOf(who(id))}</span>}</span>
          </span>
        ))}
      </div>
      <h1 className="font-display flex flex-wrap items-center justify-center gap-x-[0.35em] gap-y-2 leading-none font-extrabold" style={{ fontSize: two ? "3rem" : "4.6rem" }}>
        <span className="animate-rise" style={after(0.4)}>
          {ids.map((id, i) => (
            <span key={id}>
              {i > 0 && " and "}
              {who(id).name}
            </span>
          ))}{" "}
          {two ? "are" : "is"}
        </span>
        <Stamp tone="coral" at={T.doomStamp} size={two ? 3.4 : 4.3}>
          Doomed
        </Stamp>
      </h1>
      <p className="font-display text-gold animate-rise mt-2 text-[2.4rem] leading-none font-extrabold" style={after(T.doomStamp + 0.7)}>
        Prove them wrong.
      </p>
      <p className="text-mute animate-fade flex items-center gap-[0.45em] text-[1.5rem] font-bold" style={after(T.doomStamp + 1.1)}>
        <SkullMark label="The skull" /> is only for show. It never changes anyone&apos;s score.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* How to play                                                         */
/* ------------------------------------------------------------------ */

/** What the points do over the night, by the number of acts. */
const POINTS_LINE = [
  "",
  "Every round pays the same. The last one pays double.",
  "Points double in act two. The last game pays triple.",
  "Points double, then triple. The last game: quadruple.",
  "Double, triple, quadruple. The last game: quintuple.",
];

/** The games that will come up, as far as anyone can know. The Lie Detector is always the last. */
function tonightsGames(view: ClientView): readonly RoundKind[] {
  const { mode, styles, amounts } = view.settings;
  const picked = mode === "pick" && amountTotal(amounts) > 0;
  return view.lineup ?? [...ALL_STYLES.filter((k) => (picked ? amounts[k] : styles.includes(k))), ...(closes(view.settings) ? (["detector"] as const) : [])];
}

/** Rows that look like a poster wall instead of a list: 11 games are four, four and three. */
function columnsFor(n: number): number {
  return n <= 3 ? n : n === 4 ? 2 : n <= 6 ? 3 : n <= 8 ? 4 : n === 9 ? 3 : 4;
}

/**
 * Tonight's games on the wall, and the one that closes the show in lights
 * underneath. `told` lets them arrive one by one; `lines` adds what each is about.
 */
function LineUp({ games, told, lines, tall }: { games: readonly RoundKind[]; told?: boolean; lines?: boolean; /** Rem for the wall itself. */ tall: number }) {
  const { view } = useTv();
  const { mode, amounts } = view.settings;
  const picked = mode === "pick" && amountTotal(amounts) > 0 ? amounts : null;
  const closer = games.at(-1) === "detector";
  const wall = closer ? games.slice(0, -1) : games;
  const cols = columnsFor(wall.length);
  const rows = Math.max(1, Math.ceil(wall.length / cols));
  const gap = 0.7;
  const height = Math.min(rows > 1 ? 8.5 : 11, (tall - (closer ? 8 : 0) - gap * (rows - 1)) / rows);
  const width = Math.min(26, (lines ? 67.4 : 76) / cols - gap);
  const field = lines ? 4.2 : Math.min(height * (cols > 3 ? 0.9 : 1.05), 9);
  const step = Math.min(0.14, 1.3 / wall.length);
  // Names of about the same size: a wall of posters, not a list of who is most important.
  const most = lines ? 1.35 : Math.min(cols > 3 ? 2.1 : 2.7, 1.1 + height * 0.18);
  return (
    <div className="flex flex-col items-center gap-[1.1rem]">
      <ol className="flex w-full flex-wrap justify-center" style={{ gap: `${gap}rem` }}>
        {wall.map((kind, i) => {
          const g = GAMES[kind];
          const times = picked?.[kind] ?? 1;
          return (
            <li key={kind} className={cx("tv-bill", told && "animate-pop")} style={{ width: `${width}rem`, height: `${height}rem`, ...vars({ "--tone": g.tone }), ...(told ? after(0.35 + i * step) : {}) }}>
              <span className="tv-bill-field" style={{ width: `${field}rem` }}>
                <GameBadge kind={kind} style={{ fontSize: `${field * (lines ? 0.8 : 0.74)}rem` }} />
              </span>
              <span className={cx("min-w-0 flex-1", lines ? "px-[0.55rem]" : "px-[0.8rem]")}>
                <h3 className="font-display flex items-center gap-2 font-extrabold">
                  <FitName name={g.name} width={width - field - 2.1 - (times > 1 ? 2.6 : 0)} most={most} split={Math.min(most, height * 0.4)} lines={lines ? 1 : 2} />
                  {times > 1 && <span className="text-[1.6rem] text-[#6b3fc0]">x{times}</span>}
                </h3>
                {lines && <p className="mt-[0.15rem] text-[1.1rem] leading-[1.12] font-bold text-pretty">{g.line}</p>}
              </span>
            </li>
          );
        })}
      </ol>
      {closer && (
        <div className={told ? "tv-lights-up" : undefined} style={told ? after(0.6 + wall.length * step) : undefined}>
          <Marquee bulbs={52} className="tv-marquee-low">
            <span className="text-[1.6rem] leading-none font-extrabold whitespace-nowrap">And to finish</span>
            <GameBadge kind="detector" style={{ fontSize: "4rem" }} />
            <h3 className="font-display text-gold text-[3.4rem] leading-none font-extrabold whitespace-nowrap">{GAMES.detector.name}</h3>
          </Marquee>
        </div>
      )}
    </div>
  );
}

/** The things everybody has to know, whatever is on. */
function HouseRules({ howto, at }: { howto: boolean; at?: number }) {
  const { view } = useTv();
  const rise = (i: number) => (at === undefined ? {} : { className: "animate-rise", style: after(at + i * 0.15) });
  const rules = [
    { icon: <RisingMark />, text: POINTS_LINE[view.progress.acts], width: 21 },
    { icon: <HushMark />, text: "Your phone is secret. Keep it to yourself.", width: 15.5 },
    ...(howto ? [{ icon: <PhoneMark />, text: "New games get explained. Rather not? Tell your phone.", width: 21.5 }] : []),
  ];
  return (
    <ul className="flex w-full justify-between gap-4">
      {rules.map((r, i) => (
        <li key={i} {...rise(i)}>
          <span className="flex items-center gap-3 text-[1.5rem] leading-[1.15] font-bold">
            <span className="flex shrink-0 text-[2.6rem]">{r.icon}</span>
            <span style={{ width: `${r.width}rem` }}>{r.text}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** For the menu: tonight's games with a line about each, and the house rules. */
export function HowToTiles() {
  const { view } = useTv();
  return (
    <div className="flex flex-col gap-5">
      <LineUp games={tonightsGames(view)} lines tall={27.4} />
      <HouseRules howto={false} />
    </div>
  );
}

export function HowToBeat() {
  const { view } = useTv();
  const games = tonightsGames(view);
  return (
    <div className="flex flex-1 flex-col justify-between">
      <div className="flex items-baseline justify-between gap-6">
        <h1 className="font-display animate-drop shrink-0 text-[3.6rem] leading-none font-extrabold whitespace-nowrap">Tonight&apos;s line-up</h1>
        <p className="animate-fade text-[1.8rem] leading-none font-bold" style={after(0.3)}>
          One question behind {games.length > 1 ? "them all" : "it"}: <strong className="text-gold">who do you believe?</strong>
        </p>
      </div>
      <LineUp games={games} told tall={21.6} />
      <HouseRules howto={view.settings.howto !== false} at={2.4} />
    </div>
  );
}
