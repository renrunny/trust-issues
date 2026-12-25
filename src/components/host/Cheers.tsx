"use client";

/**
 * Reactions from the phones. Each one comes up out of the head of whoever sent
 * it, in the row of players along the bottom, says its piece and is gone.
 */

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { CHEERS } from "@/game/constants";
import type { Cheer, PlayerId } from "@/game/types";
import { Avatar } from "@/components/ui";
import { useTv } from "./bits";
import "./cheers.css";

/** How long one stays, and how many there may be at once: for the whole room, and for one person. */
const STAY_MS = 1700;
const STAGGER_MS = 110;
const MOST = 6;
const EACH = 3;
/** Anything older than this has missed its moment. */
const STALE_MS = 4500;

interface Pop {
  no: number;
  id: PlayerId;
  e: number;
  /** Where it comes up, in pixels from the left and the top of the layer. */
  x: number;
  y: number;
  /** Which of this person's places it takes. */
  slot: number;
  /** Several can arrive at once: they come up one after the other. */
  wait: number;
  /** Somebody in the audience has no character on the TV, so theirs comes along. */
  guest: boolean;
}

/** Where a reaction comes up: out of the player's own head, or at the end of the row for the audience. */
function anchorFor(layer: HTMLElement, id: PlayerId, slot: number): { x: number; y: number; guest: boolean } {
  const tv = layer.closest("[data-testid=tv]");
  const box = layer.getBoundingClientRect();
  const beside = slot * box.width * 0.0375;
  const spots = [...(tv?.querySelectorAll<HTMLElement>(`[data-testid="player-${CSS.escape(id)}"]`) ?? [])];
  const strip = tv?.querySelector("[aria-label='Players and scores']")?.parentElement?.getBoundingClientRect();
  const chip = spots.find((el) => el.getBoundingClientRect().width > 0);
  if (chip) {
    const r = (chip.querySelector("svg") ?? chip).getBoundingClientRect();
    const left = r.left - box.left;
    const top = r.top - box.top;
    // Somebody who is there in full says it from beside the head: right, left, and right again. A face in the row only has the air above it.
    if (r.height > box.height * 0.12) return { x: left + r.width * (slot === 1 ? 0.12 : 0.9), y: top + r.height * (slot === 2 ? 0.74 : 0.36), guest: false };
    // With two rows of players, whoever is in the second one covers their own face, not somebody else's.
    const below = strip && r.top > strip.top + r.height ? r.height * 0.6 : 0;
    // The first letters of their name start right beside that face, so a second one hangs a little higher.
    const lift = slot > 0 ? box.width * 0.0075 : 0;
    return { x: left + r.width / 2 + beside, y: top + below - lift, guest: false };
  }
  return strip ? { x: strip.right - box.left - box.width * 0.03 - beside, y: strip.top - box.top, guest: true } : { x: box.width / 2 + beside, y: box.height * 0.88, guest: true };
}

export function Cheers() {
  const { view, who, serverNow } = useTv();
  const layer = useRef<HTMLDivElement>(null);
  /** The last one dealt with. Whatever is there when the page opens has been and gone. */
  const seen = useRef<number | null>(null);
  const [pops, setPops] = useState<Pop[]>([]);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const { cheers } = view;

  const take = useEffectEvent((list: readonly Cheer[]) => {
    const last = Math.max(seen.current ?? 0, ...list.map((c) => c.no));
    const from = seen.current;
    seen.current = last;
    if (from === null || !layer.current) return;
    const now = serverNow();
    const next = pops.slice();
    for (const c of list) {
      if (c.no <= from || now - c.at > STALE_MS || !CHEERS[c.e]) continue;
      const mine = next.filter((p) => p.id === c.id);
      if (next.length >= MOST || mine.length >= EACH) continue;
      const slot = [0, 1, 2].find((n) => !mine.some((p) => p.slot === n)) ?? 0;
      const at = anchorFor(layer.current, c.id, slot);
      const wait = (next.length - pops.length) * STAGGER_MS;
      next.push({ no: c.no, id: c.id, e: c.e, ...at, slot, wait });
      const timer = setTimeout(() => {
        timers.current.delete(timer);
        setPops((all) => all.filter((p) => p.no !== c.no));
      }, STAY_MS + wait);
      timers.current.add(timer);
    }
    if (next.length !== pops.length) setPops(next);
  });

  useEffect(() => {
    const timer = setTimeout(() => take(cheers ?? []), 0);
    return () => clearTimeout(timer);
  }, [cheers]);
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  return (
    <div ref={layer} aria-hidden className="cheer-layer">
      {pops.map((p) => (
        <span key={p.no} className="cheer-pop" style={{ left: p.x, top: p.y }}>
          <span className="cheer-bubble" style={{ animationDelay: `${p.wait}ms` }}>
            {CHEERS[p.e]}
            {p.guest && <Avatar index={who(p.id).avatar} className="cheer-from" />}
          </span>
        </span>
      ))}
    </div>
  );
}
