/** What each screen may see of a game of dominoes. The only place where a hand leaves the state. */

import { nextSeat } from "@/cards/tricks";
import { by, some } from "@/games/_shared/play";
import type { PlayerId } from "@/hub/contract";
import { isForced, isLastHand, scoreLine, setFor, standings, type State } from "./engine";
import { endCounts, endMatters, endsFor, endsTotal, fivesFor, lay, openEnds, openNumbers, type End } from "./line";
import type { MyTile, MyView, OpenEnd, PlayerView, View } from "./rules";
import { anyOf, forHolding, halves, isDouble, noneOf, pipsIn, tileName, type Tile } from "./tiles";

/** Somebody has the turn: they play, draw or pass. */
const inTurn = (s: State): boolean => s.phase === "play" || s.phase === "draw" || s.phase === "drawn" || s.phase === "pass";

const counted = (s: State): boolean => s.phase === "score" || s.phase === "over";

/* ------------------------------------------------------------------ */
/* For everybody                                                       */
/* ------------------------------------------------------------------ */

function endsOf(s: State): View["ends"] {
  const open = openEnds(s.line);
  if (!open) return null;
  const counts = endCounts(s.line);
  const about = (end: End): OpenEnd => ({ number: open[end], double: isDouble(s.line.at(end === "left" ? 0 : -1)!.tile), counts: counts[end] });
  return { left: about("left"), right: about("right") };
}

function playersOf(s: State): View["players"] {
  const places = standings(s);
  const about = (id: PlayerId): PlayerView => ({
    tiles: s.hands[id].length,
    score: s.scores[id],
    place: places.find((p) => p.id === id)!.place,
    fives: s.fivesNow[id],
    passed: s.passed.includes(id),
    drew: inTurn(s) && s.turn === id ? s.drew : 0,
    lacks: [...s.lacks[id]].sort(),
  });
  return Object.fromEntries(s.order.map((id) => [id, about(id)]));
}

function summaryOf(s: State): View["summary"] {
  const hand = s.sheet.at(-1);
  if (!hand || !counted(s)) return null;
  const rows = standings(s).map(({ id, score, place }) => ({
    id,
    tiles: forHolding(s.hands[id]),
    pips: hand.pips[id],
    pays: hand.pays[id],
    won: hand.winners.includes(id),
    fives: hand.fives[id],
    points: hand.points[id],
    total: score!,
    place,
  }));
  return { line: scoreLine(hand), how: hand.how, winners: hand.winners, rows, final: isLastHand(s) };
}

/* ------------------------------------------------------------------ */
/* One line for whoever is looking                                     */
/* ------------------------------------------------------------------ */

function promptFor(s: State, me: PlayerId | null): string {
  switch (s.phase) {
    case "deal":
      return me ? "Have a look at your tiles." : "The highest double starts.";
    case "end":
      return endedPrompt(s, me);
    case "score":
    case "over":
      return scorePrompt(s, me);
    default:
      return s.turn === me ? myPrompt(s) : theirPrompt(s, me);
  }
}

function endedPrompt(s: State, me: PlayerId | null): string {
  const { how, who } = s.ended!;
  if (!who) return "Nobody can play any more. The lightest hand wins.";
  if (how === "out") return who === me ? "You're out." : `${by(who)} is out.`;
  const points = `${s.scores[who]} points`;
  return who === me ? `You have ${points}, and that wins the match.` : `${by(who)} has ${points}, and that wins the match.`;
}

/** The TV and everybody who only watches read who won the hand; a player reads what it did for them. */
function scorePrompt(s: State, me: PlayerId | null): string {
  const hand = s.sheet.at(-1)!;
  if (!me || !s.hands[me]) return scoreLine(hand);
  if (!hand.winners.includes(me)) return `You had ${some(hand.pips[me], "dot")} left.`;
  if (hand.how === "target") return "You win the match.";
  return hand.won ? `You take ${some(hand.won, "point")}.` : "You win the hand, but it isn't worth anything.";
}

function myPrompt(s: State): string {
  const none = `You have ${noneOf(openNumbers(s.line))}`;
  if (s.phase === "drawn") return "That one doesn't fit.";
  if (s.phase === "pass") return `${none}, so you pass.`;
  if (s.phase === "draw") return s.drew ? "Still nothing. Draw another tile." : `${none}. Draw a tile.`;
  if (isForced(s)) return "It fits, so it plays itself.";
  return s.drawn ? "It fits both ends. Choose one." : `Match ${anyOf(openNumbers(s.line))}.`;
}

function theirPrompt(s: State, me: PlayerId | null): string {
  const who = by(s.turn);
  if (s.phase === "pass") return `${who} can't play.`;
  if (s.phase === "draw" || s.phase === "drawn") return `${who} can't play and has to draw.`;
  if (isForced(s)) return `${who} drew a tile that fits.`;
  return `${who} is choosing a tile.${me && nextSeat(s.order, s.turn) === me ? " You're next." : ""}`;
}

/* ------------------------------------------------------------------ */
/* For the owner of a hand                                             */
/* ------------------------------------------------------------------ */

function whyNot(s: State, me: PlayerId, tile: Tile, fits: boolean): string | null {
  if (s.phase === "deal") return "The tiles are still going round.";
  if (!inTurn(s)) return "This hand is over.";
  if (!fits) return `The ${tileName(tile)} has ${noneOf(openNumbers(s.line))}.`;
  return s.turn === me ? null : "It isn't your turn yet.";
}

function myTile(s: State, me: PlayerId, tile: Tile): MyTile {
  const [a, b] = halves(tile);
  const fits = endsFor(s.line, tile).map((end) => {
    const after = lay(s.line, tile, end, me);
    return { end, leaves: openEnds(after)![end], scores: s.fives ? fivesFor(after) : 0 };
  });
  return {
    tile,
    a,
    b,
    name: tileName(tile),
    fits,
    playable: s.phase === "play" && s.turn === me && fits.length > 0,
    choose: endMatters(s.line, tile, s.fives),
    why: whyNot(s, me, tile, fits.length > 0),
  };
}

function mineOf(s: State, me: PlayerId): MyView {
  const myTurn = inTurn(s) && s.turn === me;
  return {
    hand: forHolding(s.hands[me]).map((tile) => myTile(s, me, tile)),
    pips: pipsIn(s.hands[me]),
    draw: myTurn && s.phase === "draw",
    drawn: myTurn ? s.drawn : null,
  };
}

/* ------------------------------------------------------------------ */

export function viewFor(s: State, me: PlayerId | null): View {
  return {
    phase: s.phase,
    handNo: s.handNo,
    target: s.target === 1 ? null : s.target,
    highest: setFor(s.order.length),
    drawing: s.drawing,
    fives: s.fives,
    turn: inTurn(s) ? s.turn : null,
    next: inTurn(s) ? nextSeat(s.order, s.turn) : null,
    forced: isForced(s),
    prompt: promptFor(s, me),
    line: s.line,
    first: s.line.findIndex((placed) => placed.n === 1),
    ends: endsOf(s),
    wanted: anyOf(openNumbers(s.line)),
    total: s.fives && s.line.length ? endsTotal(s.line) : null,
    boneyard: s.boneyard.length,
    players: playersOf(s),
    last: s.last,
    news: s.news,
    ended: s.ended,
    summary: summaryOf(s),
    sheet: s.sheet,
    ...(me && s.hands[me] ? { mine: mineOf(s, me) } : {}),
  };
}
