"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { PhoneProps, PlayerId, TableView } from "@/hub/contract";
import { Avatar, Character, cq, ems, useClock } from "@/hub/kit";
import { fx, LookUp, Pad, tapSound, useBeats, usePhoneSound, useWish, wakePhoneSound, Won } from "@/party";
import { OrderText } from "./Board";
import { KNOCKS, SAFETY, SECONDS, stampTimes, verdictTimes } from "./engine";
import "./exhibit-a.css";
import type { Move, View } from "./rules";
import { momentOf } from "./stage";
import { Gavel } from "./world";

type Props = PhoneProps<View, Move>;
type Mine = NonNullable<View["mine"]>;
/** Says "I'm back". */
type ComeBack = { onBack: () => void };

/** How long an order lies open before it folds itself away, in seconds. Phones are left on couches. */
const OPEN = 8;

/** For this long a button that has just changed its meaning doesn't listen, in ms: the thumb was on its way to the old one. */
const DEAF = 400;

/** The same for a button that can't be taken back. Slow double taps are this long, and nobody has fetched anything by then. */
const DEAF_LONG = 700;

/** Whether what the buttons are about changed only a moment ago. */
function useDeaf(about: string | null, ms = DEAF): () => boolean {
  const since = useRef(0);
  useEffect(() => {
    since.current = performance.now();
  }, [about]);
  return useCallback(() => performance.now() - since.current < ms, [ms]);
}

/** "I'm back." If the court has just moved on without this phone knowing, it is said once more. */
function useComeBack({ view, table, send }: Props): () => void {
  const now = useRef({ step: table.step, open: false, send });
  /** The step in which nobody listened. */
  const missed = useRef<string | null>(null);
  const again = useCallback(() => {
    if (missed.current === null || missed.current === now.current.step) return;
    missed.current = null;
    if (now.current.open) void now.current.send({ type: "back" });
  }, []);
  useEffect(() => {
    now.current = { step: table.step, open: !!view.mine?.canReturn, send };
    again();
  });
  return useCallback(() => {
    const { step } = now.current;
    void now.current.send({ type: "back" }).then((res) => {
      if (res.ok) return;
      missed.current = step;
      again();
    });
  }, [again]);
}

export function Phone(props: Props) {
  const { view, table, me, send } = props;
  const onBack = useComeBack(props);
  const mine = view.mine;
  const at = momentOf(view);
  const missing = at !== "fetch" && !!mine?.canReturn && view.out.includes(me.id);
  /** The round in which somebody has come back with nothing and joined the jury. */
  const [judging, setJudging] = useState(0);
  const joining = missing && judging === view.round;
  const { paused } = table;
  // The court has to know, or it wouldn't wait for them. If it has just moved on without listening, this says it again: `send` is new with every step.
  useEffect(() => {
    if (joining && !paused) void send({ type: "judge" });
  }, [joining, paused, send]);
  const beaten = useBeats(table, view.phase === "stamp" && view.stamp ? [stampTimes(view.stamp.cases.length).cases.at(-1)!.points] : view.phase === "verdict" && view.verdict ? [verdictTimes(view.verdict.votes.length, view.verdict.winners.length).points] : [], undefined, `${table.step}:${view.phase}`) > 0;

  if (!mine || at === "over") return <LookUp me={me} title="Court is adjourned" />;
  if (at === "fetch") return !mine.order ? <LookUp me={me} title="You're in for the next round">This run is already on.</LookUp> : mine.back ? <Back {...props} mine={mine} /> : <Fetch key={view.round} {...props} mine={mine} onBack={onBack} />;

  if (missing && !joining) return <Started {...props} mine={mine} onBack={onBack} onNothing={() => setJudging(view.round)} />;
  return (
    <>
      <Court {...props} mine={mine} at={at} shown={beaten} />
      {/* Not for the moment in which the points take up the screen. */}
      {mine.canReturn && !(at === "stamp" && beaten) && <Found busy={props.busy} onBack={onBack} />}
    </>
  );
}

/** From the docket to the verdict. */
function Court({ at, shown, ...props }: Props & { mine: Mine; at: Exclude<View["phase"], "lock">; /** The TV has shown the points. */ shown: boolean }) {
  const { view, table, me, mine } = props;
  const letter = view.exhibits.find((x) => x.id === me.id)?.letter;
  if (at === "docket") {
    const none = !view.exhibits.length;
    return (
      <LookUp me={me} mood={none ? "asleep" : "sly"} title={none ? "No evidence at all" : view.times > 1 ? "Every order has two names. Whose is it?" : "Six orders. A few of them are real."}>
        {letter ? `Yours is Exhibit ${letter}.` : none ? "The next run starts in a moment." : "You brought nothing, but you can still judge."}
      </LookUp>
    );
  }
  if (at === "look") {
    const judges = mine.ask !== null || Object.keys(mine.picks).length > 0 || !view.stand.includes(me.id);
    return judges ? <Match key={table.step} {...props} /> : <OnStand key={table.step} table={table} me={me} mine={mine} />;
  }
  if (at === "stamp") return shown ? <Stamped view={view} table={table} me={me} /> : <LookUp me={me} mood={view.stand.includes(me.id) ? "deadpan" : "think"} title="Eyes on the TV">Here comes the stamp.</LookUp>;
  if (at === "defend") return view.speaker === me.id ? <Explain key={table.step} {...props} /> : <Objecting key={table.step} {...props} />;
  if (at === "vote") return <Vote {...props} />;
  return <Verdict view={view} me={me} table={table} shown={shown} />;
}

/* ------------------------------------------------------------------ */
/* My own order                                                        */
/* ------------------------------------------------------------------ */

function Order({ mine, table }: { mine: Mine; table: TableView }) {
  return (
    <div className="exhibit-a-order">
      {mine.about && <Avatar index={table.who(mine.about).avatar} mood="happy" />}
      <p data-long={mine.order.length > 34 ? "" : undefined}>
        <OrderText text={mine.order} table={table} />
      </p>
    </div>
  );
}

/** The order folded away. It is back for as long as a finger is on the pad, and up where no thumb covers it. */
function Folded({ mine, table, children }: { mine: Mine; table: TableView; /** What is there instead. */ children: ReactNode }) {
  const [reading, setReading] = useState(false);
  return (
    <>
      <div className="exhibit-a-secret">{reading ? <Order mine={mine} table={table} /> : children}</div>
      {mine.order && (
        <Pad testid="peek" className="exhibit-a-peek" onDown={() => setReading(true)} onUp={() => setReading(false)} label="Hold to read your order">
          {reading ? "Let go to hide it." : "Hold here to read your order."}
        </Pad>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* The run                                                             */
/* ------------------------------------------------------------------ */

/** Seconds since the run began, if this is still its first clock. Null when the gavel has been at it. */
function freshRun(view: View, table: TableView): number | null {
  const { clock } = table;
  if (!clock || clock.total < (view.round === 1 ? SECONDS.fetchFirst : SECONDS.fetch) * 1000 - 50) return null;
  return (clock.total - (clock.deadline - table.serverNow())) / 1000;
}

function Fetch({ view, table, mine, send, busy, onBack }: Props & ComeBack & { mine: Mine }) {
  // A phone that wakes up in the middle of a run starts folded. One that saw the run begin shows the order for a while.
  const [open, setOpen] = useState(() => {
    const t = freshRun(view, table);
    return t !== null && t < OPEN - 1;
  });
  const [order, setOrder] = useState(mine.order);
  /** Tapped "I'm back" while the very first order had only just come up. Newcomers say "got it" that way, so it takes another tap. */
  const [sure, setSure] = useState(false);
  if (order !== mine.order) {
    setOrder(mine.order);
    setOpen(true);
    setSure(false);
  }
  useEffect(() => {
    if (!open) return;
    const t = order === mine.order ? (freshRun(view, table) ?? 0) : 0;
    const timer = setTimeout(() => setOpen(false), Math.max(3, t < 1.5 ? OPEN : OPEN - t) * 1000);
    return () => clearTimeout(timer);
    // Counted from the moment it opens: news from the others doesn't keep it open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, order]);
  const { seconds } = useClock(table);
  const [gone, setGone] = useState(false);
  const asking = open && sure;
  const deaf = useDeaf(asking ? "sure" : null, DEAF_LONG);
  const back = () => {
    if (open && deaf()) return;
    if (open && !sure && view.round === 1 && (freshRun(view, table) ?? OPEN) < OPEN) return setSure(true);
    setGone(true);
    onBack();
  };
  return (
    <section className="exhibit-a-run">
      <p className="exhibit-a-small">{open ? "Fetch this:" : "You have something to fetch."}</p>
      {open ? (
        <div className="exhibit-a-secret">
          <Order mine={mine} table={table} />
        </div>
      ) : (
        <Folded mine={mine} table={table}>
          <p className="exhibit-a-seconds" aria-hidden>
            {table.clock?.steady ? 0 : (seconds ?? "")}
          </p>
        </Folded>
      )}
      <div className="exhibit-a-notes">
        {mine.canSwap && (
          <button type="button" className="btn btn-ghost btn-sm" data-testid="swap" disabled={busy} onClick={() => void send({ type: "swap" })}>
            {view.times > 1 ? "Give me somebody else" : "Give me another one"}
          </button>
        )}
        <div>
          <b>Reaching from your chair counts.</b>
          <p>{SAFETY}</p>
        </div>
      </div>
      <button
        type="button"
        className="btn btn-gold exhibit-a-back"
        data-testid="back"
        data-asking={asking ? "" : undefined}
        disabled={gone && busy}
        onClick={back}
      >
        {asking ? (
          <span>
            Found it?
            <br /> Tap again.
          </span>
        ) : (
          "I'm back"
        )}
      </button>
    </section>
  );
}

/** Back in time, with nothing left to do but make it harder for the others. */
function Back(props: Props & { mine: Mine }) {
  const { view, table, me, mine } = props;
  const [idle, setIdle] = useState(false);
  // Out of bangs, but a thumb may still be on its way: the pad stays for a moment.
  const over = mine.knocks === 0;
  useEffect(() => {
    if (!over) return;
    const timer = setTimeout(() => setIdle(true), (view.knocks[me.id] ?? 0) > 0 ? 900 : 0);
    return () => clearTimeout(timer);
  }, [over, view.knocks, me.id]);
  if (!over || (!idle && (view.knocks[me.id] ?? 0) > 0)) return <Bang {...props} />;
  return (
    <section className="exhibit-a-seated">
      <Folded mine={mine} table={table}>
        <Character index={me.avatar} mood="sly" style={{ fontSize: "8.5rem" }} />
        <h1>{view.phase === "lock" ? "The court sits down" : "Stay seated"}</h1>
        <p>What you have is what you&apos;ve got.</p>
      </Folded>
    </section>
  );
}

function Bang({ view, table, me, mine, send }: Props & { mine: Mine }) {
  usePhoneSound();
  const { seconds } = useClock(table);
  /** The end of a run can't be hurried. */
  const tooLate = !table.clock?.steady && seconds !== null && seconds <= view.tooLate;
  const server = view.knocks[me.id] ?? 0;
  const [tapped, setTapped] = useState(server);
  const pad = useRef<SVGSVGElement>(null);
  const used = Math.max(server, tapped);
  const left = Math.min(mine.knocks, KNOCKS - used);
  return (
    <section className="exhibit-a-bang">
      {/* Somebody may have said "I'm back" too early, and still has to know what to fetch. */}
      <Folded mine={mine} table={table}>
        <Pad
          testid="knock"
          drum
          disabled={left <= 0 || tooLate}
          style={{ "--pad": "#a0d468", "--pad-ink": "#22143f" } as CSSProperties}
          onDown={() => {
            if (left <= 0) return;
            wakePhoneSound();
            fx.knock(0, 0.8);
            fx.thud(0, 0.5);
            pad.current?.animate?.([{ transform: "rotate(-34deg)" }, { transform: "rotate(6deg)", offset: 0.3 }, { transform: "rotate(0)" }], { duration: 240 });
            setTapped(used + 1);
            void send({ type: "knock" }).then((res) => {
              if (!res.ok) setTapped((n) => Math.max(server, n - 1));
            });
          }}
        >
          <svg ref={pad} viewBox="-20 -46 128 100" className="exhibit-a-big-gavel" aria-hidden>
            <Gavel />
            <path d="M44 42h68v10h-68z" fill="#5e3a24" stroke="#22143f" strokeWidth="5" strokeLinejoin="round" />
          </svg>
          Bang the gavel
        </Pad>
        <p>{tooLate ? "Too late to rush them." : "Each bang takes a second off their clock."}</p>
        <div className="exhibit-a-left" aria-label={`${left} left`}>
          {Array.from({ length: KNOCKS }, (_, i) => (
            <svg key={i} viewBox="-8 -36 110 72" data-spent={i < KNOCKS - left ? "" : undefined} aria-hidden>
              <Gavel />
            </svg>
          ))}
        </div>
      </Folded>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Late                                                                */
/* ------------------------------------------------------------------ */

/** "I'm back" stays where it was during the run: somebody may be aiming for it right now. */
function Started({ table, mine, busy, onBack, onNothing }: Props & ComeBack & { mine: Mine; onNothing: () => void }) {
  const deaf = useDeaf(null);
  return (
    <section className="exhibit-a-run">
      <Folded mine={mine} table={table}>
        <h1>The court has started without you.</h1>
      </Folded>
      <button type="button" className="btn btn-ghost btn-block" data-testid="nothing" onClick={() => !deaf() && onNothing()}>
        I&apos;ve got nothing. Let me judge.
      </button>
      {/* Two people are a team, and nobody fines a team. */}
      {table.seats.length > 2 && <p className="exhibit-a-small">Late evidence costs a point.</p>}
      <button type="button" className="btn btn-gold exhibit-a-back" data-testid="back" disabled={busy} onClick={onBack}>
        I&apos;m back
      </button>
    </section>
  );
}

function Found({ busy, onBack }: Pick<Props, "busy"> & ComeBack) {
  return (
    <p className="exhibit-a-found">
      Found something after all?{" "}
      <button type="button" data-testid="back" disabled={busy} onClick={onBack}>
        I&apos;m back.
      </button>
    </p>
  );
}

/* ------------------------------------------------------------------ */
/* Up, or judging                                                      */
/* ------------------------------------------------------------------ */

function OnStand({ table, me, mine }: Pick<Props, "table" | "me"> & { mine: Mine }) {
  return (
    <section className="exhibit-a-seated">
      <h1 className="exhibit-a-huge">Hold it up. Keep still.</h1>
      <p>No words, no acting. No pointing at the board either.</p>
      <Folded mine={mine} table={table}>
        <Character index={me.avatar} mood="deadpan" style={{ fontSize: "min(10rem, 24svh)" }} />
      </Folded>
    </section>
  );
}

/** Which order was it for? One exhibit after the other. */
function Match({ view, table, me, mine, send }: Props & { mine: Mine }) {
  const { stand, board, phase } = view;
  const up = stand.filter((id) => id !== me.id);
  const [first, second] = [up[0] ?? null, up[1] ?? null];
  const [one, pickOne] = useWish<string | null>(table, first ? (mine.picks[first] ?? null) : null, (order) => send({ type: "match", of: first!, order: order! }));
  const [two, pickTwo] = useWish<string | null>(table, second ? (mine.picks[second] ?? null) : null, (order) => send({ type: "match", of: second!, order: order! }));
  /** A question somebody went back to. */
  const [again, setAgain] = useState<PlayerId | null>(null);
  /** The newest answer, and what stood there before it. */
  const [newest, setNewest] = useState<{ of: PlayerId; before: string | null } | null>(null);
  const picks: Record<PlayerId, string | null> = { ...(first && { [first]: one }), ...(second && { [second]: two }) };
  // No two people have the same order. Whoever gives one person the other one's swaps them, and the rules do the same.
  if (first && second && one && one === two) picks[newest?.of === second ? first : second] = newest?.before ?? null;
  const now = again && up.includes(again) ? again : (up.find((id) => !picks[id]) ?? null);
  const off = phase === "lock";
  const asked = now ?? (up.length === 1 ? up[0] : null);
  const pairs = board.some((o) => o.about);
  const nameOf = (id: PlayerId) => table.who(id).name;
  /** The same list is about somebody else now, and the second half of a double tap isn't meant for them. */
  const deaf = useDeaf(asked);

  const title = asked === null ? "Locked in" : up.length > 1 && asked === second && !again ? `And ${nameOf(asked)}?` : `What was ${nameOf(asked)} asked for?`;
  const done = up.every((id) => picks[id]);
  const open = board.filter((o) => !o.by);
  return (
    <section className="exhibit-a-match" data-pairs={pairs ? "" : undefined} data-two={up.length > 1 ? "" : undefined} data-few={open.length < 5 ? "" : undefined}>
      <header>
        <h1 data-long={title.length > 24 ? "" : undefined}>{off ? "Hands off" : title}</h1>
        <p>{off ? "The jury has decided." : !done ? "Talk all you like. Your pick is secret." : up.length > 1 ? "Tap a face to change your mind." : "You can still change your mind."}</p>
      </header>
      {up.length > 1 && (
        <div className="exhibit-a-tabs">
          {up.map((id) => (
            <button key={id} type="button" aria-pressed={asked === id} data-done={picks[id] ? "" : undefined} disabled={off} data-testid={`about-${id}`} onClick={() => setAgain(id)}>
              <Avatar index={table.who(id).avatar} />
              <span>{nameOf(id)}</span>
            </button>
          ))}
        </div>
      )}
      <ul>
        {open.map((o) => {
          const own = o.id === mine.own;
          const whose = up.filter((id) => picks[id] === o.id);
          const mint = asked === null ? whose.length > 0 : whose.includes(asked);
          return (
            <li key={o.id}>
              <button
                type="button"
                data-testid={`order-${o.id}`}
                aria-pressed={mint}
                disabled={off || own}
                onClick={() => {
                  // With both answered, another order is second thoughts about the last one.
                  const to = asked ?? whose[0] ?? newest?.of ?? null;
                  if (!to || deaf()) return;
                  tapSound();
                  setNewest({ of: to, before: picks[to] === o.id ? null : picks[to] });
                  (to === first ? pickOne : pickTwo)(o.id);
                  setAgain(null);
                }}
              >
                <span className="exhibit-a-words">
                  <OrderText text={o.text} about={o.about} table={table} />
                </span>
                {own && <small>That&apos;s yours</small>}
                {up.length > 1 && whose.map((id) => <Avatar key={id} index={table.who(id).avatar} />)}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* The stamp and what comes after                                      */
/* ------------------------------------------------------------------ */

function Stamped({ view, table, me }: Pick<Props, "view" | "table" | "me">) {
  const { cases, points } = view.stamp!;
  const n = points[me.id] ?? 0;
  const own = cases.find((c) => c.id === me.id);
  const judged = cases.filter((c) => c.id !== me.id);
  const picked = judged.filter((c) => c.picks[me.id] !== undefined);
  const right = judged.filter((c) => c.right.includes(me.id));
  const textOf = (id: string) => view.board.find((o) => o.id === id)?.text ?? "";
  if (own && !picked.length) {
    const title = !own.of ? "Nobody was left to judge" : own.right.length === own.of ? (own.of > 1 ? "All of them understood you" : `${table.who(own.right[0]).name} understood you`) : own.right.length ? `${own.right.length} of ${own.of} understood you` : "Nobody understood you. Frame it.";
    return (
      <Won me={me} n={n} title={title}>
        {own.fee > 0 && <p>One point off for coming late.</p>}
      </Won>
    );
  }
  const title = !picked.length ? "You didn't say anything" : cases.length > 1 && judged.length > 1 ? (right.length === judged.length ? "You got both" : right.length ? "You got one of the two" : "Neither of them") : right.length ? "You got it" : "Not that one";
  return (
    <Won me={me} n={n} title={title}>
      {judged.length > 1 ? judged.map((c) => <p key={c.id}>{table.who(c.id).name}: {textOf(c.order)}</p>) : !right.length && judged[0] && <p>It was: {textOf(judged[0].order)}</p>}
    </Won>
  );
}

function Explain({ view, table, mine, send, busy }: Props & { mine: Mine }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 3000);
    return () => clearTimeout(timer);
  }, []);
  const asker = view.objections.find((o) => o.sustained);
  const deaf = useDeaf(asker?.by ?? null);
  return (
    <section className="exhibit-a-run">
      <div className="exhibit-a-secret">
        <h1>{asker ? `${table.who(asker.by).name} has a question. Answer it.` : "Explain yourself."}</h1>
        <Order mine={mine} table={table} />
      </div>
      <button type="button" className="btn btn-gold exhibit-a-back" data-testid="rest" disabled={!ready || busy} onClick={() => !deaf() && void send({ type: "rest", answered: !!asker })}>
        {asker ? "Answered" : "I rest my case"}
      </button>
    </section>
  );
}

function Objecting({ view, table, me, mine, send, busy }: Props & { mine: Mine }) {
  const own = view.objections.find((o) => o.by === me.id);
  const who = view.speaker ? table.who(view.speaker).name : "They";
  if (own) return <LookUp me={me} mood={own.sustained ? "think" : "deadpan"} title={own.sustained ? "Ask it. Out loud." : "Overruled."}>{own.sustained ? `${who} has to answer.` : "That was your objection."}</LookUp>;
  if (!mine.canObject) return <LookUp me={me} title={`${who} is explaining`}>You&apos;ve had your objection.</LookUp>;
  return (
    <section className="exhibit-a-bang">
      <Pad testid="object" disabled={busy} style={{ "--pad": "var(--color-coral)", "--pad-ink": "#fff", fontSize: "2.9rem" } as CSSProperties} onDown={() => void send({ type: "object" })}>
        Objection
      </Pad>
      <p>One per round. The first one gets to ask a question.</p>
    </section>
  );
}

/** With two columns no word of a name may be wider than its half, also on a narrow phone or with large type. Our bold type is a tenth wider than ems() believes. */
const nameSize = (name: string): string => `min(1.1rem, ${cq(`${(88 / Math.max(...name.split(" ").map(ems))).toFixed(1)}cqw`)})`;

function Vote({ view, table, me, mine, send }: Props & { mine: Mine }) {
  const [chosen, choose] = useWish<PlayerId | null>(table, mine.vote, (id) => send({ type: "vote", for: id! }));
  const called = view.called.includes(me.id) && !chosen;
  const off = view.phase === "lock";
  useEffect(() => {
    if (called) for (const at of [0.2, 0.42, 1.2, 1.42]) fx.knock(at, 0.8);
  }, [called]);
  const deaf = useDeaf(null);
  const others = (view.lineup ?? []).filter((x) => x.id !== me.id);
  // A row each, with the order in it. From six on there are two columns, and the orders are on the TV.
  const few = others.length <= 5;
  return (
    <section className="exhibit-a-vote">
      <header>
        <h1>{off ? "Hands off" : called ? "The court needs your vote." : "Which one is Exhibit A?"}</h1>
        <p>{off ? (view.in.length ? "The votes are being counted." : "Nobody voted.") : chosen ? "You can still change your mind." : "No vote, no prize for you."}</p>
      </header>
      <ul data-few={few ? "" : undefined}>
        {others.map((x) => {
          const who = table.who(x.id);
          const not = who.gone ? "Has left" : mine.barred === x.id ? (few ? "Not twice in a row" : "Not again") : null;
          return (
            <li key={x.id}>
              <button
                type="button"
                data-testid={`pick-${x.id}`}
                aria-pressed={chosen === x.id}
                disabled={off || !!not}
                onClick={() => {
                  if (deaf()) return;
                  tapSound();
                  choose(x.id);
                }}
              >
                <Avatar index={who.avatar} mood={chosen === x.id ? "happy" : "idle"} dim={!!not} />
                <span>
                  <strong>
                    <b>{x.letter}</b> <span style={few ? undefined : { fontSize: nameSize(who.name) }}>{who.name}</span>
                  </strong>
                  {(few || not) && <span>{not ?? <OrderText text={x.text} table={table} />}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Verdict({ view, me, table, shown }: Pick<Props, "view" | "me" | "table"> & { shown: boolean }) {
  const v = view.verdict;
  if (!v || !shown) return <LookUp me={me} title="Eyes on the TV">The votes are in.</LookUp>;
  if (v.winners.includes(me.id))
    return (
      <section className="exhibit-a-won">
        <span aria-hidden>A</span>
        <Won me={me} n={v.points[me.id] ?? 0} title="You brought Exhibit A" mood="win" />
      </section>
    );
  if (v.silent.includes(me.id)) return <LookUp me={me} mood="sad" title="You had the votes, but you didn't vote.">No vote, no prize.</LookUp>;
  const mine = v.votes.find((x) => x.by === me.id);
  return (
    <LookUp me={me} mood={mine && v.winners.includes(mine.for) ? "happy" : "deadpan"} title={mine ? `You voted for ${table.who(mine.for).name}` : "You didn't vote"}>
      {!v.winners.length ? "No Exhibit A this time." : mine && v.winners.includes(mine.for) ? "So did the court." : "The court saw it differently."}
    </LookUp>
  );
}
