"use client";

/** The Dilemma: one secret choice. The Pot, Lone Wolf or Pickpocket. */

import type { ReactNode } from "react";
import { POINTS } from "@/game/constants";
import type { ClientView, RoundView } from "@/game/types";
import { cx, fmt, signed } from "@/components/ui";
import {
  Chose,
  ErrorNote,
  Locked,
  participantsOf,
  PlayerChoice,
  playerById,
  progressLine,
  roundKicker,
  Spinner,
  StepHead,
  useSender,
  type Sender,
  type ScreenProps,
} from "./parts";

type Dilemma = Extract<RoundView, { kind: "dilemma" }>;

const TITLES: Record<Dilemma["sub"], string> = { pot: "The Pot", unique: "Lone Wolf", rob: "Pickpocket" };

function Stakes({ children }: { children: ReactNode }) {
  return <ul className="card flex list-none flex-col gap-1.5 px-4 py-3 text-base leading-snug">{children}</ul>;
}

/** What a stored choice reads back as. */
function choiceLabel(view: ClientView, r: Dilemma, choice: string): string {
  if (r.sub === "pot") return choice === "snatch" ? "Snatch" : "Share";
  if (r.sub === "unique") return `Number ${choice}`;
  if (choice === "home") return "Stay home";
  return `Rob ${playerById(view, choice)?.name ?? "someone"}`;
}

function Pot({ r, s, pick }: { r: Dilemma; s: Sender; pick: (choice: string) => void }) {
  const P = POINTS.pot;
  const m = r.mult;
  const busy = s.busy !== null;
  return (
    <>
      <Stakes>
        <li>
          All share: <strong>{signed(P.everyoneShares * m)}</strong> each.
        </li>
        <li>
          A few snatch: they get <strong>{signed(P.snatch * m)}</strong>, sharers <strong>{signed(P.sucker * m)}</strong>.
        </li>
        <li>
          <strong>If more than {r.param} snatch, the pot collapses.</strong> Snatchers <strong>{signed(P.collapse * m)}</strong>, sharers{" "}
          <strong>{signed(P.loyal * m)}</strong>.
        </li>
      </Stakes>
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          data-testid="dilemma-share"
          className="btn btn-mint stake"
          disabled={busy && s.busy !== "share"}
          aria-busy={s.busy === "share" || undefined}
          onClick={() => !busy && pick("share")}
        >
          <span aria-hidden className="stake-emoji">
            {s.busy === "share" ? <Spinner /> : "🤝"}
          </span>
          Share
          <span className="stake-sub">
            {signed(P.sucker * m)} to {signed(P.loyal * m)}
          </span>
        </button>
        <button
          type="button"
          data-testid="dilemma-snatch"
          className="btn btn-coral stake"
          disabled={busy && s.busy !== "snatch"}
          aria-busy={s.busy === "snatch" || undefined}
          onClick={() => !busy && pick("snatch")}
        >
          <span aria-hidden className="stake-emoji">
            {s.busy === "snatch" ? <Spinner /> : "🫳"}
          </span>
          Snatch
          <span className="stake-sub">
            {signed(P.snatch * m)} or {signed(P.collapse * m)}
          </span>
        </button>
      </div>
    </>
  );
}

function Unique({ r, s, pick }: { r: Dilemma; s: Sender; pick: (choice: string) => void }) {
  const P = POINTS.unique;
  const m = r.mult;
  const busy = s.busy !== null;
  const numbers = Array.from({ length: r.param }, (_, i) => i + 1);
  // Up to five sit in one row; six or seven split into two even rows.
  const columns = numbers.length <= 5 ? numbers.length : Math.ceil(numbers.length / 2);
  return (
    <>
      <Stakes>
        <li>
          <strong>Highest number that nobody else picked wins big.</strong>
        </li>
        <li>
          Alone on a number: <strong>{fmt(P.per * m)}</strong> × the number. Highest loner: <strong>{signed(P.top * m)}</strong> more.
        </li>
        <li>Same number as someone else: nothing.</li>
      </Stakes>
      <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {numbers.map((n) => {
          const key = String(n);
          return (
            <button
              key={n}
              type="button"
              data-testid={`dilemma-${n}`}
              className="btn numkey tabular"
              disabled={busy && s.busy !== key}
              aria-busy={s.busy === key || undefined}
              onClick={() => !busy && pick(key)}
            >
              {s.busy === key ? <Spinner /> : n}
              <span className="numkey-sub">
                <span className="sr-only">worth </span>
                {fmt(P.per * n * m)}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}

function Rob({ view, r, s, pick }: { view: ClientView; r: Dilemma; s: Sender; pick: (choice: string) => void }) {
  const P = POINTS.rob;
  const m = r.mult;
  const busy = s.busy !== null;
  const others = participantsOf(view).filter((p) => p.id !== view.me.id);
  const many = others.length > 4;
  return (
    <>
      <Stakes>
        <li>
          Rob someone alone: take <strong>{fmt(P.steal * m)}</strong> from them.
        </li>
        <li>
          Two or more rob the same person: alarm. Robbers <strong>{signed(P.caught * m)}</strong> each, the victim{" "}
          <strong>{signed(P.alarm * m)}</strong>.
        </li>
      </Stakes>
      <button
        type="button"
        data-testid="dilemma-home"
        className="btn btn-mint btn-block btn-tall"
        disabled={busy && s.busy !== "home"}
        aria-busy={s.busy === "home" || undefined}
        onClick={() => !busy && pick("home")}
      >
        {s.busy === "home" ? <Spinner /> : <span aria-hidden>🏠</span>}
        Stay home ({signed(P.home * m)})
      </button>
      <div className={cx("grid gap-2.5", many ? "grid-cols-2" : "grid-cols-1")}>
        {others.map((p) => (
          <PlayerChoice
            key={p.id}
            testId={`dilemma-${p.id}`}
            player={p}
            label={
              <>
                <span className="text-alert">Rob</span> {p.name}
              </>
            }
            className={many ? "choice-tight" : undefined}
            busy={s.busy === p.id}
            disabled={busy}
            onClick={() => pick(p.id)}
          />
        ))}
      </div>
    </>
  );
}

export function DilemmaScreen({ room, view }: ScreenProps) {
  const s = useSender(room.send);
  const r = view.round;
  if (!r || r.kind !== "dilemma" || !r.my) return null;
  const mine = r.my.choice;

  if (mine !== undefined) {
    return (
      <Locked wait={progressLine(view)}>
        <Chose label="You chose:">{choiceLabel(view, r, mine)}</Chose>
        <p className="text-mute">No take-backs.</p>
      </Locked>
    );
  }

  const pick = (choice: string) => void s.run(choice, { type: "dilemma", choice });
  return (
    <>
      <StepHead kicker={roundKicker("The Dilemma", r.mult)} title={TITLES[r.sub]} sub="One secret choice. No take-backs." />
      {r.sub === "pot" && <Pot r={r} s={s} pick={pick} />}
      {r.sub === "unique" && <Unique r={r} s={s} pick={pick} />}
      {r.sub === "rob" && <Rob view={view} r={r} s={s} pick={pick} />}
      {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
    </>
  );
}
