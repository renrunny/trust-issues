"use client";

/** The Dilemma: one secret choice each, every card flips at once, then the fallout. */

import type { ReactNode } from "react";
import { POINTS } from "@/game/constants";
import type { Beat, DilemmaKind, DilemmaView, PlayerId, RoundView } from "@/game/types";
import { Character, type Mood } from "@/components/cast/Character";
import { Avatar, cx, signed } from "@/components/ui";
import { after, DoomMark, PhoneCue, sizeFor, TimedHead, useTv, vars } from "./bits";
import { Scores } from "./Scores";

type DilemmaRoundView = RoundView & DilemmaView;
type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;

const TITLES: Record<DilemmaKind, { name: string; emoji: string; pitch: string }> = {
  pot: { name: "The Pot", emoji: "🍯", pitch: "Share it, or snatch it." },
  unique: { name: "Lone Wolf", emoji: "🐺", pitch: "Pick a number nobody else picks." },
  rob: { name: "Pickpocket", emoji: "🧤", pitch: "Rob one player, or stay home." },
};

/** A point value in the payoff table, already multiplied for this round. */
function Pay({ pts, who }: { pts: number; who?: string }) {
  return (
    <span className="pill text-[1.6rem]">
      {who && <span>{who}</span>}
      <span className={cx("font-display tabular text-[1.25em] font-extrabold", pts < 0 ? "text-coral" : "text-mint")}>{signed(pts)}</span>
    </span>
  );
}

function payoffs(round: DilemmaRoundView): Array<{ when: ReactNode; then: ReactNode }> {
  const m = round.mult;
  const n = round.param;
  if (round.sub === "pot") {
    const P = POINTS.pot;
    return [
      { when: "Everyone shares", then: <Pay pts={P.everyoneShares * m} who="each" /> },
      {
        when: n === 1 ? "One player snatches" : `Up to ${n} players snatch`,
        then: (
          <>
            <Pay pts={P.snatch * m} who="snatchers" />
            <Pay pts={P.sucker * m} who="sharers" />
          </>
        ),
      },
      {
        when: (
          <>
            More than {n} snatch: <span className="text-coral">the pot collapses</span>
          </>
        ),
        then: (
          <>
            <Pay pts={P.collapse * m} who="snatchers" />
            <Pay pts={P.loyal * m} who="sharers" />
          </>
        ),
      },
    ];
  }
  if (round.sub === "unique") {
    const P = POINTS.unique;
    return [
      {
        when: "Nobody else picked your number",
        then: (
          <span className="pill text-[1.6rem]">
            <span className="font-display text-mint tabular text-[1.25em] font-extrabold">{signed(P.per * m)}</span>
            <span>times your number</span>
          </span>
        ),
      },
      { when: "You hold the highest lone number", then: <Pay pts={P.top * m} who="bonus" /> },
      {
        when: "Someone else picked it too",
        then: (
          <span className="pill text-[1.6rem]">
            <span className="text-coral font-extrabold">nothing</span>
          </span>
        ),
      },
    ];
  }
  const P = POINTS.rob;
  return [
    { when: "Stay home", then: <Pay pts={P.home * m} who="safe" /> },
    {
      when: "Rob someone, and you are the only one",
      then: (
        <>
          <Pay pts={P.steal * m} who="you" />
          <Pay pts={-P.steal * m} who="them" />
        </>
      ),
    },
    {
      when: (
        <>
          Two or more rob the same player: <span className="text-coral">alarm</span>
        </>
      ),
      then: (
        <>
          <Pay pts={P.caught * m} who="each robber" />
          <Pay pts={P.alarm * m} who="the victim" />
        </>
      ),
    },
  ];
}

function Choose({ round }: { round: DilemmaRoundView }) {
  const t = TITLES[round.sub];
  return (
    <div className="flex flex-1 flex-col gap-3">
      <TimedHead clock={7}>
        <p className="tv-eyebrow">
          <span aria-hidden>🗡️ </span>The Dilemma
        </p>
        <h1 className="font-display flex items-center gap-4 text-[4.6rem] font-extrabold">
          <span aria-hidden>{t.emoji}</span>
          {t.name}
        </h1>
        <p className="mt-1 text-[2rem] font-bold">
          {round.sub === "unique" ? `Pick a number from 1 to ${round.param}. Only lone numbers score.` : t.pitch}
        </p>
      </TimedHead>

      <table className="w-full border-separate border-spacing-y-[0.5rem]">
        <caption className="sr-only">What each outcome pays{round.mult > 1 ? `, already multiplied by ${round.mult}` : ""}</caption>
        <tbody>
          {payoffs(round).map((row, i) => (
            <tr key={i} className="animate-rise stagger" style={vars({ "--i": i * 2 })}>
              <th scope="row" className="rounded-l-[1rem] border-y-[0.12rem] border-l-[0.12rem] border-white/15 bg-white/[0.07] px-5 py-2 text-left text-[1.9rem] leading-tight font-extrabold">
                {row.when}
              </th>
              <td className="rounded-r-[1rem] border-y-[0.12rem] border-r-[0.12rem] border-white/15 bg-white/[0.07] px-5 py-2">
                <span className="flex flex-wrap items-center justify-end gap-3">{row.then}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-auto flex items-center gap-4 pb-1">
        <PhoneCue size={2}>Choose in secret on your phone.</PhoneCue>
        {round.mult > 1 && <p className="text-mute text-[1.35rem] font-bold">Values already include x{round.mult}.</p>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Reveal                                                              */
/* ------------------------------------------------------------------ */

function choiceFace(sub: DilemmaKind, choice: string | null, nameOf: (id: PlayerId) => string): { big: string; small?: string; tone: string; icon: string } {
  if (choice === null) return { big: "froze", tone: "text-mute", icon: "🥶" };
  if (sub === "pot") {
    return choice === "snatch" ? { big: "SNATCH", tone: "text-coral", icon: "🫳" } : { big: "SHARE", tone: "text-mint", icon: "🤝" };
  }
  if (sub === "unique") return { big: choice, tone: "text-gold", icon: "" };
  if (choice === "home") return { big: "stays home", tone: "text-mint", icon: "🏠" };
  return { big: nameOf(choice), small: "robs", tone: "text-coral", icon: "🧤" };
}

/** What the choice does to a face, before anybody knows how it turned out. */
function moodOf(sub: DilemmaKind, choice: string | null): Mood {
  if (choice === null) return "asleep";
  if (sub === "unique") return "think";
  return choice === "share" || choice === "home" ? "happy" : "sly";
}

function Cards({
  round,
  choices,
  outcome,
}: {
  round: DilemmaRoundView;
  choices: Record<PlayerId, string | null>;
  outcome?: BeatOf<"dilemmaOutcome">;
}) {
  const { who } = useTv();
  const ids = Object.keys(choices);
  const n = ids.length;
  const cols = n <= 5 ? Math.max(1, n) : Math.ceil(n / 2);
  const small = !!outcome || n > 5;
  // A full sofa's results share the screen with the headline: three short rows per card.
  const tight = !!outcome && n > 5;
  return (
    <ul className={cx("grid", tight ? "gap-2" : "gap-3")} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {ids.map((id) => {
        const p = who(id);
        const choice = choices[id];
        const face = choiceFace(round.sub, choice, (pid) => who(pid).name);
        // Long words get the line to themselves: the icon moves up a row.
        const iconRow = !tight && !!face.icon && choice !== null && (round.sub === "rob" || (round.sub === "pot" && !small));
        // In Pickpocket one player can rob cleanly and be robbed in the same breath.
        const mixed = !!outcome && outcome.winners.includes(id) && outcome.losers.includes(id);
        const won = !mixed && outcome?.winners.includes(id);
        const lost = !mixed && outcome?.losers.includes(id);
        const mood: Mood = won ? "win" : lost ? "sad" : mixed ? "shock" : moodOf(round.sub, choice);
        // With room to spare, everyone stands behind their own card.
        const onStage = !outcome && n <= 5;
        return (
          <li key={id} className="flex min-w-0 flex-col items-center">
            {onStage && <Character index={p.avatar} mood={mood} style={{ fontSize: "7rem" }} />}
          <div
            // Every card flips at the same moment: that is the whole point of the round.
            className={cx(
              "card flex w-full min-w-0 flex-1 flex-col items-center justify-center text-center",
              onStage && "relative -mt-[0.9rem]",
              tight ? "gap-0.5 px-2 py-1.5" : small ? "gap-1 px-3 py-2" : "gap-1 px-3 py-4",
              !outcome && "animate-flip",
              won && "animate-glow",
              lost && "animate-shake",
            )}
            style={{
              ...(won ? { borderColor: "var(--color-gold)" } : lost ? { borderColor: "var(--color-coral)" } : mixed ? { borderColor: "var(--color-paper)" } : {}),
              ...(outcome ? after(0.5) : {}),
            }}
          >
            <span className={cx("flex max-w-full min-w-0 items-center", small ? "gap-2" : "flex-col gap-1")}>
              {!onStage && <Avatar index={p.avatar} mood={mood} style={{ fontSize: small ? "1.35rem" : "1.9rem" }} />}
              <span className="flex max-w-full min-w-0 items-center">
                <span className="truncate font-bold" style={{ fontSize: small ? "1.3rem" : "1.55rem" }}>
                  {p.name}
                </span>
                {p.doomed && <DoomMark />}
              </span>
            </span>
            {iconRow && (
              <span className="text-mute flex items-center gap-2 leading-none font-bold" style={{ fontSize: round.sub === "pot" ? "2.4rem" : "1.3rem" }}>
                <span aria-hidden>{face.icon}</span>
                {face.small}
              </span>
            )}
            <span
              className={cx("font-display max-w-full leading-none font-extrabold", face.tone, round.sub === "rob" && "truncate")}
              style={{
                fontSize:
                  round.sub === "unique" && choice !== null
                    ? tight
                      ? "2.5rem"
                      : small
                        ? "3.2rem"
                        : "5rem"
                    : sizeFor(face.big.length, tight ? [[6, 1.9], [10, 1.6]] : small ? [[6, 2.1], [10, 1.8]] : [[6, 2.8], [9, 2.2], [11, 1.9]], tight ? 1.35 : 1.5),
                // Room for descenders, which "truncate" would otherwise clip.
                paddingBlock: "0.08em",
              }}
            >
              {face.icon && !iconRow && <span aria-hidden>{face.icon} </span>}
              {face.small && !iconRow && <span className="sr-only">{face.small} </span>}
              {face.big}
            </span>
            {outcome &&
              (won || lost || mixed) &&
              (tight ? (
                <span className={cx("text-[1.25rem] leading-tight font-extrabold", won ? "text-gold" : lost ? "text-coral" : "text-paper")}>
                  {won ? "▲ ahead" : lost ? "▼ pays" : "▲▼ both"}
                </span>
              ) : (
                <span className={cx("pill text-[1.25rem] leading-tight", won ? "tv-gold" : lost ? "tv-coral" : "tv-paper")}>
                  {won ? "▲ comes out ahead" : lost ? "▼ pays for it" : "▲▼ a bit of both"}
                </span>
              ))}
          </div>
          </li>
        );
      })}
    </ul>
  );
}

function Title({ round }: { round: DilemmaRoundView }) {
  const t = TITLES[round.sub];
  return (
    <p className="font-display flex items-center gap-3 text-[2.2rem] font-extrabold">
      <span aria-hidden>{t.emoji}</span>
      {t.name}
      <span className="text-mute text-[1.5rem] font-bold">{t.pitch}</span>
    </p>
  );
}

function ChoicesBeat({ round, beat }: { round: DilemmaRoundView; beat: BeatOf<"dilemmaChoices"> }) {
  return (
    <div className="flex flex-1 flex-col gap-4">
      <Title round={round} />
      <div className="flex flex-1 flex-col justify-center gap-5">
        <h1 className="font-display animate-drop text-center text-[3.6rem] font-extrabold">Cards on the table.</h1>
        <Cards round={round} choices={beat.choices} />
      </div>
    </div>
  );
}

function OutcomeBeat({ round, beat }: { round: DilemmaRoundView; beat: BeatOf<"dilemmaOutcome"> }) {
  const choices = round.beats.find((b): b is BeatOf<"dilemmaChoices"> => b.t === "dilemmaChoices")?.choices ?? {};
  // Mint when nobody got hurt, coral when nobody came out ahead, gold when it cut both ways.
  const tone = beat.losers.length === 0 ? "text-mint" : beat.winners.length === 0 ? "text-coral" : "text-gold";
  const crowd = Object.keys(choices).length > 5;
  // A busy night (one line per break-in) goes two abreast so the cards still fit below.
  const many = beat.lines.length > 3;
  // How many characters fit in half the width at that size. Longer lines take a full row, and go first.
  const half = crowd ? 56 : 46;
  const lines = many ? [...beat.lines].sort((a, b) => Number(b.length > half) - Number(a.length > half)) : beat.lines;
  const len = beat.headline.length;
  return (
    <div className={cx("flex flex-1 flex-col", crowd ? "gap-2" : "gap-4")}>
      <Title round={round} />
      <div className={cx("flex flex-1 flex-col justify-center text-center", crowd ? "gap-2" : "gap-4")}>
        <h1
          className={cx("font-display animate-pop leading-[1.1] font-extrabold text-balance", tone)}
          style={{ fontSize: crowd ? sizeFor(len, many ? [[44, 3.1]] : [[30, 3.6], [44, 3.1]], 2.6) : sizeFor(len, many ? [[42, 4], [60, 3.2]] : [[26, 5], [42, 4], [60, 3.2]], 2.7) }}
        >
          {beat.headline}
        </h1>
        <ul
          className={cx("mx-auto flex items-center gap-x-6", many ? "w-full flex-wrap justify-center" : "flex-col", crowd ? "gap-y-0.5" : "gap-y-1")}
          style={{ fontSize: crowd ? (many ? "1.25rem" : "1.6rem") : many ? "1.5rem" : "2rem" }}
        >
          {lines.map((line, i) => (
            <li
              key={i}
              className={cx("animate-rise stagger leading-snug font-bold text-balance", many && (line.length > half ? "w-full" : "w-[calc(50%-0.75rem)]"))}
              style={vars({ "--i": i * 2 + 3 })}
            >
              {line}
            </li>
          ))}
        </ul>
      </div>
      <div className="pb-3">
        <Cards round={round} choices={choices} outcome={beat} />
      </div>
    </div>
  );
}

export function DilemmaRound({ round }: { round: DilemmaRoundView }) {
  const { view } = useTv();
  if (round.step === "choose") return <Choose round={round} />;
  const beat = round.beats.at(-1);
  if (!beat) return null;
  if (beat.t === "scores") return <Scores key={view.seq} deltas={beat.deltas} />;
  if (beat.t === "dilemmaChoices") return <ChoicesBeat key={view.seq} round={round} beat={beat} />;
  if (beat.t === "dilemmaOutcome") return <OutcomeBeat key={view.seq} round={round} beat={beat} />;
  return null;
}
