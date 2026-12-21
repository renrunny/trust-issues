"use client";

/** Read the Room: one screen, two questions (your answer, your guess at the room), one submit. */

import { useState, type ReactNode } from "react";
import type { RoomHandle } from "@/client/useRoom";
import type { ClientView, RoundView } from "@/game/types";
import { cx } from "@/components/ui";
import { Footer } from "./Shell";
import {
  Choice,
  Chose,
  ErrorNote,
  Locked,
  PlayerChoice,
  playerById,
  progressLine,
  roundKicker,
  Spinner,
  StepHead,
  Tick,
  useSender,
  type ScreenProps,
} from "./parts";

type Read = Extract<RoundView, { kind: "read" }>;

const WORDING: Record<Read["sub"], { own: string; guess: string }> = {
  poll: { own: "1. Your honest answer", guess: "2. What will the room say most?" },
  who: { own: "1. Who do you honestly think?", guess: "2. Who will the room pick?" },
  scale: { own: "1. Your rating", guess: "2. Guess the room's average" },
};

/** How a stored answer reads back: the option text, the player's name, or the number. */
function answerLabel(view: ClientView, r: Read, value: number | undefined): string {
  if (value === undefined) return "";
  if (r.sub === "scale") return `${value} out of 10`;
  if (r.sub === "who") return playerById(view, r.options[value])?.name ?? "someone";
  return r.options[value] ?? "";
}

function Question({ title, children, note }: { title: string; children: ReactNode; note?: ReactNode }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-2.5">
      <legend className="font-display mb-2.5 text-xl font-extrabold">{title}</legend>
      {children}
      {note}
    </fieldset>
  );
}

/** Ten big buttons, 1 to 10, in two rows of five, with the meaning of each end underneath. */
function NumberPad({
  prefix,
  value,
  onPick,
  low,
  high,
  disabled,
}: {
  prefix: "own" | "guess";
  value: number | null;
  onPick: (n: number) => void;
  low?: string;
  high?: string;
  disabled: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="pad">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            data-testid={`${prefix}-${n}`}
            className={cx("btn padkey tabular", value === n && "is-on")}
            aria-pressed={value === n}
            disabled={disabled}
            onClick={() => onPick(n)}
          >
            {n}
            {value === n && <Tick className="pad-tick" />}
          </button>
        ))}
      </div>
      <div className="text-mute flex justify-between gap-4 text-base leading-tight">
        <span className="min-w-0">
          <strong className="text-paper">1</strong> {low}
        </span>
        <span className="min-w-0 text-right">
          {high} <strong className="text-paper">10</strong>
        </span>
      </div>
    </div>
  );
}

function Options({
  view,
  r,
  prefix,
  value,
  onPick,
  disabled,
}: {
  view: ClientView;
  r: Read;
  prefix: "own" | "guess";
  value: number | null;
  onPick: (n: number) => void;
  disabled: boolean;
}) {
  if (r.sub === "who") {
    const many = r.options.length > 4;
    return (
      <div className={cx("grid gap-2.5", many ? "grid-cols-2" : "grid-cols-1")}>
        {r.options.map((id, i) => {
          const p = playerById(view, id);
          if (!p) return null;
          return (
            <PlayerChoice
              key={id}
              testId={`${prefix}-${i}`}
              player={p}
              label={id === view.me.id ? `${p.name} (you)` : p.name}
              className={many ? "choice-tight" : undefined}
              selected={value === i}
              disabled={disabled}
              onClick={() => onPick(i)}
            />
          );
        })}
      </div>
    );
  }
  // Short labels sit two to a row so both questions fit on one screen.
  const short = r.options.every((o) => o.length <= 18);
  return (
    <div className={cx("grid gap-2.5", short ? "grid-cols-2" : "grid-cols-1")}>
      {r.options.map((label, i) => (
        <Choice key={i} testId={`${prefix}-${i}`} className="choice-tight" selected={value === i} disabled={disabled} onClick={() => onPick(i)}>
          {label}
        </Choice>
      ))}
    </div>
  );
}

function Form({ room, view, r }: { room: RoomHandle; view: ClientView; r: Read }) {
  const [own, setOwn] = useState<number | null>(null);
  const [guess, setGuess] = useState<number | null>(null);
  const s = useSender(room.send);
  const busy = s.busy !== null;
  const ready = own !== null && guess !== null;
  const words = WORDING[r.sub];

  function submit() {
    if (own === null || guess === null || busy) return;
    void s.run("read", { type: "read", own, guess });
  }

  const shared = { view, r, disabled: busy };
  return (
    <>
      <StepHead kicker={roundKicker("Read the Room", r.mult)} title={r.prompt} />

      <Question title={words.own}>
        {r.sub === "scale" ? (
          <NumberPad prefix="own" value={own} onPick={setOwn} low={r.low} high={r.high} disabled={busy} />
        ) : (
          <Options {...shared} prefix="own" value={own} onPick={setOwn} />
        )}
      </Question>

      <Question
        title={words.guess}
        note={<p className="text-mute text-base">Your guess is scored against everyone else&apos;s answers, so just be honest.</p>}
      >
        {r.sub === "scale" ? (
          <NumberPad prefix="guess" value={guess} onPick={setGuess} low={r.low} high={r.high} disabled={busy} />
        ) : (
          <Options {...shared} prefix="guess" value={guess} onPick={setGuess} />
        )}
      </Question>

      {/* Pinned to the bottom: with ten players the two lists run past the screen. */}
      <Footer>
        {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
        <p className="text-mute text-center text-base" aria-live="polite">
          {ready ? "Happy with both? No take-backs." : own === null && guess === null ? "Answer both questions to lock in." : own === null ? "Question 1 still needs an answer." : "Now question 2: your guess."}
        </p>
        <button
          type="button"
          data-testid="read-submit"
          className="btn btn-gold btn-lg btn-block"
          disabled={!ready || busy}
          aria-busy={busy || undefined}
          onClick={submit}
        >
          {busy && <Spinner />}
          Lock it in
        </button>
      </Footer>
    </>
  );
}

export function ReadScreen({ room, view }: ScreenProps) {
  const r = view.round;
  if (!r || r.kind !== "read" || !r.my) return null;
  const my = r.my;

  if (my.own !== undefined) {
    return (
      <Locked wait={progressLine(view)}>
        <Chose label={r.sub === "who" ? "You think:" : r.sub === "scale" ? "Your rating:" : "Your answer:"}>{answerLabel(view, r, my.own)}</Chose>
        <Chose label="Your guess for the room:">{answerLabel(view, r, my.guess)}</Chose>
      </Locked>
    );
  }
  return <Form room={room} view={view} r={r} />;
}
