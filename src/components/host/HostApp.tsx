"use client";

/**
 * The TV: the shared screen everyone watches from the couch.
 *
 * This file only does the wiring: which room, whose controls, and what to
 * show while the room is loading or missing. The show itself is in Show.tsx.
 */

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo } from "react";
import { tidyCode, type Session } from "@/client/api";
import { isSpeaking } from "@/client/show-audio";
import { saveHostToken, useHostToken } from "@/client/storage";
import { useRoom } from "@/client/useRoom";
import { Splash } from "@/components/ui";
import { useTvPage, useWakeLock } from "./hooks";
import { Show } from "./Show";
import "./host.css";

export default function HostApp() {
  const params = useParams<{ code: string }>();
  const code = tidyCode(typeof params?.code === "string" ? params.code : "");
  if (!code) {
    return (
      <Splash title="That is not a room code">
        <p>Room codes are four letters. Check the address, or start a fresh room.</p>
        <p className="mt-6">
          <Link href="/" className="btn btn-gold">
            Back to the start
          </Link>
        </p>
      </Splash>
    );
  }
  return <HostRoom code={code} />;
}

function HostRoom({ code }: { code: string }) {
  const token = useHostToken(code);
  const session = useMemo<Session | null>(() => (token ? { who: "host", token } : null), [token]);
  const room = useRoom(code, session, isSpeaking);
  useTvPage();
  useWakeLock();

  // Moving the host to another device: a link ending in #k=<token> hands over the controls.
  useEffect(() => {
    const match = /(?:^#|&)k=([A-Za-z0-9_-]{16,128})(?:&|$)/.exec(window.location.hash);
    if (!match) return;
    saveHostToken(code, match[1]);
    // Take the secret out of the address bar so it is not shared by accident.
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }, [code]);

  if (token === undefined) return <Splash spinner />;

  if (room.phase === "gone") {
    return (
      <Splash title="This room has closed">
        <p>Rooms are tidied away a few hours after the last game. Start a new one and everyone can rejoin.</p>
        <p className="mt-6">
          <Link href="/" className="btn btn-gold">
            Start a new room
          </Link>
        </p>
      </Splash>
    );
  }

  if (room.phase === "setup") {
    return (
      <Splash title="Almost there.">
        <p>
          This site is deployed but has no database yet, so rooms can&apos;t be created. Add <code className="text-gold">SUPABASE_URL</code>{" "}
          and <code className="text-gold">SUPABASE_SECRET_KEY</code> in the Vercel project settings, then redeploy. The README has the
          exact steps.
        </p>
        <p className="mt-6">
          <Link href="/" className="btn btn-ghost">
            Back to the start
          </Link>
        </p>
      </Splash>
    );
  }

  if (room.phase === "loading" || !room.view) return <Splash spinner />;

  return <Show room={room} view={room.view} token={token} />;
}
