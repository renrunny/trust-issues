"use client";

/** The front door: join with a code, open a room for the TV or for phones alone, or look through the shelf. */

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useId, useLayoutEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { createRoom, openPocket, tidyCode } from "@/client/api";
import { enableSound } from "@/client/sound";
import { lastAvatar, lastName, queueIdent, saveHostToken, saveSeat } from "@/client/storage";
import { NAME_MAX } from "@/game/constants";
import { shelf, shelfFor } from "@/games/registry";
import { ErrorNote, Spinner } from "@/components/play/parts";
import { Avatar, cx } from "@/components/ui";
import type { GameMeta } from "@/hub/contract";
import { useHouse } from "@/hub/client/useHouse";
import { agesLine, bestLine, minutesLine, playable, playersLine, SHELVES, shortPlayers } from "@/hub/facts";
import { BoxArt, PersonIcon, PhoneIcon, TvIcon } from "../art";
import { BRAND, Wordmark } from "../brand";
import { HouseForm } from "../HouseForm";
import { HowTo } from "../phone/Shell";
import { Sheet } from "../phone/Sheet";
import { vars } from "../tv/bits";
import "@/components/host/host.css";
import "../phone/phone.css";
import "./home.css";

type Health = { ok: boolean; store: "supabase" | "memory" | "none"; realtime: boolean };

function useHealth(): Health | null {
  const [health, setHealth] = useState<Health | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/health", { cache: "no-store" })
      .then((r) => r.json())
      .then((h: Health) => {
        if (!cancelled) setHealth(h);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return health;
}

/** Whoever comes by on a phone is more likely to be at the bar than at the TV. */
const useOnPhone = () =>
  useSyncExternalStore(
    () => () => {},
    () => window.matchMedia("(max-width: 639px)").matches,
    () => false,
  );

const TILTS = [-9, 5, -3, 8];
const DROPS = ["0.7rem", "-0.2rem", "0.3rem", "0.8rem"];

export default function Home() {
  const router = useRouter();
  const params = useSearchParams();
  const [code, setCode] = useState(() => tidyCode(params.get("code") ?? ""));
  const [joinError, setJoinError] = useState("");
  const [hostError, setHostError] = useState("");
  /** What is being opened: a game's id, "" for just the room, null for nothing. */
  const [opening, setOpening] = useState<string | null>(null);
  // A link may ask for one game: the old address of Trust Issues does (see next.config.ts).
  const [look, setLook] = useState<GameMeta | null>(() => shelf().find((g) => g.id === params.get("game")) ?? null);
  const [signIn, setSignIn] = useState(false);
  const health = useHealth();
  const { house, ready, change } = useHouse();
  const phonesToo = shelfFor(true).length > 0;
  const onPhone = useOnPhone();
  /** Which shelf to look at: games for phones alone, or games for the TV. */
  const [shown, setBar] = useState<boolean | null>(() => (params.get("on") ? params.get("on") === "phones" : look ? false : null));
  const bar = phonesToo && (shown ?? onPhone);
  /** Somebody is about to open a room on this phone, for a game or just so. */
  const [sitting, setSitting] = useState<{ game?: string } | null>(null);
  const games = shelfFor(bar);
  const closeSitting = useCallback(() => setSitting(null), []);
  const closeLook = useCallback(() => setLook(null), []);
  const closeSignIn = useCallback(() => setSignIn(false), []);

  // The browser keeps this page while the room is open. Coming back finds it fresh, not still busy.
  useLayoutEffect(
    () => () => {
      setOpening(null);
      setHostError("");
      setLook(null);
      setSitting(null);
    },
    [],
  );

  function join(e: FormEvent) {
    e.preventDefault();
    const tidy = tidyCode(code);
    if (!tidy) {
      setJoinError("Room codes are four letters. Have another look.");
      return;
    }
    router.push(`/play/${tidy}`);
  }

  async function host(game?: string) {
    // This click is the browser's permission for sound, and it lasts into the room.
    enableSound();
    setOpening(game ?? "");
    setHostError("");
    const res = await createRoom(game);
    if (!res.ok) {
      setOpening(null);
      setHostError(res.message);
      return;
    }
    saveHostToken(res.code, res.hostToken);
    queueIdent(res.code);
    router.push(`/host/${res.code}`);
  }

  const notReady = health !== null && !health.ok;
  const pile = shelf().filter((g) => g.status === "ready").slice(0, 4);
  const shows = games.filter((g) => g.kind === "show");
  const rows = SHELVES.map((s) => ({ ...s, games: games.filter((g) => g.kind !== "show" && s.kinds.includes(g.kind)) })).filter((s) => s.games.length > 0);

  return (
    <div className="home-bg">
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-9 px-5 pt-5 pb-10">
        <header className="flex items-center gap-3">
          <h1>
            <Wordmark className="text-[1.3rem] sm:text-3xl" />
          </h1>
          <span className="ml-auto" />
          {house ? (
            <Link href="/house" data-testid="home-house" className="pill min-h-11 text-base">
              {house.name}
            </Link>
          ) : (
            house === null && ready && (
              <button type="button" data-testid="home-sign-in" className="btn btn-ghost btn-sm shrink-0 whitespace-nowrap" onClick={() => setSignIn(true)}>
                Sign in
              </button>
            )
          )}
        </header>

        <div className="flex flex-col items-center gap-5 text-center">
          {pile.length > 1 && (
            <div className="home-pile animate-drop hidden w-full sm:flex" aria-hidden>
              {pile.map((g, i) => (
                <span key={g.id} style={vars({ "--game": g.color, "--tilt": `${TILTS[i]}deg`, "--drop": DROPS[i] })}>
                  <BoxArt game={g.id} />
                </span>
              ))}
            </div>
          )}
          <p className="font-display max-w-3xl text-[min(8.4vw,3.2rem)] leading-[1.05] font-extrabold text-balance">{BRAND.headline}</p>
          <p className="text-mute max-w-xl text-lg sm:text-xl">{BRAND.tagline}</p>
        </div>

        {notReady && (
          <div role="alert" className="card w-full max-w-2xl self-center p-5 text-lg" style={{ borderColor: "var(--color-coral)" }}>
            <strong className="text-coral font-display text-xl">Almost there.</strong> This site is deployed but has no database yet, so rooms can&apos;t be created. Add{" "}
            <code className="text-gold">SUPABASE_URL</code> and <code className="text-gold">SUPABASE_SECRET_KEY</code> in the Vercel project settings, then redeploy. The README has the
            exact steps.
          </div>
        )}

        <div className="grid w-full gap-5 md:grid-cols-2">
          <section className="card animate-rise flex flex-col gap-3 p-5 sm:p-6" aria-labelledby="join-title">
            <h2 id="join-title" className="font-display text-3xl font-extrabold">
              Join a room
            </h2>
            <p className="text-mute text-lg">Scan the code on the TV or on somebody&apos;s phone, or type the four letters under it.</p>
            <form onSubmit={join} className="mt-auto flex flex-col gap-3" noValidate>
              <label className="sr-only" htmlFor="code">
                Room code
              </label>
              <input
                id="code"
                data-testid="join-code"
                className="field font-display text-center text-4xl tracking-[0.3em] uppercase"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4));
                  setJoinError("");
                }}
                placeholder="CODE"
                inputMode="text"
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                maxLength={4}
                aria-describedby={joinError ? "join-error" : undefined}
                aria-invalid={joinError ? true : undefined}
              />
              {joinError && <ErrorNote id="join-error">{joinError}</ErrorNote>}
              <button type="submit" data-testid="join-go" className="btn btn-mint btn-lg btn-block">
                Join
              </button>
            </form>
          </section>

          <section className="card animate-rise flex flex-col gap-3 p-5 sm:p-6" aria-labelledby="host-title">
            <h2 id="host-title" className="font-display text-3xl font-extrabold">
              Start a room
            </h2>
            <div className="home-doors">
              {phonesToo && (
                <button type="button" data-testid="pocket-create" className="home-door" style={vars({ "--door": "var(--color-mint)" })} onClick={() => setSitting({})} disabled={opening !== null || notReady}>
                  <PhoneIcon />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-display text-2xl leading-tight font-extrabold">Just phones</span>
                    <span className="text-mute leading-snug">For 2 to 8 at a bar, on a train, anywhere. No TV, no deck of cards.</span>
                  </span>
                </button>
              )}
              <button type="button" data-testid="host-create" className="home-door" style={vars({ "--door": "var(--color-gold)" })} onClick={() => void host()} disabled={opening !== null || notReady}>
                {opening === "" ? <Spinner className="text-3xl" /> : <TvIcon />}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-display text-2xl leading-tight font-extrabold">On the TV</span>
                  <span className="text-mute leading-snug">Press this on the laptop or browser that&apos;s on the big screen.</span>
                </span>
              </button>
            </div>
            {hostError && !look && <ErrorNote>{hostError}</ErrorNote>}
          </section>
        </div>

        {phonesToo && (
          <div className="flex flex-col gap-3">
            <div className="home-tabs" role="radiogroup" aria-label="Which games to show">
              {[
                { on: false, label: "On the TV", icon: <TvIcon /> },
                { on: true, label: "Just phones", icon: <PhoneIcon /> },
              ].map((t) => (
                <button key={t.label} type="button" role="radio" aria-checked={bar === t.on} data-testid={t.on ? "tab-phones" : "tab-tv"} onClick={() => setBar(t.on)}>
                  {t.icon} {t.label}
                </button>
              ))}
            </div>
            <p className="text-mute text-center text-lg">
              {games.length} {games.length === 1 ? "game" : "games"} {bar ? "for a phone each, and nothing else." : "for one big screen, with phones as the controllers."}
            </p>
          </div>
        )}

        {shows.length > 0 && (
          <section className="flex flex-col gap-4" aria-labelledby="shows-title">
            <div>
              <h2 id="shows-title" className="font-display text-3xl font-extrabold">
                {shows.length === 1 ? "The big show" : "The big shows"}
              </h2>
              <p className="text-mute text-lg">A whole evening in one box, with a host who talks.</p>
            </div>
            <ul className={cx("grid gap-4", shows.length > 1 && "md:grid-cols-2")}>
              {shows.map((g) => (
                <li key={g.id} className="min-w-0">
                  <button type="button" data-testid={`home-box-${g.id}`} className={cx("home-show", shows.length === 1 && "home-show-wide")} style={vars({ "--game": g.color })} onClick={() => setLook(g)}>
                    <span className="home-show-art">
                      <BoxArt game={g.id} />
                    </span>
                    <span className="flex min-w-0 flex-col gap-1 p-4 text-left sm:p-5">
                      <span className="font-display text-3xl leading-tight font-extrabold">{g.title}</span>
                      <span className="text-lg leading-snug">{g.tagline}</span>
                      <span className="text-mute font-bold">
                        <PersonIcon /> {shortPlayers(g)} · {g.minutes} min
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {rows.map((row) => (
          <section key={row.key} className="flex flex-col gap-4" aria-labelledby={`shelf-${row.key}`}>
            <h2 id={`shelf-${row.key}`} className="font-display text-3xl font-extrabold">
              {row.label}
            </h2>
            <ul className="home-shelf">
              {row.games.map((g) => (
                <li key={g.id} className="min-w-0">
                  <button type="button" data-testid={`home-box-${g.id}`} className="pbox w-full" style={vars({ "--game": g.color })} onClick={() => setLook(g)}>
                    <span className="pbox-art">
                      <BoxArt game={g.id} />
                    </span>
                    <span className="pbox-label">
                      <span className="font-display block truncate text-lg leading-tight font-extrabold">{g.title}</span>
                      <span className="text-mute block truncate text-sm font-bold">
                        <PersonIcon /> {shortPlayers(g)} · {g.minutes} min
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}

        {(house || ready) && (
          <section className="card flex flex-col gap-4 p-5 sm:p-6" aria-labelledby="house-title">
            {house ? (
              <>
                <h2 id="house-title" className="font-display text-3xl font-extrabold">
                  {house.name}
                </h2>
                {house.people.length > 0 ? (
                  <ul className="flex flex-wrap gap-x-5 gap-y-3">
                    {house.people.map((p) => (
                      <li key={p.id} className="flex items-center gap-2 text-lg font-bold">
                        <Avatar index={p.avatar} className="text-xl" /> {p.name}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-mute text-lg">Nobody lives here yet. People move in when they join a room and keep their wins, or you can add them yourself.</p>
                )}
                <Link href="/house" className="btn self-start">
                  Who&apos;s winning
                </Link>
              </>
            ) : (
              <>
                <h2 id="house-title" className="font-display text-3xl font-extrabold">
                  Give your family a house
                </h2>
                <p className="text-mute max-w-2xl text-lg">
                  Sign in once on the TV. After that, everybody just taps their own face to join, and wins are kept from one game night to the next. One name and one passphrase for the whole family,
                  no email.
                </p>
                <button type="button" className="btn self-start" onClick={() => setSignIn(true)}>
                  Sign in or make one
                </button>
              </>
            )}
          </section>
        )}

        <nav className="text-mute flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-lg">
          <Link className="hover:text-paper inline-flex min-h-11 items-center underline decoration-2 underline-offset-4" href="/rules">
            How to play Trust Issues
          </Link>
          {health?.store === "memory" && <span className="pill text-base">Local test mode: rooms live in this server&apos;s memory</span>}
        </nav>
      </main>

      {sitting && <PocketStart game={sitting.game} onClose={closeSitting} />}
      {look && (
        <Sheet label={look.title} onClose={closeLook}>
          <span className="sheet-art" style={vars({ "--game": look.color })}>
            <BoxArt game={look.id} />
          </span>
          <div className="flex flex-col gap-2">
            <h2 className="font-display text-3xl font-extrabold">{look.title}</h2>
            <p className="text-lg leading-snug font-bold">{look.tagline}</p>
            <p className="flex flex-wrap gap-2 text-sm">
              {[playersLine(look), bestLine(look), minutesLine(look), agesLine(look)].filter(Boolean).map((t) => (
                <span key={t} className="pill">
                  {t}
                </span>
              ))}
            </p>
          </div>
          <HowTo lines={look.howto} />
          {hostError && <ErrorNote>{hostError}</ErrorNote>}
          <div className="sticky bottom-0 flex flex-col gap-2">
            {/* The shelf that is open comes first, and is the big button. */}
            {[bar, !bar].map(
              (phones) =>
                playable(look, phones) && (
                  <button
                    key={String(phones)}
                    type="button"
                    data-testid={phones ? "home-play-phones" : "home-play"}
                    className={cx("btn btn-block", phones === bar || !playable(look, bar) ? "btn-gold btn-lg" : "")}
                    disabled={opening !== null || notReady}
                    onClick={() => {
                      if (!phones) return void host(look.id);
                      setSitting({ game: look.id });
                      setLook(null);
                    }}
                  >
                    {!phones && opening === look.id ? <Spinner /> : phones ? "Play on just phones" : "Play it on the TV"}
                  </button>
                ),
            )}
            <button type="button" className="btn btn-ghost btn-block" onClick={closeLook}>
              Back
            </button>
          </div>
        </Sheet>
      )}
      {signIn && (
        <Sheet label="Your house" onClose={closeSignIn}>
          <h2 className="font-display text-3xl font-extrabold">Your house</h2>
          <HouseForm submit={change} onDone={closeSignIn} />
          <button type="button" className="btn btn-ghost btn-block" onClick={closeSignIn}>
            Not now
          </button>
        </Sheet>
      )}
    </div>
  );
}

/** One name, and this phone has a room of its own. */
function PocketStart({ game, onClose }: { game?: string; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(() => lastName().slice(0, NAME_MAX));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const id = useId();
  const title = game ? shelf().find((g) => g.id === game)?.title : undefined;

  async function open(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!name.trim()) {
      setError("Type a name first. Any name.");
      return;
    }
    // Phones only allow sound from a tap, and this is the one its owner makes.
    enableSound();
    setBusy(true);
    setError("");
    const res = await openPocket({ name: name.trim(), avatar: lastAvatar() }, game);
    if (!res.ok) {
      setBusy(false);
      setError(res.message);
      return;
    }
    saveSeat(res.code, "", res.seat);
    router.push(`/play/${res.code}`);
  }

  return (
    <Sheet label="Start a room on this phone" onClose={onClose}>
      <form onSubmit={open} className="flex flex-col gap-3" noValidate>
        <h2 className="font-display text-3xl font-extrabold">{title ? `${title}, on just phones` : "Just phones"}</h2>
        <p className="text-mute text-lg leading-snug">You&apos;re in charge: you pick the games. Next you get a code for the others to scan.</p>
        <label htmlFor={id} className="text-lg font-extrabold">
          What do we call you?
        </label>
        <input
          id={id}
          data-testid="pocket-name"
          className="field"
          value={name}
          onChange={(e) => {
            setName(e.target.value.slice(0, NAME_MAX));
            setError("");
          }}
          placeholder="Your name"
          maxLength={NAME_MAX}
          autoComplete="nickname"
          autoCapitalize="words"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          aria-invalid={error ? true : undefined}
        />
        {error && <ErrorNote>{error}</ErrorNote>}
        <button type="submit" data-testid="pocket-open" className="btn btn-gold btn-lg btn-block" disabled={busy} aria-busy={busy || undefined}>
          {busy ? <Spinner /> : "Open the room"}
        </button>
        <button type="button" className="btn btn-ghost btn-block" onClick={onClose}>
          Back
        </button>
      </form>
    </Sheet>
  );
}
