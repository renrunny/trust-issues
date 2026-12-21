"use client";

/** One More Door: run with the bag, or stay for more. */

import { DOORS } from "@/game/constants";
import { doorRisk } from "@/game/scoring";
import { fmt } from "@/components/ui";
import { ErrorNote, EyesUp, Locked, progressLine, roundKicker, Spinner, StepHead, useSender, type ScreenProps } from "./parts";

export function DoorsScreen({ room, view, me }: ScreenProps) {
  const s = useSender(room.send);
  const r = view.round;
  if (!r || r.kind !== "doors" || !r.my) return null;
  const bag = (r.bags[me.id] ?? 0) * r.mult;

  if (!r.my.inside) {
    return (
      <EyesUp title={bag > 0 ? "You're out. Safe." : "You're out"} player={me} mood={bag > 0 ? "sly" : "sad"}>
        <p className="text-mute max-w-xs text-lg text-balance">
          {bag > 0 ? (
            <>
              You got away with <strong className="text-gold">{fmt(bag)}</strong>. Now shout advice at the others.
            </>
          ) : (
            "Nothing in your bag. Shout advice at the others."
          )}
        </p>
      </EyesUp>
    );
  }

  if (r.my.choice !== undefined) {
    return (
      <Locked wait={progressLine(view)}>
        <p>{r.my.choice === "run" ? `You're running, with ${fmt(bag)}.` : "You're staying. Brave."}</p>
      </Locked>
    );
  }

  const busy = s.busy !== null;
  const worst = doorRisk(r.door, r.inside.length, r.crew);
  const best = doorRisk(r.door, 1, r.crew);
  return (
    <>
      <StepHead kicker={roundKicker("One More Door", r.mult)} title={`Door ${r.door + 1} of ${DOORS.loot.length}`} />
      <div className="card flex items-center justify-between gap-3 px-4 py-3.5">
        <span className="text-lg font-bold">
          <span aria-hidden>💰 </span>In your bag
        </span>
        <strong className="font-display text-gold tabular text-3xl font-extrabold">{fmt(bag)}</strong>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          data-testid="door-run"
          className="btn btn-mint stake"
          disabled={busy && s.busy !== "run"}
          aria-busy={s.busy === "run" || undefined}
          onClick={() => !busy && void s.run("run", { type: "door", choice: "run" })}
        >
          <span aria-hidden className="stake-emoji">
            {s.busy === "run" ? <Spinner /> : "🏃"}
          </span>
          Run
          <span className="stake-sub">keep {fmt(bag)}</span>
        </button>
        <button
          type="button"
          data-testid="door-stay"
          className="btn btn-coral stake"
          disabled={busy && s.busy !== "stay"}
          aria-busy={s.busy === "stay" || undefined}
          onClick={() => !busy && void s.run("stay", { type: "door", choice: "stay" })}
        >
          <span aria-hidden className="stake-emoji">
            {s.busy === "stay" ? <Spinner /> : "🚪"}
          </span>
          One more
          <span className="stake-sub">+{fmt(DOORS.loot[r.door] * r.mult)}, or lose it all</span>
        </button>
      </div>
      <p className="text-center text-lg">
        {r.inside.length > 1 ? (
          <>
            Alarm: <strong>{worst}%</strong> if everyone stays, <strong>{best}%</strong> if it&apos;s only you.
          </>
        ) : (
          <>
            Only you left. Alarm: <strong>{best}%</strong>.
          </>
        )}
      </p>
      {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
      <p className="text-mute text-center text-base">Freeze, and you leave with nothing.</p>
    </>
  );
}
