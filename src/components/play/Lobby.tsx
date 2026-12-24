"use client";

/** Lobby and prophecy: the two screens before the show starts. */

import { saveAvatar } from "@/client/storage";
import { AVATAR_COUNT, MIN_PLAYERS } from "@/game/constants";
import type { PublicPlayer } from "@/game/types";
import { Character, memberOf } from "@/components/cast/Character";
import { Avatar, cx, PlayerTag } from "@/components/ui";
import { Secrets } from "./Secrets";
import {
  ChoiceGrid,
  Chose,
  ErrorNote,
  HowtoSwitch,
  Locked,
  PlayerChoice,
  playerById,
  progressLine,
  seatedPlayers,
  StepHead,
  useSender,
  type ScreenProps,
} from "./parts";

/** Every character there is. One each: whoever taps first gets it. */
function Wardrobe({ me, players, busy, onPick }: { me: PublicPlayer; players: PublicPlayer[]; busy: string | null; onPick: (index: number) => void }) {
  const wearer = new Map(players.map((p) => [p.avatar, p]));
  return (
    <section aria-labelledby="wardrobe" className="card animate-rise flex flex-col gap-3 p-4">
      <h2 id="wardrobe" className="font-display text-xl font-extrabold">
        Pick your character
      </h2>
      <div role="radiogroup" aria-labelledby="wardrobe" className="wardrobe">
        {Array.from({ length: AVATAR_COUNT }, (_, i) => {
          const owner = wearer.get(i);
          const mine = i === me.avatar;
          const taken = !!owner && !mine;
          const name = memberOf(i).name;
          return (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={mine}
              aria-label={taken ? `${name}, taken by ${owner.name}` : name}
              data-testid={`avatar-${i}`}
              className={cx("wardrobe-item", mine && "is-mine")}
              disabled={taken}
              aria-busy={busy === `avatar-${i}` || undefined}
              onClick={() => {
                if (busy === null && !mine) onPick(i);
              }}
            >
              <Avatar index={i} mood={mine ? "happy" : "idle"} dim={taken} ring={mine ? "var(--color-gold)" : undefined} />
              <span className="wardrobe-name">{taken ? owner.name : name}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function Lobby({ room, view, me }: ScreenProps) {
  const s = useSender(room.send);
  const players = seatedPlayers(view);
  const others = players.filter((p) => p.id !== me.id);
  const watchers = view.players.length - players.length;
  const missing = Math.max(0, MIN_PLAYERS - players.length);

  const pick = async (index: number) => {
    const res = await s.run(`avatar-${index}`, { type: "avatar", index });
    // Next time this phone joins a room, it asks for the same one.
    if (res.ok) saveAvatar(index);
  };

  return (
    <>
      <section className="animate-rise flex flex-col items-center gap-1 pt-1 text-center">
        <h1 className="font-display text-4xl font-extrabold [overflow-wrap:anywhere]">You&apos;re in, {me.name}.</h1>
        {/* Keyed on the character so a new one pops in. */}
        <div key={me.avatar} className="animate-pop flex flex-col items-center">
          <Character index={me.avatar} mood="wave" style={{ fontSize: "9rem" }} />
          <p className="text-mute text-lg">
            Tonight you are <strong className="font-display text-gold text-xl font-extrabold">{memberOf(me.avatar).name}</strong>.
          </p>
        </div>
      </section>

      <p className="card animate-rise px-4 py-3.5 text-center text-lg">
        <span aria-hidden>👀 </span>
        <strong>Watch the TV.</strong> The host starts the game when everyone is in.
      </p>

      <Secrets room={room} view={view} me={me} />
      <Wardrobe me={me} players={players} busy={s.busy} onPick={(i) => void pick(i)} />
      {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
      <HowtoSwitch room={room} me={me} />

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
