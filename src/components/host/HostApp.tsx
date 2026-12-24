"use client";

/**
 * Trust Issues on the TV. The hub owns the page and the connection
 * (src/hub/tv/TvApp.tsx) and hands over the whole screen while the show is on.
 */

import { isSpeaking } from "@/client/show-audio";
import { useShowRoom } from "@/client/useRoom";
import type { Hub } from "@/hub/client/useHub";
import { Splash } from "@/components/ui";
import { Show } from "./Show";
import "./host.css";

export default function HostApp({ hub, token, onShelf }: { hub: Hub; token: string | null; onShelf?: () => void }) {
  const room = useShowRoom(hub, isSpeaking);
  if (!room.view) return <Splash spinner />;
  return <Show room={room} view={room.view} token={token} onShelf={onShelf} />;
}
