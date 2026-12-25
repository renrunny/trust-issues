"use client";

/**
 * Building blocks shared by every phone screen: the send-with-feedback hook,
 * the big choice buttons, the "locked in" and "eyes up" states, and a few
 * helpers for reading a view.
 */

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useHowtoChoice } from "@/client/useHowtos";
import type { Outgoing, RoomHandle, SendResult } from "@/client/useRoom";
import { isInputStep } from "@/game/pacing";
import { TWISTS } from "@/game/twists";
import type { ClientView, PlayerId, PublicPlayer, TwistId } from "@/game/types";
import type { Mood } from "@/components/cast/Character";
import { Avatar, cx, listNames } from "@/components/ui";
import type { Sticker } from "./aside";
import { EyesIcon, Poster } from "./Poster";
import "./companion.css";

/** What every in-game screen receives. `me` is this phone's player. */
export interface ScreenProps {
  room: RoomHandle;
  view: ClientView;
  me: PublicPlayer;
}

/** The same, for the pieces that every screen shares. Set by the frame around the show; empty anywhere else. */
export const PhoneContext = createContext<ScreenProps | null>(null);

/* ------------------------------------------------------------------ */
/* Reading a view                                                      */
/* ------------------------------------------------------------------ */

/** 1 -> "1st", 2 -> "2nd", 11 -> "11th" */
export function ordinal(n: number): string {
  const teens = n % 100;
  if (teens >= 11 && teens <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

export function seatedPlayers(view: ClientView): PublicPlayer[] {
  return view.players.filter((p) => p.role === "player");
}

export function playerById(view: ClientView, id: PlayerId | undefined): PublicPlayer | undefined {
  return id === undefined ? undefined : view.players.find((p) => p.id === id);
}

/** Round participants as players, in the round's order. */
export function participantsOf(view: ClientView): PublicPlayer[] {
  const ids = view.round?.participants ?? [];
  return ids.map((id) => playerById(view, id)).filter((p): p is PublicPlayer => p !== undefined);
}

/** True while the room is waiting for this phone to answer something. */
export function needsInput(view: ClientView): boolean {
  const id = view.me.id;
  if (view.me.kind !== "player" || !id) return false;
  if (view.stage === "prophecy") return view.prophecy !== null && view.prophecy.myVote === undefined;
  const r = view.round;
  if (view.stage !== "play" || !r || r.step === "reveal") return false;
  if (r.kind === "hot") return r.holder === id;
  return r.participants.includes(id) && !r.done.includes(id);
}

/** Changes with every new thing a phone is asked, and with nothing else. Null while there is nothing to answer, or when speed is the whole game. */
export function askKey(view: ClientView): string | null {
  const r = view.stage === "play" ? view.round : null;
  if (!isInputStep(view) || r?.kind === "hot") return null;
  // The heart takes the place of the answers without a new step.
  return `${view.gameNo}:${view.seq}${r?.kind === "fib" && r.step === "pick" && r.my?.pick !== undefined ? ":heart" : ""}`;
}

/** Who the step that is open right now is for, and who has finished it. Null when nothing is being asked. */
export function turnout(view: ClientView): { all: PublicPlayer[]; done: ReadonlySet<PlayerId> } | null {
  if (view.stage === "prophecy" && view.prophecy) return { all: seatedPlayers(view), done: new Set(view.prophecy.voted) };
  const r = view.round;
  if (view.stage !== "play" || !r || r.step === "reveal") return null;
  // In the vault only the ones still inside have anything to decide.
  const all = r.kind === "doors" ? participantsOf(view).filter((p) => r.inside.includes(p.id)) : participantsOf(view);
  return { all, done: new Set(r.done) };
}

/** Who the room is still waiting for: by name when it is only one or two, as a count before that. */
export function progressLine(view: ClientView): string | null {
  const step = turnout(view);
  if (!step || step.all.length <= 1) return null;
  const left = step.all.filter((p) => !step.done.has(p.id));
  if (!left.length) return "Everyone is in.";
  if (left.length <= 2) return `Waiting for ${listNames(left.map((p) => p.name))}.`;
  return `${step.all.length - left.length} of ${step.all.length} are in.`;
}

/** Final place of a player, but only once the TV has shown it. */
export function revealedPlace(view: ClientView, id: PlayerId): { place: number; score: number } | null {
  for (const beat of view.beats) {
    if (beat.t !== "places" && beat.t !== "podium" && beat.t !== "winner") continue;
    const row = beat.rows.find((r) => r.id === id);
    if (row) return { place: row.place, score: row.score };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Sending with feedback                                               */
/* ------------------------------------------------------------------ */

export interface Sender {
  /** Key of the control whose request is in flight. */
  busy: string | null;
  /** The last failure worth showing (never a stale step). */
  error: { key: string; message: string } | null;
  run: (key: string, action: Outgoing) => Promise<SendResult>;
  clear: () => void;
}

/**
 * Wraps `room.send` with the two things every control needs: a busy flag
 * while the request is in flight and the server's message when it is refused.
 * A "stale" refusal is swallowed: the step has moved on and the new view says so.
 */
export function useSender(send: RoomHandle["send"]): Sender {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<Sender["error"]>(null);

  const run = useCallback(
    async (key: string, action: Outgoing) => {
      setBusy(key);
      setError(null);
      const res = await send(action);
      setBusy(null);
      if (!res.ok && res.code !== "stale") setError({ key, message: res.message });
      return res;
    },
    [send],
  );
  const clear = useCallback(() => setError(null), []);

  return { busy, error, run, clear };
}

/**
 * Starts a new question at the top of the page. Without it, a long list that
 * was scrolled (ten lies to pick from) would leave the next question's
 * heading off screen. Runs when the component mounts and whenever `key` changes.
 */
export function useScrollTop(key: string | number | boolean): void {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [key]);
}

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

export function Tick({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className={cx("size-[1.1em] shrink-0", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth={3.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cx("inline-block size-[1.1em] shrink-0 animate-spin rounded-full border-[0.2em] border-current border-t-transparent", className)}
    />
  );
}

/** The server's refusal, shown right next to the control that caused it. */
export function ErrorNote({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="text-alert animate-shake text-base font-bold">
      {children}
    </p>
  );
}

/** Heading block at the top of an input screen. */
export function StepHead({ kicker, title, sub }: { kicker?: ReactNode; title: ReactNode; sub?: ReactNode }) {
  // Long questions are also on the TV: here they shrink so the buttons stay in reach.
  const long = typeof title === "string" && title.length > 44;
  return (
    <header className="flex flex-col gap-1.5">
      {kicker && <p className="text-gold text-sm font-extrabold tracking-[0.14em] uppercase">{kicker}</p>}
      <h1 className={cx("font-display font-extrabold text-balance [overflow-wrap:anywhere]", long ? "text-[1.375rem]" : "text-[1.75rem]")}>{title}</h1>
      {sub && <div className="text-mute text-base">{sub}</div>}
    </header>
  );
}

/** "Fib · points ×2" style kicker for a round, with the name of its twist, because a phone comes back to a round halfway. */
export function roundKicker(name: string, r: { mult: number; twist?: TwistId }): string {
  // A golden round is what its points already say.
  return [name, r.twist && r.twist !== "golden" && TWISTS[r.twist].name, r.mult > 1 && `points ×${r.mult}`].filter(Boolean).join(" · ");
}

/* ------------------------------------------------------------------ */
/* Choices                                                             */
/* ------------------------------------------------------------------ */

export interface ChoiceProps {
  testId: string;
  onClick: () => void;
  children: ReactNode;
  /** Shown before the label: an avatar, a letter chip, a heart. */
  lead?: ReactNode;
  /** Shown after the label when the choice is neither busy nor selected. */
  tag?: ReactNode;
  disabled?: boolean;
  /** This choice's request is in flight. */
  busy?: boolean;
  /** For toggles: true or false. Leave undefined for tap-once choices. */
  selected?: boolean;
  className?: string;
}

/** A big, thumb-sized choice. Tap-once by default; pass `selected` to make it a toggle. */
export function Choice({ testId, onClick, children, lead, tag, disabled, busy, selected, className }: ChoiceProps) {
  return (
    <button
      type="button"
      data-testid={testId}
      className={cx("btn choice", selected && "is-on", busy && "is-busy", className)}
      onClick={busy ? undefined : onClick}
      disabled={disabled && !busy}
      aria-busy={busy || undefined}
      aria-pressed={selected}
    >
      {lead}
      <span className="choice-label">{children}</span>
      {busy ? <Spinner /> : selected ? <Tick /> : tag}
    </button>
  );
}

/** A choice that is a person: avatar plus name. */
export function PlayerChoice({
  player,
  label,
  ...rest
}: Omit<ChoiceProps, "children" | "lead"> & { player: PublicPlayer; label?: ReactNode }) {
  return (
    <Choice {...rest} lead={<Avatar index={player.avatar} className="text-[1.05em]" />}>
      {label ?? player.name}
    </Choice>
  );
}

/** Grid for a list of choices: one column while it is short, two once it is long. */
export function ChoiceGrid({ count, children, className }: { count: number; children: ReactNode; className?: string }) {
  return <div className={cx("grid gap-2.5", count > 4 ? "grid-cols-2" : "grid-cols-1", className)}>{children}</div>;
}

/* ------------------------------------------------------------------ */
/* Resting states                                                      */
/* ------------------------------------------------------------------ */

const LOOK_UP = (
  <>
    <EyesIcon />
    <span>Eyes on the TV</span>
  </>
);

/** Everybody this step is for, with a tick on whoever has finished it. The same as on the TV. */
function Turnout({ view }: { view: ClientView }) {
  const step = turnout(view);
  if (!step || step.all.length < 2) return null;
  return (
    <ul className="turnout" data-many={step.all.length > 6 || undefined}>
      {step.all.map((p) => {
        const done = step.done.has(p.id);
        return (
          <li key={p.id} data-done={done}>
            <Avatar index={p.avatar} mood={done ? "happy" : "think"} dim={!done && !p.connected} />
            {done && (
              <span className="turnout-tick animate-pop">
                <Tick />
              </span>
            )}
            <span className="sr-only">
              {p.name} {done ? "is in." : p.connected ? "is still busy." : "has gone quiet."}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Shown after every successful submission. What they chose is in ordinary
 * text: readable in the hand, not from across the room.
 */
export function Locked({ children, wait, after }: { children: ReactNode; wait?: ReactNode; after?: ReactNode }) {
  const phone = useContext(PhoneContext);
  return (
    <section data-testid="locked" role="status" className="eyes">
      <h1 className="sr-only">Locked in. Eyes on the TV.</h1>
      <Poster player={phone?.me} mood="deadpan" tag={LOOK_UP} sticker={{ text: "Locked in", tone: "mint" }} />
      <div className="card flex w-full flex-col gap-1.5 px-4 py-3.5 text-lg">{children}</div>
      {phone && <Turnout view={phone.view} />}
      {wait && <p className="text-mute text-base">{wait}</p>}
      {after}
    </section>
  );
}

/** One line inside the locked card: a quiet label and the choice. */
export function Chose({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p className="[overflow-wrap:anywhere]">
      <span className="text-mute">{label} </span>
      <strong className="font-bold">{children}</strong>
    </p>
  );
}

/** Long lines get smaller, never longer than the picture allows. */
function titleSize(text: string): string {
  return text.length <= 18 ? "2.1rem" : text.length <= 30 ? "1.8rem" : text.length <= 46 ? "1.5rem" : "1.3rem";
}

/**
 * The "look up" screen for every moment the phone has nothing to ask: the
 * player's own character acting out how it is going, and a line about it.
 */
export function EyesUp({
  title = "Eyes on the TV",
  sub,
  player,
  mood = "idle",
  crowned,
  others,
  othersMood,
  sticker,
  prop,
  kicker,
  children,
}: {
  title?: string;
  /** A quieter second line. */
  sub?: ReactNode;
  player?: PublicPlayer;
  mood?: Mood;
  /** They won, and the TV has said so. */
  crowned?: boolean;
  /** Who else this is about. They get into the picture. */
  others?: readonly PublicPlayer[];
  othersMood?: Mood;
  /** Points, slapped onto the picture. */
  sticker?: Sticker;
  /** Something to stand beside. */
  prop?: ReactNode;
  kicker?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="eyes">
      <Poster player={player} mood={mood} crowned={crowned} others={others} othersMood={othersMood} sticker={sticker} tag={title === "Eyes on the TV" ? undefined : LOOK_UP}>
        {prop}
      </Poster>
      <div className="eyes-say">
        {kicker && <p className="text-gold text-sm font-extrabold tracking-[0.14em] uppercase">{kicker}</p>}
        <h1 key={title} className="eyes-title font-display animate-rise" style={{ fontSize: titleSize(title) }}>
          {title}
        </h1>
        {sub && <p className="eyes-sub animate-fade">{sub}</p>}
      </div>
      {children}
    </section>
  );
}

/** The opt-out: whether new games get explained to this player. Shown before the show and while it opens. */
export function HowtoSwitch({ room, me }: { room: RoomHandle; me: PublicPlayer }) {
  const choose = useHowtoChoice(room.send);
  const [busy, setBusy] = useState(false);
  // Shows where it is going while the room catches up.
  const [next, setNext] = useState(me.howto);
  const on = busy ? next : me.howto;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      data-testid="howto-switch"
      className="card menu-item"
      onClick={() => {
        if (busy) return;
        setNext(!on);
        setBusy(true);
        void choose(!on).finally(() => setBusy(false));
      }}
    >
      <span className="min-w-0">
        Explain games I haven&apos;t played
        <span className="text-mute block text-base leading-snug font-normal">{on ? "A quick how-to the first time each one comes up." : "Off. You'll work it out as you go."}</span>
      </span>
      <span aria-hidden className="switch" />
    </button>
  );
}
