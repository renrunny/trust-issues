"use client";

/** What kind of show tonight is: who it's for, which games, how many of each, how long, and who drives. */

import { PICK_MAX, ROUNDS_MAX, STREAK_MAX } from "@/game/constants";
import { ALL_STYLES } from "@/game/pacing";
import { drawsFor, oneOfEach, amountTotal, roundMinutes, roundsOf, showMinutes } from "@/game/settings";
import type { RoundKind, Settings } from "@/game/types";
import { GameBadge, GAMES } from "@/components/games";
import { cx } from "@/components/ui";
import type { ShowSettings } from "./hooks";
import { CloseButton, Dialog } from "./Menu";

function Segment<T extends string | number | boolean>({
  label,
  value,
  options,
  onPick,
  note,
  small,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; title: string; sub?: string }>;
  onPick: (value: T) => void;
  note?: string;
  small?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-[0.35rem]">
      <h3 className="text-mute text-[1.2rem] leading-none font-bold">{label}</h3>
      <div className={cx("tv-seg", small && "tv-seg-small")} role="group" aria-label={label}>
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={o.value === value}
            onClick={() => {
              if (o.value !== value) onPick(o.value);
            }}
          >
            <span className={cx("font-display font-extrabold whitespace-nowrap", small ? "text-[1.2rem]" : "text-[1.4rem]")}>
              {o.value === value && typeof o.value !== "number" && <span aria-hidden>✓ </span>}
              {o.title}
            </span>
            {o.sub && <span className="text-[1rem] font-bold whitespace-nowrap opacity-90">{o.sub}</span>}
          </button>
        ))}
      </div>
      {note && <p className="text-mute truncate text-[1rem] leading-tight">{note}</p>}
    </div>
  );
}

const LENGTHS = { short: "Short", full: "Full", long: "Long" } as const;

const rounds = (n: number) => `${n} ${n === 1 ? "round" : "rounds"}`;

/** What is on, when the host picked it: "Fib x10, Hot Goods x5", or just how many when that gets too long. */
function pickedLine(amounts: Settings["amounts"]): string {
  const kinds = ALL_STYLES.filter((k) => amounts[k]);
  if (!kinds.length) return "No games picked yet";
  return kinds.length <= 2 ? kinds.map((k) => `${GAMES[k].name} x${amounts[k]}`).join(", ") : `${kinds.length} games picked`;
}

/** Whether rounds in a row makes a difference: a game that is played once can't be. */
function runsInARow(s: Settings): boolean {
  return s.streak > 1 && (s.mode === "mix" || Object.values(s.amounts).some((n) => n > 1));
}

/** One line for the lobby: "15 and up · Full show, about 22 min · Runs itself · All 11 games". */
export function settingsSummary(s: Settings): string[] {
  const minutes = `about ${showMinutes(s)} min`;
  const pick = s.mode === "pick";
  return [
    s.ages === "kids" ? "5 and up" : "15 and up",
    ...(pick
      ? [pickedLine(s.amounts), ...(amountTotal(s.amounts) ? [`${rounds(amountTotal(s.amounts))}, ${minutes}`] : [])]
      : [`${LENGTHS[s.length]} show, ${minutes}`, s.styles.length === ALL_STYLES.length ? `All ${ALL_STYLES.length} games` : `${s.styles.length} of ${ALL_STYLES.length} games`]),
    ...(runsInARow(s) ? [`${pick ? "Up to " : ""}${s.streak} rounds in a row`] : []),
    s.auto ? "Runs itself" : "You press Next",
    ...(s.pace === "relaxed" ? ["Relaxed clocks"] : []),
    ...(s.howto === false ? ["No how-tos"] : []),
    // A kids' show has none to begin with, so there it is news when there is one.
    ...(s.prophecy === (s.ages === "kids") ? [s.prophecy ? "With the Prophecy" : "No prophecy"] : []),
  ];
}

const CARD = "card relative flex h-full w-full flex-col gap-[0.15rem] px-3 py-[0.45rem] text-left";

/** A game that is in the hat, or isn't. */
function HatCard({ kind, on, onToggle }: { kind: RoundKind; on: boolean; onToggle: () => void }) {
  const g = GAMES[kind];
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      data-testid={`style-${kind}`}
      onClick={onToggle}
      className={cx(CARD, "cursor-pointer", !on && "opacity-55")}
      style={{ borderColor: on ? g.tone : undefined }}
    >
      <span className="flex w-full items-center gap-2">
        <GameBadge kind={kind} className={cx("shrink-0", !on && "grayscale")} style={{ fontSize: "2.2rem" }} />
        <span className="font-display min-w-0 flex-1 text-[1.25rem] leading-none font-extrabold">{g.name}</span>
        <span className={cx("pill shrink-0 px-[0.6em] text-[0.95rem]", on ? "tv-mint" : "text-mute")}>{on ? "✓ In" : "Out"}</span>
      </span>
      <span className="block text-[1rem] leading-tight text-pretty">{g.line}</span>
    </button>
  );
}

/**
 * For a button that has nothing to do right now. Unlike `disabled`, this
 * leaves the keyboard where it is when the button runs out under your finger.
 */
function idle(off: boolean, onClick: () => void) {
  return { "aria-disabled": off, onClick: off ? undefined : onClick };
}

/** A game with a number on it: that many rounds, no more and no less. */
function CountCard({ kind, count, full, relaxed, onCount }: { kind: RoundKind; count: number; full: boolean; relaxed: boolean; onCount: (n: number) => void }) {
  const g = GAMES[kind];
  const on = count > 0;
  return (
    <div role="group" aria-label={g.name} className={cx(CARD, "justify-between")} style={{ borderColor: on ? g.tone : undefined }}>
      <span className={cx("flex w-full items-center gap-2", !on && "opacity-60")} title={g.line}>
        <GameBadge kind={kind} className={cx("shrink-0", !on && "grayscale")} style={{ fontSize: "2.2rem" }} />
        <span className="font-display min-w-0 flex-1 text-[1.25rem] leading-none font-extrabold">{g.name}</span>
      </span>
      <span className="flex items-center gap-2">
        <button type="button" className="tv-nudge" aria-label={`One ${g.name} less`} data-testid={`less-${kind}`} {...idle(!on, () => onCount(count - 1))}>
          −
        </button>
        <output data-testid={`count-${kind}`} className={cx("font-display tabular w-[2.4rem] text-center text-[1.7rem] leading-none font-extrabold", on ? "text-gold" : "text-mute")}>
          {count}
        </output>
        <button
          type="button"
          className="tv-nudge"
          aria-label={`One ${g.name} more`}
          data-testid={`more-${kind}`}
          {...idle(full || count >= PICK_MAX, () => onCount(count + 1))}
        >
          +
        </button>
        <span className="text-mute ml-auto text-[0.95rem] leading-none whitespace-nowrap">{roundMinutes(kind, relaxed)} each</span>
      </span>
    </div>
  );
}

/** What all of it comes to. */
function Total({ settings }: { settings: Settings }) {
  const total = roundsOf(settings);
  const { streak } = settings;
  const pick = settings.mode === "pick";
  const draws = drawsFor(settings.length, streak);
  return (
    <div data-testid="show-total" aria-live="polite" className="flex h-full flex-col justify-center gap-[0.2rem] px-3">
      {total ? (
        <>
          <p className="font-display text-gold text-[1.7rem] leading-none font-extrabold">{rounds(total)}</p>
          <p className="text-[1.2rem] leading-tight font-bold">about {showMinutes(settings)} minutes</p>
          <p className="text-mute text-[1rem] leading-tight">
            {pick
              ? total >= ROUNDS_MAX
                ? "That's as long as a night gets."
                : Object.keys(settings.amounts).length > 1
                  ? "In a new order every time."
                  : "Just the one game. Bold."
              : streak > 1
                ? `${draws} turns of ${streak} rounds.`
                : "A different mix every time."}
          </p>
        </>
      ) : (
        <p className="text-[1.25rem] leading-tight font-bold">Pick at least one game, and you have a show.</p>
      )}
    </div>
  );
}

export function SettingsOverlay({ onClose, show }: { onClose: () => void; show: ShowSettings }) {
  const { settings, change } = show;
  const { mode, streak, amounts, styles } = settings;
  const relaxed = settings.pace === "relaxed";
  const toggle = (kind: RoundKind) => {
    const on = styles.includes(kind);
    const next = ALL_STYLES.filter((k) => (k === kind ? !on : styles.includes(k)));
    // A show needs at least one game.
    if (next.length) change({ styles: next });
  };
  const several = Object.keys(amounts).length > 1;
  const gamesLine =
    mode === "mix"
      ? `Games in the hat. Each show draws from these.${streak > 1 ? ` ${streak} rounds in a row each time.` : ""}`
      : [
          "How many rounds of each?",
          ...(several ? [runsInARow(settings) ? `They get shuffled together, up to ${streak} of the same in a row.` : "They get shuffled together."] : []),
          ...(streak > 1 && amountTotal(amounts) && !runsInARow(settings) ? ["Only a game with 2 or more can come up twice in a row."] : []),
        ].join(" ");
  return (
    <Dialog label="Tonight's show" onClose={onClose} className="flex w-[77rem] flex-col gap-[0.7rem] px-6 py-5">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-display text-[2.2rem] leading-none font-extrabold">Tonight&apos;s show</h2>
        <CloseButton onClose={onClose} autoFocus />
      </div>
      <div className="grid grid-cols-[1.62fr_1.65fr_1.5fr_1.15fr] gap-3">
        <Segment
          label="Who's playing?"
          value={settings.ages}
          onPick={(ages) => change({ ages })}
          options={[
            { value: "kids", title: "5 and up", sub: "easier questions" },
            { value: "teens", title: "15 and up", sub: "the usual" },
          ]}
        />
        <Segment
          label="Which games?"
          value={mode}
          onPick={(m) => change({ mode: m })}
          options={[
            { value: "mix", title: "Surprise us", sub: "draws a mix" },
            { value: "pick", title: "I'll pick", sub: "and how many" },
          ]}
        />
        {mode === "mix" ? (
          <Segment
            label="How long?"
            value={settings.length}
            onPick={(length) => change({ length })}
            options={(["short", "full", "long"] as const).map((length) => ({
              value: length,
              title: LENGTHS[length],
              sub: `${showMinutes({ ...settings, length })} min`,
            }))}
          />
        ) : (
          <div className="flex min-w-0 flex-col gap-[0.35rem]">
            <h3 className="text-mute text-[1.2rem] leading-none font-bold">Start from</h3>
            <div className="flex flex-1 gap-2">
              <button type="button" className="btn btn-ghost flex-1 text-[1.15rem] whitespace-nowrap" onClick={() => change({ amounts: oneOfEach(ALL_STYLES) })}>
                One of each
              </button>
              <button type="button" className="btn btn-ghost flex-1 text-[1.15rem] whitespace-nowrap" {...idle(!amountTotal(amounts), () => change({ amounts: {} }))}>
                Nothing
              </button>
            </div>
          </div>
        )}
        <Segment
          label="Rounds in a row"
          value={streak}
          onPick={(n) => change({ streak: n })}
          options={Array.from({ length: STREAK_MAX }, (_, i) => ({ value: i + 1, title: String(i + 1) }))}
        />
      </div>
      <div className="grid grid-cols-[1.45fr_1.2fr_1fr_1fr] gap-3">
        <Segment
          small
          label="Who moves it along?"
          value={!!settings.auto}
          onPick={(auto) => change({ auto })}
          options={[
            { value: true, title: "Runs itself" },
            { value: false, title: "I press Next" },
          ]}
          note="Space skips ahead, P holds everything."
        />
        <Segment
          small
          label="Clocks"
          value={settings.pace}
          onPick={(pace) => change({ pace })}
          options={[
            { value: "normal", title: "Normal" },
            { value: "relaxed", title: "Relaxed" },
          ]}
          note="Relaxed is half as long again."
        />
        <Segment
          small
          label="The Prophecy"
          value={settings.prophecy}
          onPick={(prophecy) => change({ prophecy })}
          options={[
            { value: true, title: "On" },
            { value: false, title: "Off" },
          ]}
          note="Predict who finishes last."
        />
        <Segment
          small
          label="Explain new games"
          value={settings.howto !== false}
          onPick={(howto) => change({ howto })}
          options={[
            { value: true, title: "Yes" },
            { value: false, title: "No" },
          ]}
          note="Only when someone is new to it."
        />
      </div>
      <section aria-label="Games" className="flex flex-col gap-[0.45rem]">
        <h3 className="text-mute text-[1.2rem] leading-none font-bold">
          {gamesLine}
        </h3>
        <ul className="grid auto-rows-[6rem] grid-cols-4 gap-[0.6rem]">
          {ALL_STYLES.map((kind) => (
            <li key={kind}>
              {mode === "pick" ? (
                <CountCard
                  kind={kind}
                  count={amounts[kind] ?? 0}
                  full={amountTotal(amounts) >= ROUNDS_MAX}
                  relaxed={relaxed}
                  onCount={(n) => change({ amounts: { ...amounts, [kind]: n } })}
                />
              ) : (
                <HatCard kind={kind} on={styles.includes(kind)} onToggle={() => toggle(kind)} />
              )}
            </li>
          ))}
          <li>
            <Total settings={settings} />
          </li>
        </ul>
      </section>
    </Dialog>
  );
}
