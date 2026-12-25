"use client";

/** Trust Fall: bet on a brain from the category alone, then answer the question. */

import { POINTS } from "@/game/constants";
import { Avatar, cx, fmt } from "@/components/ui";
import { People, Person } from "./quick";
import {
  Choice,
  Chose,
  ErrorNote,
  Locked,
  participantsOf,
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
    // Everybody else in the order of the TV, and "Myself" first, so that it is in the same place every round.
    const people = participantsOf(view);
    const others = people.filter((p) => p.id !== me.id);
    const noself = r.twist === "noself";
    const ordered = noself ? others : [...people.filter((p) => p.id === me.id), ...others];
    return (
      <>
        <header>
          <p className={cx("text-gold text-sm font-extrabold tracking-[0.14em] uppercase", r.mult === 1 && !r.twist && "tiny-hide")}>{roundKicker("Trust Fall", r)}</p>
          <p className="short-hide mt-1 text-lg leading-tight font-bold">The question is about</p>
          <p className="font-display text-gold leading-[1.02] font-extrabold text-balance" style={{ fontSize: r.category.length > 14 ? "2.1rem" : "2.8rem" }}>
            {r.category}
          </p>
        </header>
        <section className="read-step">
          <div>
            <h1 className="quick-ask">Whose brain do you trust?</h1>
            <p className="mt-1 text-base">
              {noself ? <strong className="text-gold">No Egos this round: you can&apos;t pick yourself.</strong> : <>If they know it, you get <strong className="text-mint">+{fmt(POINTS.trustPaid * r.mult)}</strong>.</>}
            </p>
          </div>
          <People count={ordered.length}>
            {ordered.map((p) => (
              <Person key={p.id} testId={`trust-${p.id}`} player={p} label={p.id === me.id ? "Myself" : p.name} crowd={ordered.length} busy={s.busy === p.id} disabled={busy} onClick={() => void s.run(p.id, { type: "trust", target: p.id })} />
            ))}
          </People>
        </section>
        {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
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
        <StepHead kicker={`${roundKicker("Trust Fall", r)} · ${r.category}`} title={r.question ?? "Answer the question on the TV"} />
        <div className="read-options mt-auto">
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
        <p className="flex items-center justify-center gap-2 text-base font-bold">
          {bet && <Avatar index={bet.avatar} className="text-[1.1rem]" />}
          {my.trust === undefined ? "One tap, no take-backs." : my.trust === me.id ? "You're counting on yourself." : `You're counting on ${betName}.`}
        </p>
      </>
    );
  }

  return null;
}
