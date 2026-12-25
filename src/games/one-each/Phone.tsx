"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { PhoneProps, PlayerId, TableView } from "@/hub/contract";
import { Avatar, ems } from "@/hub/kit";
import { Choice, LookUp, useBeats, useWish, Won } from "@/party";
import { MINE, NOISE } from "./engine";
import "./one-each.css";
import type { Move, View } from "./rules";
import { FATES, PHONE } from "./words";

type Props = PhoneProps<View, Move>;

/** A change tapped later than this would arrive after the show has begun. */
const TOO_LATE = 0.5;
/** The button that calls out a wrong name comes after this part of the show. */
const DOUBT_AT = 0.6;
/** A thumb that is already on its way would answer for the wrong person, or press what has just come up below it. */
const NEW_FACE = 0.6;

export function Phone(props: Props) {
  const { view, table, me } = props;
  switch (view.phase) {
    case "warmup":
      return (
        <LookUp me={me} mood="happy" title={PHONE.look}>
          {PHONE.warmup}
        </LookUp>
      );
    case "shout":
      // They should look at each other now, not at this.
      return (
        <section className="one-eyes" data-testid="eyes-up" role="status">
          {PHONE.quiet}
        </section>
      );
    case "report":
    case "fill":
    case "lock":
      return view.ask ? <Asking key={table.step} {...props} ask={view.ask} /> : <LookUp me={me} title={PHONE.look} />;
    case "show":
      return <Show key={table.step} {...props} />;
    case "room":
      return <Room key={table.step} {...props} />;
    case "verdict":
      return <Verdict key={table.step} {...props} />;
    default:
      return <LookUp me={me} title={PHONE.look} />;
  }
}

/** True for the last half second of a clock, when nothing should be tapped any more. */
function useTooLate(table: TableView, on: boolean): boolean {
  const { clock, paused, serverNow } = table;
  const deadline = on && clock ? clock.deadline : null;
  const [late, setLate] = useState<number | null>(null);
  useEffect(() => {
    if (deadline === null || paused) return;
    const timer = setTimeout(() => setLate(deadline), Math.max(0, deadline - TOO_LATE * 1000 - serverNow()));
    return () => clearTimeout(timer);
  }, [deadline, paused, serverNow]);
  return deadline !== null && late === deadline;
}

/** In rem on a phone 375 wide, and smaller on a narrower one, or long words would break. */
const inRem = (size: number) => `calc(min(1rem, 4.27vw) * ${size.toFixed(3)})`;

/** The style sheet makes the buttons as high as this many rows allow on this phone, so that nobody has to scroll against a clock. */
const rowsOf = (names: number, columns: number) => ({ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, "--rows": Math.ceil(names / columns) }) as CSSProperties;

/* ------------------------------------------------------------------ */
/* What did you shout?                                                 */
/* ------------------------------------------------------------------ */

function Asking({ view, table, me, send, ask }: Props & { ask: NonNullable<View["ask"]> }) {
  const [wish, say] = useWish<{ seat: PlayerId; say?: string }>(table, { seat: ask.seat, say: ask.picked }, (to) => send({ type: "said", say: to.say!, ...(to.seat === me.id ? {} : { seat: to.seat }) }));
  const late = useTooLate(table, view.settling);
  // The first question is mine, or was here before this screen: only a new face has to wait.
  const [first] = useState(ask.seat);
  const [met, setMet] = useState<readonly PlayerId[]>([first]);
  const fresh = !met.includes(ask.seat);
  const { seat } = ask;
  useEffect(() => {
    if (!fresh) return;
    const timer = setTimeout(() => setMet([seat]), NEW_FACE * 1000);
    return () => clearTimeout(timer);
  }, [fresh, seat]);

  const helping = seat !== me.id;
  const picked = wish.seat === seat ? wish.say : ask.picked;
  const over = view.phase === "lock" || late;
  // A thumb that is down when the clock ends still counts when it lifts. Whoever has answered is done.
  const closed = over && picked !== undefined;
  const hint = over ? PHONE.look : helping ? PHONE.helping : picked === undefined ? null : ask.by ? PHONE.helped(table.who(ask.by).name) : PHONE.slipped;
  const button = (c: (typeof ask.choices)[number], more: { className?: string; label?: ReactNode; size?: number } = {}) => (
    <Choice key={c.say} testid={`say-${c.say}`} on={picked === c.say} disabled={closed || fresh} onPick={() => say({ seat, say: c.say })} className={more.className} style={more.size ? { fontSize: inRem(more.size) } : undefined}>
      {more.label ?? c.label}
    </Choice>
  );

  const names = ask.choices.filter((c) => c.say !== NOISE && c.say !== MINE);
  const nobody = ask.choices.find((c) => c.say === MINE);
  const noise = ask.choices.find((c) => c.say === NOISE);
  const faces = names.some((c) => c.face !== undefined);
  const longest = Math.max(...names.flatMap((c) => c.label.split(/[ -]/)).map(ems));
  // A long list goes in three columns, unless its longest word would be too small to read there.
  const columns = faces ? (names.length === 3 || names.length > 4 ? 3 : 2) : names.length > 8 && 5.6 / longest >= 0.95 ? 3 : 2;
  const size = Math.min(names.length > 8 ? 1.15 : faces ? 1.1 : 1.45, (columns === 3 ? 5.6 : 8.6) / longest);

  return (
    <section key={seat} className="one-ask" data-nobody={nobody ? "" : undefined} data-many={names.length > 6 ? "" : undefined} data-fresh={fresh ? "" : undefined} data-locked={over ? "" : undefined} data-helping={helping ? "" : undefined}>
      <header>
        {helping && <Avatar index={table.who(seat).avatar} mood="asleep" className="one-whose" />}
        <h1 data-testid="ask">{ask.question}</h1>
        <p>{hint}</p>
      </header>
      {nobody && button(nobody)}
      <div className="one-names" data-many={names.length > 6 ? "" : undefined} data-faces={faces ? "" : undefined} style={rowsOf(names.length, columns)}>
        {names.map((c) =>
          button(c, {
            size,
            label: c.face ? (
              <>
                <Avatar index={table.who(c.face).avatar} mood={picked === c.say ? "happy" : "idle"} />
                <span>{c.label}</span>
              </>
            ) : undefined,
          }),
        )}
      </div>
      {noise && button(noise, { className: "one-noise" })}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* The show                                                            */
/* ------------------------------------------------------------------ */

function Mine({ view, me, children }: Props & { children?: ReactNode }) {
  const { points, fate, full } = view.won!;
  // Unless the room has just taken my chair away.
  const cheer = full && points > 0;
  return (
    <div className="contents" data-testid="won">
      <Won me={me} n={points} title={FATES[fate]} mood={cheer ? "win" : undefined}>
        {cheer && <p>{PHONE.full}</p>}
      </Won>
      {children}
    </div>
  );
}

function Show(props: Props) {
  const { view, table, me, send } = props;
  // The points come when the TV has them on screen, so that nobody reads the end on their phone.
  // And the button comes when there is something to doubt, so that nobody looks for it here before.
  const beats = useBeats(table, view.won ? [view.won.at * DOUBT_AT, view.won.at] : [], undefined, table.step);
  const paid = beats > 1;
  const late = useTooLate(table, true);
  const [asking, setAsking] = useState(false);
  /** The button that closes the list stands where the one stood that opens it, and some people tap everything twice. */
  const turned = useRef(0);
  const turn = (to: boolean) => {
    if (performance.now() - turned.current < NEW_FACE * 1000) return;
    turned.current = performance.now();
    setAsking(to);
  };
  /** On its way. Only what has arrived is noted. */
  const [sent, setSent] = useState(false);

  if (asking && view.doubt && !sent)
    return (
      <section className="one-ask" data-many={view.doubt.length > 6 ? "" : undefined}>
        <header>
          <h1>{late ? PHONE.tooLate : PHONE.doubtWho}</h1>
        </header>
        <div className="one-names" data-faces="" data-many={view.doubt.length > 6 ? "" : undefined} style={rowsOf(view.doubt.length, view.doubt.length > 4 || view.doubt.length === 3 ? 3 : 2)}>
          {view.doubt.map((id) => {
            const s = table.who(id);
            return (
              <Choice
                key={id}
                testid={`doubt-${id}`}
                disabled={late}
                onPick={() => {
                  setSent(true);
                  setAsking(false);
                  // Turned away with a reason: then it can be tried on somebody else.
                  void send({ type: "doubt", who: id }).then((r) => !r.ok && setSent(false));
                }}
                style={{ fontSize: inRem(Math.min(1.1, 5.6 / Math.max(...s.name.split(/[ -]/).map(ems)))) }}
              >
                <Avatar index={s.avatar} />
                <span>{s.name}</span>
              </Choice>
            );
          })}
        </div>
        <Choice onPick={() => turn(false)} className="one-noise">
          {PHONE.neverMind}
        </Choice>
      </section>
    );

  // Small, at the bottom, always in the same place. Nobody is supposed to need it.
  const doubt = (
    <div className="one-doubt">
      {view.doubting || sent ? (
        <p>{view.doubting ? PHONE.doubted : PHONE.sending}</p>
      ) : beats && !late && view.doubt?.length ? (
        <button type="button" data-testid="doubt" onClick={() => turn(true)}>
          {PHONE.doubt}
        </button>
      ) : null}
    </div>
  );
  if (paid && view.won) return <Mine {...props}>{doubt}</Mine>;
  return (
    <>
      <LookUp me={me} mood="sly" title={PHONE.look} />
      {doubt}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* The room decides                                                    */
/* ------------------------------------------------------------------ */

function Room({ view, table, me, send }: Props) {
  const { trial } = view;
  const ask = trial?.ask;
  const [heard, vote] = useWish<boolean | undefined>(table, ask?.picked, (to) => send({ type: "vote", heard: to! }));
  const late = useTooLate(table, view.settling);
  const closed = late && heard !== undefined;
  if (!ask) return <LookUp me={me} mood={trial?.who === me.id ? "deadpan" : trial?.by === me.id ? "sly" : "idle"} title={trial?.who === me.id ? PHONE.accused : trial?.by === me.id ? PHONE.doubter : PHONE.look} />;
  return (
    <section className="one-ask" data-locked={late ? "" : undefined}>
      <header>
        <Avatar index={table.who(trial!.who).avatar} mood="deadpan" className="one-whose" />
        <h1 data-testid="ask">{ask.question}</h1>
      </header>
      {ask.choices.map((c) => (
        <Choice key={String(c.heard)} tall testid={c.heard ? "vote-yes" : "vote-no"} on={heard === c.heard} disabled={closed} onPick={() => vote(c.heard)} className="one-vote">
          {c.label}
        </Choice>
      ))}
    </section>
  );
}

/** First the chair goes, or stays, on the TV. Until then the phone keeps what it had to say about it. */
function Verdict(props: Props) {
  const { view, table } = props;
  const seen = useBeats(table, view.won ? [view.won.at] : [], undefined, table.step);
  return seen ? <Mine {...props} /> : <Room {...props} />;
}
