"use client";

/** What the phones say, on the dark part at the top. The only text there is. Night.tsx has the box. */

import { Words } from "@/party";
import { Cell, useNow } from "./scene";
import type { Top } from "./stage";

/** Boxes are measured in points, and type in rem: `rem` is how many points one has, over 16. */
interface Room {
  w: number;
  words: Top["words"];
  rem: number;
}
const MARGIN = 13;

/** While he walks: one line, or none. */
export function WalkLine({ line, room }: { line: Cell<string | null>; room: Room }) {
  const text = useNow(line);
  if (!text) return null;
  return (
    <Words key={text} className="long-dog-line" w={(room.w - 2 * MARGIN) / room.rem} h={room.words.h / room.rem} most={27} least={16}>
      {text}
    </Words>
  );
}

/** While he lies there: what is new, and below it what to do or whom we wait for. */
export function AskLines({ title, main, sub, calls, room }: { title?: string; main: string; sub: string | null; calls: boolean; room: Room }) {
  const h = room.words.h / room.rem;
  const w = (room.w - 2 * MARGIN) / room.rem;
  // On a small phone the rule is worth more than the name of the street, once somebody has read that.
  const named = title && (calls || h > 100);
  const small = sub ? (title ? Math.min(34, h * 0.21) : Math.min(48, h * 0.29)) : 0;
  const head = named ? Math.min(38, h * 0.26) : 0;
  return (
    <>
      {named && (
        <Words key={title} as="h2" className="long-dog-title" w={w} h={head} most={30} least={18}>
          {title}
        </Words>
      )}
      <Words key={main} className="long-dog-line" w={w} h={h - small - head - 8} most={title ? 24 : 30} least={16}>
        {main}
      </Words>
      {sub && (
        <Words key={sub} className="long-dog-sub" data-calls={calls ? "" : undefined} w={w} h={small} most={21} least={14}>
          {sub}
        </Words>
      )}
    </>
  );
}

/** What has happened, one line after the other. The last one is large, and the others move up to make room for it. */
export function RestLines({ lines, n, room }: { lines: readonly string[]; n: number; room: Room }) {
  const h = room.words.h / room.rem;
  const w = (room.w - 2 * MARGIN) / room.rem;
  const shown = lines.slice(0, n);
  const from = Math.max(0, shown.length - 3);
  return (
    <>
      {shown.map((line, i) => {
        if (i < from) return null;
        const last = i === shown.length - 1;
        return (
          <Words key={i} className="long-dog-line" data-old={last ? undefined : ""} w={w} h={last ? h * 0.5 : h * 0.24} most={last ? 28 : 17} least={last ? 17 : 14}>
            {line}
          </Words>
        );
      })}
    </>
  );
}

export function EndLines({ main, sub, room }: { main: string; sub: string | null; room: Room }) {
  const h = room.words.h / room.rem;
  const w = (room.w - 2 * MARGIN) / room.rem;
  return (
    <>
      <Words as="h2" className="long-dog-title" w={w} h={h * (sub ? 0.55 : 0.9)} most={sub ? 40 : 31} least={18}>
        {main}
      </Words>
      {sub && (
        <Words w={w} h={h * 0.4} most={24} least={15}>
          {sub}
        </Words>
      )}
    </>
  );
}
