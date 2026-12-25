"use client";

/** Lobby and prophecy: the two screens before the show starts. */

import type { CSSProperties } from "react";
import { saveAvatar } from "@/client/storage";
import { AVATAR_COUNT, MIN_PLAYERS } from "@/game/constants";
import type { PublicPlayer } from "@/game/types";
import { Character, memberOf } from "@/components/cast/Character";
import { Avatar, cx, PlayerTag } from "@/components/ui";
import { Secrets, stillAsking } from "./Secrets";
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
              <span className={cx("wardrobe-name", taken && "truncate")}>{taken ? owner.name : name}</span>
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
  const asking = stillAsking(view);
  const told = view.me.secrets?.length ?? 0;
  // A name in one piece is worth more than a big one.
  const longest = Math.max(...me.name.split(" ").map((word) => word.length));

  const pick = async (index: number) => {
    const res = await s.run(`avatar-${index}`, { type: "avatar", index });
    // Next time this phone joins a room, it asks for the same one.
    if (res.ok) saveAvatar(index);
  };

  return (
    <>
      {/* One thing at a time: Polly says hello herself for as long as she has questions. */}
      {asking ? (
        <Secrets room={room} view={view} me={me} />
      ) : (
        <section className="hello animate-rise" style={{ "--tone": memberOf(me.avatar).color } as CSSProperties}>
          {/* Keyed on the character so a new one pops in. */}
          <span key={me.avatar} className="hello-face animate-pop shrink-0">
            <Character index={me.avatar} mood="wave" />
          </span>
          <div className="min-w-0 self-center pb-3">
            <h1 className="font-display leading-[1.05] font-extrabold [overflow-wrap:anywhere]" style={{ fontSize: longest <= 9 ? "1.6rem" : longest <= 12 ? "1.35rem" : "1.15rem" }}>
              You&apos;re in, {me.name}.
            </h1>
            {told > 0 ? (
              <p className="mt-1.5 text-base leading-snug font-bold" data-testid="secrets-done">
                {told === 1 ? "Polly wrote that down." : `Polly wrote down all ${told}.`} Try to look innocent.
              </p>
            ) : (
              <p className="mt-1.5 text-base leading-snug font-bold">Tonight you&apos;re {memberOf(me.avatar).name}.</p>
            )}
          </div>
        </section>
      )}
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
        <p className="text-mute text-base">
          {missing > 0 ? (missing === 1 ? "One more player, and the show can start." : `${missing} more players, and the show can start.`) : "The show starts on the TV, when everybody is here."}
        </p>
        {view.me.canDrive && <p className="text-mute text-base">You have the remote. The TV starts the show, and after that you drive.</p>}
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
