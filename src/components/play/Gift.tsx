"use client";

/** White Lie Elephant: look in your own box, talk it up (or down), then take somebody else's. */

import { useId } from "react";
import type { RoomHandle } from "@/client/useRoom";
import { PITCH_MAX, POINTS } from "@/game/constants";
import type { ClientView, GiftView, RoundView } from "@/game/types";
import { memberOf } from "@/components/cast/Character";
import { BoxArt } from "@/components/props";
import { cx, fmt } from "@/components/ui";
import { Choice, Chose, ErrorNote, Locked, participantsOf, playerById, progressLine, roundKicker, StepHead, useSender, type ScreenProps } from "./parts";
import { mid } from "./aside";
import { SaidChoice, SaidList, Took, WriteBox } from "./words";

type Gift = Extract<RoundView, { kind: "gift" }>;
type Mine = NonNullable<GiftView["my"]>;

/** What only this phone knows. Small enough to hide with a thumb. */
function MyBox({ my, mult, small }: { my: Mine; mult: number; small?: boolean }) {
  const { gift } = my;
  if (small) {
    return (
      <p className="text-mute text-center text-base">
        Your own box: <span aria-hidden>{gift.emoji} </span>
        <strong className="text-paper">{gift.name}</strong> ({gift.good ? "treasure" : "junk"})
      </p>
    );
  }
  return (
    <div className="card flex items-center gap-4 px-4 py-3.5" style={{ borderColor: gift.good ? "var(--color-mint)" : "var(--color-coral)" }}>
      <span aria-hidden className="text-6xl leading-none">
        {gift.emoji}
      </span>
      <div className="min-w-0">
        <p className={cx("text-sm font-extrabold tracking-[0.12em] uppercase", gift.good ? "text-mint" : "text-alert")}>{gift.good ? "Treasure" : "Junk"}</p>
        <p className="font-display text-xl leading-tight font-extrabold">{gift.name}</p>
        <p className="mt-1 text-base leading-snug">
          {gift.good
            ? `Worth ${fmt(POINTS.giftGood * mult)}, and yours if nobody takes it. Put them off.`
            : `Costs whoever ends up with it ${fmt(POINTS.giftJunk * mult)}. You get ${fmt(POINTS.giftSold * mult)} for each person who takes it. Sell it.`}
        </p>
      </div>
    </div>
  );
}

function Pitch({ room, view, r, my }: { room: RoomHandle; view: ClientView; r: Gift; my: Mine }) {
  const s = useSender(room.send);
  const linesId = useId();
  return (
    <div className="flex flex-col gap-3.5">
      <p className="text-gold text-sm font-extrabold tracking-[0.14em] uppercase">{roundKicker("White Lie Elephant", r)}</p>
      <MyBox my={my} mult={r.mult} />
      <WriteBox
        room={room}
        view={view}
        s={s}
        name="pitch"
        max={PITCH_MAX}
        label="What will you say about it?"
        placeholder="Anything. True or not."
        button="Say it"
        hint="Everyone will read this. Don't react."
        toAction={(text) => ({ type: "pitch", text })}
      />
      <section className="flex flex-col gap-2" aria-labelledby={linesId}>
        <h2 id={linesId} className="text-mute text-base font-bold">
          Or say one of these:
        </h2>
        {my.lines.map((line, i) => (
          <Choice key={line} testId={`pitch-${i}`} className="choice-tight wp-line" busy={s.busy === `line${i}`} disabled={s.busy !== null} onClick={() => void s.run(`line${i}`, { type: "pitch", text: line })}>
            “{line}”
          </Choice>
        ))}
      </section>
      {s.error && s.error.key !== "pitch" && <ErrorNote>{s.error.message}</ErrorNote>}
    </div>
  );
}

export function GiftScreen({ room, view, me }: ScreenProps) {
  const s = useSender(room.send);
  const r = view.round;
  if (!r || r.kind !== "gift" || !r.my) return null;
  const my = r.my;

  if (r.step === "pitch") {
    if (my.pitch === undefined) return <Pitch room={room} view={view} r={r} my={my} />;
    return (
      <Locked wait={progressLine(view)}>
        <Took view={view} />
        <Chose label="You said">“{my.pitch}”</Chose>
        <p className="text-mute">
          It&apos;s really {mid(my.gift.name)} <span aria-hidden>{my.gift.emoji}</span>
        </p>
      </Locked>
    );
  }

  if (my.take !== undefined) {
    return (
      <Locked wait={progressLine(view)}>
        <Chose label="You're taking">{playerById(view, my.take)?.name ?? "someone"}&apos;s box.</Chose>
        <p className="text-mute">No returns.</p>
      </Locked>
    );
  }

  const others = participantsOf(view).filter((p) => p.id !== me.id);
  const two = others.length > 4;
  return (
    <>
      <Took view={view} />
      <StepHead kicker={roundKicker("White Lie Elephant", r)} title="Whose box will you take?" sub="Question them first. One tap, no returns." />
      <SaidList count={others.length}>
        {others.map((p) => (
          <SaidChoice
            key={p.id}
            testId={`take-${p.id}`}
            player={p}
            said={r.pitches?.[p.id] && `“${r.pitches[p.id]}”`}
            silent="No comment"
            lead={<BoxArt color={memberOf(p.avatar).color} style={{ fontSize: two ? "1.6rem" : "2.6rem" }} />}
            busy={s.busy === p.id}
            disabled={s.busy !== null}
            onClick={() => void s.run(p.id, { type: "take", target: p.id })}
          />
        ))}
      </SaidList>
      {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
      <MyBox my={my} mult={r.mult} small />
    </>
  );
}
