"use client";

/** A thumb on a card: the same for a coaster, a vote and the last call, so that nobody beside me can tell what I have just done. */

import { useCallback, useEffect, useRef, type RefObject } from "react";
import { buzz } from "@/hub/kit";
import { useWish } from "@/party";
import type { Picture } from "./picture";
import { seconds } from "./scene";
import { tap } from "./sounds";

/** Whoever taps twice has not read the second question. */
const TOO_SOON = 0.4;

export interface Tapped {
  card: number;
  /** By seconds(). */
  at: number;
}

/** `wish` is the card I have tapped, until the rules know about it. `tapped` is for the curtsy. */
export function useTap({ table, send }: Pick<Picture, "table" | "send">, what: "put" | "vote", open: boolean): { wish: number | null; tapped: RefObject<Tapped | null>; choose: (card: number) => void } {
  const { step } = table;
  const [wish, wishFor] = useWish<number | null>(table, null, (card) => (card === null ? Promise.resolve({ ok: true as const }) : send({ type: what, card })));
  const tapped = useRef<Tapped | null>(null);
  const since = useRef(0);
  useEffect(() => {
    since.current = seconds();
  }, [step]);
  const choose = useCallback(
    (card: number) => {
      const at = seconds();
      if (!open || at - since.current < TOO_SOON) return;
      tapped.current = { card, at };
      buzz(12);
      tap();
      wishFor(card);
    },
    [open, wishFor],
  );
  return { wish, tapped, choose };
}
