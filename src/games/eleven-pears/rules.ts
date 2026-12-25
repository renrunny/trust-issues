/**
 * Eleven Pears. A restaurant in which everybody is a guest and a waiter at the
 * same moment: on the fourth beat each person says an order to one particular
 * other person, across everybody else doing the same, and then taps what they
 * believe they heard. Then the lids go up.
 *
 * An order goes: (course), call, pick, lock, show. If somebody asked to hear it
 * again, call, pick and lock come round once more before the show, for less:
 * then only those speak whose waiter has no plate yet, and the others hum.
 * "lock" is the last second, in which phones offer nothing any more but taps
 * that were on their way still count; it shares its step() with the pick.
 *
 * Everybody speaks at once, with two exceptions: at dessert, where nobody could
 * mouth to one person and watch another, and when a table hears next to nothing.
 *
 * The one secret is which of the four plates was ordered. Only the guest's own
 * phone knows, until the show.
 */

import { z } from "zod";
import { pickOne, randInt } from "@/game/rng";
import { defineRules, refuse, type PlayerId, type Table } from "@/hub/contract";
import { pay, present, standings, zeros, type Scores } from "@/party/rules";
import { AMOUNTS, DISHES, type AmountId, type DishId } from "./content";
import { drawMenus, newDeck, type Deck } from "./deck";
import {
  callTimes,
  courseTimes,
  dealRing,
  EARLY,
  fansOf,
  guestOf,
  hasSecond,
  LOCK_SECONDS,
  needsHalves,
  opensCourse,
  ORDERS,
  pickSeconds,
  planOf,
  plateOf,
  settle,
  SETTLE_SECONDS,
  showTimes,
  splitOf,
  takeTurns,
  waiterOf,
  worth,
  writeTickets,
  wrongness,
  type Beat,
  type Food,
  type Heard,
  type Helping,
  type Match,
  type Mode,
  type Plate,
  type Result,
  type Served,
  type Ticket,
} from "./engine";
import {
  againLine,
  beatLine,
  broughtLine,
  courseCard,
  earVerb,
  fanJob,
  kitchenNote,
  LINES,
  phrase,
  readLine,
  slateLine,
  verb,
  wonLines,
  wonTitle,
  type Card,
  type Talk,
} from "./words";

export { ORDERS };

export interface State {
  phase: "course" | "call" | "pick" | "lock" | "show" | "over";
  /** Which order, from 1. */
  n: number;
  helping: Helping;
  /** Counts the rings, because one is dealt again if somebody leaves in the middle of it. */
  deal: number;
  deck: Deck;
  /** Everybody orders from the next one. Empty while a card is up. */
  ring: PlayerId[];
  past: PlayerId[][];
  /** By guest. */
  tickets: Record<PlayerId, Ticket>;
  /** By waiter. */
  served: Record<PlayerId, Served>;
  /** Who wants to hear it again. */
  asked: PlayerId[];
  /** Everybody who has tapped anything in this order. Only they are paid. */
  tapped: PlayerId[];
  /** Who speaks when, in the call that is on. */
  turns: PlayerId[][];
  /** Everyone is in, and the short clock has started. */
  settling: boolean;
  /** How the last two orders were understood, and whether the table speaks in halves because of it. */
  heard: Heard[];
  hard: boolean;
  /** Who has left. Nobody waits for them. */
  gone: PlayerId[];
  /** Brought nothing the last time they were asked. If their phone is asleep as well, the next ring is dealt without them. */
  idle: PlayerId[];
  /** Brought nothing twice in a row. The next ring is dealt without them, even if their phone is awake. */
  away: PlayerId[];
  /** The step() in which a Skip that came too early has been let go. */
  spared: string;
  result: Result | null;
  talk: Talk;
  /** Everything served tonight, and the funniest of it. */
  night: { plates: number; right: number; best: Plate | null };
  scores: Scores;
}

export type Move = { type: "serve"; plate: number } | { type: "again" };

/** Something to eat, ready to print and to draw. */
export interface FoodView {
  number: { id: AmountId; word: string; sign: string; pile: number };
  dish: { id: DishId; word: string };
  /** "seven bears" */
  text: string;
}

export interface PlateView {
  guest: PlayerId;
  waiter: PlayerId;
  ordered: FoodView;
  /** Null: there is nothing under the lid. */
  served: FoodView | null;
  match: Match;
  points: number;
}

export interface View {
  phase: Exclude<State["phase"], "lock">;
  /** The last second of a pick: offer nothing any more. */
  locked: boolean;
  n: number;
  of: number;
  /** From 0 to 3. */
  course: number;
  mode: Mode;
  quiet: boolean;
  /** What the points of this order are multiplied by. */
  times: number;
  /** Everybody has the same menu. */
  special: boolean;
  helping: Helping;
  card: Card;
  /** THE line of text for the TV. Empty where the show brings its own. */
  line: string;
  /** Everybody orders from the next one, and the last from the first. Empty while a card is up. */
  ring: PlayerId[];
  /** Here, but not part of this order: just arrived, or their phone is asleep. */
  out: PlayerId[];
  /** Whose tray is ready. In the second helping, only the ones that count so far. */
  in: PlayerId[];
  /** In the second helping: who asked for it. Nobody can tell before. */
  asked: PlayerId[];
  /**
   * During a call: who speaks when. Usually one turn with everybody in it. The
   * times are callTimes(n, helping, turns.length).turns, in the same order.
   */
  turns: PlayerId[][];
  scores: Scores;
  /** On a phone in the ring, during call and pick. */
  mine?: {
    /** Whom I order from, and how: "Whisper to". */
    to: PlayerId;
    verb: string;
    order: FoodView;
    /** Who orders from me, and what I do about it: "Listen to". */
    from: PlayerId;
    earVerb: string;
    /** During a call: in which of `turns` I speak, and in which the one I listen to does. Null: not this time. */
    say: number | null;
    hear: number | null;
    /** During a second helping, if I have nothing to say and nothing to hear: what I do instead. */
    fan?: string;
    /** During the pick: the four plates, two and two. The number is the same in a column, the dish in a row. */
    plates?: FoodView[];
    /** Which one I have tapped. */
    picked?: number;
    /** I have asked to hear it again. */
    again: boolean;
    /** There is still a second helping to ask for. */
    canAsk: boolean;
    /** My plate is on the table from the first helping: I only say my order again. */
    done: boolean;
    /** What a perfect plate is worth now, and what it would be worth after hearing it again. */
    worth: number;
    worthLater: number;
  };
  /** On the TV. Its timing is showTimes(beats). */
  show?: {
    plates: PlateView[];
    beats: (Beat & {
      line: string;
      /** With a wrong plate: what was brought. Not a word of it before the lid is up. */
      lid?: string;
      /** The kitchen's remark, under the last wrong plate. */
      note?: string;
    })[];
    points: Scores;
    silent: PlayerId[];
  };
  /** The same on a phone: only my own part, and the second at which the TV has shown everything. */
  won?: { points: number; at: number; title: string; lines: string[] };
  /** When it is all over. */
  night?: { plates: number; right: number; best: PlateView | null; /** One line for the slate. */ slate: string | null };
}

const isQuiet = (table: Pick<Table, "options">) => table.options.quiet === true;

function foodView(f: Food): FoodView {
  return { number: { id: f.number, ...AMOUNTS[f.number] }, dish: { id: f.dish, word: DISHES[f.dish].word }, text: phrase(f) };
}

const plateView = (p: Plate): PlateView => ({ ...p, ordered: foodView(p.ordered), served: p.served && foodView(p.served) });

/** Turns to order `s.n`, with a card in front if a course begins. */
function next(s: State, table: Table): State {
  s.ring = [];
  s.turns = [];
  s.result = null;
  s.helping = 1;
  if (!opensCourse(s.n)) return deal(s, table);
  s.phase = "course";
  table.timer(courseTimes(s.n).end, { steady: true });
  return s;
}

/** A new ring, and an order for everybody in it. */
function deal(s: State, table: Table): State {
  const here = present(table.seats);
  // A phone that is asleep and brought nothing last time would cost two people their order.
  const awake = here.filter((id) => !s.away.includes(id) && !(s.idle.includes(id) && !table.seats.find((x) => x.id === id)?.connected));
  const people = awake.length >= 2 ? awake : here;
  if (people.length < 2) return close(s, table);

  s.deal++;
  s.helping = 1;
  s.served = {};
  s.asked = [];
  s.tapped = [];
  s.ring = dealRing(people, s.past, table.rng);
  const plan = planOf(s.n);
  const menus = drawMenus(s.deck, s.n, people.length);
  s.tickets = writeTickets(s.ring, !!plan.special, menus.dishes, menus.numbers, table.rng);
  table.markSeen(menus.dishes.map((t) => t.id));
  return call(s, table);
}

function call(s: State, table: Table): State {
  s.phase = "call";
  s.settling = false;
  // The second time, only those whose waiter still has nothing on the tray.
  const speakers = s.helping === 1 ? s.ring : s.ring.filter((id) => !s.gone.includes(id) && missing(s).includes(waiterOf(s.ring, id)));
  s.turns = takeTurns(s.ring, speakers, splitOf(s.n, s.ring.length, s.hard));
  table.timer(callTimes(s.n, s.helping, s.turns.length).end, { steady: true });
  return s;
}

/** Everybody is in. The last one to answer gets a moment to correct a slip, like everybody else had. */
function settleDown(s: State, table: Table): State {
  if (s.phase !== "pick" || s.settling || missing(s).length) return s;
  s.settling = true;
  const left = table.clock ? table.clock.total - table.clock.elapsed : Infinity;
  // Steady, so that nobody can add fifteen seconds in which everybody waits for nobody.
  table.timer(Math.min(left, SETTLE_SECONDS), { steady: true });
  return s;
}

function lock(s: State, table: Table): State {
  s.phase = "lock";
  table.timer(LOCK_SECONDS, { steady: true });
  return s;
}

function show(s: State, table: Table): State {
  s.phase = "show";
  s.result = settle(s.ring, s.tickets, s.served, s.tapped, planOf(s.n).times, table.rng);
  s.past.push(s.ring);
  // A phone on the couch doesn't fall asleep: the hub keeps its screen on during a game. They sit one out and are then asked again.
  s.away = s.result.silent.filter((id) => s.idle.includes(id));
  // Whoever sat this one out stays on the list until their phone is back.
  s.idle = [...s.result.silent, ...s.idle.filter((id) => !s.ring.includes(id))];
  table.timer(showTimes(s.result.beats).end, { steady: true });
  return s;
}

/** After the show: the points, and what the last picture will remember. */
function book(s: State, table: Table): void {
  const r = s.result;
  if (!r) return;
  pay(s.scores, r.points);
  // Having to ask counts as not having heard it. A sleeping phone says nothing about anybody's ears.
  // The house special doesn't count: nobody is meant to hear much of it.
  if (!planOf(s.n).special) {
    const first = r.plates.filter((p) => p.match === "both" && s.served[p.waiter]?.helping === 1);
    s.heard = [...s.heard, { right: first.length, plates: r.plates.length - r.silent.length }].slice(-2);
    s.hard = needsHalves(s.hard, s.heard);
  }
  for (const p of r.plates) {
    if (!p.served) continue;
    const t = (s.talk[`${p.guest}>${p.waiter}`] ??= { times: 0, right: 0 });
    t.times++;
    if (p.match === "both") t.right++;
    s.night.plates++;
    if (p.match === "both") s.night.right++;
  }
  // The last plate of a show is its funniest. Between equals, the later ones get their chance.
  const last = r.beats.at(-1);
  const plate = last?.kind === "wrong" ? r.plates[last.plates[0]] : null;
  const more = plate ? wrongness(plate.match) - (s.night.best ? wrongness(s.night.best.match) : 0) : -1;
  if (plate && (more > 0 || (more === 0 && table.rng() < 0.5))) s.night.best = plate;
}

function onwards(s: State, table: Table): State {
  if (s.n >= ORDERS) return close(s, table);
  s.n++;
  return next(s, table);
}

function close(s: State, table: Table): State {
  s.phase = "over";
  table.timer(null);
  return s;
}

/** Who hasn't got a plate on their tray and hasn't asked either. */
function missing(s: State): PlayerId[] {
  return s.ring.filter((id) => !s.gone.includes(id) && s.served[id] === undefined && !(s.helping === 1 && s.asked.includes(id)));
}

/** The lock is still the pick: taps that were on their way count. */
function stepOf(s: State): string {
  if (s.phase === "course") return `course:${s.n}`;
  if (s.phase === "over") return "over";
  const what = s.phase === "lock" ? "pick" : s.phase;
  return what === "show" ? `show:${s.n}` : `${what}:${s.deal}:${s.helping}`;
}

const answered = (s: State): PlayerId[] => s.ring.filter((id) => s.served[id] !== undefined || (s.helping === 1 && s.asked.includes(id)));

/** Where the lists of remarks begin tonight, so that the second game doesn't tell the same ones at the same time. */
const turnOver = (table: Pick<Table, "gameNo">) => 3 * (table.gameNo - 1);

function lineOf(s: State, table: Pick<Table, "seats" | "gameNo">): string {
  if (s.phase === "call" && s.helping === 1) return readLine(s.n, s.turns.length);
  if (s.phase === "call") {
    const stay = (ids: readonly PlayerId[]) => ids.filter((id) => !s.gone.includes(id));
    const who = { asked: stay(s.asked), speakers: stay(s.turns.flat()), fans: stay(fansOf(s.ring, s.turns)).length, people: stay(s.ring).length };
    return againLine(who, planOf(s.n).mode, s.n - 1 + turnOver(table), table.seats);
  }
  if (s.phase === "pick") return LINES.pick;
  if (s.phase === "lock") return LINES.lock;
  if (s.phase === "over") return LINES.over;
  return "";
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [z.object({ type: z.literal("serve"), plate: z.number().int().min(0).max(3) }), z.object({ type: z.literal("again") })]),

  start(table) {
    return next(
      {
        phase: "course",
        n: 1,
        helping: 1,
        deal: 0,
        deck: newDeck(table.seen, table.now, table.rng),
        ring: [],
        past: [],
        tickets: {},
        served: {},
        asked: [],
        tapped: [],
        turns: [],
        settling: false,
        heard: [],
        hard: false,
        gone: [],
        idle: [],
        away: [],
        spared: "",
        result: null,
        talk: {},
        night: { plates: 0, right: 0, best: null },
        scores: zeros(table.seats),
      },
      table,
    );
  },

  move(s, me, move, table) {
    if (s.phase === "course" || s.phase === "call") return refuse("Not yet. Listen first.");
    if (s.phase !== "pick" && s.phase !== "lock") return refuse("The lids are already up.");
    if (!s.ring.includes(me)) return refuse("You're in from the next order on.");
    const before = s.served[me];
    if (s.helping === 2 && before?.helping === 1) return refuse("Your plate is on the table already.");
    if (move.type === "again") {
      if (s.helping === 2) return refuse("That was the last time. Take a guess.");
      if (!hasSecond(s.n)) return refuse("One go only this time. Take a guess.");
      delete s.served[me];
      if (!s.asked.includes(me)) s.asked.push(me);
    } else {
      if (s.helping === 1) s.asked = s.asked.filter((id) => id !== me);
      s.served[me] = { plate: move.plate, helping: s.helping };
    }
    if (!s.tapped.includes(me)) s.tapped.push(me);
    return settleDown(s, table);
  },

  timeout(s, table) {
    const { clock } = table;
    // A Skip meant for the picture before. It is let go once, so that Skip always gets through in the end.
    const early = s.phase === "call" || s.phase === "show" || (s.phase === "pick" && !s.settling) ? EARLY[s.phase] : 0;
    if (clock && clock.elapsed < early && s.spared !== stepOf(s)) {
      s.spared = stepOf(s);
      if (s.phase === "pick") table.timer(pickSeconds(s.n, s.helping));
      else table.timer(clock.total, { steady: true });
      return s;
    }
    if (s.phase === "course") return deal(s, table);
    if (s.phase === "call") {
      // Skipped before anybody opened their mouth: there is nothing to guess, so on to the next order.
      if (s.helping === 1 && (clock?.elapsed ?? Infinity) < callTimes(s.n, 1).say) return onwards(s, table);
      s.phase = "pick";
      s.turns = [];
      table.timer(pickSeconds(s.n, s.helping));
      // Nobody left to answer: whoever asked has gone home.
      return missing(s).length ? s : lock(s, table);
    }
    if (s.phase === "pick") return lock(s, table);
    if (s.phase === "lock") {
      // It takes both of them: somebody who wants to hear it, and somebody to say it.
      const asked = s.asked.filter((id) => !s.gone.includes(id) && !s.gone.includes(guestOf(s.ring, id)));
      if (s.helping === 2 || !asked.length) return show(s, table);
      s.asked = asked;
      s.helping = 2;
      return call(s, table);
    }
    if (s.phase === "show") {
      // Only now, or the numbers in the frame would give the ending away.
      book(s, table);
      return onwards(s, table);
    }
    return s;
  },

  /** Nobody speaks together after half a count. After a pause in the drums they start again, with a moment to look up. */
  rewind(s, { clock }) {
    if (!clock || s.phase !== "call") return 0;
    const { drums, turns } = callTimes(s.n, s.helping, s.turns.length);
    const next = turns.findIndex((turn) => clock.elapsed < turn.say);
    const from = next < 0 ? Infinity : drums[next && next + 2];
    return clock.elapsed > from - 1 ? clock.elapsed - from + 1 : 0;
  },

  roster(s, table) {
    for (const x of table.seats) s.scores[x.id] ??= 0;
    s.gone = table.seats.filter((x) => x.gone).map((x) => x.id);
    if (s.phase === "over") return s;
    if (present(table.seats).length < 2) {
      // What is on the TV right now has been earned.
      if (s.phase === "show") book(s, table);
      return close(s, table);
    }
    // Somebody would be listening to an empty chair: everybody gets a new order.
    if (s.phase === "call" && s.helping === 1 && s.ring.some((id) => s.gone.includes(id))) return deal(s, table);
    return settleDown(s, table);
  },

  view(s, me, table) {
    const plan = planOf(s.n);
    const quiet = isQuiet(table);
    const { ring, result } = s;
    const picking = s.phase === "pick" || s.phase === "lock";
    const v: View = {
      phase: s.phase === "lock" ? "pick" : s.phase,
      locked: s.phase === "lock",
      n: s.n,
      of: ORDERS,
      course: plan.course,
      mode: plan.mode,
      quiet,
      times: plan.times,
      special: !!plan.special,
      helping: s.helping,
      card: courseCard(plan.mode, quiet),
      line: lineOf(s, table),
      ring,
      out: ring.length ? present(table.seats).filter((id) => !ring.includes(id)) : [],
      in: s.phase === "call" || picking ? answered(s) : [],
      asked: s.helping === 2 ? s.asked : [],
      turns: s.turns,
      scores: s.scores,
    };

    const inRing = me !== null && ring.includes(me);
    if (inRing && (s.phase === "call" || picking)) {
      const from = guestOf(ring, me);
      const own = s.tickets[me];
      const plate = s.served[me];
      const turnOf = (id: PlayerId) => {
        const k = s.turns.findIndex((t) => t.includes(id));
        return k < 0 ? null : k;
      };
      const done = s.helping === 2 && plate?.helping === 1;
      const say = turnOf(me);
      const hear = done ? null : turnOf(from);
      v.mine = {
        to: waiterOf(ring, me),
        verb: verb(plan.mode, quiet),
        order: foodView(plateOf(own, own.is)),
        from,
        earVerb: earVerb(plan.mode),
        say,
        hear,
        ...(s.phase === "call" && fansOf(ring, s.turns).includes(me) ? { fan: fanJob(plan.mode) } : {}),
        // Never which of the four it was.
        ...(picking ? { plates: [0, 1, 2, 3].map((i) => foodView(plateOf(s.tickets[from], i))) } : {}),
        ...(plate ? { picked: plate.plate } : {}),
        again: s.helping === 1 && s.asked.includes(me),
        canAsk: s.helping === 1 && hasSecond(s.n),
        done,
        worth: worth("both", s.helping, plan.times),
        worthLater: worth("both", 2, plan.times),
      };
    }

    if (result && (s.phase === "show" || s.phase === "over")) {
      if (me === null) {
        const { note } = showTimes(result.beats);
        v.show = {
          plates: result.plates.map(plateView),
          beats: result.beats.map((b, i) => {
            const last = note !== null && i === result.beats.length - 1;
            const plate = result.plates[b.plates[0]];
            return {
              ...b,
              line: beatLine(b, result.plates, table.seats),
              ...(b.kind === "wrong" ? { lid: broughtLine(plate, table.seats) } : {}),
              ...(last ? { note: kitchenNote(plate, s.n + turnOver(table)) } : {}),
            };
          }),
          points: result.points,
          silent: result.silent,
        };
      } else if (inRing) {
        const brought = result.plates.find((p) => p.waiter === me)!;
        const got = result.plates.find((p) => p.guest === me)!;
        v.won = {
          points: result.points[me] ?? 0,
          at: showTimes(result.beats).points,
          title: wonTitle(brought, !result.silent.includes(me)),
          lines: wonLines(brought, got, !result.silent.includes(me), table.seats),
        };
      }
    }

    if (s.phase === "over") {
      const { best, ...count } = s.night;
      v.night = {
        ...count,
        best: best && plateView(best),
        slate: slateLine(s.talk, s.night, table.seats),
      };
    }
    return v;
  },

  step: stepOf,

  waiting: (s) => (s.phase === "pick" ? missing(s) : []),

  scores: (s) => s.scores,

  results(s, seats) {
    return s.phase === "over" ? standings(s.scores, seats) : null;
  },

  /**
   * Computers can neither shout nor listen, so none are ever seated (no
   * `fillTo`). This plays the shared tests: a plate by feel, and now and then
   * a second helping.
   */
  bot(view, me, rng) {
    const { mine } = view;
    if (view.phase !== "pick" || view.locked || !mine?.plates || mine.done || mine.again || mine.picked !== undefined) return null;
    if (mine.canAsk && rng() < 0.22) return { type: "again" };
    // People who are guessing don't guess evenly: they go by what is on top.
    return { type: "serve", plate: rng() < 0.3 ? pickOne([0, 1], rng) : randInt(rng, 4) };
  },
});
