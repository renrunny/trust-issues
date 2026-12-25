/**
 * Trust Issues inside the hub.
 *
 * It was here before there was a hub, and it runs itself: its own lobby,
 * clock, computer-free seats and ending. The hub only keeps its list of
 * players in step with the people in the room, and writes down who won. The
 * rules and screens of the show know nothing about any of this.
 */

import { cryptoRng, type Rng } from "@/game/rng";
import { MAX_PLAYERS, PRESENCE_MS } from "@/game/constants";
import { finalStandings } from "@/game/finale";
import { joinRoom as joinGame, newGame, reduce, type Ctx } from "@/game/engine";
import type { Action, GameState } from "@/game/types";
import type { PlayerId, Results } from "./contract";
import type { Member, Room } from "./room";

/** Leaving and closing never draw questions, so they can do without the library. */
function quietCtx(ctx: { now: number; rng?: Rng; presence?: Readonly<Record<string, number>> }): Ctx {
  const { presence } = ctx;
  return {
    now: ctx.now,
    rng: ctx.rng ?? cryptoRng(),
    library: null as unknown as Ctx["library"],
    ...(presence ? { awake: (id: PlayerId) => ctx.now - (presence[id] ?? 0) <= PRESENCE_MS } : {}),
  };
}

/** Seats somebody in the show under the id they have in the room. */
export function addToShow(show: GameState, member: Member, now: number): void {
  if (show.players.some((p) => p.id === member.id && !p.gone)) return;
  show.nextPlayerNo = Number(member.id.slice(1));
  // The room has settled who is who, so the show mustn't take a familiar name for somebody coming back.
  const presence = Object.fromEntries(show.players.map((p) => [p.id, now]));
  const res = joinGame(show, { name: member.name, tokenHash: "", now, presence, avatar: member.avatar });
  if (!res.ok) return;
  Object.assign(show, res.state);
  tell(show, member);
}

/** What the room knows about somebody, for the show. */
function tell(show: GameState, member: Member): void {
  const p = show.players.find((x) => x.id === member.id);
  if (!p) return;
  p.name = member.name;
  p.avatar = member.avatar;
  if (member.howto !== undefined) p.howto = member.howto;
  if (member.knows?.length) p.knows = [...new Set([...(p.knows ?? []), ...member.knows])];
}

/** Whose turn it is to sit down when there are more people than seats: whoever watched last, then whoever has played least. */
export const inLine = (a: Member, b: Member): number => b.missed - a.missed || a.games - b.games || a.joinedAt - b.joinedAt;

/**
 * Deals out the seats while the show is in its lobby. People sitting out
 * watch, and so does whoever doesn't fit. They stay on the show's list as its
 * audience, because the show takes anyone who isn't on it for somebody who left.
 */
export function seatShow(room: Room): void {
  const show = room.show;
  if (show?.stage !== "lobby") return;
  const playing = new Set(
    room.players
      .filter((m) => !m.gone && !m.sitOut)
      .sort(inLine)
      .slice(0, MAX_PLAYERS)
      .map((m) => m.id),
  );
  for (const p of show.players) if (!p.gone) p.role = playing.has(p.id) ? "player" : "audience";
}

/** Opens the show's lobby with everyone in the room in it. Settings and questions already used tonight are kept. */
export function openShow(room: Room, now: number): GameState {
  const show = room.show ?? newGame(room.code, "", room.createdAt);
  const here = room.players.filter((p) => !p.gone);
  show.players = show.players.filter((p) => !p.gone && here.some((m) => m.id === p.id));
  for (const m of here) {
    if (show.players.some((x) => x.id === m.id)) tell(show, m);
    else addToShow(show, m, now);
  }
  show.settings.pace = room.pace;
  seatShow({ ...room, show });
  return show;
}

/** Puts the show back in its lobby, ready for another time tonight. */
export function closeShow(show: GameState, ctx: { now: number; rng: Rng }): void {
  if (show.stage === "lobby") return;
  const res = reduce(show, { kind: "host" }, { type: "abort" } satisfies Action, quietCtx(ctx));
  if (res.ok) Object.assign(show, res.state);
}

/** Somebody left the room, or was asked to. */
export function leaveShow(show: GameState, id: PlayerId, ctx: { now: number; rng: Rng; presence: Readonly<Record<string, number>> }): GameState {
  const res = reduce(show, { kind: "host" }, { type: "kick", pid: id }, quietCtx(ctx));
  return res.ok ? res.state : show;
}

/** After the show has handled an action: people it let go, and what was changed on a phone or in its lobby. */
export function readShow(room: Room, before?: GameState): void {
  const { show } = room;
  if (!show) return;
  // Somebody without a seat as it begins is first in line for the next game, whichever that is.
  const begins = before?.stage === "lobby" && show.stage !== "lobby";
  // Starting it, or going back to its lobby, is a new scene: "Back to all games" pressed
  // on a phone still showing the lobby must not stop a show that has just begun.
  if (before && (before.stage === "lobby") !== (show.stage === "lobby")) room.moment++;
  for (const m of room.players) {
    if (m.gone) continue;
    const p = show.players.find((x) => x.id === m.id);
    if (!p || p.gone) {
      m.gone = true;
      m.lead = false;
      continue;
    }
    m.avatar = p.avatar;
    m.howto = p.howto;
    m.knows = p.knows;
    if (begins) m.missed = p.role === "audience" && !m.sitOut ? m.missed + 1 : 0;
  }
  room.pace = show.settings.pace;
  const here = room.players.filter((p) => !p.gone);
  if (here.length && !here.some((p) => p.lead)) here[0].lead = true;
  seatShow(room);
}

/** Final places once the winner is on the TV, or null while the show is on. */
export function showResults(show: GameState): Results | null {
  const crowned = show.stage === "done" || (show.stage === "finale" && show.stageBeats[show.beat]?.t === "winner");
  if (!crowned) return null;
  // The order the TV read out, with a tie on points settled by who fooled more people. Whoever left since keeps their place.
  const rows = finalStandings(show);
  if (!rows.length) return null;
  const places = rows.map((r) => ({ id: r.id, place: r.place, score: r.score }));
  const top = rows.filter((r) => r.place === 1);
  const names = top.map((r) => show.players.find((p) => p.id === r.id)?.name ?? "Somebody");
  return {
    places,
    headline: names.length === 1 ? `${names[0]} wins with ${top[0].score.toLocaleString("en-US")}` : `${names.slice(0, -1).join(", ")} and ${names.at(-1)} share the win`,
  };
}
