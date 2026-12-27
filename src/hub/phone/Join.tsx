"use client";

/**
 * Getting into a room. If the TV is signed in to a house, the people who live
 * there tap their own face. Everybody else types a name, and that is all.
 */

import Link from "next/link";
import { useEffect, useId, useState, type FormEvent } from "react";
import { fetchFaces, joinRoom, type Faces, type JoinAsk } from "@/client/api";
import { enableSound, soundMuted } from "@/client/sound";
import { lastAvatar, lastName, saveSeat } from "@/client/storage";
import { MAX_PLAYERS, NAME_MAX } from "@/game/constants";
import type { ClientView } from "@/game/types";
import { gameMeta } from "@/games/registry";
import { RooLockup } from "@/components/brand/DataRoo";
import { ErrorNote, Spinner } from "@/components/play/parts";
import { Avatar } from "@/components/ui";
import type { RoomView } from "@/hub/types";
import { Wordmark } from "../brand";

export type JoinHow = "joined" | "reclaimed" | "audience";

/** One line about the room, so people know they have the right one before typing. */
function roomLine(room: RoomView, show: ClientView | null): string {
  const n = room.people.length;
  if (room.stage === "show" && show) {
    if (show.stage === "finale" || show.stage === "done") return "This game is wrapping up. You can still watch the ending.";
    if (show.players.filter((p) => p.role === "player").length >= MAX_PLAYERS) return `All ${MAX_PLAYERS} seats are taken. Join anyway to watch from the audience.`;
    if (show.stage !== "lobby") return "The game is under way. Join now and you play from the next round.";
  }
  const title = gameMeta(room.gameId)?.title;
  if (room.stage === "table" && !room.table?.results && title) return `${title} is on. Join now and you're in for the next one.`;
  if (n === 0) return "Nobody is in yet. Be the first.";
  return n === 1 ? "1 person is in so far." : `${n} people are in so far.`;
}

export function Join({
  code,
  ns,
  room,
  show,
  message,
  pending,
  onJoined,
}: {
  code: string;
  ns: string;
  room: RoomView;
  show: ClientView | null;
  /** Why the form is showing again, for example after the seat was reset. */
  message: string | null;
  /** A seat is stored and being checked with the server. */
  pending: boolean;
  onJoined: (how: JoinHow, name: string) => void;
}) {
  /** undefined while asking, null when there is no house. */
  const [faces, setFaces] = useState<Faces | null | undefined>(undefined);
  const [typing, setTyping] = useState(false);
  const [name, setName] = useState(() => lastName().slice(0, NAME_MAX));
  const [keep, setKeep] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  /** Somebody whose other phone is awake: are they sure? */
  const [sure, setSure] = useState<{ id: string; name: string } | null>(null);
  const inputId = useId();
  const errorId = useId();

  /** The same for every try from this form, so that a lost answer can't leave somebody in the room twice. */
  const [attempt] = useState(() => crypto.getRandomValues(new Uint32Array(4)).reduce((id, n) => id + n.toString(36).padStart(7, "0"), ""));

  const inHouse = room.house !== null;
  /** People may have been added to the house since: whoever joined tonight and said "remember me". */
  const someone = room.people.length;
  useEffect(() => {
    if (!inHouse) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const look = async (tries: number) => {
      const res = await fetchFaces(code);
      if (stopped) return;
      // No faces yet: a name can be typed meanwhile, and they are asked for again.
      setFaces((was) => (res.ok ? res.faces : (was ?? null)));
      if (!res.ok && tries < 6) timer = setTimeout(() => void look(tries + 1), 1000 * 2 ** tries);
    };
    void look(0);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [code, inHouse, someone]);

  const working = busy !== null || pending;
  const known = inHouse && faces ? faces : null;
  const showFaces = known !== null && known.people.length > 0 && !typing;

  async function join(key: string, ask: JoinAsk) {
    if (working) return;
    // Phones only allow sound from a tap, and this is the one tap everybody makes. Without a TV they start out silent.
    if (!soundMuted()) enableSound();
    setBusy(key);
    setError("");
    let res = await joinRoom(code, { ...ask, attempt });
    for (let i = 0; i < 2 && !res.ok && (res.status === 0 || res.status >= 502); i++) {
      await new Promise((resolve) => setTimeout(resolve, 500 * (i + 1)));
      res = await joinRoom(code, { ...ask, attempt });
    }
    setBusy(null);
    if (!res.ok) {
      if (res.code === "here" && ask.profile) setSure({ id: ask.profile, name: ask.name });
      else setError(res.message);
      return;
    }
    setSure(null);
    // The server may have tidied the name or added a number ("Sam 2"): keep its version.
    const given = res.room.people.find((p) => p.id === res.playerId)?.name ?? ask.name;
    saveSeat(code, ns, { id: res.playerId, token: res.token, name: given });
    onJoined(res.how, given);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const typed = name.trim();
    if (!typed) {
      setError("Type a name first. Any name. We're not checking ID.");
      return;
    }
    void join("name", { name: typed, avatar: lastAvatar(), ...(known && keep ? { keep: true } : {}) });
  }

  if (inHouse && faces === undefined) {
    return (
      <main className="grid min-h-dvh place-items-center">
        <Spinner className="text-3xl" />
      </main>
    );
  }

  return (
    <main className="join-col mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5">
      <header className="animate-drop flex flex-col items-center gap-4 text-center">
        <Link href="/" className="inline-flex min-h-12 items-center">
          <Wordmark className="text-3xl" />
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

      {sure ? (
        <section className="card animate-rise flex flex-col gap-3 p-5 text-center" role="alert">
          <h1 className="font-display text-2xl font-extrabold">{sure.name} is already in, on another phone.</h1>
          <p className="text-mute text-lg">Is that you? You can move over to this phone.</p>
          <button type="button" data-testid="take-over" className="btn btn-gold btn-lg btn-block" disabled={working} onClick={() => void join(sure.id, { name: sure.name, profile: sure.id, takeOver: true })}>
            {busy ? <Spinner /> : "Yes, that's me"}
          </button>
          <button type="button" className="btn btn-ghost btn-block" onClick={() => setSure(null)}>
            No, go back
          </button>
        </section>
      ) : showFaces ? (
        <section className="animate-rise flex flex-col gap-4" aria-labelledby={`${inputId}-who`}>
          <div className="text-center">
            <h1 id={`${inputId}-who`} className="font-display text-3xl font-extrabold">
              Who&apos;s this?
            </h1>
            <p className="text-mute mt-1 text-lg">Tap your face. {known.house}</p>
          </div>
          <div className="face-grid">
            {/* This phone's own person comes first. */}
            {[...known.people]
              .sort((a, b) => Number(b.id === known.me) - Number(a.id === known.me))
              .map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="face"
                  data-testid={`face-${p.id}`}
                  data-mine={p.id === known.me ? "" : undefined}
                  disabled={working}
                  onClick={() => void join(p.id, { name: p.name, profile: p.id })}
                >
                  <Avatar index={p.avatar} mood={busy === p.id ? "happy" : "idle"} />
                  <span className="face-name">{p.name}</span>
                  {p.here && <span className="text-mint text-sm leading-none font-bold">already in</span>}
                </button>
              ))}
          </div>
          {error && <ErrorNote>{error}</ErrorNote>}
          <button type="button" data-testid="someone-else" className="btn btn-ghost btn-lg btn-block" disabled={working} onClick={() => setTyping(true)}>
            Someone else
          </button>
        </section>
      ) : (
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
              // Faces that turn up now must not take the form away.
              setTyping(true);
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
          {known && (
            <button type="button" role="switch" aria-checked={keep} data-testid="keep-switch" className="menu-item" onClick={() => setKeep(!keep)}>
              <span className="min-w-0">
                Remember me in {known.house}
                <span className="text-mute block text-base leading-snug font-normal">{keep ? "Next time, just tap your face. Your wins add up." : "Just visiting tonight."}</span>
              </span>
              <span aria-hidden className="switch" />
            </button>
          )}
          {error && <ErrorNote id={errorId}>{error}</ErrorNote>}
          <button type="submit" data-testid="join-submit" className="btn btn-gold btn-lg btn-block" disabled={working} aria-busy={working || undefined}>
            {working && <Spinner />}
            {working ? "Joining…" : "Join"}
          </button>
          {typing && known && known.people.length > 0 && (
            <button type="button" className="btn btn-ghost btn-block" onClick={() => setTyping(false)}>
              Back to the faces
            </button>
          )}
        </form>
      )}

      <section className="animate-fade flex flex-col items-center gap-3 text-center" aria-label="Who is here">
        {room.people.length > 0 && !showFaces && (
          <div className="flex flex-wrap justify-center gap-1.5" aria-hidden>
            {room.people.map((p) => (
              <Avatar key={p.id} index={p.avatar} className="text-xl" />
            ))}
          </div>
        )}
        <p className="text-lg">{roomLine(room, show)}</p>
      </section>

      {!showFaces && <p className="text-mute mt-auto text-center text-base">Lost your connection? Join again with the exact same name to get your seat back.</p>}
      <RooLockup className={showFaces ? "mt-auto self-center text-base" : "self-center text-base"} />
    </main>
  );
}
