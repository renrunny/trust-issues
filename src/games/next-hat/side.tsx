"use client";

/** My side of the bar: my two coasters, and what I can do with them. */

import type { PlayerId, SeatView, SendResult } from "@/hub/contract";
import { ems } from "@/hub/kit";
import { useState } from "react";
import { Beermat, Fuse } from "./bill";
import { u, useNow, type Clock } from "./clock";
import { ANSWER, COASTERS, HIT, priceOf, risesOf, spinLeft, SPIN } from "./engine";
import type { Move, RowView, View } from "./rules";
import { mineOf, WIDE, type Plan } from "./stage";
import { BUTTONS, handLine, lateLine, offerLine, troubleLine, WAITING } from "./told";
import { fitType } from "./type";
import { Mat, Wet } from "./world";

type Send = (m: Move) => Promise<SendResult>;

/** A line over the buttons: one line of type, or two before it gets small. */
function Told({ children, testid }: { children: string; testid?: string }) {
  const one = (WIDE - 30) / ems(children);
  const size = one >= 17 ? Math.min(18.5, one) : fitType(children, WIDE - 34, 40, { max: 17, min: 14, lead: 1.15 }).size;
  return (
    <p className="next-hat-hand" data-testid={testid} style={{ fontSize: u(size) }}>
      {children}
    </p>
  );
}

export function MySide({ clock, plan, view, me, name, picked, onPick, onHappened, saying, send, still, boxRef }: { clock: Clock; plan: Plan; view: View; me: SeatView; name: (id: PlayerId) => string; picked: RowView | null; onPick: (no: number | null) => void; onHappened: (no: number) => void; /** I have just said so, and the bar hasn't heard yet. */ saying: number | null; send: Send; /** Something is happening: only my coasters lie there. */ still: boolean; boxRef: React.RefObject<HTMLDivElement | null> }) {
  const mine = view.rows.flatMap((r) => r.on.filter((c) => c.by === me.id).map((c) => ({ ...c, row: r })));
  const t = useNow(clock, [...mine.map((c) => c.at + SPIN), ...Object.values(picked?.hush ?? {}), ...(picked ? risesOf(picked, view.end) : []), view.last, ...view.hits.map((h) => h.show + HIT.wipe)]);
  const [sent, setSent] = useState(false);
  const claim = view.rows.find((r) => r.claim?.by === me.id && t < r.claim.until + 1)?.claim ?? null;
  // What has just been paid out is still on its way home.
  const away = view.hits.filter((h) => (h.on.includes(me.id) || h.early.includes(me.id)) && t < h.show + HIT.wipe).length;
  const hand = Math.max(0, COASTERS - mine.length - away);
  const spots = mineOf(plan);
  const high = plan.h - plan.bar;

  const put = async (no: number, from?: number) => {
    if (sent) return;
    setSent(true);
    const res = await send(from === undefined ? { type: "put", no } : { type: "put", no, from });
    setSent(false);
    if (res.ok || res.code === "invalid") onPick(null);
  };

  if ((claim || saying !== null) && !still)
    return (
      <div className="next-hat-side" style={{ top: u(plan.bar), height: u(high) }} data-testid="waiting">
        <Told>{WAITING}</Told>
        {claim ? <Fuse key={claim.at} clock={clock} from={claim.at} until={claim.at + ANSWER} colour="#f6f1e4" /> : <div className="next-hat-fuse" />}
        <Beermat testid="back" off={!claim} onClick={() => claim && void send({ type: "back", no: claim.no })}>
          {BUTTONS.back}
        </Beermat>
      </div>
    );

  if (picked && !still) {
    const there = picked.on.some((c) => c.by === me.id);
    const others = picked.on.filter((c) => c.by !== me.id).map((c) => name(c.by));
    const full = !there && picked.on.length >= view.room;
    const hushed = t < (picked.hush[me.id] ?? 0);
    const early = picked.on.some((c) => c.by === me.id && spinLeft(c, t) > 0);
    // The gold one is what I most likely want: with a coaster in my hand that is getting rid of it.
    const ready = !there && !full && hand > 0;
    const line = hushed ? troubleLine("hushed", []) : full ? troubleLine("full", others) : early ? handLine(0, 1, false) : offerLine(priceOf(picked, t, view.last), others);
    return (
      <div className="next-hat-side next-hat-choice" style={{ top: u(plan.bar), height: u(high) }} data-testid="choice">
        <Told testid="offer">{line}</Told>
        {!there && !full && (
          <div className="next-hat-pair">
            {ready ? (
              <Beermat testid="put" tone="amber" off={sent} onClick={() => void put(picked.no)}>
                {BUTTONS.put}
              </Beermat>
            ) : (
              mine.map((c) => {
                const from = BUTTONS.from(c.row.tag);
                return (
                  <Beermat key={c.no} testid={`from-${c.no}`} size={fitType(from, 152, 40, { max: 20.5, min: 14, lead: 1.05 }).size} off={sent} onClick={() => void put(picked.no, c.no)}>
                    {from}
                  </Beermat>
                );
              })
            )}
          </div>
        )}
        <Beermat testid="happened" tone={ready ? undefined : "amber"} off={hushed} onClick={() => onHappened(picked.no)}>
          {BUTTONS.happened}
        </Beermat>
      </div>
    );
  }

  const spinning = mine.filter((c) => spinLeft(c, t) > 0).length;
  const ours = mine.some((c) => c.row.kind === "us");
  const late = view.late.includes(me.id) ? lateLine(Math.min(...clock.table.seats.filter((s) => !s.gone && s.id !== me.id && !view.late.includes(s.id)).map((s) => view.scores[s.id] ?? 0), 999)) : null;
  return (
    <div className="next-hat-side" style={{ top: u(plan.bar), height: u(high) }} data-testid="hand">
      {!still && <Told>{late ?? handLine(hand, spinning, ours)}</Told>}
      <div ref={boxRef} className="next-hat-mine">
        {spots.map((s, i) => (
          <div key={i} className="next-hat-mine-spot" style={{ left: u(s.x - s.d / 2), top: u(s.y - plan.bar - s.d / 2) }}>
            <Wet d={s.d} />
            <div className="next-hat-mine-mat" data-out={i >= hand ? "" : undefined} style={{ transform: `rotate(${i ? 7 : -9}deg)` }}>
              <Mat mine avatar={me.avatar} d={s.d} mood={hand === 2 ? "idle" : "sly"} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
