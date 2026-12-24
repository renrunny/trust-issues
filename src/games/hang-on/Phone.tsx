"use client";

import type { PhoneProps, PlayerId } from "@/hub/contract";
import { Avatar, cx } from "@/hub/kit";
import { Ask, Choice, LookUp, PickSomeone, tapSound, useBeats, usePhoneSound, Won } from "@/party";
import { isBoat, showTimes, type Hold } from "./engine";
import type { Move, View } from "./rules";
import { Boat, SignBoard } from "./world";

function RopeButton({ which, two, on, wet, onPick }: { which: "boat" | "boat2"; two: boolean; on: boolean; wet: boolean; onPick: () => void }) {
  return (
    <Choice testid={`grab-${which}`} on={on} disabled={wet} onPick={onPick} className="min-h-[5.4rem]!">
      <svg viewBox="-70 -140 390 160" className="h-[4.2rem] w-[8.5rem] shrink-0" aria-hidden>
        <Boat which={which} />
      </svg>
      <span className="flex flex-col">
        <span>{two ? (which === "boat" ? "The red boat" : "The blue boat") : "The boat's rope"}</span>
        {wet && <span className="text-mute text-sm">Wet hands. You had it alone last time.</span>}
      </span>
    </Choice>
  );
}

export function Phone({ view, table, me, send }: PhoneProps<View, Move>) {
  usePhoneSound();
  const { phase, mine } = view;
  // Points only once the TV has them on screen, so that nobody reads the end on their phone.
  const paid = useBeats(table, view.show && phase === "show" ? [showTimes(view.show.result.order.length).points] : [], undefined, `${view.ride}:${phase}`) > 0;
  const others = table.seats.filter((s) => s.id !== me.id && !s.gone).map((s) => s.id);
  const nameOf = (h: Hold | undefined) => (h === undefined ? "nothing" : h === "boat" ? (view.boats === 2 ? "the red boat" : "the boat") : h === "boat2" ? "the blue boat" : table.who(h).name);
  const grab = (on: Hold) => {
    tapSound();
    void send({ type: "grab", on });
  };

  if (phase === "grab") {
    return (
      <Ask
        title={mine ? `Hanging on to ${nameOf(mine)}` : "What do you grab?"}
        hint={
          mine ? (
            "You can still change your mind."
          ) : view.sign ? (
            <span className="flex items-center justify-center gap-2 text-left">
              <SignBoard sign={view.sign} className="w-8 shrink-0" />
              {view.sign === "bridge" ? "Third or further back gets knocked off." : "Second in line gets 3 extra."}
            </span>
          ) : (
            "The further from the boat, the more it pays. If there is a boat."
          )
        }
      >
        <div className="flex flex-col gap-3">
          <RopeButton which="boat" two={view.boats === 2} on={mine === "boat"} wet={view.barred === "boat"} onPick={() => grab("boat")} />
          {view.boats === 2 && <RopeButton which="boat2" two on={mine === "boat2"} wet={view.barred === "boat2"} onPick={() => grab("boat2")} />}
          <PickSomeone table={table} among={others} chosen={isBoat(mine) ? null : mine} onPick={grab} not={view.barred && !isBoat(view.barred) ? { [view.barred]: "Not twice in a row" } : undefined} />
        </div>
      </Ask>
    );
  }

  if (phase === "call") {
    const nobody = (view.counted?.boat ?? 0) + (view.counted?.boat2 ?? 0) === 0;
    const holding = (
      <span className="inline-flex items-center gap-2">
        You have {mine && !isBoat(mine) ? <Avatar index={table.who(mine as PlayerId).avatar} className="text-base" /> : null}
        <strong className="text-paper">{nameOf(mine)}</strong>
      </span>
    );
    return (
      <Ask title={view.sure ? `Hanging on to ${nameOf(mine)}` : nobody ? "Nobody has the boat!" : "Stay or switch?"} hint={view.sure ? "You can still change your mind." : holding}>
        <div className="flex flex-col gap-3">
          {mine !== undefined && (
            <button type="button" data-testid="stay" className={cx("btn btn-lg btn-block", view.sure ? "btn-mint" : "btn-gold")} onClick={() => (tapSound(), void send({ type: "stay" }))}>
              {view.sure ? "Holding tight" : `Stay on ${nameOf(mine)}`}
            </button>
          )}
          {mine !== "boat" && <RopeButton which="boat" two={view.boats === 2} on={false} wet={view.barred === "boat"} onPick={() => grab("boat")} />}
          {view.boats === 2 && mine !== "boat2" && <RopeButton which="boat2" two on={false} wet={view.barred === "boat2"} onPick={() => grab("boat2")} />}
          <PickSomeone table={table} among={others.filter((id) => id !== mine)} onPick={grab} not={view.barred && !isBoat(view.barred) ? { [view.barred]: "Not twice in a row" } : undefined} />
        </div>
      </Ask>
    );
  }

  const result = view.show?.result;
  if (phase === "over") {
    return <Won me={me} n={view.scores[me.id] ?? 0} title="Back on dry land" mood="happy" />;
  }
  if (paid && result) {
    const n = result.points[me.id] ?? 0;
    return (
      <Won me={me} n={n} title={n > 0 ? (result.depth[me.id] === 1 ? "You had the boat" : `You were ${["", "first", "second", "third", "fourth", "fifth"][result.depth[me.id]] ?? "way back"} in line`) : result.bonked.includes(me.id) ? "That was a bridge" : mine === undefined ? "You floated" : "Still in the lake"}>
        {n > 0 && result.hangers[me.id] > 0 ? `${result.hangers[me.id]} of that for whoever hung on you.` : null}
      </Won>
    );
  }
  return (
    <LookUp me={me} mood={mine === undefined ? "asleep" : "sly"} title={mine === undefined ? "You brought your own" : `Hanging on to ${nameOf(mine)}`}>
      {mine === undefined ? "You didn't grab anything, so you float." : phase === "lock" || !result ? "Too late to change it now." : "Eyes on the TV."}
    </LookUp>
  );
}
