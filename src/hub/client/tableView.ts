"use client";

import { useMemo } from "react";
import { useCalm } from "@/client/storage";
import type { PlayerId, SeatView, TableView } from "@/hub/contract";
import type { Hub } from "./useHub";

const nobody = (id: PlayerId): SeatView => ({ id, name: "Someone", avatar: 0, bot: false, connected: false, gone: true, index: -1, team: null, waiting: false, score: null });

/** The table as a game's screens want it (see TableView in contract.ts). Null when no game is on. */
export function useTableView(hub: Hub): TableView | null {
  const calm = useCalm();
  const { room, serverNow } = hub;
  return useMemo(() => {
    const t = room?.table;
    if (!room || !t) return null;
    const byId = new Map(t.seats.map((s) => [s.id, s]));
    return {
      code: room.code,
      seats: t.seats,
      who: (id) => byId.get(id) ?? nobody(id),
      options: t.options,
      step: t.step,
      gameNo: t.no,
      pocket: room.pocket,
      paused: t.paused,
      over: t.results !== null,
      results: t.results,
      clock: t.clock,
      fuse: t.fuse,
      serverNow,
      calm,
    };
  }, [room, serverNow, calm]);
}
