"use client";

/** Before the first question: the prophecy vote, its result, and the one-minute rules. */

import type { ClientView, PlayerId, RoundKind } from "@/game/types";
import { ALL_STYLES } from "@/game/pacing";
import { amountTotal } from "@/game/settings";
import { GameBadge, GAMES } from "@/components/games";
import { cx } from "@/components/ui";
import { Actor, after, aliasOf, PhoneCue, Stamp, TimedHead, useLater, useTv, vars } from "./bits";
import { BEAT_TIMING } from "./hooks";
import { AutoBar } from "./Intro";
import { castSize } from "./Memo";

/* ------------------------------------------------------------------ */
/* The Prophecy                                                        */
/* ------------------------------------------------------------------ */

export function ProphecyVote() {
  const { view } = useTv();
  const voted = new Set(view.prophecy?.voted ?? []);
  const players = view.players.filter((p) => p.role === "player");
  const size = castSize(players.length);
  return (
    <div className="flex flex-1 flex-col gap-4">
      <TimedHead>
        <h1 className="font-display text-gold text-[5.5rem] font-extrabold">
          <span aria-hidden>📜 </span>The Prophecy
        </h1>
        <p className="font-display mt-3 text-[2.9rem] font-extrabold text-balance">Before we begin: who is doomed to finish last?</p>
      </TimedHead>
      <ul className="my-auto flex items-end justify-center" aria-label="Who has voted">
        {players.map((p, i) => (
          <li key={p.id} className="animate-pop stagger min-w-0" style={vars({ "--i": i })}>
            <Actor
              id={p.id}
              size={size}
              mood={voted.has(p.id) ? "sly" : "think"}
              note={
                <span className={cx("text-[1.25rem] leading-none font-bold", voted.has(p.id) ? "text-mint" : "text-mute")}>
                  {voted.has(p.id) ? "voted" : "thinking…"}
                </span>
              }
            />
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-5">
        <PhoneCue>Vote on your phone.</PhoneCue>
        <p className="text-mute text-[1.35rem] font-bold">Only a prediction. Everyone plays the same fair game.</p>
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
        <p className="animate-drop text-[6rem] leading-none" aria-hidden>
          🤷
        </p>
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
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <p className="animate-drop text-mute text-[2.75rem] font-bold">The room has spoken.</p>
      <div className="flex items-end justify-center gap-10">
        {ids.map((id, i) => (
          <span key={id} className="animate-pop stagger flex flex-col items-center" style={vars({ "--i": i * 2 + 3 })}>
            <Actor
              id={id}
              size={two ? 9 : 12}
              mood={landed ? "sad" : "shock"}
              note={<span className="text-mute text-[1.35rem] font-bold">also known as {aliasOf(who(id))}</span>}
            />
          </span>
        ))}
      </div>
      <h1 className="font-display flex flex-wrap items-center justify-center gap-x-[0.35em] gap-y-2 font-extrabold" style={{ fontSize: two ? "3.4rem" : "4.6rem" }}>
        <span className="animate-rise" style={after(0.4)}>
          {ids.map((id, i) => (
            <span key={id}>
              {i > 0 && " and "}
              {who(id).name}
            </span>
          ))}{" "}
          {two ? "are" : "is"}
        </span>
        <Stamp tone="coral" at={T.doomStamp} size={two ? 3.8 : 5}>
          Doomed
        </Stamp>
      </h1>
      <p className="font-display text-gold animate-rise text-[2.4rem] font-extrabold" style={after(T.doomStamp + 0.7)}>
        Prove them wrong.
      </p>
      <p className="text-mute animate-fade text-[1.35rem]" style={after(T.doomStamp + 1.1)}>
        The 💀 badge is only for show. It never changes anyone&apos;s score.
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
  "Every round pays the same, until the last one. That one is worth double.",
  "Points double in act two, and the last game is worth triple.",
  "Points double, then triple, and the last game is worth quadruple.",
  "Points double, then triple, then quadruple. The last game is worth quintuple.",
];

/** The games that will come up, as far as anyone can know. */
function tonightsGames(view: ClientView): readonly RoundKind[] {
  const { mode, styles, amounts } = view.settings;
  const picked = mode === "pick" && amountTotal(amounts) > 0;
  return view.lineup ?? ALL_STYLES.filter((k) => (picked ? amounts[k] : styles.includes(k)));
}

/** Tonight's games as tiles, plus the two things everyone must know. Used by the opening and the menu. */
export function HowToTiles() {
  const { view } = useTv();
  const { mode, amounts } = view.settings;
  const picked = mode === "pick" && amountTotal(amounts) > 0 ? amounts : null;
  const games = tonightsGames(view);
  // Two or three short rows read better than one long one.
  const cols = games.length <= 4 ? games.length : games.length <= 8 ? Math.ceil(games.length / 2) : 4;
  const small = games.length > 4;
  const tight = games.length > 8;
  return (
    <div className={cx("flex flex-col", tight ? "gap-3" : "gap-4")}>
      <ol className={cx("grid", tight ? "gap-2" : "gap-3")} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {games.map((kind, i) => {
          const g = GAMES[kind];
          return (
            <li
              key={kind}
              className={cx("card animate-rise stagger flex items-center", tight ? "px-3 py-2" : "px-4 py-3", small ? "gap-3" : "flex-col gap-2 py-5 text-center")}
              style={{ borderColor: g.tone, ...vars({ "--i": i }) }}
            >
              <GameBadge kind={kind} className="shrink-0" style={{ fontSize: tight ? "3.1rem" : small ? "4.6rem" : "6rem" }} />
              <span className="min-w-0">
                <h3 className="font-display font-extrabold" style={{ fontSize: tight ? "1.4rem" : small ? "1.75rem" : "2.2rem", lineHeight: 1.05 }}>
                  {g.name}
                  {(picked?.[kind] ?? 1) > 1 && <span className="text-gold"> x{picked![kind]}</span>}
                </h3>
                <p className={cx("leading-snug text-balance", !tight && "mt-1")} style={{ fontSize: tight ? "1.1rem" : small ? "1.25rem" : "1.5rem" }}>
                  {g.line}
                </p>
              </span>
            </li>
          );
        })}
      </ol>
      <div className="grid grid-cols-2 gap-4">
        <p className="animate-rise flex items-center gap-4 rounded-[1.2rem] bg-white/10 px-5 py-2 text-[1.4rem] leading-tight font-bold" style={after(0.9)}>
          <span className="text-[1.9rem]" aria-hidden>
            📈
          </span>
          {POINTS_LINE[view.progress.acts]}
        </p>
        <p className="animate-rise flex items-center gap-4 rounded-[1.2rem] bg-white/10 px-5 py-2 text-[1.4rem] leading-tight font-bold" style={after(1.0)}>
          <span className="text-[1.9rem]" aria-hidden>
            🤫
          </span>
          Your phone is secret. Keep it to yourself.
        </p>
      </div>
    </div>
  );
}

export function HowToBeat() {
  const { view } = useTv();
  const optional = view.settings.howto !== false;
  const games = tonightsGames(view);
  return (
    <div className="flex flex-1 flex-col justify-center gap-4">
      <div className="flex items-end justify-between gap-6">
        <h1 className="font-display animate-drop shrink-0 text-[3.6rem] font-extrabold whitespace-nowrap">Tonight&apos;s line-up</h1>
        <p className="text-mute animate-fade pb-1 text-right text-[1.6rem] leading-snug text-balance">
          {games.length > 1 ? "Different games, one leaderboard." : "One game, one leaderboard."} One question behind them all: <strong className="text-paper">who do you believe?</strong>
        </p>
      </div>
      <HowToTiles />
      <div className="flex items-center gap-8">
        <AutoBar className="w-[24rem] shrink-0" />
        {optional && (
          <p className="text-mute animate-fade text-[1.35rem] leading-snug font-bold" style={after(1.4)}>
            A game that&apos;s new to someone gets a quick how-to. Don&apos;t want them? <strong className="text-paper">Switch them off on your phone now.</strong>
          </p>
        )}
      </div>
    </div>
  );
}
