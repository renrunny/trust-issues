"use client";

/** While everyone is still arriving: a few quick questions about yourself, which The Lie Detector will use against you. */

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Polly } from "@/components/cast/Polly";
import { SECRETS_MAX } from "@/game/constants";
import { secretsFor } from "@/game/detector";
import type { ClientView, SecretQ } from "@/game/types";
import { ErrorNote, Spinner, useSender, type ScreenProps } from "./parts";

/** A number out of a text, the same every time: everybody gets the questions in an order of their own, and a reload doesn't change it. */
function hash(text: string): number {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

const LINES = ["Noted.", "Interesting.", "I'll remember that."];

/** One more, or one less, for as long as a thumb stays on it. */
function Nudge({ label, sign, onStep, disabled }: { label: string; sign: string; onStep: () => void; disabled: boolean }) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const step = useRef(onStep);
  useEffect(() => {
    step.current = onStep;
  });
  const stop = () => clearTimeout(timer.current);
  useEffect(() => stop, []);
  return (
    <button
      type="button"
      className="btn"
      aria-label={label}
      disabled={disabled}
      onPointerDown={() => {
        let wait = 420;
        const again = () => {
          step.current();
          wait = Math.max(45, wait * 0.8);
          timer.current = setTimeout(again, wait);
        };
        stop();
        timer.current = setTimeout(again, wait);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onClick={onStep}
    >
      {sign}
    </button>
  );
}

function Count({ max, busy, onAnswer }: { max: number; busy: boolean; onAnswer: (n: number) => void }) {
  const [n, setN] = useState(0);
  const move = (by: number) => setN((was) => Math.min(max, Math.max(0, was + by)));
  return (
    <div className="flex flex-col gap-2.5">
      <div className="stepper">
        <Nudge label="One less" sign={"\u2212"} disabled={n <= 0} onStep={() => move(-1)} />
        <output className="font-display tabular" data-testid="secret-count">
          {n}
        </output>
        <Nudge label="One more" sign="+" disabled={n >= max} onStep={() => move(1)} />
      </div>
      {/* Nobody counts to a hundred one tap at a time. */}
      {max > 12 && <input type="range" className="slide" aria-label="How many" min={0} max={max} value={n} style={{ "--at": `${(n / max) * 100}%` } as CSSProperties} onChange={(e) => setN(Number(e.target.value))} />}
      <button type="button" data-testid="secret-send" className="btn btn-gold btn-lg btn-block whitespace-nowrap" disabled={busy} onClick={() => onAnswer(n)}>
        {busy ? <Spinner /> : `${n}. That's the truth.`}
      </button>
    </div>
  );
}

function Ask({ q, busy, onAnswer }: { q: SecretQ; busy: string | null; onAnswer: (value: number) => void }) {
  if (q.kind === "count") return <Count max={q.max} busy={busy !== null} onAnswer={onAnswer} />;
  const answers = q.kind === "yesno" ? [{ label: "Yes", value: 1 }, { label: "No", value: 0 }] : q.options.map((label, value) => ({ label, value }));
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {answers.map(({ label, value }) => (
        <button
          key={value}
          type="button"
          data-testid={`secret-${value}`}
          className={q.kind === "yesno" ? "btn btn-lg" : "btn btn-tall px-2! last:odd:col-span-2"}
          disabled={busy !== null && busy !== String(value)}
          aria-busy={busy === String(value) || undefined}
          onClick={() => {
            if (busy === null) onAnswer(value);
          }}
        >
          {busy === String(value) ? <Spinner /> : label}
        </button>
      ))}
    </div>
  );
}

/**
 * What Polly can still ask this phone, in its own order. Answers that have been
 * on the TV are used up: the whole room knows them. Those questions come back
 * only when there is nothing else left.
 */
export function openQuestions(view: ClientView): SecretQ[] {
  const { id = "", secrets: told = [], asked = [] } = view.me;
  const open = secretsFor(view.settings.ages).filter((q) => !told.includes(q.id));
  const fresh = open.filter((q) => !asked.includes(q.id));
  return (fresh.length ? fresh : open).sort((a, b) => hash(id + a.id) - hash(id + b.id));
}

/** Whether Polly still has something to ask this phone. Only The Lie Detector has any use for the answers. */
export function stillAsking(view: ClientView): boolean {
  return view.settings.ending === "detector" && (view.me.secrets?.length ?? 0) < SECRETS_MAX && openQuestions(view).length > 0;
}

/** Rendered for as long as there is something to ask (see stillAsking). */
export function Secrets({ room, view }: ScreenProps) {
  const s = useSender(room.send);
  const told = view.me.secrets ?? [];
  /** Ones they would rather not go into. They come back when there is nothing else left to ask. */
  const [passed, setPassed] = useState<string[]>([]);
  const [heard, setHeard] = useState<string | null>(null);
  const open = openQuestions(view);
  const q = open.find((x) => !passed.includes(x.id)) ?? open.toSorted((a, b) => passed.lastIndexOf(a.id) - passed.lastIndexOf(b.id))[0];
  const most = Math.min(SECRETS_MAX, secretsFor(view.settings.ages).length);

  useEffect(() => {
    if (!heard) return;
    const timer = setTimeout(() => setHeard(null), 1100);
    return () => clearTimeout(timer);
  }, [heard]);

  if (!q) return null;

  const answer = async (value: number) => {
    const res = await s.run(String(value), { type: "secret", id: q.id, value });
    if (res.ok) setHeard(LINES[told.length % LINES.length]);
  };

  return (
    <section className="secrets" aria-labelledby="secret-ask" data-testid="secrets">
      <div className="secrets-head">
        <p className="secrets-say" role="status">
          {heard ?? (told.length ? "Next one." : "You're in. Your answers will be used against you.")}
        </p>
        <span className="secrets-host">
          <Polly mood={heard ? "happy" : "idle"} reading={heard ? "truth" : "unsure"} talking={!heard} />
        </span>
      </div>
      <div className="secrets-card">
        <div className="flex items-center justify-between gap-3">
          <p className="font-display text-gold text-[1.1rem] font-extrabold whitespace-nowrap">
            Polly has some questions
            <span className="sr-only">
              . Number {told.length + 1} of {most}.
            </span>
          </p>
          <span className="secrets-dots" aria-hidden>
            {Array.from({ length: most }, (_, i) => (
              <i key={i} data-on={i < told.length} />
            ))}
          </span>
        </div>
        <div key={q.id} className="animate-slide-in flex flex-col gap-3.5">
          <h2 id="secret-ask" className="font-display flex min-h-[4.6rem] items-center font-extrabold text-balance" style={{ fontSize: q.ask.length > 52 ? "1.3rem" : "1.55rem", lineHeight: 1.12 }}>
            {q.ask}
          </h2>
          <Ask q={q} busy={s.busy} onAnswer={(value) => void answer(value)} />
        </div>
        {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
        {open.length > 1 && (
          <button type="button" data-testid="secret-skip" className="secrets-skip" disabled={s.busy !== null} onClick={() => setPassed((was) => [...was, q.id])}>
            Ask me something else
          </button>
        )}
      </div>
    </section>
  );
}
