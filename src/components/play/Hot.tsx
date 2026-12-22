"use client";

/**
 * Hot Goods: a parcel that pays whoever holds it and will go off without
 * warning. The buttons keep their places for the whole round, so a throw is
 * one tap by feel, with your eyes on the TV.
 */

import type { CSSProperties } from "react";
import { HOTTEST_AFTER, useBurned } from "@/client/useBurned";
import { hotPay } from "@/game/scoring";
import { ParcelArt } from "@/components/props";
import { cx, fmt } from "@/components/ui";
import { ChoiceGrid, ErrorNote, EyesUp, participantsOf, PlayerChoice, playerById, roundKicker, useSender, type ScreenProps } from "./parts";

export function HotScreen({ room, view, me }: ScreenProps) {
  const s = useSender(room.send);
  const r = view.round?.kind === "hot" ? view.round : null;
  const paused = view.pausedLeft !== null;
  const burned = useBurned(r ?? { burned: 0, since: 0 }, !!r && !paused, room.serverNow);
  if (!r || !r.my) return null;

  const mine = r.holder === me.id;
  const before = (r.earned[me.id] ?? 0) + (mine ? hotPay(r.participants.length, r.burned, burned) : 0);
  const made = Math.round(before) * r.mult;
  const banked = (r.banked[me.id] ?? 0) * r.mult;

  if (!mine) {
    const holder = playerById(view, r.holder ?? undefined);
    return (
      <EyesUp title={holder ? `${holder.name} has it` : "Here it comes"} player={me} mood={r.from === me.id ? "sly" : "think"}>
        <div className="card flex w-full items-center justify-between gap-3 px-4 py-3.5" role="status">
          <span className="text-lg font-bold">Made from this one</span>
          <strong className="font-display text-gold tabular text-3xl font-extrabold">{fmt(made)}</strong>
        </div>
        <p className="text-mute max-w-xs text-lg text-balance">
          {r.from === me.id ? "Lovely throw. It can't come straight back to you." : "Thumbs ready. It could be you next."}
          {banked > 0 && ` You have ${fmt(banked)} put away.`}
        </p>
      </EyesUp>
    );
  }

  const others = participantsOf(view).filter((p) => p.id !== me.id);
  const heat = burned / 1000 / HOTTEST_AFTER;
  return (
    <>
      <div className="flex items-center gap-4">
        <span className={cx("shrink-0", paused ? undefined : "prop-tremble")} style={{ "--shake": `${0.4 + Math.min(1, heat) * 1.6}px` } as CSSProperties}>
          <ParcelArt heat={heat} style={{ fontSize: "6.2rem" }} />
        </span>
        <div className="min-w-0">
          <p className="text-gold text-sm font-extrabold tracking-[0.14em] uppercase">{roundKicker("Hot Goods", r.mult)}</p>
          <h1 className="font-display text-[1.9rem] font-extrabold">You&apos;re holding it!</h1>
          <p className="font-display text-gold tabular text-4xl font-extrabold" data-testid="hot-pay" aria-hidden>
            {fmt(made)}
          </p>
        </div>
      </div>
      <p className="text-lg font-bold text-balance" role="status">
        It pays more the longer you hold on. Throw it before it goes off.
      </p>
      <ChoiceGrid count={others.length}>
        {others.map((p) => {
          const open = r.my!.targets.includes(p.id);
          return (
            <PlayerChoice
              key={p.id}
              testId={`throw-${p.id}`}
              player={p}
              className={cx("throw", others.length > 4 && "choice-tight")}
              busy={s.busy === p.id}
              disabled={s.busy !== null || !open || paused}
              tag={open ? undefined : <span className="choice-tag">{p.id === r.from ? "threw it" : "away"}</span>}
              onClick={() => void s.run(p.id, { type: "throw", pass: r.passes, target: p.id })}
            />
          );
        })}
      </ChoiceGrid>
      {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
    </>
  );
}
