"use client";

/** Wrong Memo: answer the question on this phone (which may not be everyone's), then find the odd one out. */

import { useId, useState, type FormEvent } from "react";
import type { RoomHandle } from "@/client/useRoom";
import { MEMO_MAX } from "@/game/constants";
import type { MemoView, RoundView } from "@/game/types";
import {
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
  useSender,
  type ScreenProps,
} from "./parts";

type Memo = Extract<RoundView, { kind: "memo" }>;

function Write({ room, r, my }: { room: RoomHandle; r: Memo; my: NonNullable<MemoView["my"]> }) {
  const [text, setText] = useState("");
  const s = useSender(room.send);
  const inputId = useId();
  const typed = text.trim();
  const busy = s.busy !== null;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!typed || busy) return;
    void s.run("memo", { type: "memo", text: typed });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3.5" noValidate>
      {/* Nothing here may hint that another question exists on another phone, beyond the rules everybody knows. */}
      <StepHead kicker={roundKicker("Wrong Memo", r.mult)} title={my.question} sub="Answer honestly. Don't read this out." />
      <label htmlFor={inputId} className="sr-only">
        Your answer
      </label>
      <input
        id={inputId}
        data-testid="memo-input"
        className="field"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (s.error) s.clear();
        }}
        placeholder="Your answer"
        maxLength={MEMO_MAX}
        enterKeyHint="send"
        autoComplete="off"
        autoCorrect="off"
        aria-invalid={s.error ? true : undefined}
      />
      {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
      <button type="submit" data-testid="memo-submit" className="btn btn-gold btn-lg btn-block" disabled={!typed || busy} aria-busy={busy || undefined}>
        {busy && <Spinner />}
        Hand it in
      </button>
      <p className="text-mute text-center text-base">Everyone will see your answer. Short is good.</p>
    </form>
  );
}

export function MemoScreen({ room, view, me }: ScreenProps) {
  const s = useSender(room.send);
  const r = view.round;
  if (!r || r.kind !== "memo" || !r.my) return null;
  const my = r.my;

  if (r.step === "write") {
    if (my.answer === undefined) return <Write room={room} r={r} my={my} />;
    return (
      <Locked wait={progressLine(view)}>
        <Chose label="Your answer:">{my.answer}</Chose>
      </Locked>
    );
  }

  if (my.vote !== undefined) {
    return (
      <Locked wait={progressLine(view)}>
        <Chose label="You accused">{playerById(view, my.vote)?.name ?? "someone"}.</Chose>
      </Locked>
    );
  }

  const others = participantsOf(view).filter((p) => p.id !== me.id);
  return (
    <>
      <StepHead kicker={roundKicker("Wrong Memo", r.mult)} title="Who got the wrong memo?" sub="Talk it out first. One tap, no take-backs." />
      {my.odd && (
        <p className="rat-note">
          <span aria-hidden>📎 </span>
          <strong>Awkward. It was you.</strong> You were asked: {my.question} Accuse someone else and act natural.
        </p>
      )}
      <ChoiceGrid count={others.length}>
        {others.map((p) => (
          <PlayerChoice
            key={p.id}
            testId={`memo-${p.id}`}
            player={p}
            className={others.length > 4 ? "choice-tight" : undefined}
            busy={s.busy === p.id}
            disabled={s.busy !== null}
            onClick={() => void s.run(p.id, { type: "memoVote", target: p.id })}
          />
        ))}
      </ChoiceGrid>
      {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
    </>
  );
}
