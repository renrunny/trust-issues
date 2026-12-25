"use client";

/**
 * Read the Room: your own answer first, then your guess at the room. One
 * question at a time; the ticket at the bottom keeps both, and lets you go
 * back to the first.
 */

import { useState } from "react";
import { useHandIn } from "@/client/useDraft";
import type { RoomHandle } from "@/client/useRoom";
import type { ClientView, RoundView } from "@/game/types";
import { cx } from "@/components/ui";
import { People, Person } from "./quick";
import { Footer } from "./Shell";
import { Choice, Chose, ErrorNote, Locked, playerById, progressLine, roundKicker, Spinner, Tick, useScrollTop, useSender, type ScreenProps } from "./parts";
import { Took } from "./words";

type Read = Extract<RoundView, { kind: "read" }>;
type Step = "own" | "guess";

const ASK: Record<Read["sub"], Record<Step, string>> = {
  poll: { own: "Your honest answer?", guess: "What will most people say?" },
  who: { own: "Your honest vote?", guess: "Who will win this vote?" },
  scale: { own: "You, honestly?", guess: "What's the room's average?" },
};

/** How a stored answer reads back: the option text, the player's name, or the number. */
function answerLabel(view: ClientView, r: Read, value: number | null | undefined, me = "you"): string {
  if (value === undefined || value === null) return "";
  if (r.sub === "scale") return `${value} out of 10`;
  if (r.sub === "who" && r.options[value] === view.me.id) return me;
  if (r.sub === "who") return playerById(view, r.options[value])?.name ?? "someone";
  return r.options[value] ?? "";
}

/** Ten big buttons, 1 to 10, in two rows of five, with the meaning of each end underneath. */
function NumberPad({ step, value, onPick, low, high, disabled }: { step: Step; value: number | null; onPick: (n: number) => void; low?: string; high?: string; disabled: boolean }) {
  return (
    <div className="read-scale">
      <div className="read-pad">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button key={n} type="button" data-testid={`${step}-${n}`} className={cx("btn padkey tabular", value === n && "is-on")} aria-pressed={value === n} disabled={disabled} onClick={() => onPick(n)}>
            {n}
            {value === n && <Tick className="pad-tick" />}
          </button>
        ))}
      </div>
      <div className="flex justify-between gap-6 text-base leading-tight font-bold">
        <span className="min-w-0">
          <strong className="text-gold">1:</strong> {low}
        </span>
        <span className="min-w-0 text-right">
          <strong className="text-gold">10:</strong> {high}
        </span>
      </div>
    </div>
  );
}

function Options({ view, r, step, value, onPick, disabled }: { view: ClientView; r: Read; step: Step; value: number | null; onPick: (n: number) => void; disabled: boolean }) {
  if (r.sub === "scale") return <NumberPad step={step} value={value} onPick={onPick} low={r.low} high={r.high} disabled={disabled} />;
  if (r.sub === "who")
    return (
      <People count={r.options.length}>
        {r.options.map((id, i) => {
          const p = playerById(view, id);
          if (!p) return null;
          return <Person key={id} testId={`${step}-${i}`} player={p} label={id === view.me.id ? "Me" : p.name} crowd={r.options.length} selected={value === i} disabled={disabled} onClick={() => onPick(i)} />;
        })}
      </People>
    );
  return (
    <div className="read-options">
      {r.options.map((label, i) => (
        <Choice key={i} testId={`${step}-${i}`} selected={value === i} disabled={disabled} onClick={() => onPick(i)}>
          {label}
        </Choice>
      ))}
    </div>
  );
}

function Form({ room, view, r }: { room: RoomHandle; view: ClientView; r: Read }) {
  const [step, setStep] = useState<Step>("own");
  const [own, setOwn] = useState<number | null>(null);
  const [guess, setGuess] = useState<number | null>(null);
  const s = useSender(room.send);
  const busy = s.busy !== null;
  const ready = own !== null && guess !== null;
  useScrollTop(step);

  const submit = () => s.run("read", { type: "read", own: own!, guess: guess! });
  useHandIn({ room, view, busy, ready, submit });

  return (
    <>
      <header>
        <p className={cx("text-gold text-sm font-extrabold tracking-[0.14em] uppercase", r.mult === 1 && !r.twist && "tiny-hide")}>{roundKicker("Read the Room", r)}</p>
        {/* The TV has it in full size. */}
        <p className="mt-1 text-lg leading-snug font-bold text-balance [overflow-wrap:anywhere]">{r.prompt}</p>
      </header>

      <section key={step} className="read-step animate-pop" aria-labelledby="read-ask">
        <h1 id="read-ask" className="quick-ask flex items-center gap-2.5">
          <span className="read-number" data-step={step}>
            {step === "own" ? 1 : 2}
          </span>
          {ASK[r.sub][step]}
        </h1>
        <Options
          view={view}
          r={r}
          step={step}
          value={step === "own" ? own : guess}
          disabled={busy}
          onPick={(n) => {
            if (step === "guess") return setGuess(n);
            setOwn(n);
            setStep("guess");
          }}
        />
      </section>

      <Footer>
        {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
        <div className="read-ticket" data-empty={own === null || undefined}>
          <button type="button" data-testid="own-change" disabled={own === null || step === "own" || busy} onClick={() => setStep("own")}>
            <span>You{own !== null && step === "guess" && ", tap to change"}</span>
            <strong>{own === null ? "?" : answerLabel(view, r, own, "Me")}</strong>
          </button>
          <button type="button" data-testid="room-change" disabled={own === null || step === "guess" || busy} onClick={() => setStep("guess")}>
            <span>The room</span>
            <strong>{guess === null ? "?" : answerLabel(view, r, guess, "Me")}</strong>
          </button>
        </div>
        <button type="button" data-testid="read-submit" className="btn btn-gold btn-lg btn-block" disabled={!ready || busy} aria-busy={busy || undefined} onClick={() => ready && !busy && void submit()}>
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
        <Took view={view} />
        <Chose label={r.sub === "who" ? "You think:" : r.sub === "scale" ? "Your rating:" : "Your answer:"}>{answerLabel(view, r, my.own, "yourself")}</Chose>
        <Chose label="Your guess for the room:">{answerLabel(view, r, my.guess)}</Chose>
      </Locked>
    );
  }
  return <Form room={room} view={view} r={r} />;
}
