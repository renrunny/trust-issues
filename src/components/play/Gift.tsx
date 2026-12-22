"use client";

/** White Lie Elephant: look in your own box, talk it up (or down), then take somebody else's. */

import { useId, useState, type FormEvent } from "react";
import type { RoomHandle } from "@/client/useRoom";
import { PITCH_MAX, POINTS } from "@/game/constants";
import type { GiftView, RoundView } from "@/game/types";
import { memberOf } from "@/components/cast/Character";
import { BoxArt } from "@/components/props";
import { cx, fmt } from "@/components/ui";
import { Choice, Chose, ErrorNote, Locked, participantsOf, playerById, progressLine, roundKicker, Spinner, StepHead, useSender, type ScreenProps } from "./parts";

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

function Pitch({ room, r, my }: { room: RoomHandle; r: Gift; my: Mine }) {
  const [text, setText] = useState("");
  const s = useSender(room.send);
  const inputId = useId();
  const typed = text.trim();
  const busy = s.busy !== null;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!typed || busy) return;
    void s.run("own", { type: "pitch", text: typed });
  }

  return (
    <>
      <StepHead kicker={roundKicker("White Lie Elephant", r.mult)} title="This is your box" sub="Only you can see what's in it. Don't react." />
      <MyBox my={my} mult={r.mult} />
      <form onSubmit={submit} className="flex flex-col gap-2.5" noValidate>
        <label htmlFor={inputId} className="font-display text-xl font-extrabold">
          What will you say about it?
        </label>
        <input
          id={inputId}
          data-testid="pitch-input"
          className="field"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (s.error) s.clear();
          }}
          placeholder="Anything. True or not."
          maxLength={PITCH_MAX}
          enterKeyHint="send"
          autoComplete="off"
          aria-invalid={s.error ? true : undefined}
        />
        <button type="submit" data-testid="pitch-submit" className="btn btn-gold btn-lg btn-block" disabled={!typed || busy} aria-busy={s.busy === "own" || undefined}>
          {s.busy === "own" && <Spinner />}
          Say it
        </button>
      </form>
      <section className="flex flex-col gap-2.5" aria-labelledby={`${inputId}-lines`}>
        <h2 id={`${inputId}-lines`} className="text-mute text-base font-bold">
          Or say one of these:
        </h2>
        {my.lines.map((line, i) => (
          <Choice key={line} testId={`pitch-${i}`} busy={s.busy === `line${i}`} disabled={busy} onClick={() => void s.run(`line${i}`, { type: "pitch", text: line })}>
            “{line}”
          </Choice>
        ))}
      </section>
      {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
    </>
  );
}

export function GiftScreen({ room, view, me }: ScreenProps) {
  const s = useSender(room.send);
  const r = view.round;
  if (!r || r.kind !== "gift" || !r.my) return null;
  const my = r.my;

  if (r.step === "pitch") {
    if (my.pitch === undefined) return <Pitch room={room} r={r} my={my} />;
    return (
      <Locked wait={progressLine(view)}>
        <Chose label="You said">“{my.pitch}”</Chose>
        <p className="text-mute">
          It&apos;s really {my.gift.name.toLowerCase()} <span aria-hidden>{my.gift.emoji}</span>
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
  return (
    <>
      <StepHead kicker={roundKicker("White Lie Elephant", r.mult)} title="Whose box will you take?" sub="More than one of you can take the same one. Question people first." />
      <div className="grid gap-2.5">
        {others.map((p) => (
          <Choice
            key={p.id}
            testId={`take-${p.id}`}
            lead={<BoxArt color={memberOf(p.avatar).color} style={{ fontSize: "2.5rem" }} />}
            busy={s.busy === p.id}
            disabled={s.busy !== null}
            onClick={() => void s.run(p.id, { type: "take", target: p.id })}
          >
            {p.name}
            <span className="text-mute block font-sans text-base leading-snug font-bold">{r.pitches?.[p.id] ? `“${r.pitches[p.id]}”` : "Says nothing. Hmm."}</span>
          </Choice>
        ))}
      </div>
      {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
      <MyBox my={my} mult={r.mult} small />
    </>
  );
}
