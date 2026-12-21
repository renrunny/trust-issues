"use client";

/** Lobby and prophecy: the two screens before the show starts. */

import { MIN_PLAYERS } from "@/game/constants";
import { Character, memberOf } from "@/components/cast/Character";
import { PlayerTag } from "@/components/ui";
import {
  ChoiceGrid,
  Chose,
  ErrorNote,
  Locked,
  PlayerChoice,
  playerById,
  progressLine,
  seatedPlayers,
  Spinner,
  StepHead,
  useSender,
  type ScreenProps,
} from "./parts";

export function Lobby({ room, view, me }: ScreenProps) {
  const s = useSender(room.send);
  const players = seatedPlayers(view);
  const others = players.filter((p) => p.id !== me.id);
  const watchers = view.players.length - players.length;
  const missing = Math.max(0, MIN_PLAYERS - players.length);
  const changing = s.busy === "avatar";

  return (
    <>
      <section className="animate-rise flex flex-col items-center gap-3 pt-2 text-center">
        <h1 className="font-display text-4xl font-extrabold [overflow-wrap:anywhere]">You&apos;re in, {me.name}.</h1>
        {/* Keyed on the character so a new one pops in. */}
        <div key={me.avatar} className="animate-pop flex flex-col items-center">
          <Character index={me.avatar} mood="wave" style={{ fontSize: "10rem" }} />
          <p className="text-mute text-lg">
            Tonight you are <strong className="font-display text-gold text-xl font-extrabold">{memberOf(me.avatar).name}</strong>.
          </p>
        </div>
        <button
          type="button"
          data-testid="avatar-change"
          className="btn btn-ghost"
          onClick={() => void s.run("avatar", { type: "avatar" })}
          disabled={changing}
          aria-busy={changing || undefined}
        >
          {changing ? <Spinner /> : <span aria-hidden>🎲</span>}
          Be someone else
        </button>
        {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
      </section>

      <p className="card animate-rise px-4 py-3.5 text-center text-lg">
        <span aria-hidden>👀 </span>
        <strong>Watch the TV.</strong> The host starts the game when everyone is in.
      </p>

      <section className="flex flex-col gap-2.5" aria-labelledby="lobby-others">
        <h2 id="lobby-others" className="text-mute text-sm font-extrabold tracking-[0.14em] uppercase">
          {others.length === 0 ? "Also here" : `Also here (${others.length})`}
        </h2>
        {others.length === 0 ? (
          <p className="text-mute text-base">Nobody else yet. You are early. Enjoy the power.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {others.map((p) => (
              <li key={p.id} className="pill who-chip animate-pop">
                <PlayerTag avatar={p.avatar} name={p.name} dim={!p.connected} />
              </li>
            ))}
          </ul>
        )}
        {missing > 0 && (
          <p className="text-mute text-base">
            The game needs {MIN_PLAYERS} players. {missing === 1 ? "One more to go." : `${missing} more to go.`}
          </p>
        )}
        {watchers > 0 && (
          <p className="text-mute text-base">{watchers === 1 ? "1 person is watching from the audience." : `${watchers} people are watching from the audience.`}</p>
        )}
      </section>
    </>
  );
}

export function Prophecy({ room, view, me }: ScreenProps) {
  const s = useSender(room.send);
  const players = seatedPlayers(view);
  const myVote = view.prophecy?.myVote;

  if (myVote !== undefined) {
    const doomed = playerById(view, myVote);
    const who = myVote === me.id ? "yourself" : (doomed?.name ?? "someone");
    return (
      <Locked wait={progressLine(view)}>
        <Chose label="You doomed">{who}.</Chose>
        <p className="text-mute">It changes nothing… probably.</p>
      </Locked>
    );
  }

  return (
    <>
      <StepHead
        kicker="The prophecy"
        title="Who is doomed to finish last?"
        sub="One tap, no take-backs. It never affects the score."
      />
      <ChoiceGrid count={players.length}>
        {players.map((p) => (
          <PlayerChoice
            key={p.id}
            testId={`prophecy-${p.id}`}
            player={p}
            label={p.id === me.id ? `${p.name} (you)` : p.name}
            className={players.length > 4 ? "choice-tight" : undefined}
            busy={s.busy === p.id}
            disabled={s.busy !== null}
            onClick={() => void s.run(p.id, { type: "prophecy", target: p.id })}
          />
        ))}
      </ChoiceGrid>
      {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
    </>
  );
}
