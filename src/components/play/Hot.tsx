"use client";

/**
 * Hot Goods: a parcel that pays whoever holds it and will go off without
 * warning. Holding it turns the phone red and leaves one thing to do: tap a
 * name. The names keep their places for the whole round, so a throw is one tap
 * by feel, with your eyes on the TV.
 */

import type { CSSProperties } from "react";
import { HOTTEST_AFTER, useBurned } from "@/client/useBurned";
import { hotPay } from "@/game/scoring";
import { Carrier } from "@/components/carrier";
import { ParcelArt } from "@/components/props";
import { Avatar, cx, fmt } from "@/components/ui";
import { Flood } from "./nerve";
import { ErrorNote, EyesUp, participantsOf, playerById, Spinner, useSender, type ScreenProps } from "./parts";

export function HotScreen({ room, view, me }: ScreenProps) {
  const s = useSender(room.send);
  const r = view.round?.kind === "hot" ? view.round : null;
  const paused = view.pausedLeft !== null;
  const burned = useBurned(r ?? { burned: 0, since: 0 }, !!r && !paused, room.serverNow);
  if (!r || !r.my) return null;

  const mine = r.holder === me.id;
  const made = Math.round((r.earned[me.id] ?? 0) + (mine ? hotPay(r.participants.length, r.burned, burned) : 0)) * r.mult;
  const banked = (r.banked[me.id] ?? 0) * r.mult;
  // Follows the time gone by and nothing else: nobody may guess how long is left.
  const heat = Math.min(1, burned / 1000 / HOTTEST_AFTER);
  const shake = { "--shake": `${(0.6 + heat * 2.4).toFixed(1)}px` } as CSSProperties;

  if (!mine) {
    const holder = playerById(view, r.holder ?? undefined);
    if (!holder) return <EyesUp title="Here it comes" player={me} mood="think" />;
    return (
      <section className="flex flex-1 flex-col items-center justify-center gap-4 py-2 text-center">
        <div className="hot-them" aria-hidden>
          <span className={cx("hot-them-parcel", !paused && "prop-tremble")} style={shake}>
            <ParcelArt heat={heat} style={{ fontSize: "1em" }} />
          </span>
          <Carrier key={holder.id} index={holder.avatar} heat={heat} style={{ fontSize: "1.62em" }} />
        </div>
        <h1 className="font-display text-4xl font-extrabold text-balance [overflow-wrap:anywhere]" role="status">
          {holder.name} has it
        </h1>
        <p className="text-mute text-lg text-balance">{r.from === me.id ? "Lovely throw. It can't come straight back to you." : "Thumbs ready. You could be next."}</p>
        <div className="card flex w-full items-stretch justify-around gap-3 px-4 py-3">
          <p className="flex flex-col">
            <strong className="font-display text-gold tabular text-3xl font-extrabold">{fmt(made)}</strong>
            <span className="text-base">from this one</span>
          </p>
          {banked > 0 && (
            <p className="border-line flex flex-col border-l-2 pl-6">
              <strong className="font-display text-mint tabular text-3xl font-extrabold">{fmt(banked)}</strong>
              <span className="text-base">put away</span>
            </p>
          )}
        </div>
      </section>
    );
  }

  const others = participantsOf(view).filter((p) => p.id !== me.id);
  const many = others.length > 4;
  return (
    <>
      <Flood tone="hot" />
      <div className="flex items-center justify-center gap-4">
        <span className={cx("shrink-0", !paused && "prop-tremble")} style={shake}>
          <ParcelArt heat={heat} style={{ fontSize: "clamp(5rem, 15dvh, 8rem)" }} />
        </span>
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-extrabold" role="status">
            You&apos;ve got it!
          </h1>
          <p className="font-display text-gold tabular text-[4rem] leading-none font-extrabold" data-testid="hot-pay" aria-hidden>
            {fmt(made)}
          </p>
        </div>
      </div>
      <div className="hot-throws" data-many={others.length > 8 ? "full" : many || undefined} style={{ "--rows": many ? Math.ceil(others.length / 2) : others.length } as CSSProperties}>
        {others.map((p) => {
          const open = r.my!.targets.includes(p.id);
          const busy = s.busy === p.id;
          return (
            <button
              key={p.id}
              type="button"
              data-testid={`throw-${p.id}`}
              className={cx("btn hot-throw", open ? "btn-gold" : "is-shut")}
              disabled={!busy && (s.busy !== null || !open || paused)}
              aria-busy={busy || undefined}
              aria-label={open ? `Throw it at ${p.name}` : undefined}
              onClick={busy ? undefined : () => void s.run(p.id, { type: "throw", pass: r.passes, target: p.id })}
            >
              <Avatar index={p.avatar} className="hot-throw-face" />
              <span className="min-w-0 flex-1 text-left">
                <span className="hot-throw-name" style={{ "--letters": p.name.length } as CSSProperties}>
                  {p.name}
                </span>
                {!open && <span className="hot-throw-why">{p.id !== r.from ? "gone quiet" : many ? "threw it" : "threw it to you"}</span>}
              </span>
              {busy && <Spinner className="hot-throw-spin" />}
            </button>
          );
        })}
      </div>
      {s.error ? <ErrorNote>{s.error.message}</ErrorNote> : !many && <p className="text-center text-lg font-bold">Tap a face to throw it.</p>}
    </>
  );
}
