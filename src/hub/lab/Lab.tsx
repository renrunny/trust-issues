"use client";

/**
 * /lab/<id>: a real room with a real TV and real phones, all on one page.
 *
 *   ?players=6   how many phones join (default 4, or the fewest the game needs)
 *   ?show=4      how many of them to draw (default 4)
 *   ?start=1     deal straight away
 *   ?long=1      with the longest names people really have
 *   ?pocket=1    phones alone, without a TV
 */

import { useSearchParams } from "next/navigation";
import { use, useEffect, useState } from "react";
import { createRoom, joinRoom, sendToRoom } from "@/client/api";
import { saveHostToken, saveSeat } from "@/client/storage";
import { gameMeta, shelfFor } from "@/games/registry";

const NAMES = ["Ana", "Bo", "Cy", "Dee", "Eli", "Flo", "Gus", "Hal", "Ida", "Jo", "Kit", "Lou"];
const LONG = ["Grandma Jo", "Christopher", "Aunt Theresa", "Grandpa Bill", "Elisabeth", "Wilhelmina", "Alexander", "Uncle Walter", "Dad", "Mom", "Bo", "Maximilian"];

/** One room per address, even though React runs effects twice in development. */
const opening = new Map<string, Promise<string>>();

async function open(id: string, players: number, start: boolean, names: string[], pocket: boolean): Promise<string> {
  const made = await createRoom(id, { pocket });
  if (!made.ok) throw new Error(made.message);
  const { code, hostToken } = made;
  saveHostToken(code, hostToken);
  for (let i = 0; i < players; i++) {
    const res = await joinRoom(code, { name: names[i % names.length], avatar: i });
    if (!res.ok) throw new Error(res.message);
    saveSeat(code, String(i + 1), { id: res.playerId, token: res.token, name: names[i % names.length] });
  }
  if (start) {
    const res = await sendToRoom(code, { who: "host", token: hostToken }, { hub: { do: "start" } });
    if (!res.ok) throw new Error(res.message);
  }
  return code;
}

export function Lab({ id: promised }: { id: Promise<string> }) {
  const id = use(promised);
  const query = useSearchParams();
  const meta = gameMeta(id);
  const players = Math.min(12, Number(query.get("players")) || Math.max(4, meta?.players.min ?? 4));
  const shown = Math.min(players, Number(query.get("show")) || 4);
  const start = query.get("start") === "1";
  const names = query.get("long") === "1" ? LONG : NAMES;
  const pocket = query.get("pocket") === "1";
  const [turn, setTurn] = useState(0);
  const [made, setMade] = useState<{ key: string; code?: string; error?: string } | null>(null);
  const key = `${id}:${players}:${start}:${names === LONG}:${pocket}:${turn}`;

  useEffect(() => {
    if (!meta) return;
    let gone = false;
    let pending = opening.get(key);
    if (!pending) opening.set(key, (pending = open(id, players, start, names, pocket)));
    pending.then(
      (code) => !gone && setMade({ key, code }),
      (e: unknown) => !gone && setMade({ key, error: e instanceof Error ? e.message : String(e) }),
    );
    return () => {
      gone = true;
    };
  }, [key, id, meta, players, start, names, pocket]);

  const room = made?.key === key ? made : null;
  return (
    <main className="flex min-h-dvh flex-col gap-3 p-3">
      <nav className="flex flex-wrap items-center gap-2 text-base">
        <strong className="mr-2">Lab</strong>
        {shelfFor(pocket, true).map((g) => (
          // Plain links on purpose: every visit is a fresh page and a fresh room.
          <a key={g.id} href={`/lab/${g.id}?${query}`} className="pill" style={g.id === id ? { background: "var(--color-gold)", color: "var(--color-gold-ink)" } : undefined}>
            {g.title}
          </a>
        ))}
        <button type="button" className="btn btn-sm ml-auto" onClick={() => setTurn(turn + 1)}>
          Fresh room
        </button>
      </nav>
      {!meta && <p>No game called “{id}”. Did you run npm run games?</p>}
      {room?.error && <p role="alert">{room.error}</p>}
      {room?.code && (
        <>
          {/* Without a TV this page is still there, for whoever films a game: it holds the host's remote. */}
          {!pocket && <iframe key={room.code} title="TV" src={`/host/${room.code}`} className="border-line aspect-video w-full max-w-[1280px] self-center rounded-xl border-2" allow="autoplay" />}
          <div className="flex flex-wrap justify-center gap-3">
            {Array.from({ length: shown }, (_, i) => (
              <iframe key={`${room.code}:${i}`} title={names[i]} src={`/play/${room.code}?seat=${i + 1}`} className="border-line h-[667px] w-[375px] rounded-2xl border-2" />
            ))}
          </div>
        </>
      )}
    </main>
  );
}
