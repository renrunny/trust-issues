"use client";

/** Fib: write a lie, find the truth, hand out a heart, and (sometimes) hunt the Rat. */

import { useId, useState, type FormEvent, type ReactNode } from "react";
import type { RoomHandle } from "@/client/useRoom";
import { LIE_MAX, POINTS } from "@/game/constants";
import type { ClientView, FibView, PublicPlayer, RoundView } from "@/game/types";
import { BlankPrompt, cx } from "@/components/ui";
import {
  Choice,
  ChoiceGrid,
  Chose,
  ErrorNote,
  Locked,
  participantsOf,
  PlayerChoice,
  playerById,
  progressLine,
  roundKicker,
  Spinner,
  StepHead,
  useScrollTop,
  useSender,
  type ScreenProps,
} from "./parts";

type Fib = Extract<RoundView, { kind: "fib" }>;
type My = NonNullable<FibView["my"]>;

/** The Rat's private note. Ordinary text size on purpose: clear in the hand, dull from a metre away. */
function RatNote({ truth, children }: { truth?: string; children: ReactNode }) {
  return (
    <p className="rat-note">
      <span aria-hidden>🐀 </span>
      <strong>You are the Rat.</strong>
      {truth && (
        <>
          {" "}
          The real answer is <strong>{truth}</strong>.
        </>
      )}{" "}
      {children}
    </p>
  );
}

/** The sentence with its gap. */
function PromptCard({ r }: { r: Fib }) {
  return (
    <p className="card px-4 py-3 text-xl leading-snug font-bold [overflow-wrap:anywhere]">
      <BlankPrompt prompt={r.prompt} />
    </p>
  );
}

function Write({ room, r, my }: { room: RoomHandle; r: Fib; my: My }) {
  const [text, setText] = useState("");
  const s = useSender(room.send);
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();
  const typed = text.trim();
  const busy = s.busy !== null;
  const length = Array.from(text).length;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!typed || busy) return;
    void s.run("lie", { type: "lie", text: typed });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3.5" noValidate>
      <StepHead kicker={roundKicker(r.final ? "The Final Fib" : "Fib", r.mult)} title={r.category} />
      <PromptCard r={r} />
      {my.rat && <RatNote truth={my.truth}>Write a lie anyway. Nobody knows… yet.</RatNote>}

      <div className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className="text-lg font-extrabold">
          Your lie
        </label>
        <input
          id={inputId}
          data-testid="lie-input"
          className="field uppercase placeholder:normal-case"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (s.error) s.clear();
          }}
          placeholder="Fill in the blank"
          maxLength={LIE_MAX}
          enterKeyHint="send"
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          aria-describedby={s.error ? `${errorId} ${hintId}` : hintId}
          aria-invalid={s.error ? true : undefined}
        />
        <div className="flex items-start justify-between gap-3">
          <p id={hintId} className="text-mute text-base">
            Make it sound true. You score when people fall for it.
          </p>
          <span className={cx("tabular shrink-0 text-base font-bold", length >= LIE_MAX ? "text-gold" : "text-mute")} aria-label={`${length} of ${LIE_MAX} characters`}>
            {length}/{LIE_MAX}
          </span>
        </div>
        {s.error && <ErrorNote id={errorId}>{s.error.message}</ErrorNote>}
      </div>

      <button type="submit" data-testid="lie-submit" className="btn btn-gold btn-lg btn-block" disabled={!typed || busy} aria-busy={busy || undefined}>
        {s.busy === "lie" && <Spinner />}
        Lock in my lie
      </button>
      {!my.rat && (
        <button
          type="button"
          data-testid="lie-borrow"
          className="btn btn-ghost btn-block"
          disabled={busy}
          aria-busy={s.busy === "borrow" || undefined}
          onClick={() => void s.run("borrow", { type: "borrow" })}
        >
          {s.busy === "borrow" ? <Spinner /> : <span aria-hidden>🎁</span>}
          Stuck? Borrow a lie
          <span className="text-mute font-sans text-sm font-bold">{POINTS.borrowedShare === 0.5 ? "half points" : "fewer points"}</span>
        </button>
      )}
    </form>
  );
}

function Pick({ room, view, r, my }: { room: RoomHandle; view: ClientView; r: Fib; my: My }) {
  const s = useSender(room.send);
  const options = r.options ?? [];
  const busy = s.busy !== null;
  const tight = options.length > 6 ? "choice-tight" : undefined;
  const textOf = (id: string | undefined) => options.find((o) => o.id === id)?.text;
  // The heart question replaces the pick list in place: bring its heading into view.
  useScrollTop(my.pick !== undefined);

  if (my.pick !== undefined && my.liked !== undefined) {
    return (
      <Locked wait={progressLine(view)}>
        <Chose label={my.rat ? "Your cover:" : "You picked:"}>{textOf(my.pick) ?? "an answer"}</Chose>
        {my.liked === "" ? <p className="text-mute">No heart this time.</p> : <Chose label="Your ♥ went to:">{textOf(my.liked) ?? "a lie"}</Chose>}
      </Locked>
    );
  }

  if (my.pick === undefined) {
    return (
      <>
        <StepHead
          kicker={roundKicker(r.final ? "The Final Fib" : "Fib", r.mult)}
          title="Which one is true?"
          sub={
            <>
              <span className="text-paper block font-bold [overflow-wrap:anywhere]">
                <BlankPrompt prompt={r.prompt} />
              </span>
              <span className="mt-1 block">One tap locks it in. No take-backs.</span>
            </>
          }
        />
        {my.rat && <RatNote truth={my.truth}>Pick any answer as your cover. It scores nothing. Act natural.</RatNote>}
        <div className="flex flex-col gap-2.5">
          {options.map((o) => (
            <Choice
              key={o.id}
              testId={`pick-${o.id}`}
              className={cx(tight, o.mine && "is-mine")}
              busy={s.busy === `pick:${o.id}`}
              disabled={busy || !!o.mine}
              tag={o.mine ? <span className="choice-tag">your lie</span> : undefined}
              onClick={() => void s.run(`pick:${o.id}`, { type: "pick", option: o.id })}
            >
              {o.text}
            </Choice>
          ))}
        </div>
        {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
      </>
    );
  }

  const others = options.filter((o) => !o.mine);
  return (
    <>
      <StepHead
        kicker="One more thing"
        title={
          <>
            Give a <span className="text-coral">♥</span> to the best lie
          </>
        }
        sub="Funniest, boldest, most shameless. Your call."
      />
      <div className="flex flex-col gap-2.5">
        {others.map((o) => (
          <Choice
            key={o.id}
            testId={`heart-${o.id}`}
            className={tight}
            lead={
              <span aria-hidden className="text-coral text-xl leading-none">
                ♥
              </span>
            }
            tag={o.id === my.pick ? <span className="choice-tag">your pick</span> : undefined}
            busy={s.busy === `heart:${o.id}`}
            disabled={busy}
            onClick={() => void s.run(`heart:${o.id}`, { type: "like", option: o.id })}
          >
            {o.text}
          </Choice>
        ))}
        <Choice
          testId="heart-skip"
          className={cx("btn-ghost choice-center", tight)}
          busy={s.busy === "heart:"}
          disabled={busy}
          onClick={() => void s.run("heart:", { type: "like", option: "" })}
        >
          No heart this time
        </Choice>
      </div>
      {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
    </>
  );
}

function RatVote({ room, view, r, my, me }: { room: RoomHandle; view: ClientView; r: Fib; my: My; me: PublicPlayer }) {
  const s = useSender(room.send);
  const busy = s.busy !== null;

  if (my.ratVote !== undefined) {
    return (
      <Locked wait={progressLine(view)}>
        <Chose label="You accused">{playerById(view, my.ratVote)?.name ?? "someone"}.</Chose>
      </Locked>
    );
  }

  const ids = r.suspects ?? r.participants;
  const suspects = participantsOf(view).filter((p) => ids.includes(p.id) && p.id !== me.id);
  return (
    <>
      <StepHead kicker="There was a Rat" title="Who was the Rat?" sub="Someone knew the real answer all along. One tap, no take-backs." />
      {my.rat && <RatNote>Accuse someone else. Blend in.</RatNote>}
      <ChoiceGrid count={suspects.length}>
        {suspects.map((p) => (
          <PlayerChoice
            key={p.id}
            testId={`rat-${p.id}`}
            player={p}
            className={suspects.length > 4 ? "choice-tight" : undefined}
            busy={s.busy === p.id}
            disabled={busy}
            onClick={() => void s.run(p.id, { type: "ratVote", target: p.id })}
          />
        ))}
      </ChoiceGrid>
      {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
    </>
  );
}

export function FibScreen({ room, view, me }: ScreenProps) {
  const r = view.round;
  if (!r || r.kind !== "fib" || !r.my) return null;
  const my = r.my;

  if (r.step === "write") {
    if (my.lie !== undefined) {
      return (
        <Locked wait={progressLine(view)}>
          <Chose label={my.borrowed ? "Your borrowed lie:" : "Your lie:"}>{my.lie}</Chose>
        </Locked>
      );
    }
    return <Write room={room} r={r} my={my} />;
  }
  if (r.step === "pick") return <Pick room={room} view={view} r={r} my={my} />;
  if (r.step === "ratVote") return <RatVote room={room} view={view} r={r} my={my} me={me} />;
  return null;
}
