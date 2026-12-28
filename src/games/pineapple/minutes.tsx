"use client";

/**
 * The minutes of the meeting: who was under what at first and at last, and what
 * it paid. A coaster that slid leaves a skid mark, and one that went over at
 * last call an arrow.
 */

import type { PlayerId } from "@/hub/contract";
import { ems } from "@/hub/kit";
import { CountUp, ranked } from "@/party";
import { shortName } from "@/party/rules";
import type { Coaster } from "./engine";
import { CoasterFace } from "./members";
import type { Picture } from "./picture";
import { boxed, u } from "./scene";
import { fitIn, linesOf, WIDE } from "./stage";
import { rulingLine, storyLines } from "./told";
import { Kept, Said, said } from "./words";
import { BRASS, CREAM, CREAM_DARK, ink, OXBLOOD, Prop, Spot, Wall, WOOD } from "./world";

/** The hub makes room for its button below the stage. Only the edge of the bar is still ours. */
const EDGE = 12;
/** What somebody was paid takes this much. */
const PAID = 38;

export function Minutes({ h, view, table, me, name, leaving }: Picture) {
  const { ruling, cards, title } = view;
  if (!ruling) return <div className="pineapple-place" data-leaving={leaving ? "" : undefined} />;
  const mine = (id: PlayerId) => (id === me.id ? "you" : name(id));
  const tales = storyLines({ ...ruling, cards }, mine);
  const [first, second] = tales.length ? tales : [rulingLine(title, cards[ruling.winner])];
  const all = table.seats.map((s) => s.name);
  const rows = ranked(table, view.scores).filter((s) => !s.gone);
  const n = rows.length;

  // The points come first. Eight people on a short phone leave room for one story.
  const tight = h < 480;
  const aside = second && (n < 6 || !tight) ? second : null;
  const top = { x: 18, y: tight ? 11 : 16, w: WIDE - 36, h: tight ? 48 : 66 };
  const more = { x: 18, y: top.y + top.h + 1, w: WIDE - 36, h: aside ? (tight ? 34 : 40) : 0 };
  const head = tight ? 22 : 25;
  const least = more.y + more.h + 8;
  const row = Math.min(n < 4 ? 92 : 66, (h - EDGE - least - 18 - head) / n);
  const page = { x: 9, w: WIDE - 18, h: head + row * n + 6, y: 0 };
  // Where the words end, or lower if there is room.
  page.y = least + Math.max(0, (h - EDGE - 18 - page.h - least) * 0.4);
  /** From the middle of a face to its edge. The hat is over that. */
  const face = Math.min(29, (row - 4) / 2.75);
  /** The column of the faces. */
  const left = Math.max(49, 2 * face + 7);
  /** The type of what is written, of what was paid and of all their points, and the column of those. */
  const [text, paid, sum, last] = row > 72 ? [20, 23, 31, 57] : row > 46 ? [17, 20, 26, 49] : [15.5, 17, 21, 42];
  const called = new Map(rows.map((s) => [s.id, s.id === me.id ? "You" : shortName(s.name, all)]));
  const names = Math.max(60, Math.min(96, 17 + text * 0.88 * Math.max(...[...called.values()].map(ems))));
  // What is left between a name and the points.
  const way = page.w - left - names - PAID - last;
  // What fits on one line is of one size on the whole page.
  const even = Math.min(text, ...rows.map((s) => lineSize(ruling.paths[s.id] ?? [], cards, way)).filter((size) => size >= LINE_LEAST));

  return (
    <div className="pineapple-place" data-leaving={leaving ? "" : undefined}>
      <Wall h={h} wood={h - EDGE - 34} />
      <Spot y={h - EDGE}>
        <Prop>
          <path d={`M-6 0H396V${EDGE + 40}H-6z`} fill={WOOD.deep} {...ink} strokeWidth="3.600" />
          <path d="M-6 4H396" stroke={WOOD.dark} strokeWidth="4" />
        </Prop>
      </Spot>
      <div className="pineapple-words" data-tone="lamp" role="status" style={{ ...boxed(top), fontSize: u(fitIn(first, top, 31, 18)) }}>
        <p>
          <Kept text={first} />
        </p>
      </div>
      {aside && (
        <div className="pineapple-words" style={{ ...boxed(more), fontSize: u(fitIn(said(aside), more, 20, 14)) }}>
          <p>
            <Said text={aside} />
          </p>
        </div>
      )}
      <Spot x={page.x} y={page.y}>
        <Prop>
          {/* The pages under it, and the one we read */}
          <path d={`M4 5L${page.w + 3} 3L${page.w + 5} ${page.h + 4}L-1 ${page.h + 6}z`} fill={CREAM_DARK} {...ink} />
          <path d={`M0 1L${page.w - 1} -1L${page.w + 1} ${page.h}L-2 ${page.h + 1}z`} fill={CREAM} {...ink} strokeWidth="3.600" />
          <path d={rows.map((_, i) => `M3 ${head + i * row}H${page.w - 3}`).join("")} stroke={CREAM_DARK} strokeWidth="2" />
          <path d={`M${left} 2V${page.h - 2}M${left + 4} 2V${page.h - 2}`} stroke={OXBLOOD.bright} strokeWidth="1.600" opacity="0.6" />
        </Prop>
      </Spot>
      <p className="pineapple-page-head" style={{ left: u(page.x + left + 11), top: u(page.y + (tight ? 2 : 4)) }}>
        Who was under what
      </p>
      <ol className="pineapple-page" style={{ left: u(page.x), top: u(page.y + head), width: u(page.w) }}>
        {rows.map((s) => {
          const path = ruling.paths[s.id] ?? [];
          const won = ruling.gained[s.id] ?? 0;
          const short = called.get(s.id) ?? s.name;
          return (
            <li key={s.id} style={{ height: u(row) }} data-me={s.id === me.id ? "" : undefined}>
              <span className="pineapple-row-face" style={{ width: u(left) }}>
                <span style={{ transform: `translateY(${u(face * 0.4)})` }}>
                  <CoasterFace index={s.avatar} hat={s.index} mood={ruling.walked.includes(s.id) ? "shock" : won ? "happy" : "deadpan"} r={face} />
                </span>
              </span>
              <b style={{ width: u(names), fontSize: u(Math.min(text, (names - 17) / (ems(short) * 1.05))) }}>{short}</b>
              <Way path={path} cards={cards} winner={ruling.winner} w={way} h={row - 3} most={even} />
              <span className="pineapple-row-won" style={{ width: u(PAID), fontSize: u(paid) }}>{won > 0 ? `+${won}` : ""}</span>
              <strong style={{ fontSize: u(sum) }}>
                <CountUp from={s.points - won} to={s.points} after={0.4} calm={table.calm} />
              </strong>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const LEAST = 12;
/** Smaller than this and it takes two lines. */
const LINE_LEAST = 14;
/** The arrow before the second card, with its gap. */
const ARROW = 32;

/** The largest type at which a way fits on one line. */
function lineSize(path: readonly Coaster[], cards: readonly string[], w: number): number {
  if (!path.length) return Infinity;
  const [from, to] = [cards[path[0].card], cards[path[path.length - 1].card]];
  return path.length > 1 ? (w - ARROW - 8) / ((ems(from) + ems(to)) * 1.05) : w / (ems(path[0].since ? from : `${from}, all the way`) * 1.05);
}

/** The largest type at which all of it fits below each other, or null. A card stays on one line if that can be read. */
function sizeOf(parts: readonly { text: string; w: number }[], h: number, most: number): number | null {
  for (const [least, wraps] of [[13, false], [LEAST, true]] as const) {
    for (let size = most; size >= least; size -= 0.5) {
      const lines = parts.reduce((sum, { text, w }) => sum + linesOf(text, w, size), 0);
      if (lines * size * 1.13 <= h && (wraps || lines === parts.length)) return size;
    }
  }
  return null;
}

/** Everybody has looked at the card for two minutes: the first words of it will do. */
function brief(card: string, w: number): string {
  const fits = (text: string) => ems(text) * 1.04 * LEAST <= w;
  if (fits(card)) return card;
  const words = card.replace(/^(The|A|An) /, "").split(" ");
  if (fits(words.join(" "))) return words.join(" ");
  do words.pop();
  while (words.length > 1 && (!fits(`${words.join(" ")}\u2026`) || /^(the|a|an|of|to|in|on|with|and|but|at|for|I)$/i.test(words[words.length - 1])));
  return `${words.join(" ").replace(/,$/, "")}\u2026`;
}

/** From where to where a coaster went. */
function Way({ path, cards, winner, w, h, most }: { path: readonly Coaster[]; cards: readonly string[]; winner: number; w: number; h: number; most: number }) {
  const [a, b] = [path[0], path[path.length - 1]];
  const box = (size: number, two: boolean) => ({ className: "pineapple-way", "data-two": two ? "" : undefined, style: { width: u(w), fontSize: u(size) } });
  if (!a) return <span {...box(most, false)}>No coaster</span>;
  const card = (c: Coaster, text = cards[c.card]) => <i data-won={c.card === winner ? "" : undefined}>{text}</i>;

  if (path.length === 1) {
    const name = cards[a.card];
    if (a.since > 0) {
      const size = sizeOf([{ text: name, w }], h, most);
      return <span {...box(size ?? LEAST, true)}>{card(a, size ? name : brief(name, w))}</span>;
    }
    if (lineSize(path, cards, w) >= LINE_LEAST) {
      return (
        <span {...box(most, true)}>
          <span>{card(a)}, all the way</span>
        </span>
      );
    }
    const size = sizeOf([{ text: `${name},`, w }, { text: "all the way", w }], h, most);
    return (
      <span {...box(size ?? LEAST, true)}>
        <span>
          {card(a, size ? name : brief(name, w))}
          {size && ","}
        </span>
        <span>all the way</span>
      </span>
    );
  }

  const [from, to] = [cards[a.card], cards[b.card]];
  const mark = <Mark skid={b.since !== cards.length} />;
  if (lineSize(path, cards, w) >= LINE_LEAST) {
    return (
      <span {...box(most, false)}>
        {card(a)} {mark} {card(b)}
      </span>
    );
  }
  const size = sizeOf([{ text: from, w }, { text: to, w: w - ARROW }], h, most);
  return (
    <span {...box(size ?? LEAST, true)}>
      <span>{card(a, size ? from : brief(from, w))}</span>
      <span>
        {mark}
        <span>{card(b, size ? to : brief(to, w - ARROW))}</span>
      </span>
    </span>
  );
}

function Mark({ skid }: { skid: boolean }) {
  return (
    <svg className="pineapple-mark" viewBox="0 0 30 16" aria-label={skid ? "slid to" : "went over to"}>
      {skid ? (
        <g fill="none" stroke={OXBLOOD.light} strokeLinecap="round">
          <path d="M2 5q5 -4 9 0t9 0" strokeWidth="2.600" />
          <path d="M4 11q5 -4 9 0t9 0" strokeWidth="2.600" />
          <circle cx="25.500" cy="8" r="3.400" fill={BRASS} stroke={ink.stroke} strokeWidth="1.800" />
        </g>
      ) : (
        <path d="M2 8H24M18 2.500L25.500 8L18 13.500" fill="none" {...ink} strokeWidth="2.800" />
      )}
    </svg>
  );
}
