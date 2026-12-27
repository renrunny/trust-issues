/**
 * The Fix Is In. Everybody picks a racer, then secretly trips somebody else's,
 * and after the race the replay shows who did it. Three races.
 *
 * A race goes: pick, lock, deal, fix, lock, race, replay, points. "lock" is one
 * second in which nothing can be changed on screen any more but taps that were
 * already on their way still count, which is why it shares its step() with the
 * moment before it.
 *
 * Without a TV the deal is two moments: first everybody's phone shows who runs
 * for whom, then each of them has something to say to somebody ("talk").
 *
 * Two secrets, kept for different lengths of time: what somebody picked, until
 * everybody has picked; and whom somebody tripped, until the replay. While the
 * race is on, the TV learns that a racer was tripped, but not by whom. Whoever
 * owns that racer may blame somebody; the replay shows how good a guess it was.
 *
 * The race and the replay are worked out before anybody sees them, so only the
 * TV is sent them. A phone gets to know nothing but the falls of its own racer.
 */

import { z } from "zod";
import { pickOne, randInt, shuffle, type Rng } from "@/game/rng";
import { defineRules, refuse, type PlayerId, type Table } from "@/hub/contract";
import { allIn, names, pay, present, standings, zeros, type Scores } from "@/party/rules";
import { accuse, commentate, draw, room, shuffleDeck, type Blame, type Deck, type Grudge, type Said, type Words } from "./commentary";
import { TRICK_WORDS, type Topic } from "./content/lines";
import { COMMENTATORS, RACERS, type Racer } from "./content/racers";
import { COURSES, fieldSize, owned, payout, plots, PRIZE, raceTimes, RACES, replayTimes, runRace, SHOW, timesOf, TRICKS, type Course, type Fix, type Hideout, type Oops, type Payout, type Plot, type Run, type RunnerId, type Trick } from "./engine";

const FIRST_PICK_SECONDS = 22;
const PICK_SECONDS = 14;
/** Who runs for whom, on the TV. No buttons: this is the time for deals and threats. */
const DEAL_SECONDS = 10;
const FIRST_FIX_SECONDS = 20;
const FIX_SECONDS = 14;
/** Everybody is in: a last chance to change your mind. */
const SETTLE_SECONDS = 2;
const LOCK_SECONDS = 1;
/** Nobody picked anything, so there is nothing to run. */
const OFF_SECONDS = 4;

/**
 * Without a TV. People look at their phone between two sentences, so the
 * questions stay open a little longer; whoever is quick doesn't wait for that,
 * because everybody having answered ends them. Taps need longer over the phone
 * network than over the Wi-Fi at home. "talk" and "points" are pictures to
 * read: the hub gives them twice this long, and a button to go on.
 */
const POCKET = { firstPick: 25, pick: 18, deal: 6.2, talk: 8, firstFix: 25, fix: 18, lock: 1.5, points: 8 } as const;
/** How many stools somebody can be away and still be talked to in a loud place. */
const EARSHOT = 2;

type Phase = "pick" | "deal" | "talk" | "fix" | "lock" | "race" | "replay" | "points" | "over";

/** One piece of tape. */
export interface Clip {
  runner: RunnerId;
  trick: Trick;
  hideout: Hideout;
  /** In beats, as in Run.falls: where to rewind to. */
  at: number;
  until: number;
  /** Everybody who was behind that hedge. The first one's trick did it, the others got in the way. */
  culprits: PlayerId[];
  /** What the victim's owners guessed while the race was on. */
  blames: Blame[];
  /** The culprit's phone had handed them this to say to `to`, who owns the victim. Only if the line is about it. */
  promise: { to: PlayerId; line: string } | null;
  line: string;
}

/** Something to say out loud, and to whom. */
export interface Whisper {
  to: PlayerId;
  line: string;
  /** It says that nothing will happen to their racer. Nobody has to mean it. */
  promise: boolean;
}

interface Runner {
  id: RunnerId;
  cast: number;
  /** What it says on the paddock board. */
  bio: string;
}

export interface State {
  phase: Phase;
  /** What "lock" came after. Old answers stop counting when this or the race changes. */
  from: "pick" | "fix";
  race: number;
  /** In lane order, from the back of the picture to the front. */
  field: Runner[];
  /** Racers who haven't run yet tonight, with their bios. */
  bench: Runner[];
  /** Which member of the cast does the talking. */
  voice: number;
  champion: RunnerId | null;
  picks: Record<PlayerId, RunnerId>;
  fixes: Record<PlayerId, Fix>;
  /** What everybody has in their pocket this race. Dealt afresh each time, or last race's tape would tell. */
  tricks: Record<PlayerId, Trick>;
  favorite: RunnerId | null;
  /** For every person who has somebody to talk to. */
  say: Record<PlayerId, Whisper>;
  /** Everyone is in, and the short clock has started. */
  settling: boolean;
  run: Run | null;
  said: Said[];
  /** Who tripped whom in this race. Not for any screen before the replay. */
  deeds: Plot[];
  /** Whose fault it is, according to those whose racer went down. */
  blames: Record<PlayerId, PlayerId>;
  replay: { opening: string; clips: Clip[]; coda: string; clean: PlayerId[] } | null;
  paid: Payout | null;
  grudges: Grudge[];
  deck: Deck;
  scores: Scores;
  /** Who has left. Nobody waits for them. */
  gone: PlayerId[];
}

export type Move = { type: "pick"; racer: string } | { type: "trip"; racer: string } | { type: "blame"; who: string };

export interface RunnerView {
  id: RunnerId;
  /** Index into the cast. */
  cast: number;
  name: string;
  bio: string;
  /** Won the race before this one. */
  champion: boolean;
}

/** The race as the TV may see it: a trip shows a glove and a trick, and no name. */
export type RunView = Run & { said: Said[] };

export interface View {
  phase: Phase;
  race: number;
  races: number;
  /** 3 in the last race. Already in `prize`. */
  times: number;
  course: Course;
  prize: { first: number; second: number; /** On top of `first`, and the same in every race. */ clean: number };
  field: RunnerView[];
  /** Cast index of the commentator. */
  voice: number;
  /** Who has decided (in pick and fix). */
  in: PlayerId[];
  scores: Scores;
  /** From the deal on: who picked whom, and who is a little quicker than the rest. */
  backers?: Record<RunnerId, PlayerId[]>;
  favorite?: RunnerId | null;
  /** On my own phone. */
  mine?: {
    pick: RunnerId | null;
    /** From the deal on. */
    trick: Trick | null;
    /** What I have done with it: a racer, "nobody", or null while I'm thinking. */
    trip: Fix | null;
    /** From the deal until the race starts. Null if there is nobody to talk to. */
    say: Whisper | null;
    /** While the race is on: what happens to my racer, in seconds into the race step. Nothing else about the race. */
    down: { at: number; kind: Oops }[];
    /** While the race is on: everybody who could have tripped it, going by what the whole room knows. */
    suspects: PlayerId[];
    /** Whom I blamed for it. */
    blame: PlayerId | null;
  };
  /** From the race on for the TV. Phones get it with the points, once there is nothing left to give away. */
  run?: RunView;
  /** From the replay on for the TV. Phones get it with the points. */
  replay?: { opening: string; clips: Clip[]; coda: string; clean: PlayerId[] };
  /** Once the replay is over; also in `scores` by then. */
  gained?: Record<PlayerId, number>;
  /** Nobody picked, so there was no race. */
  off?: true;
}

/* ------------------------------------------------------------------ */
/* Little helpers                                                      */
/* ------------------------------------------------------------------ */

const nameOf = (id: RunnerId): string => RACERS.find((r) => `c${r.cast}` === id)?.name ?? "Somebody";
const bioId = (r: Pick<Runner, "cast" | "bio">): string => `bio.${r.cast}.${RACERS.find((x) => x.cast === r.cast)?.bios.indexOf(r.bio) ?? 0}`;
const courseOf = (race: number): Course => COURSES[(race - 1) % COURSES.length];

function backersOf(s: Pick<State, "field" | "picks">): Record<RunnerId, PlayerId[]> {
  return Object.fromEntries(s.field.map((r) => [r.id, Object.keys(s.picks).filter((id) => s.picks[id] === r.id)]));
}

/** Members of the cast who sit on the couch tonight. */
const onCouch = (table: Pick<Table, "seats">): Set<number> => new Set(table.seats.map((x) => ((x.avatar % RACERS.length) + RACERS.length) % RACERS.length));

/** "Ana and Bo", or "Ana and 4 others": there is one line of text on the TV, and a second or two to read it. */
function people(ids: readonly PlayerId[], table: Pick<Table, "seats">): string {
  if (ids.length <= 2) return names(ids, table.seats);
  return `${names(ids.slice(0, 1), table.seats)} and ${ids.length - 1} others`;
}

/** Everybody who could have tripped a racer: they made a choice, and it isn't their own. */
const suspectsOf = (s: Pick<State, "picks" | "fixes">, runner: RunnerId): PlayerId[] => Object.keys(s.fixes).filter((id) => s.picks[id] !== runner);

/* ------------------------------------------------------------------ */
/* One step after another                                              */
/* ------------------------------------------------------------------ */

function openPick(s: State, table: Table): State {
  s.phase = "pick";
  s.from = "pick";
  s.gone = table.seats.filter((x) => x.gone).map((x) => x.id);
  s.picks = {};
  s.fixes = {};
  s.tricks = {};
  s.say = {};
  s.favorite = null;
  s.settling = false;
  s.run = null;
  s.said = [];
  s.deeds = [];
  s.blames = {};
  s.replay = null;
  s.paid = null;

  // Fresh faces every time, and whoever won the last one. Faces are how people tell who is who, and anybody can change
  // theirs in the middle of a game: whoever is on the couch by now runs only if there is nobody else, and doesn't talk.
  const used: string[] = [];
  const playing = onCouch(table);
  const old = s.field.find((r) => r.id === s.champion && !playing.has(r.cast));
  if (playing.has(s.voice)) s.voice = COMMENTATORS.find((c) => !playing.has(c) && c !== old?.cast) ?? s.voice;
  const busy = (r: Runner) => Number(playing.has(r.cast) || r.cast === s.voice);
  s.bench.sort((a, b) => busy(a) - busy(b));
  const fresh = s.bench.splice(0, fieldSize(table.seats.length) - (old ? 1 : 0));
  used.push(...fresh.flatMap((r) => [`run.${r.cast}`, bioId(r)]));
  if (old) old.bio = draw(s.deck, "champion", {}, used) ?? old.bio;
  s.field = shuffle(old ? [old, ...fresh] : fresh, table.rng);
  table.markSeen(used);
  const [first, later] = table.pocket ? [POCKET.firstPick, POCKET.pick] : [FIRST_PICK_SECONDS, PICK_SECONDS];
  table.timer(s.race === 1 ? first : later);
  return s;
}

/**
 * Something for everybody to say to somebody, so that nobody has to think of a
 * threat by themselves. Only people have something to say, and only to people.
 */
function whispers(s: State, table: Table): void {
  const { rng } = table;
  const here = table.seats.filter((x) => !x.gone && !x.bot).map((x) => x.id);
  const favorites = s.favorite ? backersOf(s)[s.favorite] : [];
  const used: string[] = [];
  for (const me of here) {
    const mine: RunnerId | undefined = s.picks[me];
    // At a bar people sit in a row, and nobody shouts a threat past five others.
    const others = here.filter((id, i) => id !== me && (!table.pocket || Math.abs(i - here.indexOf(me)) <= EARSHOT));
    if (!others.length) continue;
    const allies = others.filter((id) => mine && s.picks[id] === mine);
    const outsiders = others.filter((id) => !allies.includes(id));
    const rivals = outsiders.filter((id) => s.picks[id]);
    const targets = rivals.filter((id) => favorites.includes(id));
    const [topic, among]: [Topic, PlayerId[]] = !mine
      ? ["spite", others]
      : favorites.includes(me) && outsiders.length
        ? ["plead", outsiders]
        : allies.length && (!rivals.length || rng() < 0.6)
          ? ["ally", allies]
          : targets.length && rng() < 0.6
            ? ["threaten", targets]
            : ["bargain", rivals.length ? rivals : others];
    const to = pickOne(among, rng);
    const theirs: RunnerId | undefined = s.picks[to];
    // Every second time, whoever could trip them says they won't. The replay remembers.
    const promise = theirs !== undefined && theirs !== mine && rng() < 0.5;
    const words: Words = {
      mine: mine && nameOf(mine),
      their: theirs && nameOf(theirs),
      fav: s.favorite && s.favorite !== mine && s.favorite !== theirs ? nameOf(s.favorite) : undefined,
      trick: TRICK_WORDS[s.tricks[me]],
    };
    const line = draw(s.deck, promise ? "promise" : topic, words, used);
    if (line) s.say[me] = { to, line, promise };
  }
  table.markSeen(used);
}

function openDeal(s: State, table: Table): State {
  s.phase = "deal";
  for (const seat of table.seats) s.tricks[seat.id] = pickOne(TRICKS, table.rng);
  const backed = s.field.filter((r) => Object.values(s.picks).includes(r.id));
  s.favorite = pickOne(backed, table.rng).id;
  whispers(s, table);
  if (table.pocket) table.timer(POCKET.deal, { steady: true });
  else table.timer(DEAL_SECONDS);
  return s;
}

/** Only without a TV: the picture of who picked whom has gone, and it's time to look at each other. */
function openTalk(s: State, table: Table): State {
  if (!Object.keys(s.say).length) return openFix(s, table);
  s.phase = "talk";
  table.timer(POCKET.talk);
  return s;
}

function openFix(s: State, table: Table): State {
  s.phase = "fix";
  s.from = "fix";
  s.settling = false;
  const [first, later] = table.pocket ? [POCKET.firstFix, POCKET.fix] : [FIRST_FIX_SECONDS, FIX_SECONDS];
  table.timer(s.race === 1 ? first : later);
  return s;
}

function lock(s: State, table: Table): State {
  s.phase = "lock";
  table.timer(table.pocket ? POCKET.lock : LOCK_SECONDS, { steady: true });
  return s;
}

/** Runs the race and writes the commentary before anybody sees a step of it. */
function openRace(s: State, table: Table): State {
  s.phase = "race";
  const { rng } = table;
  const course = courseOf(s.race);
  const backers = backersOf(s);
  s.deeds = plots(s.fixes, s.tricks, rng);
  s.run = runRace(
    s.field.map((r) => ({ id: r.id, backed: backers[r.id].length > 0, favorite: r.id === s.favorite })),
    s.deeds.map((p) => ({ runner: p.runner, trick: p.trick })),
    course,
    rng,
  );
  const used: string[] = [];
  const fans = (id: RunnerId) => (backers[id].length ? people(backers[id], table) : undefined);
  const cast = {
    name: nameOf,
    fans,
    fan: (id: RunnerId) => (backers[id].length === 1 ? fans(id) : undefined),
    owned: (id: RunnerId) => owned(nameOf(id), backers[id].map((by) => names([by], table.seats))),
  };
  s.said = commentate(s.run, course, cast, s.deck, rng, used);
  table.markSeen(used);
  table.timer(raceTimes(s.run).end, { steady: true });
  return s;
}

/** The mishap that was somebody's fault, if this racer had one. */
const tripOf = (run: Run, id: RunnerId) => run.falls.find((f) => f.runner === id && f.kind !== "slip");

/** Cuts the replay, now that everybody has blamed whom they wanted to blame, and adds up the points. */
function openReplay(s: State, table: Table): State {
  const run = s.run!;
  const { rng } = table;
  const used: string[] = [];
  const backers = backersOf(s);
  s.phase = "replay";
  s.paid = payout(run.order, s.picks, s.fixes, timesOf(s.race));

  const best = Math.max(...Object.values(s.scores));
  const ahead = Object.keys(s.scores).filter((id) => s.scores[id] === best);
  const leader = best > 0 && ahead.length === 1 ? ahead[0] : null;
  const [winner] = run.order;
  const times = replayTimes(s.deeds.length);
  /** The tape everybody wants to see goes last: many culprits, or a victim who nearly won. */
  const heat = (p: Plot) => (backers[p.runner].length ? 10 : 0) + p.culprits.length * 5 - run.order.indexOf(p.runner) + (p.runner === s.favorite ? 1 : 0);
  const clips = [...s.deeds]
    .sort((p, q) => heat(p) - heat(q))
    .map((plot, i): Clip => {
      const { at, until, hideout } = tripOf(run, plot.runner)!;
      const owners = backers[plot.runner];
      const hidden = hideout ?? "hedge";
      const blames = owners.filter((id) => s.blames[id]).map((id) => ({ by: id, who: s.blames[id] }));
      const [culprit, second] = plot.culprits;
      const word = s.say[culprit];
      const broken = !second && word?.promise && owners.includes(word.to) ? { to: word.to, line: word.line } : null;
      const { topic, line } = accuse(
        {
          plot,
          owners,
          favorite: plot.runner === s.favorite,
          won: plot.runner === winner,
          gained: s.picks[culprit] === winner,
          leader: leader && owners.length === 1 && owners[0] === leader ? leader : null,
          grudges: s.grudges,
          blames,
          promised: broken && broken.to,
        },
        { a: nameOf(plot.runner), people: (ids) => people(ids, table) },
        hidden,
        s.deck,
        rng,
        used,
        room(times.clips[i] + times.length - times.lines[i]),
      );
      return { runner: plot.runner, trick: plot.trick, hideout: hidden, at, until, culprits: plot.culprits, blames, promise: topic === "broke" ? broken : null, line };
    });
  s.grudges.push(...s.deeds.flatMap((p) => p.culprits.map((by) => ({ by, hit: backers[p.runner] }))).filter((g) => g.hit.length));

  const { clean } = s.paid;
  const halo = clean.filter((id) => s.picks[id] === winner);
  const here = present(table.seats);
  const saints = !clips.length && here.every((id) => clean.includes(id));
  // Being slow isn't a crime, so "that's all of you, then" is only said if it is true.
  const nobody: Topic = !clips.length ? "blank" : here.every((id) => s.fixes[id]) ? "guilty" : "late";
  const [topic, who]: [Topic, PlayerId[]] = saints ? ["allclean", clean] : halo.length ? ["halo", halo] : clean.length ? ["clean", clean] : [nobody, []];
  s.replay = {
    opening: draw(s.deck, "objection", {}, used) ?? "Let's see that again.",
    clips,
    coda: draw(s.deck, topic, { who: people(who, table), one: who.length === 1 ? people(who, table) : undefined }, used) ?? "",
    clean,
  };
  table.markSeen(used);
  table.timer(times.end, { steady: true });
  return s;
}

function openPoints(s: State, table: Table): State {
  s.phase = "points";
  pay(s.scores, s.paid?.points ?? {});
  if (s.run) s.champion = s.run.order[0];
  if (table.pocket && s.run) table.timer(POCKET.points);
  else table.timer(s.run ? SHOW.points : OFF_SECONDS, { steady: true });
  return s;
}

/** Once everybody who is here has decided, there are two more seconds and no more. */
function settle(s: State, table: Table): State {
  const open = s.phase === "pick" ? s.picks : s.phase === "fix" ? s.fixes : null;
  if (open && !s.settling && allIn(table.seats, open)) {
    s.settling = true;
    table.timer(SETTLE_SECONDS);
  }
  return s;
}

/* ------------------------------------------------------------------ */
/* The rules                                                           */
/* ------------------------------------------------------------------ */

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [z.object({ type: z.literal("pick"), racer: z.string().max(8) }), z.object({ type: z.literal("trip"), racer: z.string().max(8) }), z.object({ type: z.literal("blame"), who: z.string().max(12) })]),

  start(table) {
    const { rng, seen } = table;
    const playing = onCouch(table);
    const voice = COMMENTATORS.find((c) => !playing.has(c)) ?? COMMENTATORS[0];
    // Whoever hasn't raced for the longest time goes first, each with the bio that was read longest ago.
    const free = shuffle(RACERS.filter((r) => !playing.has(r.cast) && r.cast !== voice), rng).sort((a, b) => (seen[`run.${a.cast}`] ?? 0) - (seen[`run.${b.cast}`] ?? 0));
    const bioOf = ({ cast, bios }: Racer) => shuffle(bios, rng).sort((a, b) => (seen[bioId({ cast, bio: a })] ?? 0) - (seen[bioId({ cast, bio: b })] ?? 0))[0];
    return openPick(
      {
        phase: "pick",
        from: "pick",
        race: 1,
        field: [],
        // All of them: more people may join, or turn into one of these.
        bench: free.map((r) => ({ id: `c${r.cast}`, cast: r.cast, bio: bioOf(r) })),
        voice,
        champion: null,
        picks: {},
        fixes: {},
        tricks: {},
        favorite: null,
        say: {},
        settling: false,
        run: null,
        said: [],
        deeds: [],
        blames: {},
        replay: null,
        paid: null,
        grudges: [],
        deck: shuffleDeck(seen, rng),
        scores: zeros(table.seats),
        gone: [],
      },
      table,
    );
  },

  move(s, me, move, table) {
    if (move.type === "blame") {
      if (s.phase !== "race" || !s.run) return refuse("Save it for the next race.");
      const mine = s.picks[me];
      const trip = mine && tripOf(s.run, mine);
      if (!trip || raceTimes(s.run).at(trip.at) > (table.clock?.elapsed ?? 0) + 0.5) return refuse("Nobody has done anything to yours. Yet.");
      if (move.who === me) return refuse("It wasn't you. It's your racer.");
      if (!table.seats.some((x) => x.id === move.who)) return refuse("Blame somebody in the room.");
      if (s.picks[move.who] === mine) return refuse("They're on your side. This time.");
      const suspects = suspectsOf(s, mine);
      if (!suspects.includes(move.who)) return refuse("They never chose anything. It wasn't them.");
      if (suspects.length === 1) return refuse("Nobody else could have done it. No need to guess.");
      s.blames[me] = move.who;
      return s;
    }
    const now = s.phase === "lock" ? s.from : s.phase;
    if (move.type === "pick") {
      if (now !== "pick") return refuse("The gate is shut. You had your pick.");
      if (!s.field.some((r) => r.id === move.racer)) return refuse("That one isn't running today.");
      s.picks[me] = move.racer;
    } else {
      if (now !== "fix") return refuse(now === "pick" ? "Pick a racer first." : "Too late, they're running.");
      if (move.racer !== "nobody") {
        if (!s.field.some((r) => r.id === move.racer)) return refuse("That one isn't running today.");
        if (s.picks[me] === move.racer) return refuse("That one is yours. Trip somebody else's.");
      }
      s.fixes[me] = move.racer;
    }
    return settle(s, table);
  },

  timeout(s, table) {
    switch (s.phase) {
      case "pick":
      case "fix":
        return lock(s, table);
      case "lock":
        if (s.from === "fix") return openRace(s, table);
        return Object.keys(s.picks).length ? openDeal(s, table) : openPoints(s, table);
      case "deal":
        return table.pocket ? openTalk(s, table) : openFix(s, table);
      case "talk":
        return openFix(s, table);
      case "race":
        return openReplay(s, table);
      case "replay":
        return openPoints(s, table);
      case "points":
        if (s.race >= RACES) {
          s.phase = "over";
          return s;
        }
        s.race++;
        return openPick(s, table);
      case "over":
        return s;
    }
  },

  // Somebody left, and everybody else may have been waiting for just them.
  roster(s, table) {
    s.gone = table.seats.filter((x) => x.gone).map((x) => x.id);
    return settle(s, table);
  },

  view(s, me) {
    const { phase } = s;
    const picked = phase !== "pick" && !(phase === "lock" && s.from === "pick");
    const ran = s.run !== null && (phase === "race" || phase === "replay" || phase === "points" || phase === "over");
    const named = ran && phase !== "race";
    const done = phase === "points" || phase === "over";
    const times = timesOf(s.race);
    // The race and the replay are finished before they start. The TV plays them; a phone would only give them away.
    const tells = me === null || done;
    const pick = me ? s.picks[me] : undefined;
    const racing = phase === "race" && s.run !== null && pick !== undefined;
    return {
      phase,
      race: s.race,
      races: RACES,
      times,
      course: courseOf(s.race),
      prize: { first: PRIZE.first * times, second: PRIZE.second * times, clean: PRIZE.clean },
      field: s.field.map((r) => ({ ...r, name: nameOf(r.id), champion: r.id === s.champion && !done })),
      voice: s.voice,
      in: Object.keys(s.from === "fix" ? s.fixes : s.picks).sort(),
      scores: s.scores,
      ...(picked ? { backers: backersOf(s), favorite: s.favorite } : {}),
      ...(me
        ? {
            mine: {
              pick: pick ?? null,
              trick: s.tricks[me] ?? null,
              trip: s.fixes[me] ?? null,
              say: s.run ? null : (s.say[me] ?? null),
              down: racing ? s.run!.falls.filter((f) => f.runner === pick).map((f) => ({ at: raceTimes(s.run!).at(f.at), kind: f.kind })) : [],
              suspects: racing ? suspectsOf(s, pick) : [],
              blame: s.blames[me] ?? null,
            },
          }
        : {}),
      ...(ran && s.run && tells ? { run: { ...s.run, said: s.said } } : {}),
      ...(named && s.replay && tells ? { replay: s.replay } : {}),
      ...(done && s.paid ? { gained: s.paid.points } : {}),
      ...(done && !s.run ? { off: true as const } : {}),
    };
  },

  step: (s) => (s.phase === "lock" ? `${s.from}:${s.race}` : `${s.phase}:${s.race}`),

  waiting(s) {
    const ids = Object.keys(s.scores).filter((id) => !s.gone.includes(id));
    if (s.phase === "pick") return ids.filter((id) => s.picks[id] === undefined);
    if (s.phase === "fix") return ids.filter((id) => s.fixes[id] === undefined);
    return [];
  },

  scores: (s) => s.scores,

  results(s, seats) {
    return s.phase === "over" ? standings(s.scores, seats) : null;
  },

  bot: (view, me, rng) => {
    if (view.phase === "pick" && !view.mine?.pick) return { type: "pick", racer: pickOne(view.field, rng).id };
    if (view.phase === "fix" && !view.mine?.trip) return { type: "trip", racer: scheme(view, me, rng) };
    return null;
  },
});

/**
 * Whom a computer trips. Each has a temper for the night, read off its own id,
 * so that a table of computers doesn't all do the same thing: one hunts the
 * favorite, one hunts whoever is ahead, one hits anybody, one mostly behaves.
 */
function scheme(view: View, me: PlayerId, rng: Rng): Fix {
  const backers = view.backers ?? {};
  const mine = view.mine?.pick ?? null;
  const rivals = view.field.map((r) => r.id).filter((id) => id !== mine && backers[id]?.length);
  const temper = [...me].reduce((n, c) => n + c.charCodeAt(0), 0) % 4;
  // Whoever has the favorite has the least to gain from a banana.
  if (!rivals.length || rng() < (temper === 3 ? 0.6 : 0.15) + (mine === view.favorite ? 0.25 : 0)) return "nobody";
  const points = (id: RunnerId) => Math.max(...backers[id].map((p) => view.scores[p] ?? 0));
  const top = Math.max(...rivals.map(points));
  const weights = rivals.map((id) => 1 + (temper === 0 && id === view.favorite ? 2 : 0) + (temper === 1 && top > 0 && points(id) === top ? 2 : 0));
  let at = rng() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < rivals.length; i++) if ((at -= weights[i]) < 0) return rivals[i];
  return rivals[randInt(rng, rivals.length)];
}
