import type { Game } from "../stage";
import type { GameKind, Round } from "../types";
import { button } from "./button";
import { cut } from "./cut";
import { dive } from "./dive";
import { identity } from "./identity";
import { price } from "./price";
import { speed } from "./speed";

const GAMES = { speed, price, button, identity, dive, cut };

/** The rules for a kind of game. The caller always pairs them with a round of that same kind. */
export function rulesFor(kind: GameKind): Game<Round> {
  return GAMES[kind] as unknown as Game<Round>;
}
