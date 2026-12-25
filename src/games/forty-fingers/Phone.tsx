"use client";

import { useEffect, useRef, useState, type CSSProperties, type Dispatch, type ReactNode, type SetStateAction } from "react";
import type { PhoneProps, PlayerId, SeatView } from "@/hub/contract";
import { Avatar, Character, cx, type Mood } from "@/hub/kit";
import { Ask, LookUp, Pad, useBeats, usePlayhead, useWish } from "@/party";
import { askTimes, stareTimes, truthTimes, type SideResult } from "./engine";
import "./forty-fingers.css";
import { askFor, PHONE, RUN, TEAMS, verdict } from "./lines";
import { unbroken } from "./pieces";
import type { Move, View } from "./rules";
import { signFor, timesOf } from "./show";
import { starsOf } from "./stage";

type Props = PhoneProps<View, Move>;

/** What a phone shows that stands in for its owner's hands. Only this phone knows. */
interface Card {
  on: boolean;
  /** The question it belongs to, and what it shows. */
  key: string;
  n: number;
  /** When the hands went up. Missing before that. */
  first?: number;
  /** It has been changed, and that was that. */
  done?: boolean;
}

/** State that is still there when the page reloads in the middle. */
function useKept<T extends object>(slot: string, start: T): [T, Dispatch<SetStateAction<T>>] {
  const [kept, setKept] = useState<T>(() => {
    try {
      return { ...start, ...(JSON.parse(sessionStorage.getItem(slot) ?? "{}") as Partial<T>) };
    } catch {
      return start;
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem(slot, JSON.stringify(kept));
    } catch {
      // A private window without storage: then it lasts as long as the page does.
    }
  }, [slot, kept]);
  return [kept, setKept];
}

/** Which of the two teams somebody is on. Null for one family, and for somebody who has just arrived. */
const teamOf = (view: View, me: SeatView): string | null => (view.sides.length > 1 ? (TEAMS[view.sides.findIndex((s) => s.ids.includes(me.id))] ?? null) : null);

export function Phone(props: Props) {
  const { view, table, me } = props;
  const { phase } = view;
  // Until the gong the steps go "stare:4:0"; the rest of that is the question, also if it had to be asked again.
  const [, key, again] = table.step.split(":");
  const before = phase === "ask" || phase === "stare" || phase === "fuse" || phase === "gong";
  // Whoever uses this can't hold up their hands instead, so it has to show the same number again.
  const [card, setCard] = useKept<Card>(`forty:${table.code}:${table.gameNo}:${me.id}`, { on: false, key: "", n: 5 });
  const mine = `${key}:${again ?? ""}`;
  if (before && card.key !== mine) setCard({ on: card.on, key: mine, n: 5 });

  if (phase === "intro") return <PutDown me={me} team={teamOf(view, me)} />;
  if (phase === "over") return <LookUp me={me} mood="happy" title={PHONE.count.title} />;
  if (before && view.playing === false) return <Arrived me={me} />;
  if (phase === "ask") return <Asked {...props} card={card} setCard={setCard} />;
  if (before) return card.on ? <CardUp {...props} card={card} setCard={setCard} /> : <Shh view={view} table={table} />;
  if (phase === "report" || phase === "fill" || phase === "lock") return <Report {...props} card={card.on && card.key.startsWith(`${view.q}:`) ? card : null} />;
  if (phase === "tally") return <Tally {...props} />;
  return <Verdict {...props} />;
}

/* ------------------------------------------------------------------ */
/* Before the hands go up                                              */
/* ------------------------------------------------------------------ */

const PutDown = ({ me, team }: { me: SeatView; team: string | null }) => {
  const { title, line } = team ? PHONE.askTeams : PHONE.ask;
  return (
    <LookUp me={me} title={title} mood="happy">
      {team && PHONE.askTeams.team(team)} {line}
    </LookUp>
  );
};
const Arrived = ({ me }: { me: SeatView }) => (
  <LookUp me={me} title={PHONE.arrived.title} mood="sly">
    {PHONE.arrived.line}
  </LookUp>
);

function Asked({ view, table, me, card, setCard }: Props & { card: Card; setCard: (c: Card) => void }) {
  const q = view.question!;
  const asked = useBeats(table, [askTimes(view.q, signFor(view) !== null).question], undefined, table.step) > 0;
  // With glue in play every phone shows one of two screens that look the same from the next cushion.
  const team = teamOf(view, me);
  const words = q.glue ? (view.glued ? PHONE.glued : PHONE.free) : team ? PHONE.askTeams : PHONE.ask;
  const side = team && <p className="forty-team">{PHONE.askTeams.team(team)}</p>;
  if (card.on) {
    return (
      <section className="forty-secret">
        {side}
        <p>{q.glue && view.glued ? PHONE.card.glued : PHONE.card.line}</p>
        <Number n={card.n} choices={q.choices} onChange={(n) => setCard({ ...card, n })} />
        <p className="forty-again">{asked ? unbroken(q.text) : ""}</p>
        <button type="button" className="forty-quiet" onClick={() => setCard({ ...card, on: false })}>
          {PHONE.card.back}
        </button>
      </section>
    );
  }
  return (
    <section className="forty-secret">
      <Character index={me.avatar} mood="deadpan" style={{ fontSize: "clamp(3rem, var(--high) * 30 - 80px, 8.5rem)" }} />
      {side}
      <h1 className="font-display">{words.title}</h1>
      <p>{words.line}</p>
      <p className="forty-again">{asked ? unbroken(q.text) : ""}</p>
      <button type="button" className="forty-quiet" data-testid="card" onClick={() => setCard({ ...card, on: true })}>
        {PHONE.card.offer}
      </button>
    </section>
  );
}

/** Almost nothing, and dark: a phone that lights up says something. It swallows every touch, because it is being put down just now. */
function Shh({ view, table }: Pick<Props, "view" | "table">) {
  const glue = !!view.question?.glue && view.phase !== "gong";
  return (
    <section className="forty-shh" role="status" data-paused={table.paused ? "" : undefined}>
      <h1 className="font-display">{table.paused ? PHONE.paused : PHONE.stare.title}</h1>
      {!table.paused && <p>{PHONE.stare.line}</p>}
      <small>{glue ? (view.glued ? PHONE.glued : PHONE.free).title : ""}</small>
    </section>
  );
}

/** A big number with a minus and a plus at the edges. */
function Number({ n, choices, onChange }: { n: number; choices: readonly number[]; onChange: (n: number) => void }) {
  const at = Math.max(0, choices.indexOf(n));
  const go = (by: number) => {
    const to = choices[at + by];
    if (to !== undefined) onChange(to);
  };
  return (
    <div className="forty-dial">
      <button type="button" aria-label="Less" data-testid="card-less" onClick={() => go(-1)}>
        −
      </button>
      <b className="forty-display">{n}</b>
      <button type="button" aria-label="More" data-testid="card-more" onClick={() => go(1)}>
        +
      </button>
    </div>
  );
}

/** The phone is held up. It can be changed once, and it looks the same whether it can or not. */
function CardUp({ view, table, card, setCard }: Props & { card: Card; setCard: (c: Card) => void }) {
  const q = view.question!;
  const { phase } = view;
  const at = stareTimes({ rule: q.rule, secret: q.secret, teams: view.sides.length > 1 });
  const been = useBeats(table, phase === "stare" ? [at.up, ...(at.gong === null ? [] : [at.gong])] : [], undefined, table.step);
  const up = been > 0 || phase !== "stare";
  const gonged = been > 1 || phase === "gong";
  const playhead = usePlayhead(table);
  const latest = useRef(card);
  useEffect(() => {
    latest.current = card;
  });
  useEffect(() => {
    const { first, done, ...now } = latest.current;
    if (up && first === undefined) setCard({ ...now, first: now.n });
    // After a pause the hands go up all over again. A page that has only just been opened doesn't know yet whether they are up, so this asks the clock.
    if (!up && (first !== undefined || done) && playhead() < at.up) setCard(now);
  }, [up, at.up, playhead, setCard]);
  // One change may take a few taps. A second after the last of them it is made.
  const { n, first, done } = card;
  useEffect(() => {
    if (!up || done || first === undefined || n === first) return;
    const timer = setTimeout(() => setCard({ ...latest.current, done: true }), 1200);
    return () => clearTimeout(timer);
  }, [up, done, first, n, setCard]);
  return (
    <section className="forty-shh" data-paused={table.paused ? "" : undefined}>
      <Number n={n} choices={q.choices} onChange={(to) => !done && !gonged && !table.paused && !(up && view.glued) && setCard({ ...card, n: to })} />
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* What did you hold up?                                               */
/* ------------------------------------------------------------------ */

/**
 * Ignores a thumb that was still on its way from the last question. And for
 * longer on the number it has just tapped: that is in the same place on every
 * screen, and whoever isn't sure that a tap has worked taps again, slowly.
 */
function useFresh(key: string): (n?: number) => boolean {
  const since = useRef(0);
  const last = useRef<number | undefined>(undefined);
  useEffect(() => {
    since.current = performance.now();
  }, [key]);
  return (n) => {
    if (performance.now() - since.current <= (n !== undefined && n === last.current ? 1000 : 350)) return false;
    last.current = n;
    return true;
  };
}

/** Every number a pair of hands can show. */
function Grid({ choices, on, off, onPick, testid }: { choices: readonly number[]; on?: number; off?: number; onPick: (n: number) => void; testid: string }) {
  const tens = choices.includes(15);
  const cell = (n: number, wide?: boolean) => (
    <button key={n} type="button" data-testid={`${testid}-${n}`} data-wide={wide ? "" : undefined} aria-pressed={on === n} disabled={off === n} className="forty-key forty-display" onClick={() => onPick(n)}>
      {n}
    </button>
  );
  if (tens) {
    return (
      <div className="forty-grid" data-tens="">
        {[choices.slice(0, 6), choices.slice(6)].map((row, i) => (
          <div key={i}>
            <p>{PHONE.rows[i]}</p>
            <div>{row.map((n) => cell(n))}</div>
          </div>
        ))}
      </div>
    );
  }
  return <div className="forty-grid">{choices.map((n) => cell(n, n === 0))}</div>;
}

/** Under the numbers on every screen, also when there is nothing to say: or they would jump under a thumb that is on its way. */
const Foot = ({ children }: { children?: ReactNode }) => <p className="forty-or">{children}</p>;

interface Held {
  n?: number;
  from?: number;
}

function Report({ view, table, me, send, card }: Props & { card: Card | null }) {
  const { choices } = view.question!;
  const known = view.mine;
  const [mine, want] = useWish<Held | undefined>(table, known, (to) => send({ type: "held", n: to!.n!, ...(to!.from !== undefined ? { from: to!.from } : {}) }));
  // Every answer about somebody else goes out by itself, and nobody is asked about twice unless the first answer was turned away.
  const [helped, setHelped] = useState<{ step: string; ids: PlayerId[] }>({ step: "", ids: [] });
  const done = helped.step === table.step ? helped.ids : [];
  const help = async (who: PlayerId, n: number) => {
    setHelped({ step: table.step, ids: [...done, who] });
    const { ok } = await send({ type: "for", who, n });
    if (!ok) setHelped((h) => ({ ...h, ids: h.ids.filter((id) => id !== who) }));
  };
  const everybody = view.sides.reduce((n, s) => n + s.ids.length, 0);
  /** Somebody else has said it for this phone. */
  const answered = mine === known && known !== undefined && known.from === undefined && view.in.includes(me.id);
  const playing = view.playing !== false;
  const reported = mine?.n !== undefined && mine.from !== undefined;
  // Everybody starts with somebody else.
  const lost = view.missing.filter((id) => id !== me.id && !done.includes(id));
  const who = lost.length ? lost[Math.max(0, me.index) % lost.length] : null;
  const screen = !playing || reported || answered ? (who ? `for:${who}` : reported ? "done" : "told") : mine?.n === undefined ? "first" : "second";
  const fresh = useFresh(screen);
  const tap = (go: () => void, n?: number) => fresh(n) && go();

  if (who && (reported || answered || !playing)) {
    const { name, avatar } = table.who(who);
    return (
      <Ask title={askFor(name)} className="forty-report">
        <div className="forty-who">
          <Avatar index={avatar} mood="sly" />
        </div>
        <Grid key={who} choices={choices} testid="for" onPick={(n) => tap(() => void help(who, n), n)} />
        <Foot />
      </Ask>
    );
  }
  if (!playing) return <Arrived me={me} />;
  if (screen === "second") {
    const n = mine!.n!;
    return (
      <Ask title={PHONE.change.title} className="forty-report">
        <button type="button" data-testid="same" className="forty-same" onClick={() => tap(() => want({ n, from: n }))}>
          {PHONE.change.no(n)}
        </button>
        <p className="forty-or">{PHONE.change.yes}</p>
        <Grid key="from" choices={choices} testid="from" off={n} onPick={(from) => tap(() => want({ n, from }), from)} />
        <Foot />
      </Ask>
    );
  }
  const [title, hint] =
    screen === "done" ? [PHONE.reported.title, PHONE.reported.line] : screen === "told" ? [PHONE.toldFor.title, PHONE.toldFor.line(mine!.n!)] : [PHONE.gong.title, PHONE.gong.line];
  return (
    <Ask title={title} hint={hint} className="forty-report">
      {screen === "first" && card && (
        <button type="button" data-testid="confirm" className="forty-same" onClick={() => tap(() => want({ n: card.n, from: card.first ?? card.n }))}>
          {PHONE.card.confirm(card.n, card.first ?? card.n)}
        </button>
      )}
      <Grid key="held" choices={choices} testid="held" on={mine?.n} onPick={(n) => tap(() => n !== mine?.n && want({ n }), n)} />
      <Foot>{screen === "done" && view.in.length < everybody && PHONE.waitFor}</Foot>
    </Ask>
  );
}

/* ------------------------------------------------------------------ */
/* Eyes on the TV                                                      */
/* ------------------------------------------------------------------ */

function Verdict({ view, table, me }: Props) {
  const { round, phase, mine } = view;
  const at = round?.sides.findIndex((s) => s.order.includes(me.id)) ?? -1;
  const side = round?.sides[at] ?? null;
  const times = timesOf(view)?.truth ?? (phase === "truth" && round && round.truth !== null ? truthTimes(round) : null);
  // Never before the TV has said it. Two teams hear theirs one after the other.
  const told = useBeats(table, times?.sides[at] ? [times.sides[at].words] : [], undefined, `${phase}:${table.step}`) > 0;
  if (told && round && side) {
    return <LookUp me={me} mood={moodFor(side, me.id)} title={verdict(side, round.truth, view.q, (id) => table.who(id).name)} />;
  }
  return (
    <LookUp me={me} title={PHONE.count.title} mood="think">
      {mine && PHONE.count.mine(mine.n, mine.from ?? mine.n)}
    </LookUp>
  );
}

function moodFor(side: SideResult, id: PlayerId): Mood {
  const { story } = side;
  const star = starsOf(story).includes(id);
  switch (story.kind) {
    case "solo":
    case "exact":
    case "still":
      return "win";
    case "until":
    case "had":
      return star ? "think" : "sly";
    case "both":
      return star ? "point" : "shock";
    case "stared":
    case "worse":
      return star ? "sad" : "sly";
    default:
      return "deadpan";
  }
}

/* ------------------------------------------------------------------ */
/* Counting the real thing                                             */
/* ------------------------------------------------------------------ */

function Tally(props: Props) {
  const { view, table, me, send, busy } = props;
  const run = view.run!;
  const name = (id: PlayerId) => table.who(id).name;
  if (run.stage === "doubt" && run.counted) {
    return (
      <Ask title={RUN.says(name(run.counted.by), run.counted.n)} hint={run.counted.by === me.id ? PHONE.doubt.mine : undefined} className="justify-center">
        <button type="button" data-testid="doubt" className="btn btn-coral btn-lg btn-block" disabled={busy} onClick={() => send({ type: "doubt" })}>
          {run.counted.by === me.id ? PHONE.doubt.self : PHONE.doubt.button}
        </button>
      </Ask>
    );
  }
  const again = run.stage === "again";
  const running = again ? run.counted?.by === me.id : run.runner === me.id;
  if (!running && !(run.late && !again)) {
    return (
      <LookUp me={me} title={PHONE.point.title} mood="point">
        {PHONE.point.line}
      </LookUp>
    );
  }
  const words = again ? PHONE.again : running ? PHONE.run : PHONE.late;
  const slot = `forty:${table.code}:${table.gameNo}:${me.id}:${table.step}`;
  return <Counter key={slot} slot={slot} title={words.title} line={words.line} send={words.send} from={again ? (run.counted?.n ?? 0) : 0} busy={busy} onSend={(n) => send({ type: "counted", n })} />;
}

/** For somebody who is walking around the house and counting spoons. Hold a side and it runs. */
function Counter({ slot, title, line, send, from, busy, onSend }: { slot: string; title: string; line: string; send: string; from: number; busy: boolean; onSend: (n: number) => void }) {
  // They walk around with it and look at other things in between, and then a phone may load the page again.
  const [{ n }, setN] = useKept(slot, { n: from });
  // Nobody has counted anything in the first moment. A real zero takes five seconds to find.
  const [ready, setReady] = useState(n !== from);
  useEffect(() => {
    const wait = setTimeout(() => setReady(true), 5000);
    return () => clearTimeout(wait);
  }, []);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);
  const step = (by: number) => {
    let wait = 420;
    const go = () => {
      setN((x) => ({ n: Math.min(199, Math.max(0, x.n + by)) }));
      timer.current = setTimeout(go, wait);
      wait = Math.max(60, wait * 0.72);
    };
    stop();
    go();
    setReady(true);
  };
  const side = (by: -1 | 1, label: string, testid: string, sign: ReactNode) => (
    <Pad testid={testid} label={label} onDown={() => step(by)} onUp={stop} className="forty-step">
      {sign}
    </Pad>
  );
  return (
    <Ask title={title} hint={line}>
      <b className={cx("forty-display", "forty-many")} style={{ "--n": String(n).length } as CSSProperties} data-testid="many">
        {n}
      </b>
      <div className="forty-steps">
        {side(-1, "Less", "less", "−")}
        {side(1, "More", "more", "+")}
      </div>
      <button type="button" data-testid="counted" className="btn btn-gold btn-lg btn-block" disabled={busy || !ready} onClick={() => onSend(n)}>
        {send}
      </button>
    </Ask>
  );
}
