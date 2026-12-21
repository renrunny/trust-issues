"use client";

/** Straight Face: write a joke, vote for the best one, then work out whose it was. */

import { useId, useState, type FormEvent } from "react";
import type { RoomHandle } from "@/client/useRoom";
import { JOKE_MAX } from "@/game/constants";
import type { ClientView, FaceView, PublicPlayer, RoundView } from "@/game/types";
import { cx } from "@/components/ui";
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
  useSender,
  type ScreenProps,
} from "./parts";

type FaceRound = Extract<RoundView, { kind: "face" }>;
type My = NonNullable<FaceView["my"]>;

const LETTERS = "ABCDEFGHIJ";

function Write({ room, r }: { room: RoomHandle; r: FaceRound }) {
  const [text, setText] = useState("");
  const s = useSender(room.send);
  const inputId = useId();
  const typed = text.trim();
  const busy = s.busy !== null;
  const length = Array.from(text).length;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!typed || busy) return;
    void s.run("joke", { type: "joke", text: typed });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3.5" noValidate>
      <StepHead kicker={roundKicker("Straight Face", r.mult)} title={r.prompt} />
      <div className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className="text-lg font-extrabold">
          Make it funny
        </label>
        <textarea
          id={inputId}
          data-testid="joke-input"
          className="field resize-none leading-snug"
          rows={3}
          value={text}
          onChange={(e) => {
            setText(e.target.value.replace(/\n/g, " "));
            if (s.error) s.clear();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) submit(e);
          }}
          placeholder="Say it how you'd say it"
          maxLength={JOKE_MAX}
          enterKeyHint="send"
          autoComplete="off"
          aria-invalid={s.error ? true : undefined}
        />
        <div className="flex items-start justify-between gap-3">
          <p className="text-mute text-base">Nobody knows it&apos;s yours. Keep it that way.</p>
          <span className={cx("tabular shrink-0 text-base font-bold", length >= JOKE_MAX ? "text-gold" : "text-mute")} aria-label={`${length} of ${JOKE_MAX} characters`}>
            {length}/{JOKE_MAX}
          </span>
        </div>
        {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
      </div>
      <button type="submit" data-testid="joke-submit" className="btn btn-gold btn-lg btn-block" disabled={!typed || busy} aria-busy={busy || undefined}>
        {busy && <Spinner />}
        Lock it in
      </button>
    </form>
  );
}

function Vote({ room, view, r, my }: { room: RoomHandle; view: ClientView; r: FaceRound; my: My }) {
  const s = useSender(room.send);
  const options = r.options ?? [];
  if (my.vote !== undefined) {
    return (
      <Locked wait={progressLine(view)}>
        <Chose label="You laughed at:">{options.find((o) => o.id === my.vote)?.text ?? "a joke"}</Chose>
      </Locked>
    );
  }
  return (
    <>
      <StepHead kicker={roundKicker("Straight Face", r.mult)} title="Which one got you?" sub={r.prompt} />
      <div className="flex flex-col gap-2.5">
        {options.map((o, i) => (
          <Choice
            key={o.id}
            testId={`face-${o.id}`}
            className={cx(options.length > 5 && "choice-tight", o.mine && "is-mine")}
            lead={
              <span aria-hidden className="choice-key">
                {LETTERS[i]}
              </span>
            }
            tag={o.mine ? <span className="choice-tag">yours</span> : undefined}
            busy={s.busy === o.id}
            disabled={s.busy !== null || !!o.mine}
            onClick={() => void s.run(o.id, { type: "faceVote", option: o.id })}
          >
            {o.text}
          </Choice>
        ))}
      </div>
      {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
    </>
  );
}

function Guess({ room, view, r, my, me }: { room: RoomHandle; view: ClientView; r: FaceRound; my: My; me: PublicPlayer }) {
  const s = useSender(room.send);
  if (my.guess !== undefined) {
    return (
      <Locked wait={progressLine(view)}>
        <Chose label={my.author ? "Your cover story:" : "You suspect"}>{playerById(view, my.guess)?.name ?? "someone"}.</Chose>
      </Locked>
    );
  }
  const others = participantsOf(view).filter((p) => p.id !== me.id);
  return (
    <>
      <StepHead kicker={roundKicker("Straight Face", r.mult)} title="Who wrote the winner?" sub="Study their faces. One tap, no take-backs." />
      {my.author && (
        <p className="rat-note">
          <span aria-hidden>😐 </span>
          <strong>It was you.</strong> Point at someone else, and do not smile.
        </p>
      )}
      <ChoiceGrid count={others.length}>
        {others.map((p) => (
          <PlayerChoice
            key={p.id}
            testId={`guess-${p.id}`}
            player={p}
            className={others.length > 4 ? "choice-tight" : undefined}
            busy={s.busy === p.id}
            disabled={s.busy !== null}
            onClick={() => void s.run(p.id, { type: "faceGuess", target: p.id })}
          />
        ))}
      </ChoiceGrid>
      {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
    </>
  );
}

export function FaceScreen({ room, view, me }: ScreenProps) {
  const r = view.round;
  if (!r || r.kind !== "face" || !r.my) return null;
  const my = r.my;
  if (r.step === "write") {
    if (my.joke === undefined) return <Write room={room} r={r} />;
    return (
      <Locked wait={progressLine(view)}>
        <Chose label="Your joke:">{my.joke}</Chose>
      </Locked>
    );
  }
  if (r.step === "vote") return <Vote room={room} view={view} r={r} my={my} />;
  if (r.step === "guess") return <Guess room={room} view={view} r={r} my={my} me={me} />;
  return null;
}
