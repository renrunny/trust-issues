"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { createRoom, tidyCode } from "@/client/api";
import { enableSound } from "@/client/sound";
import { queueIdent, saveHostToken } from "@/client/storage";
import { RooLockup } from "@/components/brand/DataRoo";
import { Logo } from "@/components/ui";

type Health = { ok: boolean; store: "supabase" | "memory" | "none"; realtime: boolean };

export default function Landing() {
  const router = useRouter();
  const params = useSearchParams();
  const [code, setCode] = useState(() => tidyCode(params.get("code") ?? ""));
  const [joinError, setJoinError] = useState("");
  const [hostError, setHostError] = useState("");
  const [creating, setCreating] = useState(false);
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

  function join(e: FormEvent) {
    e.preventDefault();
    const tidy = tidyCode(code);
    if (!tidy) {
      setJoinError("Room codes are four letters. Check the TV.");
      return;
    }
    router.push(`/play/${tidy}`);
  }

  async function host() {
    // This click is the browser's permission for sound, and it lasts into the room.
    enableSound();
    setCreating(true);
    setHostError("");
    const res = await createRoom();
    if (!res.ok) {
      setCreating(false);
      setHostError(res.message);
      return;
    }
    saveHostToken(res.code, res.hostToken);
    queueIdent(res.code);
    router.push(`/host/${res.code}`);
  }

  const notReady = health !== null && !health.ok;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col items-center justify-center gap-10 px-5 py-10">
      <header className="animate-drop flex flex-col items-center gap-4 text-center">
        <RooLockup className="text-lg sm:text-xl" />
        <Logo className="text-[min(11.5vw,6rem)]" />
        <p className="text-mute max-w-xl text-xl sm:text-2xl">
          A game show about lying to people you love. One TV, everyone&apos;s phones, nothing to install.
        </p>
      </header>

      {notReady && (
        <div role="alert" className="card w-full max-w-2xl p-5 text-lg" style={{ borderColor: "var(--color-coral)" }}>
          <strong className="text-coral font-display text-xl">Almost there.</strong> This site is deployed but has no database
          yet, so rooms can&apos;t be created. Add <code className="text-gold">SUPABASE_URL</code> and{" "}
          <code className="text-gold">SUPABASE_SECRET_KEY</code> in the Vercel project settings, then redeploy. The README
          has the exact steps.
        </div>
      )}

      <div className="grid w-full gap-6 md:grid-cols-2">
        <section className="card animate-rise flex flex-col gap-4 p-6" aria-labelledby="join-title">
          <h2 id="join-title" className="font-display text-3xl font-extrabold">
            Join a game
          </h2>
          <p className="text-mute text-lg">On your phone? Type the four letters from the TV.</p>
          <form onSubmit={join} className="flex flex-col gap-3" noValidate>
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
            {joinError && (
              <p id="join-error" role="alert" className="text-coral font-bold">
                {joinError}
              </p>
            )}
            <button type="submit" data-testid="join-go" className="btn btn-mint btn-lg btn-block">
              Join
            </button>
          </form>
        </section>

        <section className="card animate-rise stagger flex flex-col gap-4 p-6" style={{ "--i": 1 } as React.CSSProperties} aria-labelledby="host-title">
          <h2 id="host-title" className="font-display text-3xl font-extrabold">
            Host a game
          </h2>
          <p className="text-mute text-lg">
            Do this on the laptop that&apos;s plugged into the TV. Three to ten players, from 5 and up or 15 and
            up. About 22 minutes, or 10 for the short show.
          </p>
          <div className="mt-auto flex flex-col gap-3">
            {hostError && (
              <p role="alert" className="text-coral font-bold">
                {hostError}
              </p>
            )}
            <button
              type="button"
              data-testid="host-create"
              className="btn btn-gold btn-lg btn-block"
              onClick={host}
              disabled={creating || notReady}
            >
              {creating ? "Opening the studio…" : "Start a new room"}
            </button>
          </div>
        </section>
      </div>

      <nav className="text-mute flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-lg">
        <Link className="underline decoration-2 underline-offset-4 hover:text-paper" href="/rules">
          How to play
        </Link>
        {health?.store === "memory" && <span className="pill text-base">Local test mode: rooms live in this server&apos;s memory</span>}
      </nav>
    </main>
  );
}
