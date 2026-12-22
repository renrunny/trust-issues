"use client";

/** The join form: shown whenever this phone has no (valid) seat in the room. */

import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import { joinRoom } from "@/client/api";
import { lastAvatar, lastName, saveSeat } from "@/client/storage";
import { MAX_PLAYERS, NAME_MAX } from "@/game/constants";
import type { ClientView } from "@/game/types";
import { RooLockup } from "@/components/brand/DataRoo";
import { Avatar, Logo } from "@/components/ui";
import { ErrorNote, seatedPlayers, Spinner } from "./parts";

export type JoinHow = "joined" | "reclaimed" | "audience";

/** One line about the room, so people know they have the right one before typing. */
function roomLine(view: ClientView): string {
  const count = seatedPlayers(view).length;
  if (view.stage === "finale" || view.stage === "done") return "This game is wrapping up. You can still watch the ending.";
  if (count >= MAX_PLAYERS) return `All ${MAX_PLAYERS} seats are taken. Join anyway to watch from the audience.`;
  if (view.stage !== "lobby") return "The game is under way. Join now and you play from the next game.";
  if (count === 0) return "Nobody is in yet. Be the first.";
  return count === 1 ? "1 player is in so far." : `${count} players are in so far.`;
}

export function Join({
  code,
  ns,
  view,
  message,
  pending,
  onJoined,
}: {
  code: string;
  ns: string;
  view: ClientView;
  /** Why the form is showing again, for example after the seat was reset. */
  message: string | null;
  /** A seat is stored and being checked with the server. */
  pending: boolean;
  onJoined: (how: JoinHow, name: string) => void;
}) {
  const [name, setName] = useState(() => lastName().slice(0, NAME_MAX));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inputId = useId();
  const errorId = useId();
  const players = seatedPlayers(view);
  const working = busy || pending;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const typed = name.trim();
    if (working) return;
    if (!typed) {
      setError("Type a name first. Any name. We're not checking ID.");
      return;
    }
    setBusy(true);
    setError("");
    const res = await joinRoom(code, typed, lastAvatar());
    if (!res.ok) {
      setBusy(false);
      setError(res.message);
      return;
    }
    // The server may have tidied the name or added a number ("Sam 2"): keep its version.
    const given = res.view.me.name ?? typed;
    saveSeat(code, ns, { id: res.playerId, token: res.token, name: given });
    onJoined(res.how, given);
    setBusy(false);
  }

  return (
    <main className="join-col mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5">
      <header className="animate-drop flex flex-col items-center gap-4 text-center">
        <Link href="/" aria-label="Trust Issues home" className="inline-flex min-h-12 items-center">
          <Logo className="text-4xl" />
        </Link>
        <p className="flex items-center gap-3">
          <span className="text-mute text-base font-bold tracking-[0.14em] uppercase">Room</span>
          <span className="font-display text-gold text-4xl font-extrabold tracking-[0.18em]" aria-label={`Room code ${code.split("").join(" ")}`}>
            {code}
          </span>
        </p>
      </header>

      {message && (
        <p role="status" className="banner banner-calm">
          {message}
        </p>
      )}

      <form onSubmit={submit} className="card animate-rise flex flex-col gap-3 p-5" noValidate>
        <label htmlFor={inputId} className="font-display text-2xl font-extrabold">
          What do we call you?
        </label>
        <input
          id={inputId}
          data-testid="name-input"
          className="field"
          value={name}
          onChange={(e) => {
            setName(e.target.value.slice(0, NAME_MAX));
            setError("");
          }}
          placeholder="Your name"
          maxLength={NAME_MAX}
          autoFocus
          autoComplete="nickname"
          autoCapitalize="words"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          aria-describedby={error ? errorId : undefined}
          aria-invalid={error ? true : undefined}
        />
        {error && <ErrorNote id={errorId}>{error}</ErrorNote>}
        <button
          type="submit"
          data-testid="join-submit"
          className="btn btn-gold btn-lg btn-block"
          disabled={working}
          aria-busy={working || undefined}
        >
          {working && <Spinner />}
          {working ? "Joining…" : "Join the game"}
        </button>
      </form>

      <section className="animate-fade flex flex-col items-center gap-3 text-center" aria-label="Who is here">
        {players.length > 0 && (
          <div className="flex flex-wrap justify-center gap-1.5" aria-hidden>
            {players.map((p) => (
              <Avatar key={p.id} index={p.avatar} className="text-xl" />
            ))}
          </div>
        )}
        <p className="text-lg">{roomLine(view)}</p>
      </section>

      <p className="text-mute mt-auto text-center text-base">
        Lost your connection? Join again with the exact same name to get your seat back.
      </p>
      <RooLockup className="self-center text-base" />
    </main>
  );
}
