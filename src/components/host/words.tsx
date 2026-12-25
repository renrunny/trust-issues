"use client";

/**
 * What the four writing games share on the TV: paper for whatever a player
 * wrote, people who stand on the floor with their name at their feet, desks to
 * write at, and somebody with a bag over their head.
 */

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { PlayerId } from "@/game/types";
import { Character, Glove, Leg, memberOf, type Mood } from "@/components/cast/Character";
import { INK } from "@/components/cast/members";
import { cx } from "@/components/ui";
import { FitName, LETTERS, Mini, useTv, vars } from "./bits";
import "./words.css";

const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/* ------------------------------------------------------------------ */
/* Type                                                                */
/* ------------------------------------------------------------------ */

// How wide each letter is, in hundredths of an em. Both faces of the show are near enough the same.
const WIDTHS: Record<string, number> = { " ": 23, "?": 48, "-": 50, "&": 75, "1": 36, "7": 53, "…": 80, "–": 56 };
const put = (letters: string, width: number) => [...letters].forEach((c) => (WIDTHS[c] = width));
put("iljI'’", 28);
put(".,!:;|", 28);
put("frt", 41);
put("sz", 53);
put("abcdeghknopquvxy", 60);
put("mW", 98);
put("wM", 90);
put("EFLPSTZJ", 60);
put("ABDHKNRUVXY", 70);
put("CGOQ", 75);

const width = (text: string) => [...text].reduce((sum, c) => sum + (WIDTHS[c] ?? 63), 0) / 100;

/** How `text` breaks into lines that are `room` em wide: how many there are, and the longest of them. */
function wrap(text: string, room: number): { lines: number; widest: number; broken: boolean } {
  let lines = 1;
  let at = 0;
  let widest = 0;
  let broken = false;
  for (const word of text.trim().split(/\s+/)) {
    let w = word.includes("____") ? 3.7 : width(word);
    if (at > 0 && at + 0.23 + w > room) {
      lines += 1;
      at = 0;
    }
    // Some people answer with fifty Ws and no spaces.
    while (w > room) {
      lines += 1;
      w -= room;
      widest = room;
      broken = true;
    }
    at += (at > 0 ? 0.23 : 0) + w;
    widest = Math.max(widest, at);
  }
  return { lines, widest, broken };
}

function largest(texts: readonly string[], w: number, h: number, max: number, min: number, leading: number, pad = 0): number {
  for (let size = max; size > min; size -= 0.05) {
    // A little slack: this is a sum, not a measurement.
    const fits = texts.every((t) => {
      const { lines, broken } = wrap(t, (w / size) * 0.96);
      // Smaller type before a word in two pieces, up to a point.
      return lines * size * leading + pad * size <= h && !(broken && size > 1.5);
    });
    if (fits) return size;
  }
  return min;
}

/** The biggest type, in rem, at which every one of these texts fits a box of `w` by `h` rem. */
export function fill(text: string | readonly string[], w: number, h: number, max: number, min: number, leading = 1.12): string {
  return `${largest(typeof text === "string" ? [text] : text, w, h, max, min, leading).toFixed(2)}rem`;
}

/**
 * One size for a set of answers, except that somebody who fills theirs with
 * capital Ws only makes their own small. `pad` is padding in em.
 */
export function fillEach(texts: readonly string[], w: number, h: number, max: number, min: number, pad = 0): string[] {
  const together = largest(texts, w, h, max, min, 1.12, pad);
  return texts.map((t) => `${Math.min(together, largest([t], w, h, max, 0.8, 1.12, pad)).toFixed(2)}rem`);
}

/** The same for one text on a sheet of its own, and how wide the sheet should be so that it hugs the words. */
export function snug(text: string, w: number, h: number, max: number, min: number, leading = 1.12): CSSProperties {
  const size = largest([text], w, h, max, min, leading);
  const { lines, widest } = wrap(text, (w / size) * 0.96);
  // Balanced lines are about as long as each other.
  const line = lines === 1 ? widest * 1.06 : Math.min(widest * 1.04, (width(text) / lines) * 1.22);
  return { fontSize: `${size.toFixed(2)}rem`, width: `calc(${line.toFixed(2)}em + 1.3em)`, maxWidth: "100%" };
}

/**
 * Everybody's answers, each on a sheet of its own. The letters match the
 * phones. An odd one out in the last row stands in the middle.
 */
export function Papers({ options, cols, height, max, step = 110 }: { options: readonly { id: string; text: string }[]; cols: number; height: number; max: number; step?: number }) {
  const n = options.length;
  const rows = Math.ceil(n / cols);
  const rest = n % cols;
  const sizes = fillEach(
    options.map((o) => o.text),
    73 / cols - max * 2.2 - 2,
    (height + 0.7) / rows - 1.25,
    max,
    1.4,
    0.4,
  );
  return (
    <ol className="mx-2 grid flex-1 auto-rows-fr gap-x-4 gap-y-[0.7rem]" style={{ gridTemplateColumns: `repeat(${cols * 2}, minmax(0, 1fr))`, fontSize: `${max * 0.8}rem` }}>
      {options.map((o, i) => (
        <li
          key={o.id}
          className="w-paper animate-pop stagger flex items-center"
          style={{ gridColumn: `${rest && i === n - rest ? `${cols - rest + 1} / ` : ""}span 2`, ...vars({ "--i": i, "--step": `${step}ms` }) }}
        >
          <span className="w-key" aria-hidden>
            {LETTERS[i]}
          </span>
          <span className="min-w-0 flex-1 px-[0.55em] py-[0.2em] text-balance" style={{ fontSize: sizes[i] }}>
            {o.text}
          </span>
        </li>
      ))}
    </ol>
  );
}

/* ------------------------------------------------------------------ */
/* People                                                              */
/* ------------------------------------------------------------------ */

/** Room for one person when `n` of them share the whole stage, in rem. */
export function cellFor(n: number, widest = 17): number {
  return Math.min(widest, 74 / Math.max(1, n));
}

/** Biggest type for a name when its owner has `width` rem of the floor. */
const plateSize = (width: number) => Math.max(1.25, Math.min(2, width * 0.15));

/** Below this, two short lines read better than one. */
const SMALL = 1.25;

/** How big the longest of these lines can be on a plate with `room` rem. */
const plateFit = (rows: readonly string[], room: number) => (room - 0.4) / (Math.max(...rows.map(width)) * 1.04 + 0.76);

/** "Grandma Jo", or "Grandma" and "Jo" where one line would get too small for the couch. */
function plateRows(name: string, room: number): string[] {
  const gaps = [...name].flatMap((c, i) => (c === " " ? [i] : []));
  if (!gaps.length || plateFit([name], room) >= SMALL) return [name];
  const cut = gaps.reduce((best, i) => (Math.abs(i - name.length / 2) < Math.abs(best - name.length / 2) ? i : best));
  return [name.slice(0, cut), name.slice(cut + 1)];
}

/**
 * The name at somebody's feet, all of it: it gets smaller, or takes a second
 * line that goes up over their shoes, before it gets cut. Who is doomed is on
 * the strip below, all night long.
 */
export function Plate({ id, room, most, tone, className, style }: { id: PlayerId; /** Rem. */ room: number; most?: number; tone?: string; className?: string; style?: CSSProperties }) {
  const { who } = useTv();
  const { name } = who(id);
  const rows = plateRows(name, room);
  const two = rows.length > 1;
  const size = Math.max(1.05, Math.min(two ? SMALL : (most ?? plateSize(room)), plateFit(rows, room)));
  return (
    <span
      className={cx("w-plate", className)}
      data-tone={tone}
      style={{ fontSize: `${size.toFixed(2)}rem`, maxWidth: `${room}rem`, ...style, ...(two ? { lineHeight: 1, marginTop: `calc(${style?.marginTop ?? "0rem"} - 0.85em)` } : {}) }}
    >
      {rows.map((row, i) => (
        <span key={i} className="-mb-[0.12em] block truncate pb-[0.12em]">
          {row}
          {i < rows.length - 1 && " "}
        </span>
      ))}
    </span>
  );
}

/** Somebody on the floor, name plate and all. `width` is their share of it. */
export function Person({
  id,
  mood = "idle",
  size,
  width,
  flip,
  tone,
  shade,
  over,
  bare,
  className,
  style,
}: {
  id: PlayerId;
  mood?: Mood;
  /** Width of the figure in rem. */
  size: number;
  /** Room for the plate in rem. Follows the figure if left out. */
  width?: number;
  flip?: boolean;
  /** Colour of the plate. */
  tone?: "gold" | "mint" | "coral";
  /** Out of the light. */
  shade?: boolean;
  /** Above their head. */
  over?: ReactNode;
  /** No plate. */
  bare?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const { who } = useTv();
  const p = who(id);
  const room = width ?? size * 1.15;
  return (
    <span className={cx("w-cast", className)} style={{ width: `${room}rem`, ...style }}>
      {over}
      <Character index={p.avatar} mood={mood} flip={flip} className={shade ? "w-shade" : undefined} style={{ fontSize: `${size}rem`, flex: "none" }} />
      {bare ? (
        <span className="sr-only">{p.name}</span>
      ) : (
        <Plate id={id} room={room} tone={tone} className={shade ? "w-shade" : undefined} style={{ marginTop: `${-0.24 * size}rem` }} />
      )}
    </span>
  );
}

/** A handful of people side by side, or a crowd in two rows once there are too many for one. */
export function Crowd({
  ids,
  width,
  max,
  mood,
  enter,
  plates: named = true,
  className,
}: {
  ids: readonly PlayerId[];
  /** Room they have between them, in rem. */
  width: number;
  /** Biggest figure in rem. */
  max: number;
  mood: (id: PlayerId, i: number) => Mood;
  /** How each of them arrives. */
  enter?: (i: number) => { className: string; style?: CSSProperties };
  /** Names at their feet, if there are few enough. */
  plates?: boolean;
  className?: string;
}) {
  const n = ids.length;
  const plates = named && n <= 4;
  const rows = n <= 4 ? [ids] : [ids.slice(Math.ceil(n / 2)), ids.slice(0, Math.ceil(n / 2))];
  // Two rows of the same length stand half a step apart, or the back row would be all ears.
  const level = rows.length > 1 && rows[0].length === rows[1].length;
  const across = Math.max(...rows.map((r) => r.length)) + (level ? 0.5 : 0);
  // They stand closer together than they are wide, and the ones at the ends still have to fit.
  const step = plates ? 0.95 : 0.84;
  const size = Math.min(max, width / ((across - 1) * step + 1.24), n <= 4 ? Infinity : max * 0.8);
  const aside = level ? size * 0.21 : 0;
  const cell = plates ? Math.min(size * 1.3, across > 1 ? (width - 1.24 * size) / (across - 1) : width) : size * 0.84;
  return (
    <ul className={cx("flex flex-col items-center", className)}>
      {rows.map((row, k) => (
        <li key={k} className="relative" style={rows.length > 1 ? { marginBottom: k === 0 ? `${-0.72 * size}rem` : undefined, left: `${k === 0 ? -aside : aside}rem` } : undefined}>
          <ul className="flex items-end justify-center">
            {row.map((id) => {
              const i = ids.indexOf(id);
              const how = enter?.(i);
              return (
                <li key={id} className={how?.className} style={how?.style}>
                  <Person id={id} mood={mood(id, i)} size={size} width={cell} bare={!plates} flip={i % 2 === 1} />
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ul>
  );
}

/** Who pointed at whom, for the ones who got it wrong. */
export function Blame({ votes, ids, size = 1.55, className }: { votes: Readonly<Record<PlayerId, PlayerId>>; ids: readonly PlayerId[]; size?: number; className?: string }) {
  return (
    <ul className={cx("flex flex-wrap gap-x-6 gap-y-2", className)}>
      {ids.map((id) => (
        <li key={id} className="flex items-center gap-2 text-[1.7rem] font-bold">
          <Mini id={id} size={size} mood="sad" />
          <span className="sr-only">blamed</span>
          <svg viewBox="0 0 40 24" aria-hidden style={{ width: `${size * 1.1}rem`, overflow: "visible" }}>
            <path d="M2 12h32M24 3l11 9-11 9" fill="none" stroke="currentColor" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <Mini id={votes[id]} size={size} mood="shock" />
        </li>
      ))}
    </ul>
  );
}

/** A flat cone of light from above, behind whoever it is for. */
export function Spot({ width, className, style }: { width: number; className?: string; style?: CSSProperties }) {
  return <span aria-hidden className={cx("w-spot", className)} style={{ width: `${width}rem`, ...style }} />;
}

/**
 * Takes turns. One of the people who are still busy gets on with it for a bit,
 * then pulls a face: an idea, a better one, a terrible one. Then it is
 * somebody else's go. Never two of them at once.
 */
export function useTurns(ids: readonly PlayerId[], moods: readonly Mood[]): { busy: PlayerId | null; face: (id: PlayerId) => Mood | undefined } {
  const { calm } = useTv();
  const [turn, setTurn] = useState({ beat: 0, who: 1 });
  const n = ids.length;
  useEffect(() => {
    if (calm) return;
    const thinking = turn.beat % 2 === 0;
    const timer = setTimeout(() => setTurn((t) => ({ beat: t.beat + 1, who: thinking ? t.who : another(t.who, n) })), thinking ? 2300 : 1300);
    return () => clearTimeout(timer);
  }, [calm, turn, n]);
  if (calm || n === 0) return { busy: null, face: () => undefined };
  const chosen = ids[turn.who % n];
  if (turn.beat % 2 === 0) return { busy: chosen, face: () => undefined };
  return { busy: null, face: (id) => (id === chosen ? moods[Math.floor(turn.beat / 2) % moods.length] : undefined) };
}

/** Any of `n`, as long as it isn't the same one again. */
export function another(last: number, n: number): number {
  return n < 2 ? 0 : (last + 1 + Math.floor(Math.random() * (n - 1))) % n;
}

/* ------------------------------------------------------------------ */
/* Writing                                                             */
/* ------------------------------------------------------------------ */

/** A sheet that is being written on, or the envelope it went into. */
export function NoteArt({ done, busy, style }: { done: boolean; busy?: boolean; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 120 80" aria-hidden style={{ width: "1em", height: "0.667em", overflow: "visible", flex: "none", ...style }}>
      {done ? (
        <g key="done" className="animate-pop" style={{ transformOrigin: "60px 40px" }}>
          <path d="M6 8h108v64H6z" fill="#fff8ec" {...line} strokeWidth={4.5} />
          <path d="M6 72l42-34M114 72L72 38" fill="none" {...line} strokeWidth={3.5} />
          <path d="M6 8l54 40 54-40z" fill="#fff" {...line} strokeWidth={4.5} />
          <circle cx="60" cy="44" r="17" fill="#34e8ad" {...line} strokeWidth={4.5} />
          <path d="M52 44l6 6 11-12" fill="none" {...line} strokeWidth={5} />
        </g>
      ) : (
        <g key={busy ? "busy" : "stuck"} data-busy={busy || undefined}>
          <path d="M6 6h108v68H6z" fill="#fff8ec" {...line} strokeWidth={4.5} />
          {[22, 40, 58].map((y, row) => (
            <path key={y} className="w-ink" d={`M14 ${y}q6-7 12 0t12 0 12 0 12 0 12 0${row < 2 ? " 12 0 12 0" : ""}`} fill="none" stroke="#6a5a92" strokeWidth={4} strokeLinecap="round" style={vars({ "--row": row })} />
          ))}
          <g className="w-pencil" style={{ transform: "translate(80px, 58px)" }}>
            <path d="M0 0l4-14 24-30 11 9-24 30z" fill="#ffcc3d" {...line} strokeWidth={4} />
            <path d="M0 0l4-14 11 9z" fill="#fff8ec" {...line} strokeWidth={4} />
          </g>
        </g>
      )}
    </svg>
  );
}

/** A memo, face down. The wrong one is another colour. */
export function MemoArt({ wrong, done, style }: { wrong?: boolean; done?: boolean; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 120 80" aria-hidden style={{ width: "1em", height: "0.667em", overflow: "visible", flex: "none", ...style }}>
      <g key={wrong ? "wrong" : "right"} className={wrong ? "animate-pop" : undefined} style={{ transformOrigin: "60px 40px" }}>
        <path d="M6 6h84l24 22v46H6z" fill={wrong ? "#ff5d73" : "#fff8ec"} {...line} strokeWidth={4.5} />
        <path d="M90 6l24 22H90z" fill={wrong ? "#c93a50" : "#d9cfe8"} {...line} strokeWidth={4.5} />
        {done && !wrong ? (
          <path d="M42 42l13 13 25-28" fill="none" stroke="#12a578" strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <path d="M45 30c1-19 31-17 29 2-1 12-14 11-14 22M60 65v.5" fill="none" stroke={wrong ? INK : "#6a5a92"} strokeWidth={10} strokeLinecap="round" />
        )}
      </g>
    </svg>
  );
}

/** How tall the question may be above the desks: more people means smaller desks, and more room for the question. */
export function askHeight(n: number): number {
  return 8.6 + Math.max(0, 10.8 - cellFor(n, 17.5)) * 0.95;
}

/** Everybody at a desk of their own, chewing on it. Whoever has finished looks very pleased with themselves. */
export function Desks({
  ids,
  done,
  biggest = 12,
  finished = "sly",
  look,
  card,
}: {
  ids: readonly PlayerId[];
  done: ReadonlySet<PlayerId>;
  /** Biggest figure in rem. */
  biggest?: number;
  /** How the ones who are done look. */
  finished?: Mood;
  /** Overrules the face of whoever it has an opinion about. */
  look?: (id: PlayerId) => Mood | undefined;
  /** What lies on each desk instead of a sheet that is being written on. */
  card?: (id: PlayerId, i: number, size: number) => ReactNode;
}) {
  const { who } = useTv();
  const { busy, face } = useTurns(
    ids.filter((id) => !done.has(id)),
    ["happy", "sad", "sly", "shock", "happy", "deadpan"],
  );
  const n = ids.length;
  const cell = cellFor(n, 17.5);
  const size = Math.min(biggest, cell);
  const sheet = Math.min(6.4, cell * 0.62);
  // The sign may be wider than the front of the desk, as long as it leaves the neighbors alone.
  const sign = Math.max(cell * 0.9 - 1.1, Math.min(8, cell - 0.35));
  const tall = ids.some((id) => plateRows(who(id).name, sign).length > 1);
  return (
    <ul className="w-floor mt-auto flex items-end justify-center" aria-label="Who is done">
      {ids.map((id, i) => {
        const p = who(id);
        const isDone = done.has(id);
        return (
          <li key={id} className="w-desk w-up" style={{ width: `${cell}rem`, animationDelay: `${0.1 + i * 0.07}s`, ...vars({ "--c": memberOf(p.avatar).color }) }}>
            <Character index={p.avatar} mood={!p.connected ? "asleep" : (look?.(id) ?? (isDone ? finished : (face(id) ?? "think")))} style={{ fontSize: `${size}rem`, marginBottom: `${-0.37 * size}rem`, flex: "none" }} />
            <span className="w-desk-top" style={{ width: "94%" }} />
            <span className="w-desk-front gap-[0.45rem]">
              {card ? card(id, i, sheet) : <NoteArt done={isDone} busy={busy === id} style={{ fontSize: `${sheet}rem` }} />}
              <span className="flex items-end justify-center" style={tall ? { height: "3rem" } : undefined}>
                <Plate id={id} room={sign} most={plateSize(cell) * 0.9} />
              </span>
              <span className="sr-only">{isDone ? "done" : "still writing"}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Who said what                                                       */
/* ------------------------------------------------------------------ */

/**
 * Everybody next to what they came up with. Up to five of them stand on the
 * floor with it over their heads, more of them make a list. `height` is the
 * room there is, in rem.
 */
export function Statements({ ids, texts, height, silent, prop, note, mood = "idle" }: { ids: readonly PlayerId[]; texts: Readonly<Record<PlayerId, string>>; height: number; silent: string; prop?: (id: PlayerId, size: number) => ReactNode; note?: (id: PlayerId) => ReactNode; mood?: Mood }) {
  const { who } = useTv();
  const n = ids.length;
  const all = ids.map((id) => texts[id] || silent);
  if (n <= 5) {
    const cell = 74 / n;
    const figure = Math.min(9, cell * 0.62);
    const room = height - figure * 1.03 - 3.4;
    const sizes = fillEach(all, Math.min(cell, 24) - 4.8, room - 1.4, 3.2, 1.45);
    return (
      <ul className="w-floor mt-auto flex items-end justify-center gap-4">
        {ids.map((id, i) => (
          <li key={id} className="flex flex-col items-center gap-[0.9rem]" style={{ width: `${Math.min(cell, 24) - 1}rem` }}>
            <p className={cx("w-say animate-pop stagger px-5 py-3 text-center", !texts[id] && "italic")} data-tail="down" style={{ fontSize: sizes[i], ...vars({ "--i": i, "--step": "160ms" }) }}>
              {all[i]}
            </p>
            <span className="relative">
              <Person id={id} mood={texts[id] ? mood : "deadpan"} size={figure} width={Math.min(cell, 24) - 1} />
              {prop && <span className="absolute inset-x-0 bottom-[2.4rem] z-1 flex justify-center">{prop(id, figure * 0.46)}</span>}
              {note?.(id)}
            </span>
          </li>
        ))}
      </ul>
    );
  }
  const rows = Math.ceil(n / 2);
  const high = Math.min(6, (height + 0.6) / rows - 0.6);
  const sizes = fillEach(all, 21.2, high - 0.9, 2.5, 1.35);
  return (
    <ul className="mx-2 my-auto grid grid-cols-4 gap-x-4 gap-y-[0.6rem]">
      {ids.map((id, i) => (
        <li key={id} className="w-paper animate-pop stagger col-span-2 flex items-center" style={{ height: `${high}rem`, gridColumn: n % 2 && i === n - 1 ? "2 / span 2" : undefined, ...vars({ "--i": i, "--step": "110ms", "--tone": memberOf(who(id).avatar).color }) }}>
          <span className="w-key" style={{ width: "13rem", justifyContent: "flex-start", gap: "0.5rem", padding: "0 0.6rem", fontFamily: "inherit", fontSize: "1.5rem" }}>
            <Mini id={id} size={Math.min(1.75, high * 0.42)} mood={texts[id] ? mood : "deadpan"} />
            <FitName name={who(id).name} width={8.1} most={1.6} least={1.15} split={Math.min(1.35, high * 0.32)} />
          </span>
          <span className={cx("min-w-0 flex-1 px-3 text-balance", !texts[id] && "italic")} style={{ fontSize: sizes[i] }}>
            {all[i]}
          </span>
          {note?.(id)}
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Props                                                               */
/* ------------------------------------------------------------------ */

/** Somebody with a bag over their head. Sizes like a Character. */
export function BagArt({ className, style }: { className?: string; style?: CSSProperties }) {
  const m = { limb: "#8d7fb8", shoes: "#3b2a63" };
  return (
    <svg viewBox="-24 -14 248 254" aria-hidden className={className} style={{ width: "1.24em", height: "1.27em", overflow: "visible", ...style }}>
      <ellipse cx="100" cy="228" rx="58" ry="8" fill="#000" opacity="0.32" />
      <g className="w-shuffle">
        <Leg x={80} y={176} side={-1} m={m} />
        <Leg x={120} y={176} side={1} m={m} />
        <path d="M34 26c22-7 44 5 66 0s46-5 66 0l7 160-14 9-15-10-15 11-15-11-15 10-15-10-15 11-15-10-15 10-14-10z" fill="#d79a5b" {...line} />
        <path d="M140 27l26-1 7 160-14 9-12-8z" fill="#a86b32" opacity=".5" />
        <path d="M35 40c42 6 90 6 131 0" fill="none" {...line} strokeWidth={3.5} opacity=".5" />
        <path d="M58 62h32v28H58zM108 62h32v28h-32z" fill="#150f33" {...line} />
        <g className="w-peer">
          <circle cx="75" cy="77" r="6.5" fill="#fff" />
          <circle cx="125" cy="77" r="6.5" fill="#fff" />
        </g>
        <path d="M84 118c1-24 34-22 32 1-1 13-15 13-15 26M101 162v1" fill="none" {...line} strokeWidth={11} />
      </g>
    </svg>
  );
}

/** An accusation, from above. The sleeve is the accuser's own colour. */
export function FingerArt({ id, size, className, style }: { id: PlayerId; size: number; className?: string; style?: CSSProperties }) {
  const { who } = useTv();
  const p = who(id);
  return (
    <span className={cx("relative inline-flex flex-col items-center", className)} style={style}>
      <Mini id={id} size={size * 0.46} mood="point" style={{ position: "relative", zIndex: 1, marginBottom: `${-0.3 * size}rem` }} />
      <svg viewBox="0 0 60 104" aria-hidden style={{ width: `${size}rem`, height: `${size * 1.733}rem`, overflow: "visible", flex: "none" }}>
        <path d="M13 0h34v40H13z" fill={memberOf(p.avatar).color} {...line} strokeWidth={4.5} />
        <path d="M9 38h42v11H9z" fill="#fff8ec" {...line} strokeWidth={4.5} />
        <g transform="translate(30 63) rotate(90) scale(1.1)">
          <Glove x={0} y={0} finger />
        </g>
      </svg>
    </span>
  );
}
