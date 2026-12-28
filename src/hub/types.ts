/**
 * What the hub tells a screen about the room, and what a screen may ask of it.
 * Safe to import from anywhere.
 */

import type { HowtoKey } from "@/game/types";
import type { GameMeta, Options, OptionValue, PlayerId } from "./contract";
import type { TableWire } from "./table";

export type Stage =
  /** Choosing what to play. */
  | "shelf"
  /** One box is open: how to play, options, who sits where. */
  | "box"
  /** A game is on, or has just ended (table.results is set). */
  | "table"
  /** Trust Issues has the screen, its own lobby and ending included. */
  | "show";

export type Pace = "normal" | "relaxed";

export interface PersonView {
  id: PlayerId;
  name: string;
  avatar: number;
  connected: boolean;
  /** In charge from their phone: picks games and starts them. */
  lead: boolean;
  /** Belongs to the signed-in house, so their wins are kept. */
  kept: boolean;
  crowns: number;
  wins: number;
  /** The game they would like to play next. */
  wants: string | null;
  /** Asked to sit out for now. */
  sitOut: boolean;
}

export interface BoxSeat {
  id: PlayerId;
  name: string;
  avatar: number;
  bot: boolean;
  team: number | null;
}

export interface BoxView {
  options: Options;
  /** Who will play if Start is pressed now, in seat order. */
  seats: BoxSeat[];
  /** Who will watch, because the table is full, they are sitting out, or their phone is away. */
  watching: PlayerId[];
  /** How many computer players, and how few or many there can be. Null if the game has none. */
  bots: { count: number; min: number; max: number } | null;
  /** Why it can't start yet, or null if it can. */
  need: string | null;
}

export interface NightEntry {
  /** Which game of the night this was. */
  no: number;
  gameId: string;
  at: number;
  headline: string;
  /** Everybody was on the same side, and this is how it went. */
  together?: "won" | "lost";
  /** One person, and no computer players either. Then a place says nothing. */
  alone?: true;
  /** People only, best first. */
  places: { id: PlayerId; name: string; avatar: number; place: number; score?: number; crowns: number }[];
}

export interface RoomView {
  code: string;
  /** Storage version of the room; increases with every change. */
  v: number;
  /** Server clock when this view was built. */
  now: number;
  stage: Stage;
  /** The box that is open, or the game that is on. */
  gameId: string | null;
  /** Counts scene changes: opening a box, starting a game, going back to the shelf. */
  moment: number;
  pace: Pace;
  /** There is no TV: everything happens on the phones. */
  pocket: boolean;
  /** Without a TV: everybody from left to right, as they sit. Empty with a TV. */
  row: PlayerId[];
  /** Somebody has said that this is how they sit, and nobody has come since. */
  rowSet: boolean;
  /** In the order they joined. */
  people: PersonView[];
  /** The house this room belongs to, if the TV is signed in. */
  house: string | null;
  me: {
    kind: "host" | "player" | "guest";
    id?: PlayerId;
    /** May pick games, start, pause and skip. */
    canDrive: boolean;
  };
  box: BoxView | null;
  table: TableWire | null;
  /** Tonight's games, latest first. */
  night: NightEntry[];
}

/** Everything a screen may ask of the hub. Moves in a game are separate (see contract.ts). */
export type HubAction =
  /* Whoever is in charge: the TV, or the person with the lead. */
  | { do: "open"; game: string }
  | { do: "shelf" }
  | { do: "option"; key: string; value: OptionValue }
  | { do: "swap"; a: PlayerId; b: PlayerId }
  | { do: "shuffle" }
  /** Everybody from left to right, as they sit at the bar. It stays like that for the night. */
  | { do: "order"; ids: PlayerId[] }
  | { do: "bots"; count: number }
  | { do: "start" }
  | { do: "again" }
  | { do: "pause" }
  | { do: "resume" }
  | { do: "skip"; step: string }
  | { do: "extend"; step: string }
  | { do: "pace"; pace: Pace }
  | { do: "lead"; pid: PlayerId }
  | { do: "kick"; pid: PlayerId }
  /* Anyone with a seat. */
  | { do: "vote"; game: string | null }
  | { do: "sit"; pid?: PlayerId; out: boolean }
  | { do: "avatar"; avatar: number }
  | { do: "leave" }
  /** Without a TV: this player has seen enough of the scores. Once (nearly) everybody has, the game goes on. */
  | { do: "carryOn"; step: string }
  /* Any signed-in screen, when the clock it sees has run out. */
  /** Something is due. `due`: the moment the screen was waiting for. */
  | { do: "tick"; due?: number }
  /** What this phone remembers about Trust Issues: whether its owner wants how-tos, and which they have had. */
  | { do: "howtos"; want: boolean; knows: HowtoKey[] };

export type { GameMeta };
