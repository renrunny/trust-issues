"use client";

/**
 * "Ana says it happened." The card that comes up on everybody else's phone, put
 * down like a bill, with Ana looking over the top of it. This is the joke of the
 * game: it asks Bo whether Bo has yawned, and tells him what it costs. So the
 * thing itself is set as large as it goes, for a phone that lies flat.
 */

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId } from "@/hub/contract";
import { buzz } from "@/hub/kit";
import { crown, Puppet } from "@/party";
import { move, u, useNow, type Clock } from "./clock";
import { ANSWER } from "./engine";
import type { RowView } from "./rules";
import * as sound from "./sounds";
import { WIDE, type Plan } from "./stage";
import { askLine, BUTTONS, ruleLine, stakeLine } from "./told";
import { fitType } from "./type";
import { PAPER, Torn } from "./world";

/** The card comes up where my own buttons are. A thumb on its way to one of those doesn't answer it. */
const DEAD_MS = 600;
const IN_MS = 300;
const OUT_MS = 260;

export type Asked = RowView & { claim: NonNullable<RowView["claim"]> };

/** How long there is still time to answer: a line that gets shorter. The movement belongs to the graphics chip. */
export function Fuse({ clock, from, until, colour = INK }: { clock: Clock; from: number; until: number; colour?: string }) {
  const line = useRef<SVGSVGElement>(null);
  const { table, read, base } = clock;
  const { paused, calm } = table;
  const deadline = table.clock?.deadline ?? 0;
  const t = useNow(clock, calm ? Array.from({ length: 11 }, (_, i) => from + ((until - from) * i) / 10) : []);
  useEffect(() => {
    if (calm) return;
    const run = line.current?.animate?.([{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], { duration: (until - from) * 1000, fill: "forwards" });
    if (!run) return;
    run.currentTime = Math.max(0, (read() - from) * 1000);
    if (paused) run.pause();
    return () => run.cancel();
  }, [calm, from, until, read, base, deadline, paused]);
  return (
    <div className="next-hat-fuse">
      <svg ref={line} viewBox="0 0 300 10" preserveAspectRatio="none" style={calm ? { transform: `scaleX(${Math.max(0, 1 - (t - from) / (until - from)).toFixed(2)})` } : undefined} aria-hidden>
        <path d="M2 5.5Q40 2.5 78 5T152 5.4T226 4.6T298 5.2" fill="none" stroke={colour} strokeWidth="4.6" strokeLinecap="round" />
      </svg>
    </div>
  );
}

/** Plays something once, or fades in calm mode. */
function play(el: HTMLElement | null, calm: boolean, frames: Keyframe[], ms: number, back = false): void {
  el?.animate?.(calm ? (back ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }]) : frames, { duration: ms, easing: back ? "cubic-bezier(0.5, 0, 0.9, 0.6)" : "cubic-bezier(0.2, 0.85, 0.3, 1.08)", fill: back ? "forwards" : "none" });
}

const same = (a: Asked, b: Asked) => a.no === b.no && a.claim.at === b.claim.at;

/** The card for whatever is asked of me, and the way out for the last one. */
export function Bill({ clock, plan, ask, people, name, onAnswer }: { clock: Clock; plan: Plan; ask: Asked | null; people: number; name: (id: PlayerId) => string; onAnswer: (no: number, saw: boolean) => void }) {
  const [card, setCard] = useState<{ row: Asked; leaving: boolean } | null>(ask ? { row: ask, leaving: false } : null);
  const box = useRef<HTMLDivElement>(null);
  const said = useRef<boolean | null>(null);
  if (ask && (!card || !same(card.row, ask))) setCard({ row: ask, leaving: false });
  else if (!ask && card && !card.leaving) setCard({ ...card, leaving: true });
  const leaving = !!card?.leaving;
  const { calm } = clock.table;
  const { h } = plan;
  useEffect(() => {
    if (!leaving) return;
    // After my nope it shrinks back into its row, where "Yep" stays within reach. Otherwise it is pulled off the bar.
    const to = said.current === false ? { transform: move(0, -h * 0.34, "scale(0.2)"), opacity: 0 } : { transform: move(0, h * 0.7, "rotate(2deg)"), opacity: 1 };
    said.current = null;
    play(box.current, calm, [{ transform: "none", opacity: 1 }, to], OUT_MS, true);
    const timer = setTimeout(() => setCard((c) => (c?.leaving ? null : c)), OUT_MS);
    return () => clearTimeout(timer);
  }, [leaving, calm, h]);
  if (!card) return null;
  const { row } = card;
  const answer = (saw: boolean) => {
    if (leaving) return;
    said.current = saw;
    onAnswer(row.no, saw);
  };
  return <Card key={`${row.no}:${row.claim.at}`} box={box} clock={clock} plan={plan} row={row} people={people} name={name} onAnswer={answer} />;
}

function Card({ box, clock, plan, row, people, name, onAnswer }: { box: RefObject<HTMLDivElement | null>; clock: Clock; plan: Plan; row: Asked; people: number; name: (id: PlayerId) => string; onAnswer: (saw: boolean) => void }) {
  const { claim } = row;
  const { table } = clock;
  const { calm } = table;
  const by = table.who(claim.by);
  const [live, setLive] = useState(false);
  const [first] = useState(() => ({ calm, people }));
  const { h } = plan;
  // Before it is painted for the first time, or it would lie there for a moment and then come in.
  useLayoutEffect(() => play(box.current, first.calm, [{ transform: move(0, 380, "rotate(-3deg)") }, { transform: move(0, -7, "rotate(0.6deg)"), offset: 0.82 }, { transform: "none" }], IN_MS), [box, first]);
  useEffect(() => {
    // With two of us the hub has already buzzed: there is only one who can answer.
    if (first.people > 2) buzz([70, 60, 130]);
    sound.paper();
    const timer = setTimeout(() => setLive(true), DEAD_MS);
    return () => clearTimeout(timer);
  }, [first]);
  const wide = WIDE - 44;
  const [ask, stake, rule] = [askLine(claim.by, name), stakeLine(claim, name), ruleLine(claim, row, people, name)];
  const small = (text: string, max: number) => ({ fontSize: u(fitType(text, wide, max * 2.3, { max, min: 14.5 }).size) });
  const title = fitType(row.text, wide, Math.min(150, h * 0.235), { max: 56, min: 24, lead: 1.02 });
  const em = Math.min(132, h * 0.215);
  return (
    <div ref={box} className="next-hat-bill" data-testid="bill" role="dialog" aria-label={ask}>
      <div className="next-hat-bill-who" style={{ height: u(em * 0.78) }}>
        <Puppet index={by.avatar} mood="point" still l="none" r="none" legs={false} style={{ fontSize: u(em), position: "absolute", left: u(24), top: u(-(crown(by.avatar).y / 200) * em + 6) }} />
      </div>
      <div className="next-hat-bill-paper">
        <Torn colour={PAPER} />
        <Grip x={24 + em * 0.12} />
        <Grip x={24 + em * 0.88} flip />
        <p className="next-hat-bill-ask" style={small(ask, 21)}>
          {ask}
        </p>
        <h1 className="next-hat-bill-thing" style={{ fontSize: u(title.size) }} data-testid="thing">
          {row.text}
        </h1>
        <p className="next-hat-bill-stake" style={small(stake, 19)}>
          {stake}
        </p>
        <p className="next-hat-bill-rule" style={small(rule, 16.5)}>
          {rule}
        </p>
        <Fuse clock={clock} from={claim.at} until={claim.at + ANSWER} />
        <div className="next-hat-pair">
          <Beermat testid="nope" tall dead={!live} onClick={() => onAnswer(false)}>
            {BUTTONS.nope}
          </Beermat>
          <Beermat testid="yep" tall tone="amber" dead={!live} onClick={() => onAnswer(true)}>
            {BUTTONS.yep}
          </Beermat>
        </div>
      </div>
    </div>
  );
}

/** Two fingers over the edge of the paper. */
function Grip({ x, flip }: { x: number; flip?: boolean }) {
  return (
    <svg className="next-hat-grip" viewBox="-24 -14 48 34" style={{ left: u(x - 24), width: u(48), height: u(34) }} aria-hidden>
      <g transform={flip ? "scale(-1 1)" : undefined} fill="#fff" stroke={INK} strokeWidth="3.6" strokeLinejoin="round">
        <path d="M-17 -8q7 -5 12 1l0 13q-5 7 -11 1z" />
        <path d="M-5 -9q7 -5 12 1l0 15q-6 7 -12 1z" />
        <path d="M7 -7q6 -4 10 1l0 12q-5 6 -10 1z" />
      </g>
    </svg>
  );
}

/** A thick cardboard coaster with a word on it: whatever I can do is one of these. */
export function Beermat({ testid, tone, tall, size, dead, off, onClick, children }: { testid: string; tone?: "amber"; tall?: boolean; /** Looks alive, but a thumb that is already on its way does nothing. */ dead?: boolean; off?: boolean; onClick: () => void; children: string; /** How large the words are, in stage units, if they are too many for the usual size. */ size?: number }) {
  return (
    <button type="button" className="next-hat-mat-btn" data-testid={testid} data-tone={tone} data-go={tone === "amber" ? "" : undefined} data-tall={tall ? "" : undefined} disabled={off} aria-disabled={dead || off} style={size ? { fontSize: u(size) } : undefined} onClick={() => dead || onClick()}>
      <span>{children}</span>
    </button>
  );
}
