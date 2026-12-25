"use client";

/** Wrong Memo: answer the question on this phone (which may not be everyone's), then find the odd one out. */

import type { RoomHandle } from "@/client/useRoom";
import { MEMO_MAX, NOBODY } from "@/game/constants";
import type { ClientView, MemoView, RoundView } from "@/game/types";
import { TwistBadge } from "@/components/twists";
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
import { SaidChoice, SaidList, Took, WriteBox } from "./words";

type Memo = Extract<RoundView, { kind: "memo" }>;

function Write({ room, view, r, my }: { room: RoomHandle; view: ClientView; r: Memo; my: NonNullable<MemoView["my"]> }) {
  const s = useSender(room.send);
  return (
    <div className="flex flex-col gap-3.5">
      {/* Nothing here may hint that another question exists on another phone, beyond the rules everybody knows. */}
      <StepHead kicker={roundKicker("Wrong Memo", r)} title={my.question} sub="Answer honestly. Read nothing out." />
      <WriteBox
        room={room}
        view={view}
        s={s}
        name="memo"
        max={MEMO_MAX}
        label="Your answer"
        hideLabel
        placeholder="Your answer"
        button="Hand it in"
        hint="Everyone will see it. Short is good."
        toAction={(text) => ({ type: "memo", text })}
      />
    </div>
  );
}

export function MemoScreen({ room, view, me }: ScreenProps) {
  const s = useSender(room.send);
  const r = view.round;
  if (!r || r.kind !== "memo" || !r.my) return null;
  const my = r.my;

  if (r.step === "write") {
    if (my.answer === undefined) return <Write room={room} view={view} r={r} my={my} />;
    return (
      <Locked wait={progressLine(view)}>
        <Took view={view} />
        <Chose label="Your answer:">{my.answer}</Chose>
      </Locked>
    );
  }

  if (my.vote !== undefined) {
    return (
      <Locked wait={progressLine(view)}>
        <Chose label="You accused">{my.vote === NOBODY ? "nobody" : (playerById(view, my.vote)?.name ?? "someone")}.</Chose>
      </Locked>
    );
  }

  const maybe = r.twist === "clean";
  const others = participantsOf(view).filter((p) => p.id !== me.id);
  return (
    <>
      <Took view={view} />
      <StepHead kicker={roundKicker("Wrong Memo", r)} title="Who got the wrong memo?" sub={maybe ? "Somebody. Or nobody at all. One tap, no take-backs." : "Talk it out first. One tap, no take-backs."} />
      {my.odd && (
        <div className="rat-note wp-note" data-testid="memo-odd">
          <strong>Awkward. It was you. Your question was:</strong>
          <span className="text-gold font-bold">“{my.question}”</span>
          <span>Accuse somebody else. Act natural.</span>
        </div>
      )}
      <SaidList count={others.length}>
        {others.map((p) => (
          <SaidChoice
            key={p.id}
            testId={`memo-${p.id}`}
            player={p}
            said={r.answers?.[p.id]}
            silent="Said nothing"
            busy={s.busy === p.id}
            disabled={s.busy !== null}
            onClick={() => void s.run(p.id, { type: "memoVote", target: p.id })}
          />
        ))}
      </SaidList>
      {maybe && (
        <Choice testId="memo-nobody" lead={<TwistBadge id="clean" className="text-[1.3em]" />} busy={s.busy === NOBODY} disabled={s.busy !== null} onClick={() => void s.run(NOBODY, { type: "memoVote", target: NOBODY })}>
          Nobody. It&apos;s a clean slate.
        </Choice>
      )}
      {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
    </>
  );
}
