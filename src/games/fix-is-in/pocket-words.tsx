"use client";

/** What is written on the phone when it is the whole show: on the sky, on wood, and on signs that point at people. */

import type { ReactNode } from "react";
import type { PlayerId, TableView } from "@/hub/contract";
import { ems } from "@/hub/kit";
import { shortName } from "@/party/rules";
import { wayTo, type Way } from "./pocket-stage";

/** How wide the widest row gets when these words are put on so many rows as well as possible, in ems. */
function widest(words: readonly number[], rows: number): number {
  const all = words.reduce((sum, w) => sum + w, 0) + SPACE * (words.length - 1);
  if (rows <= 1 || words.length <= 1) return all;
  let best = all;
  let first = -SPACE;
  for (let i = 1; i < words.length; i++) {
    first += SPACE + words[i - 1];
    best = Math.min(best, Math.max(first, widest(words.slice(i), rows - 1)));
  }
  return best;
}
const SPACE = 0.26;

/** The largest size, in rem, at which the text needs no more than so many rows of this many units. */
export function sizeFor(text: string, width: number, rows: number, least: number, most: number): number {
  return Math.max(least, Math.min(most, width / 16 / (widest(text.split(" ").map(ems), rows) * 1.04)));
}

/** The question, or what is going on: one thing at a time, straight on the sky. Always as high, so that nothing below it moves. */
export function Heading({ children, note, size }: { children: string; note?: ReactNode; size?: number }) {
  return (
    <header className="fix-p-head">
      <h1 key={children} style={{ fontSize: `${(size ?? sizeFor(children, 366, 2, 1.35, 1.85)).toFixed(2)}rem` }}>
        {children}
      </h1>
      {note !== undefined && <p>{note}</p>}
    </header>
  );
}

/** What the commentator says, over the tape and over the race. */
export function Speech({ text, tail }: { text: string | null | undefined; /** From his window, on the left. */ tail?: boolean }) {
  if (!text) return null;
  const width = 336;
  return (
    <div className="fix-p-speech" data-tail={tail ? "" : undefined}>
      <p key={text} data-testid="line" style={{ fontSize: `${sizeFor(text, width, tail ? 2 : ems(text) > 40 ? 3 : 2, 0.98, tail ? 1.22 : 1.3).toFixed(2)}rem` }}>
        {text}
      </p>
    </div>
  );
}

/** A piece of wood with a name on it, and perhaps another row above. */
export function Wood({ over, name, width, size = 1.15, gold, children }: { over?: string; name: string; width: number; size?: number; gold?: boolean; children?: ReactNode }) {
  const room = width - 18;
  // Two words may go below each other, but none of them breaks. Below an owner they rather stay next to each other.
  const fit = (text: string, most: number, wrapped = 1, together = most): { fontSize: string; whiteSpace?: "nowrap" } => {
    const row = room / 16 / (ems(text) * (over ? 1.08 : 1.03));
    const one = row >= Math.min(most, together);
    const size = one ? Math.min(most, row) : Math.max(0.82, Math.min(most, Math.max(row, Math.min(room / 16 / (Math.max(...text.split(" ").map(ems)) * 1.06), wrapped))));
    return { fontSize: `${size.toFixed(2)}rem`, whiteSpace: one ? "nowrap" : undefined };
  };
  return (
    <div className="fix-p-wood" data-gold={gold ? "" : undefined} style={{ maxWidth: `${width / 16}rem` }}>
      {over && <span style={fit(over, size * 0.9, over.includes(" and ") ? 0.84 : 1)}>{over}</span>}
      <b style={fit(name, size, 1, over ? 0.86 : size)}>{name}</b>
      {children}
    </div>
  );
}

/**
 * A name on a sign like the ones that go round at this fair, except that this
 * one points the right way: to the stool where that person really sits. Mine
 * says YOU. Computers sit nowhere, so theirs is a plain board.
 */
export function Pointer({ way, children, size, testid }: { way: Way | null; children: ReactNode; /** Of the type, in rem. */ size: number; testid?: string }) {
  return (
    <div className="fix-p-pointer" data-way={way ?? undefined} data-testid={testid} style={{ fontSize: `${size.toFixed(2)}rem` }}>
      <span>{children}</span>
    </div>
  );
}

/** The same as part of a sentence. What I share with somebody is simply mine. */
export function spoken(table: TableView, me: PlayerId, racer: string, ids: readonly PlayerId[], start = true): string {
  const { over, name } = ownedBy(table, me, racer, ids.includes(me) ? [me] : ids, ids.length > 1);
  return over === "Your" ? `${start ? "Your" : "your"} ${name}` : over ? `${over} ${name}` : name;
}

/** Which way somebody sits, and what to call them on this phone. */
export function called(table: TableView, me: PlayerId, id: PlayerId, short?: boolean): { name: string; way: Way | null } {
  return { name: id === me ? "You" : nameOf(table, id, short), way: wayTo(table.seats, me, id) };
}

/** Where there is little room, Aunt Theresa is Theresa, unless there are two of them. */
const nameOf = (table: TableView, id: PlayerId, short?: boolean): string => {
  const { name } = table.who(id);
  return short ? shortName(name, table.seats.map((s) => s.name)) : name;
};

/** "Maya", "Maya and Jo", "Maya and 3 others", with "You" for me. */
export function people(table: TableView, me: PlayerId, ids: readonly PlayerId[], short?: boolean): string {
  const all = [...ids].sort((a, b) => Number(b === me) - Number(a === me)).map((id) => (id === me ? "You" : nameOf(table, id, short)));
  return all.length <= 1 ? (all[0] ?? "Nobody") : all.length === 2 ? `${all[0]} and ${all[1]}` : `${all[0]} and ${all.length - 1} others`;
}

/** "Your Lefty", "Maya's Lefty". Just the racer if nobody picked it, or a crowd did. */
export function ownedBy(table: TableView, me: PlayerId, racer: string, ids: readonly PlayerId[], short?: boolean): { over?: string; name: string } {
  const name = racer.replace(/^The /, "");
  // Two names on one sign are short ones.
  const who = (id: PlayerId) => nameOf(table, id, short || ids.length > 1);
  if (!ids.length) return { name: racer };
  if (ids.length === 1) return { over: ids[0] === me ? "Your" : `${who(ids[0])}'s`, name };
  const others = ids.filter((id) => id !== me);
  if (others.length < ids.length) return { over: others.length === 1 ? `Yours and ${who(others[0])}'s` : `Yours and ${others.length} others'`, name };
  return ids.length === 2 ? { over: `${who(ids[0])} and ${who(ids[1])}'s`, name } : { name: racer };
}
