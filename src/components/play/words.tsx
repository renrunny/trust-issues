"use client";

/** What the four writing games share on the phone: the field, the draft that is never lost, and people with their words. */

import { useId, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { useDraft, useTook } from "@/client/useDraft";
import type { Outgoing, RoomHandle } from "@/client/useRoom";
import type { ClientView, PublicPlayer } from "@/game/types";
import { Avatar, cx } from "@/components/ui";
import { ErrorNote, Spinner, type Sender } from "./parts";
import "./words.css";

/** What this player wrote in the round that is on, if it got in. It may have been borrowed, or one of the lines on offer. */
function written(view: ClientView): string | undefined {
  const r = view.round;
  switch (r?.kind) {
    case "fib":
      return r.my?.lie;
    case "memo":
      return r.my?.answer;
    case "face":
      return r.my?.joke;
    case "gift":
      return r.my?.pitch;
  }
}

/** "Time! We took what you had." Only when the clock handed the answer in, or when a sleeping phone couldn't. */
export function Took({ view }: { view: ClientView }) {
  const how = useTook(view);
  const took = how === "took" || (how === "lost" && written(view) === undefined);
  // The status region is there before the words are, so that they get read out.
  return (
    <div role="status" className={took ? undefined : "contents"}>
      {took && <p className="wp-took animate-pop">{how === "took" ? "Time! We took what you had." : "Time! What you were writing didn't make it."}</p>}
    </div>
  );
}

export function WriteBox({
  room,
  view,
  s,
  name,
  max,
  label,
  hideLabel,
  placeholder,
  button,
  hint,
  toAction,
  capitals,
  rows,
  ready = () => true,
  refusal,
  extra,
  onText,
  children,
}: {
  room: RoomHandle;
  view: ClientView;
  s: Sender;
  /** Start of the test ids. */
  name: string;
  max: number;
  label: string;
  hideLabel?: boolean;
  placeholder: string;
  button: string;
  hint: ReactNode;
  toAction: (text: string) => Outgoing;
  capitals?: boolean;
  /** More than one makes it a text area. */
  rows?: number;
  /** Whether the server would take this. */
  ready?: (text: string) => boolean;
  /** What the button says when it wouldn't. */
  refusal?: (text: string) => string;
  /** Between the field and the button. */
  extra?: (text: string) => ReactNode;
  /** Lets the screen above show what is being typed. */
  onText?: (text: string) => ReactNode;
  /** Below the button. */
  children?: ReactNode;
}) {
  const id = useId();
  const draft = useDraft({ room, view, busy: s.busy !== null, ready, submit: (text) => s.run(name, toAction(text)) });
  const { text } = draft;
  const typed = text.trim();
  const busy = s.busy !== null;
  const length = Array.from(text).length;
  const bad = typed !== "" && !ready(typed);
  const mine = s.error?.key === name;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!typed || busy || bad) return;
    const res = await s.run(name, toAction(typed));
    if (res.ok) draft.clear();
  }
  function change(value: string) {
    draft.setText(value.replace(/\n/g, " ").slice(0, max * 2));
    if (s.error) s.clear();
  }

  const field = {
    id: `${id}-field`,
    "data-testid": `${name}-input`,
    className: cx("field wp-field", capitals && "uppercase placeholder:normal-case"),
    value: text,
    placeholder,
    maxLength: max,
    enterKeyHint: "send",
    autoComplete: "off",
    "aria-describedby": cx(mine && `${id}-error`, `${id}-hint`),
    "aria-invalid": mine || bad ? true : undefined,
  } as const;

  return (
    <>
      {onText?.(typed)}
      <form onSubmit={submit} className="wp-write" noValidate>
        <label htmlFor={field.id} className={hideLabel ? "sr-only" : "font-display text-lg leading-tight font-extrabold"}>
          {label}
        </label>
        {rows && rows > 1 ? (
          <textarea
            {...field}
            className={cx(field.className, "resize-none leading-snug")}
            rows={rows}
            onChange={(e) => change(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) void submit(e);
            }}
          />
        ) : (
          <input {...field} onChange={(e) => change(e.target.value)} autoCorrect="off" spellCheck={false} autoCapitalize={capitals ? "characters" : "sentences"} />
        )}
        {extra?.(typed)}
        {mine && <ErrorNote id={`${id}-error`}>{s.error!.message}</ErrorNote>}
        <button type="submit" data-testid={`${name}-submit`} className="btn btn-gold btn-lg btn-block" disabled={!typed || busy || bad} aria-busy={s.busy === name || undefined}>
          {s.busy === name && <Spinner />}
          {bad && refusal ? refusal(typed) : button}
        </button>
        <div className="text-mute flex items-start justify-between gap-3 text-base leading-snug">
          <p id={`${id}-hint`}>{hint}</p>
          <span className={cx("tabular shrink-0 font-bold", length >= max && "text-gold")} aria-label={`${length} of ${max} characters`}>
            {length}/{max}
          </span>
        </div>
      </form>
      {children}
    </>
  );
}

/**
 * Everybody's answers, to choose one from. They move into two columns when one
 * would run off the screen, and on every phone alike: nobody should be able to
 * tell from across the sofa that somebody's screen is different.
 */
export function Answers({ texts, children }: { texts: readonly string[]; children: ReactNode }) {
  const two = texts.length > 6 || (texts.length > 5 && texts.some((t) => t.length > 28));
  return (
    <div className="wp-answers" data-two={two}>
      {children}
    </div>
  );
}

/** Somebody to choose, with their own words under their name. */
export function SaidChoice({ player, said, silent, testId, lead, wide, busy, disabled, onClick }: { player: Pick<PublicPlayer, "name" | "avatar">; said?: string; silent: string; testId: string; lead?: ReactNode; /** Takes the whole row. */ wide?: boolean; busy: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <button type="button" data-testid={testId} className={cx("btn choice wp-person", wide && "col-span-full", busy && "is-busy")} onClick={busy ? undefined : onClick} disabled={disabled && !busy} aria-busy={busy || undefined}>
      <span className="wp-lead">{lead ?? <Avatar index={player.avatar} className="text-[1.15em]" />}</span>
      <span className="wp-name">{player.name}</span>
      <span className={cx("wp-said", !said && "italic")}>{said || silent}</span>
      {busy && <Spinner className="wp-wait" />}
    </button>
  );
}

export function SaidList({ count, lines = 2, children }: { count: number; /** Of what they said, in a crowd. The rest is on the TV. */ lines?: number; children: ReactNode }) {
  return (
    <div className="wp-people" data-two={count > 4} style={{ "--lines": lines } as CSSProperties}>
      {children}
    </div>
  );
}
