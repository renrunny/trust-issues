"use client";

/** Trust Fall: bet on a brain from the category alone, then answer the question. */

import { POINTS } from "@/game/constants";
import { fmt } from "@/components/ui";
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
  StepHead,
  useSender,
  type ScreenProps,
} from "./parts";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

export function TrustScreen({ room, view, me }: ScreenProps) {
  const s = useSender(room.send);
  const r = view.round;
  if (!r || r.kind !== "trust" || !r.my) return null;
  const my = r.my;
  const busy = s.busy !== null;
  const bet = playerById(view, my.trust);
  const betName = my.trust === me.id ? "yourself" : (bet?.name ?? "someone");

  if (r.step === "trust") {
    if (my.trust !== undefined) {
      return (
        <Locked wait={progressLine(view)}>
          <Chose label="You're betting on">{betName}.</Chose>
        </Locked>
      );
    }
    // "Myself" always comes first, so it is in the same place every round.
    const people = participantsOf(view);
    const ordered = [...people.filter((p) => p.id === me.id), ...people.filter((p) => p.id !== me.id)];
    const tight = ordered.length > 4 ? "choice-tight" : undefined;
    return (
      <>
        <header className="flex flex-col gap-1">
          <p className="text-gold text-sm font-extrabold tracking-[0.14em] uppercase">{roundKicker("Trust Fall", r.mult)} · Category</p>
          <p className="font-display text-gold text-3xl font-extrabold text-balance [overflow-wrap:anywhere]">{r.category}</p>
          <h1 className="font-display mt-1 text-2xl font-extrabold">Whose brain do you trust?</h1>
        </header>
        <ChoiceGrid count={ordered.length}>
          {ordered.map((p) => (
            <PlayerChoice
              key={p.id}
              testId={`trust-${p.id}`}
              player={p}
              label={p.id === me.id ? "Myself" : p.name}
              className={tight}
              busy={s.busy === p.id}
              disabled={busy}
              onClick={() => void s.run(p.id, { type: "trust", target: p.id })}
            />
          ))}
        </ChoiceGrid>
        {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
        <p className="text-mute text-base">
          <strong className="text-paper">+{fmt(POINTS.trustPaid * r.mult)}</strong> if your pick gets it right. One tap, no take-backs.
        </p>
      </>
    );
  }

  if (r.step === "answer") {
    const options = r.options ?? [];
    if (my.choice !== undefined) {
      return (
        <Locked wait={progressLine(view)}>
          <Chose label="Your answer:">
            {LETTERS[my.choice] ?? ""}. {options[my.choice] ?? ""}
          </Chose>
          {my.trust !== undefined && <p className="text-mute">You bet on {betName}.</p>}
        </Locked>
      );
    }
    return (
      <>
        <StepHead kicker={`${roundKicker("Trust Fall", r.mult)} · ${r.category}`} title={r.question ?? "Answer the question on the TV"} />
        <div className="flex flex-col gap-2.5">
          {options.map((label, i) => (
            <Choice
              key={i}
              testId={`answer-${i}`}
              lead={
                <span aria-hidden className="choice-key">
                  {LETTERS[i] ?? i + 1}
                </span>
              }
              busy={s.busy === String(i)}
              disabled={busy}
              onClick={() => void s.run(String(i), { type: "answer", choice: i })}
            >
              <span className="sr-only">{LETTERS[i] ?? i + 1}: </span>
              {label}
            </Choice>
          ))}
        </div>
        {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
        <p className="text-mute text-base">
          {my.trust !== undefined && (
            <>
              You bet on <strong className="text-paper">{betName}</strong>.{" "}
            </>
          )}
          One tap, no take-backs.
        </p>
      </>
    );
  }

  return null;
}
