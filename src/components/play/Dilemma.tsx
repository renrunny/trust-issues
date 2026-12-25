"use client";

/** The Dilemma: one secret choice. The Pot, Lone Wolf or Pickpocket. */

import type { ReactNode } from "react";
import { POINTS } from "@/game/constants";
import type { ClientView, RoundView } from "@/game/types";
import { BellArt, HouseArt, LootArt, PotArt, ShareArt, SnatchArt, wolfish } from "@/components/quick-art";
import { Character } from "@/components/cast/Character";
import { cx, signed } from "@/components/ui";
import { People, Person } from "./quick";
import { Chose, ErrorNote, Locked, participantsOf, playerById, progressLine, roundKicker, Spinner, useSender, type ScreenProps, type Sender } from "./parts";

type Dilemma = Extract<RoundView, { kind: "dilemma" }>;

const TITLES: Record<Dilemma["sub"], { name: string; ask: string }> = {
  pot: { name: "The Pot", ask: "Share it, or snatch it?" },
  unique: { name: "Lone Wolf", ask: "Pick a number nobody else picks." },
  rob: { name: "Pickpocket", ask: "Stay home, or rob somebody?" },
};

/** What a stored choice reads back as. */
function choiceLabel(view: ClientView, r: Dilemma, choice: string): string {
  if (r.sub === "pot") return choice === "snatch" ? "Snatch" : "Share";
  if (r.sub === "unique") return `Number ${choice}`;
  if (choice === "home") return "Stay home";
  return `Rob ${playerById(view, choice)?.name ?? "someone"}`;
}

/** What it pays, one line each, with the same little pictures as on the TV. */
function Stakes({ rows }: { rows: ReadonlyArray<{ art: ReactNode; text: ReactNode }> }) {
  return (
    <ul className="stakes">
      {rows.map((row, i) => (
        <li key={i}>
          <span className="stakes-art" aria-hidden>
            {row.art}
          </span>
          <span>{row.text}</span>
        </li>
      ))}
    </ul>
  );
}

function Pts({ n }: { n: number }) {
  return <strong className={n < 0 ? "text-alert" : "text-mint"}>{signed(n)}</strong>;
}

interface PartProps {
  view: ClientView;
  r: Dilemma;
  s: Sender;
  pick: (choice: string) => void;
}

function Pot({ r, s, pick }: PartProps) {
  const P = POINTS.pot;
  const m = r.mult;
  const busy = s.busy !== null;
  return (
    <>
      <Stakes
        rows={[
          { art: <ShareArt />, text: <>Everybody shares: <Pts n={P.everyoneShares * m} /> each</> },
          { art: <SnatchArt />, text: <>{r.param === 1 ? "One snatches" : `Up to ${r.param} snatch`}: <Pts n={P.snatch * m} />, the rest <Pts n={P.sucker * m} /></> },
          { art: <PotArt state="smashed" />, text: <>More than that: <Pts n={P.collapse * m} />, the rest <Pts n={P.loyal * m} /></> },
        ]}
      />
      <div className="pot-choice">
        {(["share", "snatch"] as const).map((choice) => (
          <button key={choice} type="button" data-testid={`dilemma-${choice}`} className="btn pot-button" data-choice={choice} disabled={busy && s.busy !== choice} aria-busy={s.busy === choice || undefined} onClick={() => !busy && pick(choice)}>
            <span className="pot-art" aria-hidden>
              {s.busy === choice ? <Spinner /> : choice === "share" ? <ShareArt /> : <SnatchArt />}
            </span>
            {choice === "share" ? "Share" : "Snatch"}
          </button>
        ))}
      </div>
    </>
  );
}

function Unique({ view, r, s, pick }: PartProps) {
  const P = POINTS.unique;
  const m = r.mult;
  const busy = s.busy !== null;
  const me = playerById(view, view.me.id);
  const numbers = Array.from({ length: r.param }, (_, i) => i + 1);
  return (
    <>
      <div className="wolf-rule">
        <p className="text-lg leading-snug">
          The highest number with only one wolf on it gets <Pts n={P.top * m} /> extra. Two wolves on one number get nothing.
        </p>
        {me && <Character index={me.avatar} mood="idle" costume={wolfish} still className="text-[5.2rem]" />}
      </div>
      <div className="wolf-numbers" style={{ "--rows": Math.ceil(numbers.length / 2) } as React.CSSProperties}>
        {numbers.map((n) => {
          const key = String(n);
          return (
            <button key={n} type="button" data-testid={`dilemma-${n}`} className={cx("btn wolf-number tabular", numbers.length % 2 === 1 && n === numbers.length && "col-span-2")} disabled={busy && s.busy !== key} aria-busy={s.busy === key || undefined} onClick={() => !busy && pick(key)}>
              {s.busy === key ? <Spinner /> : n}
              <span>
                <span className="sr-only">worth </span>
                {signed(P.per * n * m)}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}

function Rob({ view, r, s, pick }: PartProps) {
  const P = POINTS.rob;
  const m = r.mult;
  const busy = s.busy !== null;
  const others = participantsOf(view).filter((p) => p.id !== view.me.id);
  return (
    <>
      <Stakes
        rows={[
          { art: <LootArt />, text: <>Rob somebody: take <strong className="text-mint">{P.steal * m}</strong> from them</> },
          { art: <BellArt />, text: <>Two rob the same: <Pts n={P.caught * m} /> each, the victim <Pts n={P.alarm * m} /></> },
        ]}
      />
      <div className="read-step">
        <button type="button" data-testid="dilemma-home" className="btn btn-mint home-button" disabled={busy && s.busy !== "home"} aria-busy={s.busy === "home" || undefined} onClick={() => !busy && pick("home")}>
          {s.busy === "home" ? <Spinner /> : <HouseArt className="text-[3.4rem]" />}
          Stay home
          <span className="text-lg">{signed(P.home * m)}</span>
        </button>
        <p className="or-rob font-display -mb-1 text-lg leading-tight font-extrabold">Or rob:</p>
        <People count={others.length}>
          {others.map((p) => (
            <Person key={p.id} testId={`dilemma-${p.id}`} player={p} label={<><span className="sr-only">Rob </span>{p.name}</>} crowd={others.length} busy={s.busy === p.id} disabled={busy} onClick={() => pick(p.id)} />
          ))}
        </People>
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
        <p className="text-mute">Keep a straight face.</p>
      </Locked>
    );
  }

  const part = { view, r, s, pick: (choice: string) => void s.run(choice, { type: "dilemma", choice }) };
  return (
    <>
      <header>
        <p className={cx("text-gold text-sm font-extrabold tracking-[0.14em] uppercase", r.mult === 1 && !r.twist && "tiny-hide")}>{roundKicker(TITLES[r.sub].name, r)}</p>
        <h1 className="dilemma-title font-display mt-1 text-[1.75rem] leading-tight font-extrabold text-balance">{TITLES[r.sub].ask}</h1>
      </header>
      {r.sub === "pot" && <Pot {...part} />}
      {r.sub === "unique" && <Unique {...part} />}
      {r.sub === "rob" && <Rob {...part} />}
      {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
    </>
  );
}
