"use client";

/** Straight Face: write a joke, vote for the best one, then work out whose it was. */

import type { RoomHandle } from "@/client/useRoom";
import { JOKE_MAX } from "@/game/constants";
import { countWords, wordLimit } from "@/game/twists";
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
  StepHead,
  useSender,
  type ScreenProps,
} from "./parts";
import { Took, WriteBox } from "./words";

type FaceRound = Extract<RoundView, { kind: "face" }>;
type My = NonNullable<FaceView["my"]>;

const LETTERS = "ABCDEFGHIJ";

/** Three slips, one for each word. Whatever doesn't fit has to go. */
function WordSlips({ text, limit }: { text: string; limit: number }) {
  const words = text.split(/\s+/).filter(Boolean);
  const over = words.length - limit;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="wp-words" aria-hidden>
        {Array.from({ length: limit }, (_, i) => (
          <span key={i} className="wp-word" data-full={i < words.length}>
            {words[i] ?? i + 1}
          </span>
        ))}
      </div>
      <p role="status" className={cx("text-base leading-snug font-bold", over > 0 ? "text-alert" : "text-mute")}>
        {over > 0 ? (
          <>
            {words.length} words. No room for “{words.slice(limit).join(" ")}”.
          </>
        ) : (
          `${words.length} of ${limit} words`
        )}
      </p>
    </div>
  );
}

const COUNT = ["No", "One", "Two", "Three", "Four"];

function Write({ room, view, r }: { room: RoomHandle; view: ClientView; r: FaceRound }) {
  const s = useSender(room.send);
  const limit = wordLimit(r.twist);
  return (
    <div className="flex flex-col gap-3.5">
      <StepHead kicker={roundKicker("Straight Face", r.mult)} title={r.prompt} sub={limit ? <strong className="text-paper">{COUNT[limit]} words. Not one more.</strong> : undefined} />
      <WriteBox
        room={room}
        view={view}
        s={s}
        name="joke"
        max={JOKE_MAX}
        label="Your joke"
        hideLabel
        placeholder={limit ? "Three words" : "Make it funny"}
        rows={limit ? 1 : 3}
        button="Lock it in"
        hint="Nobody knows it's yours. Keep it that way."
        toAction={(text) => ({ type: "joke", text })}
        ready={limit ? (text) => countWords(text) <= limit : undefined}
        refusal={(text) => {
          const over = countWords(text) - (limit ?? 0);
          return `${COUNT[limit ?? 3]} words. Drop ${over === 1 ? "one" : over}.`;
        }}
        extra={limit ? (text) => <WordSlips text={text} limit={limit} /> : undefined}
      />
    </div>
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
      <Took view={view} />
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
        <div className="rat-note wp-note">
          <strong>It was you.</strong>
          <span>Point at somebody else. Do not smile.</span>
        </div>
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
    if (my.joke === undefined) return <Write room={room} view={view} r={r} />;
    return (
      <Locked wait={progressLine(view)}>
        <Took view={view} />
        <Chose label="Your joke:">{my.joke}</Chose>
      </Locked>
    );
  }
  if (r.step === "vote") return <Vote room={room} view={view} r={r} my={my} />;
  if (r.step === "guess") return <Guess room={room} view={view} r={r} my={my} me={me} />;
  return null;
}
