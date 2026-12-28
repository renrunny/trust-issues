"use client";

/**
 * The tab: everything that happened tonight, printed line by line while the
 * paper climbs out of the till. Then somebody adds a few words in pen, and the
 * winner's coaster is put on top.
 */

import { useMemo, useRef } from "react";
import type { TableView } from "@/hub/contract";
import { cx } from "@/hub/kit";
import { easeOut, ramp } from "@/party";
import { Words, type Block } from "./board";
import { move, put, u, useClock, useCues, useMotion, useNow } from "./clock";
import { tabTimes } from "./engine";
import { canWrite, fitText, widthOf } from "./letters";
import type { View } from "./rules";
import * as sound from "./sounds";
import { WIDE, type Plan } from "./stage";
import { NOTHING } from "./told";
import { Mat, Torn } from "./world";

/** What the hub's button takes at the bottom. */
const FOOT = 74;
const ROLL = 360;
const PEN = "#24408f";
const HEAD = 42;
/** The torn edge, and the winner's coaster that sticks out over it. */
const EDGE = 12;
const CROWN = 28;
const NOTE = 26;
const TOTALS = 80;

/** A remark, in somebody's handwriting. */
function penned(text: string): Block | null {
  if (!canWrite(text)) return null;
  const script = fitText(text, ROLL - 44, { lines: 1, max: 19, min: 12 });
  return { script, lines: [{ text, y: script.size * 0.27, wide: widthOf(text, script.size) }], wide: widthOf(text, script.size) };
}

export function Receipt({ plan, view, table }: { plan: Plan; view: View; table: TableView }) {
  const over = view.phase === "over";
  const { calm } = table;
  const { lines, more, notes } = view.tab!;
  const times = useMemo(() => tabTimes(lines.length, notes.length), [lines.length, notes.length]);
  const clock = useClock(table, over ? 1e6 : 0, over);
  const sheet = useRef<HTMLDivElement>(null);
  const t = useNow(clock, [...times.lines, ...times.notes, times.totals, times.totals + 0.7]);

  const slot = plan.h - FOOT;
  const room = slot - CROWN - HEAD - (more ? 20 : 0) - notes.length * NOTE - TOTALS - 18;
  const row = Math.min(44, Math.max(24, room / Math.max(1, lines.length)));
  const body = Math.max(lines.length * row, lines.length ? 0 : 46) + (more ? 20 : 0);
  const high = HEAD + body + notes.length * NOTE + TOTALS + 18;
  const seats = table.seats.filter((s) => !s.gone || view.scores[s.id]);
  const best = Math.max(0, ...seats.map((s) => view.scores[s.id] ?? 0));
  const winners = best > 0 ? seats.filter((s) => view.scores[s.id] === best) : [];

  /** How much of the paper is out: it moves on a line at a time. */
  const stops = useMemo(() => {
    const list: [number, number][] = [[0.35, HEAD]];
    lines.forEach((_, i) => list.push([times.lines[i], HEAD + (i + 1) * row]));
    const done = HEAD + body;
    list.push([(times.lines.at(-1) ?? 0.4) + 0.35, done]);
    notes.forEach((_, i) => list.push([times.notes[i] - 0.3, done + (i + 1) * NOTE]));
    list.push([times.totals - 0.35, high]);
    return list;
  }, [lines, notes, times, row, body, high]);
  useMotion(clock, 0, times.totals + 0.2, (now) => {
    let out = 0;
    for (const [at, to] of stops) out += (to - out) * (calm ? (now >= at ? 1 : 0) : easeOut(ramp(now, at, at + 0.24)));
    put(sheet.current, "transform", move(0, out < 1 ? high + EDGE : high - out));
  });
  useCues(clock, [[0.3, sound.print], ...times.lines.map((at) => [at, sound.print] as const), ...times.notes.map((at) => [at, sound.scribble] as const), [times.totals + 0.1, sound.winner]], "tab");

  const blocks = useMemo(() => notes.map(penned), [notes]);
  const ended = t >= times.totals + 0.7;
  return (
    <div className="next-hat-tab" data-testid="tab">
      <div className="next-hat-tab-slot" style={{ left: u((WIDE - ROLL) / 2 - 6), width: u(ROLL + 12), height: u(high + EDGE), top: u(slot - high - EDGE) }}>
        <div ref={sheet} className="next-hat-tab-sheet" style={{ width: u(ROLL), height: u(high) }}>
          <Torn />
          <h1 style={{ height: u(HEAD) }}>The tab</h1>
          {!lines.length && <p className="next-hat-tab-none">{NOTHING}</p>}
          <ol>
            {lines.map((l) => (
              <li key={l.n} data-noticed={l.noticed ? "" : undefined} style={{ height: u(row), fontSize: u(Math.min(16.5, 8.4 + row * 0.23)) }}>
                <span className="next-hat-tab-min">{`0:${String(l.minute).padStart(2, "0")}`}</span>
                <span className="next-hat-tab-what">{l.what}</span>
                {l.noticed ? <span className="next-hat-tab-by">noticed by</span> : <b>{l.price}</b>}
                <span className="next-hat-tab-faces">
                  {l.who.map((id) => (
                    <Mat key={id} avatar={table.who(id).avatar} d={Math.min(30, row - 5, (66 + (l.who.length - 1) * 7.2) / l.who.length)} />
                  ))}
                </span>
                <span className="next-hat-tab-each">{l.who.length > 1 ? `${l.each} each` : l.each}</span>
              </li>
            ))}
          </ol>
          {more > 0 && <p className="next-hat-tab-more">and {more} more</p>}
          {notes.map((text, i) => {
            const y = HEAD + body + NOTE * (i + 0.5) + 2;
            const block = blocks[i];
            if (block) return <Words key={text} clock={clock} block={block} x={26} y={y} from={times.notes[i]} colour={PEN} pen lasts={0.9} />;
            return (
              <p key={text} className="next-hat-tab-note" data-on={t >= times.notes[i] ? "" : undefined} style={{ top: u(y - NOTE / 2), height: u(NOTE) }}>
                {text}
              </p>
            );
          })}
          <ul className="next-hat-tab-totals" data-on={t >= times.totals ? "" : undefined} style={{ height: u(TOTALS) }}>
            {seats.map((s) => (
              <li key={s.id} data-best={winners.includes(s) ? "" : undefined} aria-label={`${s.name}: ${view.scores[s.id] ?? 0}`}>
                <Mat avatar={s.avatar} d={Math.min(36, (ROLL - 24) / seats.length - 5)} mood={ended && winners.includes(s) ? "win" : "idle"} />
                <b>{view.scores[s.id] ?? 0}</b>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {ended && winners.length > 0 && winners.length < 3 && (
        <div className={cx("next-hat-tab-top", !calm && "next-hat-drop")} style={{ top: u(Math.max(2, slot - high - EDGE - 14)) }}>
          {winners.map((s) => (
            <Mat key={s.id} avatar={s.avatar} d={winners.length > 1 ? 50 : 66} mood="win" />
          ))}
        </div>
      )}
      <div className="next-hat-till" style={{ top: u(slot - 5) }} aria-hidden />
    </div>
  );
}
