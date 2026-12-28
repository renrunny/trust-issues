/** What both kinds of phone screens know about somebody's turn. */

import { useState } from "react";
import type { Rank } from "@/cards/cards";
import type { PlayerId } from "@/hub/contract";
import type { MyView, View } from "./rules";

/** What is picked: kept while others have their turn, for as long as it can still be asked. */
export function usePick(mine: MyView) {
  const [pick, setPick] = useState<{ target: PlayerId | null; rank: Rank | null }>({ target: null, rank: null });
  const open = mine.targets.filter((x) => x.ok);
  // With one person to ask there is nothing to pick.
  const only = open.length === 1 ? open[0].id : null;
  const target = only ?? (open.some((x) => x.id === pick.target) ? pick.target : null);
  const rank = mine.ranks.length === 1 ? mine.ranks[0].rank : mine.ranks.some((x) => x.rank === pick.rank) ? pick.rank : null;
  return {
    target,
    rank,
    pickTarget: (id: PlayerId) => setPick((p) => ({ ...p, target: id })),
    pickRank: (r: Rank) => setPick((p) => ({ ...p, rank: r })),
    /** Just asked: still after the same rank, but from somebody else. With nobody else to ask, after something else. */
    asked: () => setPick({ target: null, rank: only ? null : rank }),
  };
}

/** No cards and an empty pond. Giving away or laying down the last ones comes first: that is still being shown. */
export function isDone(view: View, me: PlayerId): boolean {
  const busy = view.phase === "answered" ? view.request?.target === me : view.laid.some((b) => b.who === me);
  return view.players[me].out && !busy;
}
