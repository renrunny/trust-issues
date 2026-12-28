"use client";

/** Saying it to somebody's face, from both sides: whoever has a theory, and whoever is being looked at. */

import { useEffect, useState } from "react";
import { Glove, Hose, memberOf } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TableView } from "@/hub/contract";
import { cx } from "@/hub/kit";
import { box, u } from "./move";
import { LAMP } from "./papers";
import { Body, Chair, ChairArms, HeldPaper, LOOKS, Sitter } from "./people";
import type { Ask, Mine, View } from "./rules";
import { WIDE } from "./stage";
import { FoldedPaper, OpenPaper } from "./table";
import { askLine, guessNote, stakes, type NameOf } from "./told";
import { CLOSE, fitLine, HOLD, MASTHEAD, NEVER, SAY } from "./words";
import { NIGHT } from "./world";

/** A slip of the thumb here costs half a pile, so for a moment nothing can be tapped. */
const DEAD_MS = 800;

/** "Did Mike get it?" There is no way around it. */
export function Asked({ table, h, me, ask, habit, foot, onAnswer, name }: { table: TableView; h: number; me: PlayerId; ask: Ask; habit: Mine["habit"]; foot: string; onAnswer: (yes: boolean) => void; name: NameOf }) {
  const { calm } = table;
  const [ready, setReady] = useState(false);
  const [down, setDown] = useState(false);
  const [said, setSaid] = useState<boolean | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), DEAD_MS);
    return () => clearTimeout(timer);
  }, []);
  const title = askLine(ask, me, name);
  const paper = Math.max(76, h * 0.16);
  const paperY = h - paper - 6;
  const closeY = paperY - 30;
  const high = Math.min(104, h * 0.17);
  const buttonsY = closeY - high - 6;
  const titleY = buttonsY - 58;
  const m = memberOf(table.who(ask.by).avatar);
  const answer = (yes: boolean) => {
    if (said !== null) return;
    setSaid(yes);
    onAnswer(yes);
  };
  const w = 150;
  // Their eyes are always at the same height, and there is always a table between us.
  const k = Math.min(1.7, (titleY - 12) / 150);
  const eyes = titleY * 0.52;
  return (
    <section className={cx("just-do-asked", calm && "animate-fade")} data-testid="asked" aria-label={title}>
      <svg className="just-do-paint" viewBox={`0 0 ${WIDE} ${h}`} aria-hidden>
        <rect width={WIDE} height={h} fill={NIGHT.wallDark} />
        <path d={`M150 -20H240L${WIDE + 60} ${titleY + 40}H-60z`} fill={LAMP} opacity=".2" />
        <g className={calm ? undefined : "just-do-leans"}>
          <g transform={`translate(195 ${eyes}) scale(${k}) translate(${-m.face.x} ${-m.face.y})`}>
            <Body avatar={table.who(ask.by).avatar} look={LOOKS.sly} gaze={0} legs={false} />
            <Hose colour={m.limb} d={`M${m.arms.l + 4} ${m.arms.y}Q${m.arms.l - 24} ${m.arms.y + 10} ${m.arms.l - 20} ${m.arms.y + 34}`} />
            <Glove x={m.arms.l - 20} y={m.arms.y + 36} turn={180} flip />
            <Hose colour={m.limb} d={`M${m.arms.r - 4} ${m.arms.y}Q${m.arms.r + 26} ${m.arms.y + 6} ${m.arms.r + 26} ${m.arms.y - 22}`} />
            <Glove x={m.arms.r + 27} y={m.arms.y - 30} turn={-84} finger />
          </g>
        </g>
        <path d={`M-10 ${titleY - 6}Q195 ${titleY - 26} ${WIDE + 10} ${titleY - 6}V${h + 40}H-10z`} fill={NIGHT.wood} stroke={INK} strokeWidth="6" />
      </svg>
      <h1 style={{ ...box(10, titleY, WIDE - 20, 50), fontSize: u(fitLine(title, WIDE - 28, 36, 22)) }}>{title}</h1>
      {([true, false] as const).map((yes) => (
        <button key={String(yes)} type="button" data-testid={yes ? "yes" : "no"} className="just-do-answer" data-yes={yes ? "" : undefined} data-said={said === yes ? "" : undefined} disabled={!ready || down || said !== null} style={box(yes ? 12 : WIDE - w - 12, buttonsY, w, high)} onClick={() => answer(yes)}>
          {yes ? "YES" : "NO"}
        </button>
      ))}
      <p className="just-do-close" style={box(0, closeY, WIDE, 28)}>
        {CLOSE}
      </p>
      {habit && (
        <FoldedPaper testid="my-paper" label="Hold to read your habit" style={box(8, paperY, WIDE - 16, paper)} onHold={setDown}>
          <span className="just-do-mast">{MASTHEAD}</span>
          <b style={{ fontSize: u(25) }}>{HOLD}</b>
        </FoldedPaper>
      )}
      {down && habit && <OpenPaper habit={habit} foot={foot} y={paperY - 6} calm={calm} nib={WIDE / 2} />}
    </section>
  );
}

/** The guest book: everybody who is here, and why I can't guess some of them. Then one of them, and what it would cost. */
export function GuestBook({ table, h, view, me, piles, busy, onSay, onClose, name }: { table: TableView; h: number; view: View; me: PlayerId; piles: Readonly<Record<PlayerId, number>>; busy: boolean; onSay: (who: PlayerId) => void; onClose: () => void; name: NameOf }) {
  const { calm } = table;
  const others = view.row.filter((id) => id !== me);
  const [picked, setPicked] = useState<PlayerId | null>(others.length === 1 ? others[0] : null);
  // Somebody can leave while I'm still thinking, or be asked by somebody else. Then I'm back at the list, and it says why.
  const who = picked && guessNote(view, me, picked, name) === null ? picked : null;
  const row = Math.min(54, (h - 150) / Math.max(1, others.length));
  const high = who ? Math.min(h - 40, 432) : others.length * row + 128;
  const top = h - high;
  const stake = who === null ? [] : stakes(view, me, who, name);
  return (
    <div className="just-do-over" data-testid="book">
      <button type="button" className="just-do-shut" aria-label={NEVER} onClick={onClose} />
      <section className={calm ? "just-do-book animate-fade" : "just-do-book just-do-rises"} style={box(0, top, WIDE, high + 40)}>
        <svg className="just-do-paint" viewBox={`0 0 ${WIDE} ${high + 40}`} aria-hidden>
          <path d={`M4 ${high + 40}V14Q4 4 14 4H376Q386 4 386 14V${high + 40}z`} fill="#5c2636" stroke={INK} strokeWidth="4" />
          <path d={`M13 ${high + 40}V16Q104 9 195 17Q286 9 377 16V${high + 40}z`} fill="#dccfae" stroke={INK} strokeWidth="3" />
        </svg>
        {who === null ? (
          <>
            <h1 style={{ ...box(0, 20, WIDE, 40), fontSize: u(27) }}>Whose do you know?</h1>
            <div style={box(18, 62, WIDE - 36, others.length * row)}>
              {others.map((id) => {
                const s = table.who(id);
                const why = guessNote(view, me, id, name);
                const m = memberOf(s.avatar);
                return (
                  <button key={id} type="button" data-testid={`guess-${id}`} className="just-do-entry" disabled={why !== null} style={{ height: u(row) }} onClick={() => setPicked(id)}>
                    <span className="just-do-face" style={{ width: u(row - 8), height: u(row - 8), background: NIGHT.wallLight }}>
                      <svg viewBox={`${m.crop.x - m.crop.w / 2} ${m.crop.y - m.crop.w / 2} ${m.crop.w} ${m.crop.w}`} aria-hidden>
                        <Body avatar={s.avatar} look={LOOKS.calm} legs={false} />
                      </svg>
                    </span>
                    <span className="just-do-who-is">
                      <b style={{ fontSize: u(fitLine(s.name, 210, 20)) }}>{s.name}</b>
                      {why && <small style={{ fontSize: u(fitLine(why, 226, 14.5)) }}>{why}</small>}
                    </span>
                    <b className="just-do-has">{piles[id]}</b>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <svg style={box(95, 6, 200, 196)} viewBox="-116 -250 232 226" aria-hidden>
              <Chair />
              <Sitter avatar={table.who(who).avatar} look={LOOKS.calm} hidden={view.people[who].habit} />
              <ChairArms />
              {view.people[who].habit && <HeldPaper avatar={table.who(who).avatar} art={table.who(who).index} />}
            </svg>
            <h1 style={{ ...box(14, 206, WIDE - 28, 40), fontSize: u(fitLine(knowTitle(name(who)), WIDE - 40, 30)) }}>{knowTitle(name(who))}</h1>
            <p style={{ ...box(20, 248, WIDE - 40, 46), fontSize: u(Math.min(...stake.map((x) => fitLine(x, WIDE - 44, 20)))) }}>{stake.map((x) => <span key={x}>{x}</span>)}</p>
            <button type="button" data-testid="say" className="just-do-say" disabled={busy} style={box(26, 300, WIDE - 52, 62)} onClick={() => onSay(who)}>
              {SAY}
            </button>
          </>
        )}
        <button type="button" data-testid="never" className="just-do-never" style={box(95, high - 60, 200, 50)} onClick={who !== null && others.length > 1 ? () => setPicked(null) : onClose}>
          {NEVER}
        </button>
      </section>
    </div>
  );
}

const knowTitle = (who: string) => `I know ${who}'s.`;
