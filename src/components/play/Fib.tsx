"use client";

/** Fib: write a lie, find the truth, hand out a heart, and (sometimes) hunt the Rat. */

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { RoomHandle } from "@/client/useRoom";
import { LIE_MAX } from "@/game/constants";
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
  type Sender,
} from "./parts";
import { Took, WriteBox } from "./words";

type Fib = Extract<RoundView, { kind: "fib" }>;
type My = NonNullable<FibView["my"]>;

/** As on the TV. */
const LETTERS = "ABCDEFGHIJKLMN";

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

/** Three ready-made lies on a sheet. Any of them pays half, and none of them pays pride. */
function Borrow({ offers, s, onPick, onClose }: { offers: readonly string[]; s: Sender; onPick: (choice: number) => void; onClose: () => void }) {
  const sheet = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const el = sheet.current;
    if (el && !el.open) el.showModal();
  }, []);
  const busy = s.busy !== null;
  return (
    <dialog ref={sheet} className="wp-sheet" aria-labelledby={titleId} data-testid="borrow-sheet" onClose={onClose} onClick={(e) => e.target === e.currentTarget && sheet.current?.close()}>
      <div className="flex flex-col gap-3">
        <h2 id={titleId} className="font-display text-[1.6rem] leading-tight font-extrabold text-balance">
          Stuck? Borrow a lie. <span className="text-gold block">It pays half.</span>
        </h2>
        {offers.map((lie, i) => (
          <button key={lie} type="button" data-testid={`borrow-${i}`} className="wp-lie" disabled={busy && s.busy !== `borrow-${i}`} aria-busy={s.busy === `borrow-${i}` || undefined} onClick={() => !busy && onPick(i)}>
            {lie}
            {s.busy === `borrow-${i}` && <Spinner />}
          </button>
        ))}
        {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
        <button type="button" data-testid="borrow-back" className="btn btn-ghost btn-block" onClick={() => sheet.current?.close()}>
          I&apos;ll write my own
        </button>
      </div>
    </dialog>
  );
}

function Write({ room, view, r, my }: { room: RoomHandle; view: ClientView; r: Fib; my: My }) {
  const s = useSender(room.send);
  const [asked, setAsked] = useState(false);
  const busy = s.busy !== null;

  async function borrow() {
    if (busy) return;
    // They keep the same three all round, so there is nothing to ask for twice.
    if (my.offers) return setAsked(true);
    const res = await s.run("borrow", { type: "borrow" });
    if (res.ok) setAsked(true);
  }

  return (
    <div className="flex flex-col gap-3.5">
      <p className="text-gold text-sm font-extrabold tracking-[0.14em] uppercase">{roundKicker(`${r.final ? "The Final Fib" : "Fib"} · ${r.category}`, r.mult)}</p>
      {my.rat && <RatNote truth={my.truth}>Write a lie anyway. Nobody knows… yet.</RatNote>}
      <WriteBox
        room={room}
        view={view}
        s={s}
        name="lie"
        max={LIE_MAX}
        label="Your lie"
        hideLabel
        placeholder="Your lie"
        button="Lock in my lie"
        hint="Make it sound true. You score when people fall for it."
        toAction={(text) => ({ type: "lie", text })}
        capitals
        onText={(typed) => (
          <h1 className="wp-prompt" data-long={r.prompt.length > 95}>
            <BlankPrompt prompt={r.prompt} fill={typed ? typed.toUpperCase() : undefined} fillClassName="wp-strip" />
          </h1>
        )}
      >
        {!my.rat && (
          <>
            <button type="button" data-testid="lie-borrow" className="btn btn-ghost btn-block" disabled={busy} aria-busy={s.busy === "borrow" || undefined} aria-haspopup="dialog" onClick={() => void borrow()}>
              {s.busy === "borrow" && <Spinner />}
              Stuck? Borrow a lie
              <span className="text-gold font-sans text-base font-bold">half pay</span>
            </button>
            {s.error?.key === "borrow" && <ErrorNote>{s.error.message}</ErrorNote>}
          </>
        )}
      </WriteBox>
      {asked && my.offers && <Borrow offers={my.offers} s={s} onPick={(choice) => void s.run(`borrow-${choice}`, { type: "borrow", choice })} onClose={() => setAsked(false)} />}
    </div>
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
        <Took view={view} />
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
          {options.map((o, i) => (
            <Choice
              key={o.id}
              testId={`pick-${o.id}`}
              lead={
                <span aria-hidden className="choice-key">
                  {LETTERS[i]}
                </span>
              }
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
          <Took view={view} />
          <Chose label={my.borrowed ? "Your borrowed lie:" : "Your lie:"}>{my.lie}</Chose>
        </Locked>
      );
    }
    return <Write room={room} view={view} r={r} my={my} />;
  }
  if (r.step === "pick") return <Pick room={room} view={view} r={r} my={my} />;
  if (r.step === "ratVote") return <RatVote room={room} view={view} r={r} my={my} me={me} />;
  return null;
}
