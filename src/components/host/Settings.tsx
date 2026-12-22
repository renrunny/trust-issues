"use client";

/** What kind of show tonight is: length, pace, who drives, and which games are in the hat. */

import { ALL_STYLES, showMinutes } from "@/game/pacing";
import type { RoundKind, Settings } from "@/game/types";
import { GameBadge, GAMES } from "@/components/games";
import { cx } from "@/components/ui";
import { useTv } from "./bits";
import type { HostActions } from "./hooks";
import { CloseButton, Dialog } from "./Menu";

function Segment<T extends string | boolean>({
  label,
  value,
  options,
  onPick,
  note,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; title: string; sub?: string }>;
  onPick: (value: T) => void;
  note?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-[0.4rem]">
      <h3 className="text-mute text-[1.25rem] leading-none font-bold">{label}</h3>
      <div className="tv-seg" role="group" aria-label={label}>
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
              {o.value === value && <span aria-hidden>✓ </span>}
              {o.title}
            </span>
            {o.sub && <span className="text-[1.05rem] font-bold whitespace-nowrap opacity-90">{o.sub}</span>}
          </button>
        ))}
      </div>
      {note && <p className="text-mute text-[1.1rem] leading-snug">{note}</p>}
    </div>
  );
}

/** One line for the lobby: "Full show, about 22 min · Runs itself · All 8 games". */
export function settingsSummary(s: Settings): string[] {
  return [
    `${s.length === "full" ? "Full" : "Short"} show, about ${showMinutes(s.length, s)} min`,
    s.auto ? "Runs itself" : "You press Next",
    ...(s.pace === "relaxed" ? ["Relaxed clocks"] : []),
    s.styles.length === ALL_STYLES.length ? `All ${ALL_STYLES.length} games` : `${s.styles.length} of ${ALL_STYLES.length} games`,
    ...(s.howto === false ? ["No how-tos"] : []),
    ...(s.prophecy ? [] : ["No prophecy"]),
  ];
}

export function SettingsOverlay({ onClose, actions }: { onClose: () => void; actions: HostActions }) {
  const { view } = useTv();
  const settings = view.settings;
  const patch = (p: Partial<Settings>) => void actions.act({ type: "settings", patch: p }, "settings");
  const toggle = (kind: RoundKind) => {
    const on = settings.styles.includes(kind);
    const styles = ALL_STYLES.filter((k) => (k === kind ? !on : settings.styles.includes(k)));
    // A show needs at least one game.
    if (styles.length) patch({ styles });
  };
  return (
    <Dialog label="Tonight's show" onClose={onClose} className="flex w-[77rem] flex-col gap-3 p-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-display text-[2.3rem] leading-none font-extrabold">Tonight&apos;s show</h2>
        <CloseButton onClose={onClose} autoFocus />
      </div>
      <div className="grid grid-cols-[1.35fr_1.3fr_1.25fr_1fr_1fr] gap-3">
        <Segment
          label="Length"
          value={settings.length}
          onPick={(length) => patch({ length })}
          options={[
            { value: "full", title: "Full", sub: `${showMinutes("full", settings)} min` },
            { value: "short", title: "Short", sub: `${showMinutes("short", settings)} min` },
          ]}
        />
        <Segment
          label="Who moves it along?"
          value={!!settings.auto}
          onPick={(auto) => patch({ auto })}
          options={[
            { value: true, title: "Itself", sub: "hands free" },
            { value: false, title: "You", sub: "press Next" },
          ]}
          note="Space always skips ahead. P holds everything."
        />
        <Segment
          label="Clocks"
          value={settings.pace}
          onPick={(pace) => patch({ pace })}
          options={[
            { value: "normal", title: "Normal", sub: "brisk" },
            { value: "relaxed", title: "Relaxed", sub: "+50% time" },
          ]}
        />
        <Segment
          label="The Prophecy"
          value={settings.prophecy}
          onPick={(prophecy) => patch({ prophecy })}
          options={[
            { value: true, title: "On" },
            { value: false, title: "Off" },
          ]}
          note="Everyone predicts who finishes last."
        />
        <Segment
          label="Explain new games"
          value={settings.howto !== false}
          onPick={(howto) => patch({ howto })}
          options={[
            { value: true, title: "Yes" },
            { value: false, title: "No" },
          ]}
          note="Only for people who haven't played it."
        />
      </div>
      <section aria-label="Games" className="flex flex-col gap-2">
        <h3 className="text-mute text-[1.25rem] leading-none font-bold">Games in the hat. Each show draws a mix of these.</h3>
        <ul className="grid grid-cols-4 gap-[0.6rem]">
          {ALL_STYLES.map((kind) => {
            const on = settings.styles.includes(kind);
            const g = GAMES[kind];
            return (
              <li key={kind}>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  data-testid={`style-${kind}`}
                  onClick={() => toggle(kind)}
                  className={cx("card relative flex h-full w-full cursor-pointer flex-col gap-[0.15rem] px-3 py-2 text-left", !on && "opacity-55")}
                  style={{ borderColor: on ? g.tone : undefined }}
                >
                  <span className="flex w-full items-center gap-2">
                    <GameBadge kind={kind} className={cx("shrink-0", !on && "grayscale")} style={{ fontSize: "2.4rem" }} />
                    <span className="font-display min-w-0 flex-1 text-[1.3rem] leading-[1.05] font-extrabold">{g.name}</span>
                    <span className={cx("pill shrink-0 px-[0.6em] text-[1rem]", on ? "tv-mint" : "text-mute")}>{on ? "✓ In" : "Out"}</span>
                  </span>
                  <span className="block text-[1.05rem] leading-snug text-pretty">{g.line}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </Dialog>
  );
}
