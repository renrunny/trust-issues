"use client";

/**
 * What kind of show tonight is. Four questions at the top decide most of it,
 * the games are in the middle, and what most people never touch is at the
 * bottom. What it all comes to stays in sight, next to the title.
 */

import { PICK_MAX, ROUNDS_MAX, SEASONS, seasonAt, STREAK_MAX } from "@/game/constants";
import { ALL_STYLES } from "@/game/pacing";
import { closes, drawsFor, oneOfEach, amountTotal, roundMinutes, roundsOf, showMinutes } from "@/game/settings";
import type { RoundKind, Settings } from "@/game/types";
import { GameBadge, GAMES } from "@/components/games";
import { cx } from "@/components/ui";
import { useTv } from "./bits";
import type { ShowSettings } from "./hooks";
import { CloseButton, Dialog } from "./Menu";

function Segment<T extends string | number | boolean>({
  label,
  value,
  options,
  onPick,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; title: string; sub?: string }>;
  onPick: (value: T) => void;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-[0.4rem]">
      <h3 className="text-[1.3rem] leading-none font-bold">{label}</h3>
      <div className="tv-seg flex-1" role="group" aria-label={label}>
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={o.value === value}
            onClick={() => {
              if (o.value !== value) onPick(o.value);
            }}
          >
            <span className="font-display text-[1.45rem] font-extrabold whitespace-nowrap">
              {o.value === value && typeof o.value !== "number" && <span aria-hidden>✓ </span>}
              {o.title}
            </span>
            {o.sub && <span className="text-[1.05rem] font-bold whitespace-nowrap opacity-90">{o.sub}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The switch itself: drawn, so that on and off differ in shape as well as colour. */
function Knob({ on }: { on: boolean }) {
  return (
    <span className="tv-knob" data-on={on || undefined} aria-hidden>
      <span>{on ? "✓" : ""}</span>
    </span>
  );
}

/** Something that is simply on or off, with a few words about what it does. */
function Switch({ title, note, on, onChange, testId }: { title: string; note: string; on: boolean; onChange: (on: boolean) => void; testId?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={title} title={note} data-testid={testId} className="tv-switch" onClick={() => onChange(!on)}>
      <Knob on={on} />
      <span className="min-w-0">
        <span className="font-display block text-[1.25rem] leading-tight font-extrabold whitespace-nowrap">{title}</span>
        <span className="text-mute block truncate text-[1.05rem] leading-tight font-bold">{note}</span>
      </span>
    </button>
  );
}

const LENGTHS = { short: "Short", full: "Full", long: "Long" } as const;

const rounds = (n: number) => `${n} ${n === 1 ? "round" : "rounds"}`;

/** What is on, when the host picked it: "Fib x10, Hot Goods x5", or just how many when that gets too long. */
function pickedLine(amounts: Settings["amounts"]): string {
  const kinds = ALL_STYLES.filter((k) => amounts[k]);
  return kinds.length <= 2 ? kinds.map((k) => `${GAMES[k].name} x${amounts[k]}`).join(", ") : `${kinds.length} games, picked by hand`;
}

/** Whether rounds in a row makes a difference: a game that is played once can't be. */
function runsInARow(s: Settings): boolean {
  return s.streak > 1 && (s.mode === "mix" || Object.values(s.amounts).some((n) => n > 1));
}

/** For the lobby: what the night comes to, then the choices behind it. Only what isn't the usual gets a mention. */
export function settingsSummary(s: Settings): [title: string, ...details: string[]] {
  const total = roundsOf(s);
  const pick = s.mode === "pick";
  const size = `${rounds(total)}, about ${showMinutes(s)} minutes`;
  return [
    !total ? "No games picked yet" : pick ? size : `${LENGTHS[s.length]} show: ${size}`,
    s.ages === "kids" ? "Ages 5 and up" : "Ages 15 and up",
    ...(!pick ? [s.styles.length === ALL_STYLES.length ? `All ${ALL_STYLES.length} games in the hat` : `${s.styles.length} of ${ALL_STYLES.length} games in the hat`] : total ? [pickedLine(s.amounts)] : []),
    ...(runsInARow(s) ? [`${pick ? "Up to " : ""}${s.streak} rounds in a row`] : []),
    closes(s) ? "The Lie Detector closes" : "No Lie Detector",
    ...(s.auto ? [] : ["You press Next"]),
    ...(s.twists === false ? ["No twists"] : []),
    ...(s.pace === "relaxed" ? ["Relaxed clocks"] : []),
    ...(s.howto === false ? ["No how-tos"] : []),
    // A kids' show has none to begin with, so there it is news when there is one.
    ...(s.prophecy === (s.ages === "kids") ? [s.prophecy ? "With the Prophecy" : "No prophecy"] : []),
  ];
}

/** A game that is in the hat, or isn't. */
function HatCard({ kind, on, onToggle }: { kind: RoundKind; on: boolean; onToggle: () => void }) {
  const g = GAMES[kind];
  return (
    <button type="button" role="switch" aria-checked={on} data-testid={`style-${kind}`} onClick={onToggle} className="tv-game" data-on={on || undefined}>
      <span className="relative shrink-0">
        <GameBadge kind={kind} className={cx("block", !on && "grayscale")} style={{ fontSize: "3.3rem" }} />
        <span className="tv-game-mark" aria-hidden>
          {on ? "✓" : ""}
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="font-display block text-[1.35rem] leading-none font-extrabold whitespace-nowrap">{g.name}</span>
        <span className="mt-[0.15rem] block text-[1.05rem] leading-[1.12] text-pretty">{g.line}</span>
      </span>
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
    <div role="group" aria-label={g.name} className="tv-game" data-on={on || undefined}>
      <GameBadge kind={kind} className={cx("shrink-0", !on && "grayscale")} style={{ fontSize: "3.3rem" }} />
      <span className="flex min-w-0 flex-1 flex-col gap-[0.35rem]" title={g.line}>
        <span className="font-display text-[1.35rem] leading-none font-extrabold">{g.name}</span>
        <span className="flex items-center gap-[0.35rem]">
          <button type="button" className="tv-nudge" aria-label={`One ${g.name} less`} data-testid={`less-${kind}`} {...idle(!on, () => onCount(count - 1))}>
            −
          </button>
          <output data-testid={`count-${kind}`} className={cx("font-display tabular w-[2.2rem] text-center text-[1.8rem] leading-none font-extrabold", on ? "text-gold" : "text-mute")}>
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
          <span className="text-mute ml-auto text-[1.05rem] leading-none font-bold whitespace-nowrap">{roundMinutes(kind, relaxed)}</span>
        </span>
      </span>
    </div>
  );
}

/** The one game that isn't a choice of how many: it comes last, once, or not at all. */
function Closer({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label="The Lie Detector closes the show"
      data-testid="ending"
      className="tv-game tv-game-last"
      data-on={on || undefined}
      onClick={() => onChange(!on)}
    >
      <GameBadge kind="detector" className={cx("shrink-0", !on && "grayscale")} style={{ fontSize: "3.3rem" }} />
      <span className="min-w-0 flex-1">
        <span className="font-display block text-[1.35rem] leading-none font-extrabold whitespace-nowrap">The Lie Detector</span>
        <span className="mt-[0.45rem] flex items-center gap-[0.6rem]">
          <Knob on={on} />
          <span className="text-[1.05rem] leading-[1.05] font-bold">{on ? "Closes the show. One round." : "Stays home tonight."}</span>
        </span>
      </span>
    </button>
  );
}

/** What all of it comes to, and what makes this one different. */
function Total({ settings }: { settings: Settings }) {
  const total = roundsOf(settings);
  const { streak } = settings;
  const pick = settings.mode === "pick";
  return (
    <p data-testid="show-total" aria-live="polite" className="tv-sum">
      {total ? (
        <>
          <strong>{rounds(total)}</strong>
          <span>about {showMinutes(settings)} minutes</span>
          <span className="text-mute">
            {pick
              ? total >= ROUNDS_MAX
                ? "As long as a night gets."
                : Object.keys(settings.amounts).length > 1
                  ? "A new order every time."
                  : "Just the one game. Bold."
              : streak > 1
                ? `${drawsFor(settings.length, streak, settings.ending)} turns of ${streak}${closes(settings) ? ", then the finale" : ""}.`
                : "A new mix every time."}
          </span>
        </>
      ) : (
        <span>Pick at least one game, and you have a show.</span>
      )}
    </p>
  );
}

export function SettingsOverlay({ onClose, show }: { onClose: () => void; show: ShowSettings }) {
  const { view } = useTv();
  const { settings, change } = show;
  const { mode, streak, amounts, styles } = settings;
  const relaxed = settings.pace === "relaxed";
  // Switched off, the view doesn't mention the season any more, so the date has to.
  const season = view.season ?? seasonAt(view.now);
  const toggle = (kind: RoundKind) => {
    const on = styles.includes(kind);
    const next = ALL_STYLES.filter((k) => (k === kind ? !on : styles.includes(k)));
    // A show needs at least one game.
    if (next.length) change({ styles: next });
  };
  const several = Object.keys(amounts).length > 1;
  const gamesLine =
    mode === "mix"
      ? `Tonight draws from these. Tap one to leave it out.${streak > 1 ? ` Every game drawn is played ${streak} rounds in a row.` : ""}`
      : [
          "How many rounds of each?",
          ...(several ? [runsInARow(settings) ? `They get shuffled, up to ${streak} of the same in a row.` : "They get shuffled together."] : []),
          ...(streak > 1 && amountTotal(amounts) && !runsInARow(settings) ? ["Only a game with 2 or more can come up twice in a row."] : []),
        ].join(" ");
  return (
    <Dialog label="Tonight's show" onClose={onClose} className="flex w-[77rem] flex-col gap-[0.9rem] px-6 py-[1.1rem]">
      <div className="flex items-center gap-6">
        <h2 className="font-display text-[2.3rem] leading-none font-extrabold whitespace-nowrap">Tonight&apos;s show</h2>
        <Total settings={settings} />
        <span className="ml-auto" />
        <CloseButton onClose={onClose} autoFocus />
      </div>

      <div className="grid grid-cols-[1.72fr_1.7fr_1.5fr_1.1fr] gap-4">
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
          <div className="flex min-w-0 flex-col gap-[0.4rem]">
            <h3 className="text-[1.3rem] leading-none font-bold">Start from</h3>
            <div className="flex flex-1 gap-2">
              <button type="button" className="btn flex-1 text-[1.25rem] whitespace-nowrap" onClick={() => change({ amounts: oneOfEach(ALL_STYLES) })}>
                One of each
              </button>
              <button type="button" className="btn flex-1 text-[1.25rem] whitespace-nowrap" {...idle(!amountTotal(amounts), () => change({ amounts: {} }))}>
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

      <section aria-label="Games" className="flex flex-col gap-[0.45rem]">
        <h3 className="text-[1.3rem] leading-none font-bold">{gamesLine}</h3>
        <ul className="grid auto-rows-[5.75rem] grid-cols-4 gap-[0.55rem]">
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
            <Closer on={closes(settings)} onChange={(on) => change({ ending: on ? "detector" : "last" })} />
          </li>
        </ul>
      </section>

      <div className="grid grid-cols-[21.5rem_minmax(0,1fr)] items-stretch gap-4">
        <Segment
          label="Who moves it along?"
          value={!!settings.auto}
          onPick={(auto) => change({ auto })}
          options={[
            { value: true, title: "Runs itself", sub: "Space skips ahead" },
            { value: false, title: "I press Next", sub: "at your own pace" },
          ]}
        />
        <div className="grid grid-cols-3 content-end gap-[0.5rem]">
          <Switch title="Twists" note="Surprise rules" on={settings.twists !== false} onChange={(twists) => change({ twists })} testId="twists" />
          <Switch title="The Prophecy" note="Who finishes last?" on={settings.prophecy} onChange={(prophecy) => change({ prophecy })} />
          <Switch title="Explain new games" note="For first-timers" on={settings.howto !== false} onChange={(howto) => change({ howto })} />
          <Switch title="Relaxed clocks" note="50% more time" on={relaxed} onChange={(on) => change({ pace: on ? "relaxed" : "normal" })} />
          {season && (
            <Switch title={`${SEASONS[season].name} extras`} note={season === "christmas" || (season === "new-year" && settings.ages !== "kids") ? "Questions and a hat" : "Just a hat, really"} on={settings.festive !== false} onChange={(festive) => change({ festive })} testId="festive" />
          )}
        </div>
      </div>
    </Dialog>
  );
}
