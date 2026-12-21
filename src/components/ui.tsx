/**
 * Shared building blocks used by the TV, the phones and the landing page.
 * Everything here is presentational and safe to render on the server.
 */

import type { CSSProperties, ReactNode } from "react";
import { AVATARS } from "@/game/constants";

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/** 12500 -> "12,500" */
export function fmt(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

/** 500 -> "+500", -150 -> "−150" (true minus sign), 0 -> "0" */
export function signed(n: number): string {
  if (n > 0) return `+${fmt(n)}`;
  if (n < 0) return `\u2212${fmt(Math.abs(n))}`;
  return "0";
}

/** "Ana", "Ana and Bo", "Ana, Bo and Cy" */
export function listNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

export function avatarOf(index: number): { emoji: string; color: string; name: string } {
  return AVATARS[((index % AVATARS.length) + AVATARS.length) % AVATARS.length];
}

/**
 * The wordmark. "TRUST" stands straight; "ISSUES" has slipped.
 * Size it with a font-size class on the parent or via `className`.
 */
export function Logo({ className, stacked = false }: { className?: string; stacked?: boolean }) {
  return (
    <span
      className={cx("font-display inline-flex font-extrabold uppercase", stacked ? "flex-col items-start" : "items-baseline gap-[0.22em]", className)}
      aria-label="Trust Issues"
      role="img"
    >
      <span aria-hidden className="text-paper">
        Trust
      </span>
      <span aria-hidden className="text-coral inline-block origin-left -rotate-3" style={{ textShadow: "0.05em 0.05em 0 #00000055" }}>
        Issues
      </span>
    </span>
  );
}

/** A player's emoji on their colour. Size with a font-size class: the disc is 1.8em wide. */
export function Avatar({
  index,
  className,
  ring,
  dim,
  style,
}: {
  index: number;
  className?: string;
  /** Outline colour, e.g. "var(--color-gold)". */
  ring?: string;
  /** Greyed out (disconnected, sitting out). */
  dim?: boolean;
  style?: CSSProperties;
}) {
  const a = avatarOf(index);
  return (
    <span
      aria-hidden
      className={cx(
        "inline-flex size-[1.8em] shrink-0 items-center justify-center rounded-full leading-none select-none",
        dim && "opacity-40 grayscale",
        className,
      )}
      style={{
        background: a.color,
        boxShadow: ring ? `0 0 0 0.14em ${ring}, 0 0.12em 0 0.14em #00000055` : "0 0.12em 0 #00000055",
        ...style,
      }}
    >
      <span style={{ fontSize: "1.1em" }}>{a.emoji}</span>
    </span>
  );
}

/** Avatar with the name beside it. */
export function PlayerTag({
  avatar,
  name,
  className,
  dim,
}: {
  avatar: number;
  name: string;
  className?: string;
  dim?: boolean;
}) {
  return (
    <span className={cx("inline-flex max-w-full items-center gap-[0.45em] align-middle font-bold", className)}>
      <Avatar index={avatar} dim={dim} />
      <span className="truncate">{name}</span>
    </span>
  );
}

/**
 * Renders a fill-in-the-blank sentence. The "____" in the prompt becomes a
 * gold underline, or `fill` when the answer is being shown.
 */
export function BlankPrompt({ prompt, fill, fillClassName }: { prompt: string; fill?: ReactNode; fillClassName?: string }) {
  const [before, after] = prompt.split("____");
  return (
    <>
      {before}
      {fill !== undefined ? (
        <span className={cx("mx-[0.12em] inline-block rounded-[0.25em] px-[0.25em]", fillClassName ?? "bg-gold text-gold-ink")}>{fill}</span>
      ) : (
        <span className="blank" aria-label="blank">
          &nbsp;
        </span>
      )}
      {after}
    </>
  );
}

/** Full-screen centred message for loading, missing rooms and errors. */
export function Splash({ title, children, spinner }: { title?: string; children?: ReactNode; spinner?: boolean }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-8 text-center">
      <Logo className="text-4xl" />
      {spinner && (
        <span role="status" aria-label="Loading" className="size-10 animate-spin rounded-full border-4 border-white/20 border-t-gold" />
      )}
      {title && <h1 className="font-display text-3xl font-extrabold">{title}</h1>}
      {children && <div className="text-mute max-w-md text-lg">{children}</div>}
    </main>
  );
}
