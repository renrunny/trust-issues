"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { PhoneProps, PlayerId, TableView } from "@/hub/contract";
import { Avatar, buzz, ems } from "@/hub/kit";
import { Ask, Choice, LookUp, useBeats, useWish, Won } from "@/party";
import { names } from "@/party/rules";
import { NAME_SECONDS, RAISE, RAISE_SWAP, resultTimes, REVEAL, ROUNDS, seated } from "./engine";
import { KINDS, NAME_MAX, type Kind } from "./museum";
import "./potato.css";
import type { Card, Move, View } from "./rules";
import { UNVEIL } from "./show";
import { DASH_HELP, DO_HELP, KEEP_LINE, numberWord, SAFETY_LINE, whole } from "./words";

/** What to get, readable while running. */
function Contests({ row }: { row: View["row"] }) {
  return (
    <ul className="potato-list">
      {row.map(
        (c) =>
          c && (
            <li key={c.id}>
              <b>{c.title}</b>
              <span>{c.how}</span>
            </li>
          ),
      )}
    </ul>
  );
}

/** What the next contest asks for besides an object. */
const need = (c: Card | null) => (c?.needs ? `You need ${c.needs}.` : null);

/** The one thing to do right now. */
function Now({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="potato-now">
      <b className="font-display">{title}</b>
      {children && <span>{children}</span>}
    </div>
  );
}

export function Phone({ view, table, me, send, busy }: PhoneProps<View, Move>) {
  const { phase, locked, contest, mine, row, round } = view;
  const key = `${phase}:${round}${view.rematch ? ":again" : ""}`;
  const [back, pickBack] = useWish<PlayerId | null>(table, mine?.back ?? null, (on) => send({ type: "back", on: on! }));
  const [vote, pickVote] = useWish<PlayerId | null>(table, mine?.vote ?? null, (on) => send({ type: "won", on: on! }));
  const outcome = view.outcome;
  // What the TV is showing by now. A phone never knows more than the TV does.
  const raise = view.givers ? RAISE_SWAP : RAISE;
  const times =
    phase === "think" && view.givers ? [UNVEIL.pull + 0.5]
    : phase === "raise" ? [raise.three, raise.two, raise.one, raise.up, ...(view.givers ? [RAISE_SWAP.hand] : [])]
    : phase === "reveal" ? [REVEAL.keep]
    : phase === "do" && view.opens > 0 ? [view.opens]
    : phase === "result" && outcome ? [resultTimes(outcome).points ?? 999]
    : [];
  const beat = useBeats(table, times, (i) => phase === "raise" && buzz(i === 3 ? [90, 40, 160] : 45), key);
  const seats = whole(table.seats);
  const nameOf = (side: PlayerId | null | undefined) => names(view.sides.find((s) => s.id === side)?.who ?? [], seats);

  if (!mine) return <LookUp me={me} />;
  const left = view.left[mine.side] ?? 0;
  const partners = (view.sides.find((s) => s.id === mine.side)?.who ?? []).filter((id) => id !== me.id);
  // Somebody who has only just come in. They back and they vote like everybody else, but there is nothing for them to hold up yet.
  const watching = round > 0 && !view.lineup.includes(mine.side);
  const wait = (
    <LookUp me={me} mood="happy" title="You're in from the next contest.">
      Until then you back and you judge.
    </LookUp>
  );

  switch (phase) {
    case "brief":
      return (
        <Ask title="What could win these?">
          <Contests row={row} />
          <p className="text-mute text-center text-lg leading-snug text-balance">{DASH_HELP}</p>
        </Ask>
      );

    case "dash": {
      const home = view.in.includes(me.id);
      // Whoever brings two shoes has brought a shoe.
      const extra = [...new Set(row.flatMap((c) => (c?.needs ? [c.needs] : [])))].filter((x, _, all) => !(x === "a shoe" && all.includes("two shoes")));
      return (
        <Ask
          title={home ? "Sit down. Hide nothing yet." : `Get ${numberWord(view.things)} things`}
          hint={partners.length && !home ? `You and ${names(partners, seats)} share one pile of ${numberWord(view.things)}.` : undefined}
          className="potato-dash"
        >
          {/* Before the list: on a small phone the end of the list is under the button, and the TV has that as well */}
          {!home && (
            <div className="flex flex-col gap-1 text-center leading-snug text-balance">
              <p className="font-bold">{SAFETY_LINE}</p>
              {extra.length > 0 && <p className="text-gold font-bold">Somebody also bring: {extra.join(", ")}</p>}
            </div>
          )}
          <Contests row={row} />
          {/* A click, not a touch: this phone is being carried through the house by its lower edge */}
          {!home && (
            <div className="potato-home">
              <button type="button" className="btn btn-lg btn-block" data-testid="home" disabled={busy} onClick={() => void send({ type: "home" })}>
                {busy ? "Telling the TV" : "I'm back"}
              </button>
            </div>
          )}
        </Ask>
      );
    }

    case "think": {
      if (watching) return wait;
      if (!contest)
        return (
          <Ask title="Last one, double points">
            <Now title={left > 0 ? "Pick up everything you have left." : "Nothing left."}>{left > 0 ? "You find out what for, and keep one." : "You'll have to do it with something you're wearing."}</Now>
          </Ask>
        );
      if (view.givers) {
        if (beat < 1) return <LookUp me={me} mood="think" title="Look up" />;
        const to = nameOf(mine.picksFor);
        return (
          <Ask title={contest.title} hint={contest.how}>
            <Now title={left > 0 ? `Pick something for ${to}.` : "Nothing left."}>{left > 0 ? `Whatever you pick, ${to} ${several(view, mine.picksFor) ? "have" : "has"} to use it.` : `Give ${to} something you're wearing. A sock will do.`}</Now>
            <p className="text-mute text-center text-lg">{nameOf(view.givers[mine.side])} {several(view, view.givers[mine.side]) ? "are" : "is"} picking for you.</p>
          </Ask>
        );
      }
      return (
        <Ask title={contest.title} hint={contest.how}>
          <Now title={left > 0 ? "Hide one object behind your back." : "Nothing left."}>{left > 0 ? need(contest) : "Use something you're wearing."}</Now>
          {left > 0 && <p className="text-mute text-center text-lg">{leftLine(left)}</p>}
        </Ask>
      );
    }

    case "raise": {
      if (watching) return wait;
      if (beat >= 4) {
        const say = beat >= 5 ? `Hand it to ${nameOf(mine.picksFor)}.` : null;
        return (
          // The longest name gets two thirds of the screen, and not more: some people have set larger type, and that comes on top of this.
          <div className="potato-full font-display" data-up="" data-say={say ? "" : undefined} style={say ? { fontSize: `min(3.2rem, ${(66 / Math.max(...say.split(" ").map(ems))).toFixed(1)}vw)` } : undefined} role="status">
            <span>{say ?? "SHOW IT"}</span>
          </div>
        );
      }
      return (
        <div className="potato-full bg-bg font-display" role="status">
          {beat > 0 ? 4 - beat : ""}
        </div>
      );
    }

    case "reveal":
      if (watching) return wait;
      if (beat < 1 || !contest) return <LookUp me={me} mood="shock" title="Look up. Now you know." />;
      return (
        <Ask title={contest.title} hint={contest.how}>
          <Now title={left > 1 ? KEEP_LINE : "This is what you have."}>{need(contest)}</Now>
        </Ask>
      );

    case "back":
      return (
        <Ask title={view.question} hint={locked ? view.line : back ? "You can still change your mind." : contest?.title}>
          <Sides view={view} table={table} me={me.id} among={mine.can.length ? mine.can : view.lineup} chosen={back} onPick={pickBack} disabled={locked} />
        </Ask>
      );

    case "do":
    case "judge": {
      if (!mine.can.length)
        return (
          <LookUp me={me} mood="sad" title={view.jury.length === 1 ? `You're in it. ${names(view.jury, seats)} decides.` : "You're in it. The others decide."}>
            Pleading is allowed.
          </LookUp>
        );
      // A shorter clock only starts once people have voted, so then it is open for sure.
      const open = phase === "judge" || view.opens === 0 || beat > 0 || vote !== null;
      if (!open && watching) return wait;
      if (!open)
        return (
          <Ask title={contest?.title} hint={contest?.how}>
            <Now title="Go ahead, do it.">{contest?.turns ? `Order: ${view.among.map(nameOf).join(", ")}` : null}</Now>
            <p className="text-mute text-center text-lg leading-snug text-balance">{DO_HELP}</p>
          </Ask>
        );
      return (
        // The TV says that the others decide, or who does. On their own phones that is them.
        <Ask title={view.rematch && !view.among.includes(mine.side) ? "Who won? You decide." : view.question} hint={locked ? view.line : vote ? "You can still change your mind." : contest?.title}>
          <Sides view={view} table={table} me={me.id} among={view.among.filter((id) => mine.can.includes(id))} chosen={vote} onPick={pickVote} disabled={locked} />
          {phase === "do" && !vote && <p className="text-mute text-center text-lg">{"Tap when it's over."}</p>}
        </Ask>
      );
    }

    case "result": {
      const top = !!outcome?.top.includes(mine.side);
      const paid = outcome && resultTimes(outcome).points !== null;
      if (!outcome || !paid || beat < 1) return <LookUp me={me} />;
      if (top && outcome.asleep.includes(me.id)) return <LookUp me={me} mood="asleep" title="You won. In your sleep." />;
      const giver = view.givers?.[mine.side];
      const other = giver && giver !== mine.side ? nameOf(giver) : null;
      const lines = [top && other ? `${other}'s object did that.` : top ? "Your object did that." : other && (outcome.points[me.id] ?? 0) === 0 ? `${other} had other plans.` : null, outcome.right.includes(me.id) && back !== mine.side ? "You backed the right one." : null];
      return (
        <Won me={me} n={outcome.points[me.id] ?? 0}>
          {lines.map((line) => line && <p key={line}>{line}</p>)}
        </Won>
      );
    }

    case "name": {
      if (mine.naming && !locked) {
        const giver = view.givers?.[mine.side];
        return <Naming key={key} slot={`potato:${table.code}:${table.gameNo}:${round}:${me.id}`} table={table} title={mine.claim > 0 ? "You won." : giver && giver !== mine.side ? `What did ${nameOf(giver)} give you?` : "What did you win with?"} hint={mine.claim > 0 ? `Name it to claim your ${mine.claim} points.` : undefined} send={send} />;
      }
      if (outcome?.top.includes(mine.side)) return <LookUp me={me} mood="happy" title="Off to the museum" />;
      return <Next view={view} left={left} me={me} />;
    }

    case "plaque": {
      const winner = outcome?.top[0];
      if (winner === mine.side) return <LookUp me={me} mood="win" title="It's in the museum." />;
      if (winner && view.givers?.[winner] === mine.side) return <LookUp me={me} mood="sad" title="Your object is in the museum. You are not." />;
      return <Next view={view} left={left} me={me} />;
    }

    case "over":
      return <LookUp me={me} />;
  }
}

const leftLine = (left: number) => `Up to ${left} left.`;
const several = (view: View, side: PlayerId | null) => (view.sides.find((s) => s.id === side)?.who.length ?? 1) > 1;

/** One button for each side: a face, or two faces that share a pile. Always in the order in which they stand on the TV, which is the order of their seats. */
function Sides({ view, table, me, among, chosen, onPick, disabled }: { view: View; table: TableView; me: PlayerId; among: readonly PlayerId[]; chosen: PlayerId | null; onPick: (id: PlayerId) => void; disabled: boolean }) {
  // The list may come up under a thumb that was resting there, and lifting that is no answer. Keys and screen readers (detail 0) don't put down a finger first.
  // Touches as well as pointers: beside a thumb that has rolled a little, fingers make no pointer events.
  const touched = useRef(false);
  return (
    <div className="flex flex-col gap-2.5" onPointerDown={() => void (touched.current = true)} onTouchStart={() => void (touched.current = true)} onClickCapture={(e) => !touched.current && e.detail > 0 && e.stopPropagation()}>
      {seated(view.sides, among).map((id) => {
        const who = view.sides.find((s) => s.id === id)?.who ?? [id];
        const label = names(who, whole(table.seats));
        return (
          <Choice key={id} testid={`pick-${id}`} on={chosen === id} disabled={disabled} onPick={() => onPick(id)}>
            <span className="potato-crew">
              {who.map((p) => (
                <Avatar key={p} index={table.who(p).avatar} mood={chosen === id ? "happy" : "idle"} style={{ fontSize: "1.35rem" }} />
              ))}
            </span>
            <span className="min-w-0" style={{ fontSize: `${Math.min(1.3, 13 / Math.max(...label.split(" ").map(ems)), 26 / ems(label))}rem` }}>
              {label}
            </span>
            {who.includes(me) && <small className="ml-auto text-base font-bold opacity-70">you</small>}
          </Choice>
        );
      })}
    </div>
  );
}

/** Everybody but the winner can start plotting. */
function Next({ view, left, me }: { view: View; left: number; me: PhoneProps<View, Move>["me"] }) {
  const n = view.round + 1;
  const next = view.row[n - 1];
  if (n > ROUNDS) return <LookUp me={me} title="That was the last one." />;
  if (!next) return <LookUp me={me} mood="think" title="Next: nobody knows. Not even the potato." />;
  return (
    <Ask title={`Next: ${next.title}`} hint={next.how}>
      {next.needs && <Now title={`You need ${next.needs}.`} />}
      <p className="text-mute text-center text-lg">{left > 0 ? `${leftLine(left)} Start plotting.` : "Nothing left. Look at what you're wearing."}</p>
    </Ask>
  );
}

interface Draft {
  kind: Kind | null;
  text: string;
}

/** Half a name is worth keeping: phones reload whenever they like. Without storage (a private window) it lasts as long as the page does. */
function useDraft(slot: string): [Draft, (d: Partial<Draft>) => void] {
  const [draft, setDraft] = useState<Draft>(() => {
    try {
      return { kind: null, text: "", ...(JSON.parse(sessionStorage.getItem(slot) ?? "{}") as Partial<Draft>) };
    } catch {
      return { kind: null, text: "" };
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem(slot, JSON.stringify(draft));
    } catch {}
  }, [slot, draft]);
  return [draft, (d) => setDraft((was) => ({ ...was, ...d }))];
}

/** The curator would like a word for the label. */
function Naming({ slot, table, title, hint, send }: { /** Where this phone keeps what has been typed so far. */ slot: string; table: TableView; title: string; hint?: string; send: PhoneProps<View, Move>["send"] }) {
  const [{ kind, text }, write] = useDraft(slot);
  const [sent, setSent] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const ready = kind !== null || text.trim() !== "";
  const hang = async () => {
    if (!ready || sent) return;
    setSent(true);
    field.current?.blur();
    const res = await send({ type: "name", kind: kind ?? "secret", ...(text.trim() && { text: text.trim() }) });
    if (!res.ok) setSent(false);
  };
  const latest = useRef(hang);
  useEffect(() => {
    latest.current = hang;
  });
  // Better half a name than none: whatever is there goes out one second before the clock does, however long that one is tonight.
  useBeats(table, [(table.clock?.total ?? NAME_SECONDS * 1000) / 1000 - 1], () => void latest.current(), table.step);
  return (
    <Ask title={title} hint={hint}>
      <form
        className="potato-naming"
        onSubmit={(e) => {
          e.preventDefault();
          void hang();
        }}
      >
        <input ref={field} className="field" value={text} maxLength={NAME_MAX} placeholder="What do you call it?" aria-label="What do you call it?" data-testid="name-text" autoComplete="off" autoCapitalize="words" enterKeyHint="go" disabled={sent} onChange={(e) => write({ text: e.target.value })} />
        <button type="submit" className="btn btn-gold" data-testid="hang" disabled={!ready || sent}>
          Hang it
        </button>
      </form>
      <div className="potato-kinds">
        {KINDS.map((k) => (
          <Choice
            key={k.id}
            testid={`kind-${k.id}`}
            on={kind === k.id}
            disabled={sent}
            onPick={() => {
              write({ kind: k.id });
              field.current?.focus();
            }}
          >
            {k.label}
          </Choice>
        ))}
      </div>
    </Ask>
  );
}
