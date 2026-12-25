"use client";

/**
 * One More Door: a heist down a corridor of five doors, seen from the side.
 * The way out is on the left, the next door on the right, and the crew stands
 * in between. On top of the door sleeps the alarm: the bigger the risk, the
 * worse it sleeps.
 *
 * The whole game is one scene that stays up from the first door to the last.
 * Choosing and finding out only move people about in it, so the room sees who
 * dashes off and who is still standing there.
 */

import { DOORS } from "@/game/constants";
import { doorRisk } from "@/game/scoring";
import { doorLoot, doorStart } from "@/game/twists";
import type { Beat, DoorsView, PlayerId, RoundView } from "@/game/types";
import { Character, type Mood } from "@/components/cast/Character";
import { AlarmArt, BagArt, CoinArt, sleepFor, VaultHoard, VaultLeaf, type AlarmSleep } from "@/components/props";
import { cx, fmt } from "@/components/ui";
import { Clock, Name, Names, PhoneCue, sizeFor, Stamp, useCountUp, useTv, vars } from "./bits";
import { BEAT_TIMING } from "../timing";
import { Scores } from "./Scores";
import { Behind, ems, InFront, plates, spread, useCues, type Plate, type Spot } from "./layers";
import "./doors.css";

type DoorsRoundView = RoundView & DoorsView;
type Turn = Extract<Beat, { t: "doorsTurn" }>;

const COUNT = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const LAST = DOORS.loot.length - 1;

/** What everybody still inside is carrying when they reach this door. */
function carried(round: DoorsRoundView, door: number): number {
  let bag = doorStart(round.twist);
  for (let i = 0; i < door; i++) bag += doorLoot(i, round.twist);
  return bag;
}

/* ------------------------------------------------------------------ */
/* Who stands where                                                    */
/* ------------------------------------------------------------------ */

const BIGGEST = 12.4;
/** Where the crew's part of the corridor ends. */
const DOOR_FROM = 51;

/** Too many for the pavement: they stand close together, like on a team photo. */
function huddle(ids: readonly PlayerId[], from: number, to: number): Map<PlayerId, Spot> {
  const spots = new Map<PlayerId, Spot>();
  const cols = Math.ceil(ids.length / 2);
  const pitch = Math.min(4.4, (to - from - 3) / (cols - 0.5));
  const start = (from + to - (cols - 0.5) * pitch) / 2;
  ids.forEach((id, i) => {
    const back = i >= cols;
    spots.set(id, { x: start + ((i % cols) + (back ? 0.5 : 0)) * pitch, y: back ? 3.4 : 0, size: 5.4, room: 0 });
  });
  return spots;
}

/**
 * How wide the way out stands open: a glimpse of the street until somebody
 * uses it, most of the screen once everybody has. `each` is what one person
 * out there would like to have.
 */
function streetFor(out: number, inside: number, each: number): number {
  if (inside === 0) return DOOR_FROM;
  if (out === 0) return 7;
  // What the ones who are still in can spare.
  const spare = DOOR_FROM - Math.min(5, inside) * 10;
  return Math.max(Math.min(11, 7 + out * 4), Math.min(out * each + 1, spare, 32));
}

/* ------------------------------------------------------------------ */
/* The crew                                                            */
/* ------------------------------------------------------------------ */

type Loot = { from: number; to: number } | "none" | "lost";

/** The number on a sack. It runs up when more goes in. */
function Printed({ from, to }: { from: number; to: number }) {
  const { calm } = useTv();
  return <>{fmt(useCountUp(from, to, { calm, delay: 450, duration: 650 }))}</>;
}

function Sack({ loot, most, size, room }: { loot: Exclude<Loot, "none">; most: number; size: number; room: number }) {
  if (loot === "lost") {
    return (
      <span className="vault-sack" style={{ fontSize: `${size * 0.6}rem`, left: `${size * 0.12}rem` }}>
        <BagArt empty className="vault-spill" />
      </span>
    );
  }
  const text = fmt(loot.to);
  // How wide the number is, in ems of the display face.
  const letters = [...text].reduce((sum, c) => sum + (c === "," ? 0.3 : 0.68), 0);
  // Never so fat that the next one along stands in front of the number: then it slides in front of its own carrier.
  const free = Math.max(room - size * 0.37, size * 0.5);
  const width = Math.min(Math.max(size * (0.44 + 0.26 * Math.min(1, loot.to / most)), letters * 1.9), Math.max(free, Math.min(letters * 1.92, free + size * 0.42)));
  const print = Math.min(2.7, (width * 0.78) / letters);
  const grew = loot.to > loot.from;
  return (
    <span className="vault-sack" style={{ fontSize: `${width}rem`, left: `${size * 0.1 - Math.max(0, width - free)}rem` }}>
      <span key={loot.to} className={cx("block", grew && "vault-fill")}>
        <BagArt />
        {print >= 1.3 && (
          <span className="vault-print" style={{ fontSize: `${print}rem` }}>
            <Printed from={loot.from} to={loot.to} />
          </span>
        )}
      </span>
    </span>
  );
}

function Thief({
  id,
  at,
  plate,
  loot,
  most,
  mood,
  tick,
  double,
  running,
  late = 0,
  dim,
}: {
  id: PlayerId;
  at: Spot;
  /** Where there is no room for names there is none. */
  plate: Plate | undefined;
  loot: Loot;
  /** As full as a sack gets. */
  most: number;
  mood: Mood;
  /** Has chosen. */
  tick?: boolean;
  /** The underdog: what is on their sack has been doubled. */
  double?: boolean;
  running?: boolean;
  /** Seconds before they set off. */
  late?: number;
  dim?: boolean;
}) {
  const { who } = useTv();
  const p = who(id);
  const delay = { transitionDelay: `${late}s` };
  return (
    <li className="vault-thief" style={{ transform: `translate(${at.x}rem, ${-at.y}rem)`, zIndex: 9 - Math.round(at.y / 3), ...delay }}>
      <span className={cx("vault-body", dim && "is-dim")} style={{ transform: `scale(${at.size / BIGGEST})`, ...delay }}>
        <span className={cx("block", running && "vault-run")} style={{ animationDelay: `${late}s` }}>
          <Character index={p.avatar} mood={p.connected || mood !== "think" ? mood : "asleep"} style={{ fontSize: `${BIGGEST}rem` }} />
        </span>
      </span>
      {loot !== "none" && at.room > 0 && <Sack loot={loot} most={most} size={at.size} room={at.room} />}
      {tick && (
        <span className="vault-tick animate-pop" style={{ bottom: `${at.size * 0.68}rem`, left: `${at.size * 0.27}rem` }}>
          <span aria-hidden>✓</span>
          <span className="sr-only">has chosen</span>
        </span>
      )}
      <span className={plate ? "vault-name plate" : "sr-only"} style={plate && { width: `${plate.width.toFixed(2)}rem`, fontSize: `${plate.size.toFixed(2)}rem` }}>
        <span className="truncate">{p.name}</span>
        {double && <span className="text-gold">×2</span>}
      </span>
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* The corridor                                                        */
/* ------------------------------------------------------------------ */

/** Outside: a street at night, seen through the way out. Its right edge is the way out; the rest is always there, behind the wall. */
function Street({ width, tall }: { width: number; tall: boolean }) {
  return (
    <div className="vault-street" data-tall={tall || undefined} style={{ transform: `translateX(${width + 2}rem)` }}>
      <svg viewBox="0 0 960 304" aria-hidden className="vault-night" preserveAspectRatio="xMaxYMax slice">
        <path d="M0 0h960v304H0z" fill="#1b2b63" />
        <circle cx="700" cy="66" r="25" fill="#fff3d6" />
        <path d="M0 304V150h60v-40h70v60h60V80h80v90h50v-50h90v70h60V96h70v80h70v-46h80v60h60V110h70v80h60v-30h80v144z" fill="#111d49" />
        <path d="M220 104h12v14h-12zM244 104h12v14h-12zM220 132h12v14h-12zM556 120h12v14h-12zM580 146h12v14h-12zM830 134h12v14h-12zM806 160h12v14h-12zM96 134h12v14H96z" fill="#ffcc3d" opacity=".75" />
        <path d="M0 268h960v40H0z" fill="#2c3f7f" />
      </svg>
      <span className="vault-jamb" />
      <span className="vault-exit">Exit</span>
    </div>
  );
}

function VaultDoor({ door, loot, alone, pose, lit }: { door: number; loot: number; alone: boolean; pose: "shut" | "ajar" | "open"; lit: "gold" | "red" }) {
  return (
    <div className="vault-door">
      <div className="vault-frame">
        <VaultHoard door={door} className="vault-hoard" style={vars({ "--hoard": lit === "red" ? "#5b0c24" : "#8a5a08" })} />
        <div className="vault-leaf" data-pose={pose}>
          <VaultLeaf door={door} />
          <p className="vault-plaque">
            +{fmt(loot)}
            {!alone && <small> each</small>}
          </p>
        </div>
      </div>
    </div>
  );
}

/** All five at a glance: what is behind each, and how far they've got. */
function Plan({ round, door, mult }: { round: DoorsRoundView; door: number; mult: number }) {
  return (
    <ol className="vault-plan" aria-label={`Door ${door + 1} of ${DOORS.loot.length}`}>
      {DOORS.loot.map((_, i) => {
        const state = i < door ? "done" : i === door ? "now" : "ahead";
        return (
          <li key={i} data-state={state} aria-current={i === door ? "step" : undefined} style={{ borderWidth: `${0.14 + i * 0.05}rem` }}>
            {state === "done" ? <span aria-label="cleared">✓</span> : fmt(doorLoot(i, round.twist) * mult)}
          </li>
        );
      })}
    </ol>
  );
}

/** Loot on its way from the door to everybody's bag. */
function Pour({ to }: { to: Spot[] }) {
  const { calm } = useTv();
  if (calm || !to.length) return null;
  return (
    <span aria-hidden>
      {Array.from({ length: 18 }, (_, i) => {
        const at = to[i % to.length];
        return (
          <span
            key={i}
            className="vault-coin"
            style={{ animationDelay: `${(i * 0.045).toFixed(2)}s`, ...vars({ "--dx": `${(at.x + at.size * 0.4 - 61 + ((i * 37) % 5) - 2).toFixed(1)}rem`, "--dy": `${(6 - at.y - ((i * 13) % 3)).toFixed(1)}rem`, "--up": `${-7 - ((i * 29) % 7)}rem` }) }}
          >
            <CoinArt className="vault-coin-fall" style={{ fontSize: `${2 + ((i * 17) % 3) * 0.4}rem`, animationDelay: `${(i * 0.045).toFixed(2)}s` }} />
          </span>
        );
      })}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* The scene                                                           */
/* ------------------------------------------------------------------ */

const OUTSIDE: Mood[] = ["point", "happy", "sly", "wave"];

function Heist({ round, turn }: { round: DoorsRoundView; turn: Turn | null }) {
  const { view, who } = useTv();
  const { mult, crew, twist, participants } = round;
  const door = turn?.door ?? round.door;
  // Set off, hold your breath, find out.
  const cue = useCues(view.seq, turn ? [BEAT_TIMING.doorRoll, BEAT_TIMING.doorResult] : []);
  const here = (ids: readonly PlayerId[]) => participants.filter((id) => ids.includes(id));

  const ran = turn ? here(turn.ran) : [];
  const froze = turn ? here(turn.froze) : [];
  const inside = here(turn ? turn.stayed : round.inside);
  const left = [...ran, ...froze];
  const out = participants.filter((id) => !inside.includes(id));

  const empty = inside.length === 0;
  const alone = inside.length === 1;
  // The only one who was still in there has gone as well.
  const lastOut = empty && left.length === 1;
  const landed = turn !== null && !empty && cue >= 2;
  const breath = turn !== null && !empty && cue === 1;
  const alarm = landed && turn.alarm;
  const clear = landed && !turn.alarm;
  const last = door === LAST;
  const won = clear && last;

  // The underdog's points count double in the end, so they count double in here.
  const doubled = (id: PlayerId | undefined) => id !== undefined && !!round.underdogs?.includes(id);
  const worth = (id: PlayerId | undefined) => mult * (doubled(id) ? 2 : 1);
  // One price for everybody, or the only one's own.
  const price = worth(alone ? inside[0] : lastOut ? left[0] : undefined);
  const loot = doorLoot(door, twist) * price;
  const bag = carried(round, door) * price;
  const same = alone || !inside.some(doubled);
  const risk = turn ? turn.risk : doorRisk(door, inside.length, crew, twist);
  const alone_ = doorRisk(door, 1, crew, twist);
  const sleep: AlarmSleep = alarm ? "awake" : breath ? "peeking" : clear || empty ? "deep" : sleepFor(risk);

  const label = (id: PlayerId) => who(id).name + (doubled(id) ? " ×2" : "");
  const each = Math.min(11.8, Math.max(8.8, ...out.map((id) => ems(label(id)) * 1.4 + 0.6)));
  const street = streetFor(out.length, inside.length, each);
  const outside = empty ? spread(out, 2, DOOR_FROM - 2, 11, 5) : out.length * 5.6 > street ? huddle(out, -1, street) : spread(out, 0, street - 0.4, 7.4, 5, each);
  const crewAt = spread(inside, street + 2, DOOR_FROM + (turn ? 2 : 0), BIGGEST, 5);
  const names = plates([...outside, ...crewAt], label);
  const done = new Set(round.done);

  const moodInside = (id: PlayerId): Mood => (alarm ? "shock" : clear ? "win" : breath ? "deadpan" : turn ? "think" : done.has(id) ? "sly" : "think");
  const moodOutside = (id: PlayerId, i: number): Mood => {
    if (froze.includes(id) || round.bags[id] === 0) return "sad";
    if (alarm || empty) return "win";
    if (clear) return "sad";
    if (breath) return "think";
    return ran.includes(id) ? "happy" : OUTSIDE[i % OUTSIDE.length];
  };

  return (
    <div className="vault" data-mood={alarm ? "alarm" : clear ? "clear" : breath ? "breath" : undefined}>
      <Behind>
        <div className="vault-world">
          <div className="vault-dim" data-on={breath || (alone && !turn) || undefined} />
          {alone && !landed && <Pool at={crewAt.get(inside[0])!} />}
          {breath && (
            <svg viewBox="0 0 540 310" aria-hidden className="vault-leak">
              <path d="M540 80L60 268v28l480-26z" fill="#ff9d2e" />
            </svg>
          )}
          {clear && (
            <>
              {won ? (
                <>
                  <div className="tv-wash vault-jackpot" />
                  <div className="vault-sweep" data-gold />
                  <Rain />
                </>
              ) : (
                <>
                  <div className="tv-wash vault-amber" />
                  <Glow />
                </>
              )}
            </>
          )}
          {alarm && (
            <>
              <div className="tv-wash vault-red" />
              <div className="vault-sweep" />
              <Beam over={[...crewAt.values()]} />
            </>
          )}
          <Street width={street} tall={empty} />
          <Ledge under={[...(empty ? outside : crewAt).values()]} />
          {clear && <div className="tv-wash vault-gold" />}
          <VaultDoor key={door} door={door} loot={loot} alone={alone || lastOut} pose={landed ? "open" : breath ? "ajar" : "shut"} lit={alarm ? "red" : "gold"} />
          <span className="vault-alarm" data-awake={alarm || undefined}>
            <AlarmArt sleep={sleep} />
          </span>
        </div>
      </Behind>
      {alarm && (
        <InFront>
          <div className="vault-flash" />
        </InFront>
      )}

      <Headline turn={turn} round={round} door={door} inside={inside} ran={ran} froze={froze} landed={landed} price={price} bag={bag} same={same} loot={loot} last={last} won={won} />

      {turn === null && (
        <div className="absolute top-0 right-0">
          <Clock />
        </div>
      )}

      {!empty && !alarm && !won && (
        <div className="vault-risk">
          <p className="font-display tabular leading-none font-extrabold" data-hot={risk >= 30 || undefined}>
            {risk}%
          </p>
          <p>{turn ? (!landed ? "that it wakes up" : risk >= 45 ? "and it slept" : "was the risk") : alone ? "that it wakes up" : inside.length === 2 ? "if you both stay" : `if all ${inside.length} of you stay`}</p>
          {!turn && !alone && <p className="text-mute">{alone_}% if you&apos;re alone</p>}
        </div>
      )}

      <ul className="vault-cast" aria-label="The crew">
        {participants.map((id, i) => {
          const isIn = inside.includes(id);
          const at = (isIn ? crewAt : outside).get(id)!;
          const own = (round.bags[id] ?? 0) * worth(id);
          const before = carried(round, door) * worth(id);
          const sack: Loot = isIn ? (alarm ? "lost" : { from: before, to: clear ? own : before }) : own > 0 ? { from: own, to: own } : "none";
          return (
            <Thief
              key={id}
              id={id}
              at={at}
              plate={names.get(id)}
              loot={sack}
              most={carried(round, DOORS.loot.length) * worth(id)}
              double={doubled(id)}
              mood={isIn ? moodInside(id) : moodOutside(id, i)}
              tick={isIn && !turn ? done.has(id) : undefined}
              running={left.includes(id) && cue === 0}
              late={left.includes(id) && cue === 0 ? left.indexOf(id) * 0.07 : 0}
            />
          );
        })}
        {clear && <Pour to={[...crewAt.values()]} />}
      </ul>
    </div>
  );
}

/** The vault is empty, and all of it is in the air. */
function Rain() {
  const { calm } = useTv();
  if (calm) return null;
  return (
    <span aria-hidden>
      {Array.from({ length: 34 }, (_, i) => (
        <CoinArt
          key={i}
          className="vault-rain"
          style={{ left: `${((i * 47) % 100) * 0.92 - 4}rem`, fontSize: `${1.8 + ((i * 7) % 4) * 0.5}rem`, animationDelay: `${0.2 + ((i * 31) % 40) / 10}s` }}
        />
      ))}
    </span>
  );
}

/** What comes out of an open door before the loot does. */
function Glow() {
  return (
    <svg viewBox="0 0 800 310" aria-hidden className="vault-glow">
      <g fill="#ffcc3d">
        <path d="M560 60L-700 -330V-30L560 150z" opacity=".16" />
        <path d="M560 120L-700 60V230L560 210z" opacity=".22" />
        <path d="M560 180L-700 270V370H0L560 266z" opacity=".3" />
      </g>
    </svg>
  );
}

/** What the back row of a big crew stands on. */
function Ledge({ under }: { under: Spot[] }) {
  const back = under.filter((s) => s.y > 0);
  if (!back.length) return null;
  const from = Math.min(...back.map((s) => s.x - s.room * 0.6)) + 2;
  const to = Math.max(...back.map((s) => s.x + s.room * 0.62)) + 2;
  return <div className="vault-ledge" style={{ left: `${from}rem`, width: `${to - from}rem`, height: `${back[0].y + 0.7}rem` }} />;
}

/** The lamp somebody is left standing under when everyone else has gone. */
function Pool({ at }: { at: Spot }) {
  return (
    <svg viewBox="0 0 200 310" aria-hidden className="vault-pool" style={{ left: `${at.x + 2 - 11}rem` }}>
      <path d="M78 -60h44L196 292H4z" fill="#fff3d6" opacity=".12" />
      <ellipse cx="100" cy="292" rx="96" ry="15" fill="#fff3d6" opacity=".2" />
    </svg>
  );
}

/** The alarm's own lamp, on everybody who is still inside. */
function Beam({ over }: { over: Spot[] }) {
  const from = Math.min(...over.map((s) => s.x - s.size * 0.62)) + 2;
  const to = Math.max(...over.map((s) => s.x + s.size * 0.75)) + 2;
  const u = (rem: number) => (rem * 10).toFixed(0);
  return (
    <svg viewBox="0 0 800 310" aria-hidden className="vault-beam">
      <path d={`M610 34L${u(from)} 283H${u(to)}L660 60z`} fill="#ffe9a8" opacity=".5" />
      <ellipse cx={u((from + to) / 2)} cy="283" rx={u((to - from) / 2)} ry="10" fill="#fff3d6" opacity=".85" />
    </svg>
  );
}

function Headline({
  turn,
  round,
  door,
  inside,
  ran,
  froze,
  landed,
  price,
  bag,
  same,
  loot,
  last,
  won,
}: {
  turn: Turn | null;
  round: DoorsRoundView;
  door: number;
  inside: PlayerId[];
  ran: PlayerId[];
  froze: PlayerId[];
  landed: boolean;
  /** What a point in the bag is worth in the end. */
  price: number;
  bag: number;
  /** Everybody inside carries the same. */
  same: boolean;
  loot: number;
  last: boolean;
  won: boolean;
}) {
  const { who } = useTv();
  const alone = inside.length === 1;
  const lone = alone ? who(inside[0]) : null;
  // The headline shares the wall with the risk.
  const fit = (words: string) => {
    const letters = words.length + (lone ? lone.name.length + (lone.doomed ? 3 : 0) : 0);
    return { fontSize: inside.length ? `${Math.min(4.4, 37.5 / (letters * 0.53)).toFixed(2)}rem` : "4.4rem" };
  };
  if (turn && landed) {
    // Two rows of people reach up to where the words are.
    const crowd = inside.length > 5;
    return (
      <div className="vault-words" key={`${door}-landed`}>
        {turn.alarm ? (
          <p className="tv-shout animate-stamp" style={crowd ? { fontSize: "6.4rem" } : undefined}>
            Alarm!
          </p>
        ) : won ? (
          <p className="tv-shout animate-stamp" data-won style={crowd ? { fontSize: "6rem" } : undefined}>
            All five!
          </p>
        ) : (
          <Stamp tone="mint" size={crowd ? 4.8 : 7} tilt="-4deg">
            Clear
          </Stamp>
        )}
        <p className={cx("vault-line animate-rise leading-tight font-extrabold", crowd ? "mt-2 text-[1.9rem]" : "mt-3 text-[2.2rem]")}>
          {turn.alarm ? (
            <>
              {alone ? <Name id={inside[0]} /> : inside.length === 2 ? "Both of them" : `All ${COUNT[inside.length] ?? inside.length} of them`} {alone ? "loses" : "lose"}{" "}
              {same ? <span className="text-gold tabular">{fmt(bag)}</span> : "everything"}.{turn.risk <= 20 && <> It was only {turn.risk}%.</>}
            </>
          ) : (
            <>
              <span className="text-gold tabular">+{fmt(loot)}</span>
              {alone ? "." : " each."} {won ? "There is nothing left to steal." : "And there's another door."}
            </>
          )}
        </p>
      </div>
    );
  }
  if (turn && inside.length === 0 && ran.length === 1 && froze.length === 0) {
    return (
      <div className="vault-words" key={`${door}-turn`}>
        <h1 className="font-display animate-drop font-extrabold" style={{ fontSize: sizeFor(who(ran[0]).name.length, [[9, 4.4], [12, 3.9]], 3.4) }}>
          <Name id={ran[0]} /> ran too.
        </h1>
        <p className="animate-rise mt-2 text-[2rem] leading-tight font-bold">
          Out with <span className="text-gold">{fmt(bag)}</span>. That door keeps its <span className="text-gold">{fmt(loot)}</span>.
        </p>
      </div>
    );
  }
  if (turn) {
    const counts = ran.length + froze.length === 0 ? "Nobody ran." : `${ran.length || "Nobody"} ran. ${inside.length} stayed.`;
    const title =
      inside.length === 0 ? (
        ran.length === 0 ? "Nobody's left." : froze.length ? `${ran.length} ran. Nobody stayed.` : "Everybody ran!"
      ) : alone ? (
        <>
          <Name id={inside[0]} /> stays.
        </>
      ) : (
        counts
      );
    return (
      <div className="vault-words" key={`${door}-turn`}>
        <h1 className="font-display animate-drop font-extrabold" style={fit(alone ? " stays." : counts)}>
          {title}
        </h1>
        {inside.length === 0 && froze.length === 0 && (
          <p className="animate-rise mt-2 text-[2rem] leading-tight font-bold">
            <span className="text-gold">{fmt(loot)} each</span>, still sitting behind that door.
          </p>
        )}
        {froze.length > 0 && (
          <p className="animate-rise text-mute mt-2 text-[1.7rem] leading-tight font-bold">
            <Names ids={froze} /> froze, and left without a bag.
          </p>
        )}
      </div>
    );
  }
  return (
    <div className="vault-words" key={`${door}-choose`}>
      <Plan round={round} door={door} mult={price} />
      <h1 className="font-display animate-drop mt-3 font-extrabold" style={fit(alone ? "Just  left." : "One more door?")}>
        {alone ? (
          <>
            Just <Name id={inside[0]} /> left.
          </>
        ) : last ? (
          "The last door."
        ) : (
          "One more door?"
        )}
      </h1>
      <PhoneCue size={1.8} className="mt-3">
        Run with {fmt(bag)}, or stay for {fmt(loot)} more?
      </PhoneCue>
    </div>
  );
}

export function DoorsRound({ round }: { round: DoorsRoundView }) {
  const { view } = useTv();
  const beat = round.step === "reveal" ? round.beats.at(-1) : undefined;
  if (beat?.t === "scores") return <Scores key={view.seq} deltas={beat.deltas} />;
  if (round.step === "reveal" && beat?.t !== "doorsTurn") return null;
  return <Heist round={round} turn={beat?.t === "doorsTurn" ? beat : null} />;
}
