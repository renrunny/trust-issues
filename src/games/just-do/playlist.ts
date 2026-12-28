/**
 * Which piece of news a phone shows, and what waits for it. Pure, so that the
 * tests can try the order; news.ts turns it by the clock.
 *
 * Payments are played as soon as a phone hears of them, a newspaper spins on
 * all phones at the same second. If two things come together:
 *
 * - A newspaper goes before everything else, and cuts it off.
 * - Then comes "You did it again." on my own phone. It is only funny as long as
 *   I still know what I did, so it cuts off whatever is said about the others.
 * - The rest waits, for as long as anybody would still understand it.
 */

import type { PlayerId } from "@/hub/contract";
import { NEWS, STALE_NEWS } from "./engine";
import type { News, View } from "./rules";

export interface Playing {
  news: News;
  /** The second of the game at which it begins. For a newspaper that is when it starts to spin, a breath after everybody has frozen. */
  start: number;
  /** The second at which this phone began to show it: news has to travel. */
  heard: number;
}

interface Playlist {
  /** The numbers of all news that this phone has heard of. */
  known: Set<number>;
  /** Nothing has been looked at yet: the phone has just been opened. */
  first: boolean;
  queue: News[];
  now: Playing | null;
}

export const emptyList = (): Playlist => ({ known: new Set(), first: true, queue: [], now: null });

export interface Moment {
  /** The second of the game. */
  t: number;
  me: PlayerId;
  /** News is shown at all: people are talking, or the bell has just rung. */
  on: boolean;
  /** This phone is being asked something and shows nothing else. */
  hold: boolean;
  /** It is ringing, and that is louder than a peanut. */
  bell: boolean;
}

/** A habit comes out, and with it a newspaper. */
export type Unfolded = Extract<News, { type: "caught" | "swapped" }>;
export const isPaper = (x: News): x is Unfolded => x.type === "caught" || x.type === "swapped";
/** The yellow picture. */
const isMine = (x: News, me: PlayerId): boolean => x.type === "paid" && x.by === me;
/** Something between two others. */
const isTheirs = (x: News, me: PlayerId): boolean => (x.type === "paid" && x.by !== me) || (x.type === "wrong" && x.by !== me && x.who !== me);

/** How long it is on the screen, counted from its start. */
const lengthOf = (x: News, me: PlayerId): number => (isMine(x, me) ? NEWS.yellow : x.type === "caught" ? NEWS.paper : NEWS[x.type]);

/** When its peanuts have arrived, counted from its start. Until then every pile is shown as it was before. */
const ARRIVE = { paid: 1.15, wrong: 1.6, caught: NEWS.nuts + 0.75, swapped: 0, last: 0 } as const;

/** An interrupted yellow picture is played again if nobody can have got the joke yet. */
const NOT_YET = 1.6;

/** Takes in the latest news and decides what is on the screen now. Changes the list, and returns the second at which to look again. */
export function turnTo(it: Playlist, latest: readonly News[], { t, me, on, hold, bell }: Moment): number | null {
  const startOf = (x: News) => (isPaper(x) ? x.at + NEWS.spinAfter : it.first ? x.at : t);
  const over = (x: News, start: number) => t >= start + lengthOf(x, me);
  const resumed = it.first;
  for (const x of latest) {
    if (it.known.has(x.n)) continue;
    it.known.add(x.n);
    // A phone that has just been opened joins in where the others are, and doesn't tell old stories.
    if (!(resumed && over(x, startOf(x)))) it.queue.push(x);
  }
  if (it.now && over(it.now.news, it.now.start)) it.now = null;
  it.queue = on ? it.queue.filter((x) => (isPaper(x) ? !over(x, startOf(x)) : !bell && t - x.at < STALE_NEWS)) : [];
  const paper = it.queue.find(isPaper);
  const mine = it.queue.find((x) => isMine(x, me));
  if (it.now) {
    const { news, start } = it.now;
    if (hold || (!isPaper(news) && (paper || bell)) || (mine && isTheirs(news, me))) {
      it.now = null;
      if (!bell && isMine(news, me) && t - start < NOT_YET) it.queue.unshift(news);
    }
  }
  const next = paper ?? mine ?? it.queue[0];
  if (!it.now && next && !hold) {
    it.queue = it.queue.filter((x) => x !== next);
    it.now = { news: next, start: resumed || isPaper(next) ? startOf(next) : t, heard: t };
  }
  it.first = false;
  const { now } = it;
  const wakes = [...(now ? [now.start, now.start + ARRIVE[now.news.type], now.start + lengthOf(now.news, me)] : []), ...it.queue.map((x) => x.at + STALE_NEWS)].filter((w) => w > t);
  return wakes.length ? Math.min(...wakes) : null;
}

/** News whose peanuts are still on their way at second `t`. */
export function owedAt({ now, queue }: Playlist, t: number): News[] {
  return [...(now && t < now.start + ARRIVE[now.news.type] ? [now.news] : []), ...queue];
}

/** The piles as they are on the tables: whatever is still on its way hasn't left and hasn't arrived. */
export function pilesOnTable(view: Pick<View, "people">, owed: readonly News[]): Record<PlayerId, number> {
  const piles = Object.fromEntries(Object.entries(view.people).map(([id, p]) => [id, p.pile]));
  for (const x of owed) {
    if (x.type === "paid") piles[x.who] -= x.points;
    if (x.type === "caught") {
      piles[x.who] += x.took;
      piles[x.by] -= x.took;
    }
    if (x.type === "wrong") {
      piles[x.who] -= x.points;
      piles[x.by] += x.points;
    }
  }
  return piles;
}
