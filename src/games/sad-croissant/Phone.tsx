"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { PhoneProps, SendResult, TableView } from "@/hub/contract";
import { cx, ems } from "@/hub/kit";
import { LookUp, tapSound, useBeats, useFrames, usePlayhead, useWish, Won } from "@/party";
import { Blob } from "./Blob";
import type { BlobId } from "./blobs";
import { NAME_MAX } from "./content";
import { revealTimes, STUCK_SECONDS, type Named } from "./engine";
import { hammered, looked, rested } from "./news";
import type { Move, View } from "./rules";
import "./sad-croissant.css";
import { account, phoneLines } from "./told";
import { Brass, halves } from "./world";

type Props = PhoneProps<View, Move>;

/** The size at which the longest of these lines still fits on this phone, however large somebody has set their type. */
const fit = (lines: readonly string[]) => ({ "--fit": `${(87 / (Math.max(...lines.map(ems)) * 1.06)).toFixed(2)}vw` }) as CSSProperties;

export function Phone(props: Props) {
  const { view, table, me } = props;
  const { phase, reveal, cast } = view;
  // Points only once the TV has them on screen, so that nobody reads the end on their phone.
  const times = reveal && phase === "reveal" ? revealTimes({ frames: reveal.frames.length, all: reveal.all, odd: reveal.odd !== null }) : null;
  const paid = useBeats(table, times ? [times.points] : [], undefined, table.step) > 0;

  switch (phase) {
    case "deal":
    case "hunt":
    case "lock":
    case "final": {
      const hand = phase === "final" ? view.final?.hands?.[view.final.at] : view.hand;
      if (!hand?.length) {
        return (
          <LookUp me={me} mood="wave" title="You're in from the next round">
            Shout along if you like.
          </LookUp>
        );
      }
      return <Hand key={phase === "final" ? "final" : view.round} {...props} hand={hand} />;
    }
    case "reveal": {
      if (!paid || !reveal) return <LookUp me={me}>One picture at a time.</LookUp>;
      const { title, note } = account(reveal, me.id, view.mine !== null && view.mine !== undefined);
      if (!reveal.frames.some((f) => f.id === me.id)) {
        return (
          <LookUp me={me} title={title}>
            {note}
          </LookUp>
        );
      }
      return (
        <Won me={me} n={reveal.points[me.id] ?? 0} title={title} mood={reveal.right.includes(me.id) ? "happy" : "sad"}>
          {note}
        </Won>
      );
    }
    case "name": {
      if (!reveal) return null;
      if (view.namer === me.id) return <NameIt key={view.round} {...props} blob={reveal.answer} />;
      return (
        <Subject blob={reveal.answer} title={`Shout a name at ${view.namer ? table.who(view.namer).name : "somebody"}.`}>
          Whatever you were all calling it.
        </Subject>
      );
    }
    case "plaque": {
      const fresh = cast.at(-1);
      return fresh ? (
        <Subject blob={fresh.blob} name={fresh.name}>
          It will be back.
        </Subject>
      ) : null;
    }
    case "ready":
      return <Learn cast={cast} />;
    case "tally":
      return <LookUp me={me} mood="happy">{`That makes ${view.scores[me.id] ?? 0} for you.`}</LookUp>;
    default:
      return <Won me={me} n={view.scores[me.id] ?? 0} title="The museum is closed" mood="happy" />;
  }
}

/* ------------------------------------------------------------------ */
/* Six of them                                                         */
/* ------------------------------------------------------------------ */

/**
 * What to do on top, the six in the middle, an explanation below. All three
 * keep their size whatever they say, so that nothing moves under a thumb.
 */
function Hand({ view, table, me, send, hand }: Props & { hand: BlobId[] }) {
  const { phase, base, final } = view;
  const inFinal = phase === "final";
  const playhead = usePlayhead(table);
  // Every tap keeps its own moment: a slow network must not cost anybody the first place.
  const [pick, choose] = useWish<{ n: number | null; at: number }>(table, { n: view.mine ?? null, at: (final?.stuck ?? STUCK_SECONDS) - STUCK_SECONDS }, ({ n, at }) => send({ type: "pick", n: n!, at }));
  const free = inFinal && pick.n !== null ? pick.at + STUCK_SECONDS : null;
  const loose = useBeats(table, free === null ? [] : [free - base], undefined, `${table.step}:${pick.at}`) > 0;
  const stuck = free !== null && !loose;
  const hushed = useBeats(table, phase === "hunt" ? [5 - base] : [], undefined, table.step) > 0;
  const closed = phase === "deal" || phase === "lock" || view.closing;

  // Counted from when these six came up on this phone. They were dealt up to a second before that.
  const shown = useRef(0);
  /** The last finger that came down on one of the six, and the last one that still meant the six before these. */
  const struck = useRef<{ n: number; at: number } | null>(null);
  const old = useRef<{ n: number; at: number } | null>(null);
  const at = final?.at;
  useLayoutEffect(() => {
    if (at === undefined) return;
    shown.current = performance.now();
    old.current = struck.current;
  }, [at]);

  /** When a finger came down on each of the six. Phones are held to the chest with both hands, and those lie on them too: beside a thumb that has rolled, only touches are heard of, and no pointers. */
  const landed = useRef<Record<number, number>>({});
  const land = (n: number, now: number) => {
    landed.current[n] = now;
    struck.current = { n, at: now };
  };

  const tap = (n: number, now: number) => {
    const when = base + playhead();
    const since = landed.current[n];
    delete landed.current[n];
    if (closed || n === pick.n || (stuck && when < free! - 0.05) || rested(since, now)) return;
    // Whoever was last may still be hammering on the old six: with every tap the wait begins again.
    const again = inFinal && hammered(old.current, n, now);
    if (again) old.current = { n, at: now };
    if (again || (inFinal && !looked(shown.current, now))) {
      shown.current = now;
      return;
    }
    tapSound();
    choose({ n, at: when });
  };

  /* ---- the ring that lets go ---- */
  const ring = useRef<SVGRectElement>(null);
  const drain = (t: number) => {
    if (ring.current && free !== null) ring.current.style.strokeDashoffset = Math.min(1, Math.max(0, 1 - (free - base - t) / STUCK_SECONDS)).toFixed(3);
  };
  useFrames(table, drain, stuck);

  const names = new Map(inFinal ? [] : view.cast.map((c): [BlobId, string] => [c.blob, c.name]));
  const sent = pick.n !== null && pick.n !== view.mine;
  const { title, hint, note, bad } = phoneLines(view, me.id, { picked: pick.n !== null, stuck, hushed, sent }, (id) => table.who(id).name);
  return (
    <section className="sad-ask" data-calm={table.calm ? "" : undefined}>
      <header data-bad={bad ? "" : undefined}>
        <h1 style={fit(hint ? [title] : halves(title))}>{title}</h1>
        {hint && <p>{hint}</p>}
      </header>
      <div key={inFinal ? table.step : "round"} className="sad-six" data-state={closed ? "closed" : stuck ? "stuck" : "open"} data-named={names.size ? "" : undefined} data-slide={inFinal ? "" : undefined}>
        {hand.map((blob, i) => {
          const on = pick.n === i;
          return (
            <button key={blob} type="button" data-testid={`pick-${i}`} className="sad-tile" aria-pressed={on} aria-disabled={closed || (stuck && !on)} data-bad={bad && on ? "" : undefined} style={{ "--i": i } as CSSProperties} onPointerDown={() => land(i, performance.now())} onTouchStart={() => land(i, performance.now())} onClick={() => tap(i, performance.now())}>
              <Blob id={blob} title={names.get(blob) ?? "A creature"} />
              {names.has(blob) && (
                <span className="sad-tile-name">
                  <Brass width="var(--room)" size={1.05}>
                    {names.get(blob)!}
                  </Brass>
                </span>
              )}
              {on && !closed && (
                <svg className="sad-this" viewBox="-20 -20 40 40" aria-hidden>
                  <circle r="17" />
                  <path d={bad && final?.last ? "M-6-6 6 6M6-6-6 6" : "M-8 0-2 6 8-6"} />
                </svg>
              )}
              {on && stuck && (
                <svg className="sad-drain" aria-hidden>
                  <rect ref={ring} width="100%" height="100%" rx="16" pathLength={1} strokeDasharray="1" />
                </svg>
              )}
            </button>
          );
        })}
      </div>
      <footer>{note}</footer>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* One of them                                                         */
/* ------------------------------------------------------------------ */

function Subject({ blob, title, name, children }: { blob: BlobId; title?: string; name?: string; children: ReactNode }) {
  return (
    <section className="sad-subject" role="status">
      <div className="sad-portrait">
        <Blob id={blob} title={name ?? "The creature that needs a name"} />
      </div>
      {name && (
        <Brass width="var(--room)" size={2.4}>
          {name}
        </Brass>
      )}
      {title && <h1>{title}</h1>}
      <p>{children}</p>
    </section>
  );
}

const usable = (text: string) => /[\p{L}\p{N}]/u.test(text);

/** Half a name is worth keeping: phones reload whenever they like. Without storage (a private window) it is simply gone. */
function draft(key: string, text?: string): string {
  try {
    if (text === undefined) return sessionStorage.getItem(key) ?? "";
    if (text) sessionStorage.setItem(key, text);
    else sessionStorage.removeItem(key);
  } catch {}
  return text ?? "";
}

/** The word has to come from the room: nothing is suggested here, not even as an example. */
function NameIt({ view, table, send, blob }: { view: View; table: TableView; send: (move: Move) => Promise<SendResult>; blob: BlobId }) {
  const key = `sad-croissant:${table.code}:${table.gameNo}:${view.round}`;
  const [text, setText] = useState(() => draft(key));
  const [sent, setSent] = useState(false);
  const id = useId();
  const { closing } = view;
  /** The last thing that went off by itself, so that it only does so once. */
  const tried = useRef<string | null>(null);
  const hang = useCallback(
    async (move: Move) => {
      setSent(true);
      const res = await send(move);
      if (res.ok) draft(key, "");
      else setSent(false);
    },
    [send, key],
  );
  // Time is nearly up: whatever is in the box goes on the plaque. It would be a shame about it.
  const rescue = useCallback(() => {
    if (sent || !usable(text) || tried.current === text) return;
    tried.current = text;
    void hang({ type: "name", text });
  }, [sent, text, hang]);
  const total = (table.clock?.total ?? 0) / 1000;
  useBeats(table, closing || total < 2 ? [] : [total - 1], rescue, `${table.step}:${closing}`);
  const saved = useRef(rescue);
  useEffect(() => {
    saved.current = rescue;
  });
  useEffect(() => {
    if (closing) saved.current();
  }, [closing]);

  const busy = sent || closing;
  const letters = [...text].length;
  return (
    <form
      className="sad-naming"
      onSubmit={(e) => {
        e.preventDefault();
        if (busy || !usable(text)) return;
        tapSound();
        void hang({ type: "name", text });
      }}
    >
      <div className="sad-portrait">
        <Blob id={blob} title="The creature that needs a name" />
      </div>
      <label htmlFor={id}>What were you all calling it?</label>
      <div className="sad-box">
        <input id={id} data-testid="name-box" className="field" value={text} onChange={(e) => setText(draft(key, [...e.target.value].slice(0, NAME_MAX).join("")))} readOnly={busy} autoComplete="off" autoCorrect="off" autoCapitalize="words" spellCheck={false} enterKeyHint="done" />
        <span className="tabular" data-full={letters === NAME_MAX ? "" : undefined}>
          {letters}/{NAME_MAX}
        </span>
      </div>
      <button type="submit" data-testid="name-send" className="btn btn-gold btn-lg btn-block" disabled={busy || !usable(text)}>
        {busy ? "Hanging it up." : "Hang it up"}
      </button>
      <button type="button" data-testid="name-museum" className={cx("btn btn-ghost btn-block", busy && "invisible")} disabled={busy} onClick={() => void hang({ type: "museum" })}>
        Let the museum name it
      </button>
    </form>
  );
}

const LEARN = "Learn these. The names go away.";

/** The last look at what they are called. */
function Learn({ cast }: { cast: readonly Named[] }) {
  return (
    <section className="sad-ask">
      <header>
        <h1 style={fit(halves(LEARN))}>{LEARN}</h1>
      </header>
      <div className="sad-six" data-state="look" data-named="" data-few={cast.length <= 4 ? "" : undefined}>
        {cast.map((c, i) => (
          <div key={c.blob} className="sad-tile" style={{ "--i": i } as CSSProperties}>
            <Blob id={c.blob} title={c.name} />
            <span className="sad-tile-name">
              <Brass width="var(--room)" size={1.25}>
                {c.name}
              </Brass>
            </span>
          </div>
        ))}
      </div>
      <footer>Ask before you tap. Once you tap, you&apos;re stuck with it for three seconds.</footer>
    </section>
  );
}
