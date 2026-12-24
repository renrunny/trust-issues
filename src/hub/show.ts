/**
 * Trust Issues inside the hub.
 *
 * It was here before there was a hub, and it runs itself: its own lobby,
 * clock, computer-free seats and ending. The hub only keeps its list of
 * players in step with the people in the room, and writes down who won. The
 * rules and screens of the show know nothing about any of this.
 */

import { cryptoRng, type Rng } from "@/game/rng";
import { scoreRanks } from "@/game/finale";
import { activePlayers, joinRoom as joinGame, newGame, reduce, type Ctx } from "@/game/engine";
import type { Action, GameState } from "@/game/types";
import type { PlayerId, Results } from "./contract";
import type { Member, Room } from "./room";

/** Leaving and closing never draw questions, so they can do without the library. */
function quietCtx(ctx: { now: number; rng?: Rng; presence?: Readonly<Record<string, number>> }): Ctx {
  return { now: ctx.now, rng: ctx.rng ?? cryptoRng(), library: null as unknown as Ctx["library"] };
}

/** Seats somebody in the show under the id they have in the room. */
export function addToShow(show: GameState, member: Pick<Member, "id" | "name" | "avatar">, now: number): void {
  if (show.players.some((p) => p.id === member.id && !p.gone)) return;
  show.nextPlayerNo = Number(member.id.slice(1));
  const res = joinGame(show, { name: member.name, tokenHash: "", now, presence: {}, avatar: member.avatar });
  if (!res.ok) return;
  const seated = res.state.players.at(-1)!;
  // The room has already settled the name and the character.
  seated.name = member.name;
  seated.avatar = member.avatar;
  Object.assign(show, res.state);
}

/** Opens the show's lobby with everyone in the room in it. Settings and questions already used tonight are kept. */
export function openShow(room: Room, now: number): GameState {
  const show = room.show ?? newGame(room.code, "", room.createdAt);
  const here = room.players.filter((p) => !p.gone);
  show.players = show.players.filter((p) => !p.gone && here.some((m) => m.id === p.id));
  for (const m of here) {
    const p = show.players.find((x) => x.id === m.id);
    if (p) {
      p.name = m.name;
      p.avatar = m.avatar;
    } else addToShow(show, m, now);
  }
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

/** After the show has handled an action: people it let go, and characters changed on a phone. */
export function readShow(room: Room): void {
  if (!room.show) return;
  for (const m of room.players) {
    if (m.gone) continue;
    const p = room.show.players.find((x) => x.id === m.id);
    if (!p || p.gone) {
      m.gone = true;
      m.lead = false;
    } else m.avatar = p.avatar;
  }
  const here = room.players.filter((p) => !p.gone);
  if (here.length && !here.some((p) => p.lead)) here[0].lead = true;
}

/** Final places once the winner is on the TV, or null while the show is on. */
export function showResults(show: GameState): Results | null {
  const crowned = show.stage === "done" || (show.stage === "finale" && show.stageBeats[show.beat]?.t === "winner");
  if (!crowned) return null;
  const ranks = scoreRanks(show);
  const players = activePlayers(show);
  if (!players.length) return null;
  const places = players.map((p) => ({ id: p.id, place: ranks[p.id] ?? players.length, score: p.score }));
  const top = players.filter((p) => ranks[p.id] === 1);
  const names = top.map((p) => p.name);
  return {
    places,
    headline: names.length === 1 ? `${names[0]} wins with ${top[0].score.toLocaleString("en-US")}` : `${names.slice(0, -1).join(", ")} and ${names.at(-1)} share the win`,
  };
}
