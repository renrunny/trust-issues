"use client";

/**
 * Hide and Sneak: six places in one room. Everyone hides in secret and tells
 * the room a story about it; then the most suspected places are opened.
 *
 * The room stays up for the whole round. The furniture never changes places,
 * people run off, step in front of what they claim and get found in what they
 * picked, and when a place is searched it comes forward and the lights go out.
 */

import type { ReactNode } from "react";
import { hidingPlaces, POINTS } from "@/game/constants";
import type { Beat, HideView, PlayerId, RoundView } from "@/game/types";
import { Character, type Mood } from "@/components/cast/Character";
import { SpotArt, TorchArt } from "@/components/props";
import { Avatar, cx, fmt } from "@/components/ui";
import { after, Clock, Names, PhoneCue, plural, Stamp, useTv } from "./bits";
import { BEAT_TIMING } from "../timing";
import { Behind, plates, spread, useCues, type Spot } from "./layers";
import { Scores } from "./Scores";
import "./hide.css";

type HideRoundView = RoundView & HideView;
type Search = Extract<Beat, { t: "hideSearch" }>;
type Safe = Extract<Beat, { t: "hideSafe" }>;

/** What an empty hiding place has to say for itself. */
const EMPTY: Record<ReturnType<typeof hidingPlaces>[number]["id"], string> = {
  wardrobe: "Two coats. Neither of them moved.",
  curtain: "It's a window. It was always a window.",
  clock: "Only the time. It's late.",
  bed: "One sock. It isn't talking.",
  fridge: "Half a cheese. It knows nothing.",
  laundry: "Socks. So many socks.",
  sofa: "The remote! And some very old popcorn.",
};

/* ------------------------------------------------------------------ */
/* Where everything stands, in rem                                     */
/* ------------------------------------------------------------------ */

const COLUMN = 12.5;
const xOf = (spot: number) => 38 + (spot - 2.5) * COLUMN;
/** Where the furniture stands, and how wide it is. */
const FLOOR = 7.4;
const WIDE = 11.2;
/** The one that is being searched comes this much closer. */
const CLOSE = 1.72;

const LINE = 1.8;

/** Names under a piece of furniture, as many to a line as fit. A crowd ends in "and 4 more". */
function linesOf(names: string[], letters = 14, most = 3): string[] {
  const lines: string[][] = [];
  for (const name of names) {
    const last = lines.at(-1);
    if (last && [...last, name].join(", ").length <= letters) last.push(name);
    else lines.push([name]);
  }
  const shown = lines.length > most ? lines.slice(0, most - 1) : lines;
  const rest = names.length - shown.flat().length;
  return [...shown.map((line) => line.join(", ")), ...(rest ? [`and ${rest} more`] : [])];
}

/** People in front of the place each of them belongs to: big if they're alone, closer together if they aren't. */
function inFront(groups: PlayerId[][], y: number): Map<PlayerId, Spot> {
  const spots = new Map<PlayerId, Spot>();
  const most = Math.max(1, ...groups.map((g) => g.length));
  const size = most === 1 ? 9 : most === 2 ? 8 : most === 3 ? 6.8 : 5.6;
  groups.forEach((group, spot) =>
    group.forEach((id, i) => {
      const cols = Math.min(4, group.length);
      const row = Math.floor(i / 4);
      const here = Math.min(cols, group.length - row * 4);
      const pitch = Math.min(size * 0.7, 10.8 / Math.max(1, cols));
      spots.set(id, { x: Math.min(76 - size * 0.64, xOf(spot) + ((i % 4) - (here - 1) / 2) * pitch), y: y + row * 3.2, size, room: 0 });
    }),
  );
  return spots;
}

/** Up to three with room for their names, or a crowd without. */
function squeeze(ids: PlayerId[], from: number, to: number, size: number): Map<PlayerId, Spot> {
  if (ids.length <= 3) return spread(ids, from, to, size, 3, 22);
  const pitch = Math.min(5.8, (to - from - 5) / (ids.length - 1));
  return new Map(ids.map((id, i) => [id, { x: (from + to) / 2 + (i - (ids.length - 1) / 2) * pitch, y: 0, size: 7.4, room: 0 }]));
}

/* ------------------------------------------------------------------ */
/* The room                                                            */
/* ------------------------------------------------------------------ */

interface Part {
  at: Spot;
  mood: Mood;
  /** Not in the room, or not to be seen. */
  gone?: "off" | "inside";
  /** Under the name. */
  note?: ReactNode;
  late?: number;
  busy?: boolean;
}

function House({ round, beat }: { round: HideRoundView; beat: Search | Safe | null }) {
  const { view, who, calm } = useTv();
  const places = hidingPlaces(view.settings.ages);
  const { participants, step } = round;
  const says = round.says ?? {};
  const search = beat?.t === "hideSearch" ? beat : null;
  const safe = beat?.t === "hideSafe" ? beat : null;
  // First everybody runs off, those who are about to turn up no different from the rest.
  // Then they are put where they come out, unseen, and only then something opens.
  const cue = useCues(view.seq, search ? [0.9, BEAT_TIMING.hideOpen] : safe ? [0.8, 1] : []);
  const placed = cue >= 1;
  const open = search !== null && cue >= 2;
  const out = safe !== null && cue >= 2;
  const opened = round.beats.filter((b): b is Search => b.t === "hideSearch" && (safe !== null || b.no < (search?.no ?? 0))).map((b) => b.spot);

  const parts = new Map<PlayerId, Part>();
  const off = (id: PlayerId): Part => ({ at: { x: -14, y: 2.6, size: 7, room: 0 }, mood: "sly", gone: "off", late: (participants.indexOf(id) % 3) * 0.06 });
  let lists: string[][] = [];
  let lines = 1;
  /** Crowds too big for a name each. */
  const crowds: { x: number; ids: PlayerId[] }[] = [];
  /** Where the torch is held. */
  let torch: { x: number; y: number } | null = null;

  if (step === "hide") {
    const done = new Set(round.done);
    const waiting = participants.filter((id) => !done.has(id));
    const spots = spread(waiting, 2, 74, 8.6, 10, 15);
    for (const id of participants) {
      const at = spots.get(id);
      parts.set(id, at ? { at: { ...at, y: 2.4 }, mood: "think", busy: true } : off(id));
    }
  } else if (step === "seek" || safe) {
    const groups = places.map((_, spot) => (safe ? safe.safe.filter((s) => s.at === spot).map((s) => s.id) : participants.filter((id) => says[id] === spot)));
    lists = groups.map((g) => linesOf(g.map((id) => who(id).name)));
    lines = Math.max(1, ...lists.map((l) => l.length));
    // Nobody left to come out: then everybody they did find stands in line.
    const caught = safe && safe.safe.length === 0 ? spread(participants, 3, 73, 8.6, 10, 15) : null;
    const spots = caught ?? inFront(groups, lines * LINE + 0.6);
    participants.forEach((id, i) => {
      const at = spots.get(id);
      if (!at || (safe && !caught && !placed)) parts.set(id, off(id));
      else if (caught) parts.set(id, { at: { ...at, y: 2.4 }, mood: (["sad", "deadpan", "shock"] as const)[i % 3], gone: out ? undefined : "off", late: i * 0.08 });
      else if (safe) {
        const n = safe.safe.findIndex((s) => s.id === id);
        parts.set(id, { at: out ? at : { ...at, x: xOf(safe.safe[n].at), y: FLOOR + 1 }, mood: "win", gone: out ? undefined : "inside", late: out ? n * 0.3 : 0 });
      } else parts.set(id, { at, mood: "sly", late: 0.15 + ((i * 7) % 5) * 0.09 });
    });
  } else if (search) {
    const looking = squeeze(search.seekers, 0, 24, 9.6);
    const caught = squeeze(search.found, 50, 75.5, 11);
    if (search.seekers.length > 3) crowds.push({ x: 12.5, ids: search.seekers });
    if (open && search.found.length > 3) crowds.push({ x: 62.7, ids: search.found });
    const front = [...looking.values()].at(-1);
    if (front) torch = { x: front.x + front.size * 0.42, y: 2.6 + front.size * 0.42 };
    participants.forEach((id) => {
      const found = search.found.includes(id);
      const at = found ? caught.get(id)! : looking.get(id);
      if (found && !placed) parts.set(id, off(id));
      else if (found) {
        const claim = says[id];
        const quote = claim === undefined ? null : claim === search.spot ? "told you so!" : `said ${places[claim].name.toLowerCase()}`;
        parts.set(id, {
          // Two next to each other need a second line for what they said.
          at: open ? { ...at!, y: at!.room && search.found.length > 1 ? 5.9 : 4.7 } : { x: 38, y: 5, size: 4, room: 0 },
          mood: "shock",
          gone: open ? undefined : "inside",
          late: open ? search.found.indexOf(id) * 0.12 : 0,
          note: search.found.length <= 3 && quote && <span className={claim === search.spot ? "text-gold" : "text-mute"}>{quote}</span>,
        });
      } else if (at) parts.set(id, { at: { ...at, y: at.room ? 2.6 : 4.2 }, mood: open ? (search.found.length ? "win" : "sad") : "sly", late: search.seekers.indexOf(id) * 0.07 });
      else parts.set(id, off(id));
    });
  }

  // One "Told you!" for every place, over the heads of whoever had said so.
  const told = new Map<PlayerId, { dx: number; bottom: number }>();
  if (out) {
    for (const spot of places.keys()) {
      const ids = safe.safe.filter((s) => s.at === spot && safe.honest.includes(s.id)).map((s) => s.id);
      const last = ids.at(-1);
      if (last === undefined) continue;
      const at = ids.map((id) => parts.get(id)!.at);
      const own = at.at(-1)!;
      told.set(last, { dx: at.reduce((sum, a) => sum + a.x, 0) / at.length - own.x, bottom: Math.max(...at.map((a) => a.y)) - own.y + own.size * 1.14 });
    }
  }

  const names = plates([...parts].flatMap(([id, part]) => (part.gone ? [] : [[id, part.at] as [PlayerId, Spot]])), (id) => who(id).name);

  return (
    <div className="house" data-dark={search !== null || undefined}>
      <Behind>
        <div className="tv-wash house-dark" data-on={search !== null || undefined} />
        {search && (
          <svg viewBox="0 0 800 310" aria-hidden className="house-torch" data-found={(open && search.found.length > 0) || undefined}>
            {torch && <path d={`M${(torch.x + 3) * 10} ${310 - torch.y * 10}L352 6V286z`} opacity=".55" />}
            <ellipse cx="400" cy="148" rx="152" ry="150" />
          </svg>
        )}
      </Behind>

      <Heading round={round} search={search} safe={safe} open={open} />
      {beat === null && (
        <div className="absolute top-0 right-0">
          <Clock />
        </div>
      )}

      <ol className="house-row" aria-label="The hiding places">
        {places.map((spot, i) => {
          const here = search?.spot === i;
          return (
            <li
              key={spot.id}
              className="house-spot"
              data-dim={(search !== null && !here) || undefined}
              style={{ transform: here ? `translate(38rem, -3.2rem) scale(${CLOSE})` : `translate(${xOf(i)}rem, ${-FLOOR}rem)`, zIndex: here ? 1 : 0 }}
            >
              <span className={cx("block", here && !open && "house-rattle")} style={{ width: "1em", marginLeft: "-0.5em", fontSize: `${WIDE}rem` }}>
                <SpotArt spot={spot.id} open={opened.includes(i) || (here && open)} />
              </span>
              <span className="house-sign">{spot.name.replace("The ", "")}</span>
            </li>
          );
        })}
      </ol>

      <ul className="house-cast" aria-label="Everybody">
        {participants.map((id) => {
          const p = who(id);
          const part = parts.get(id) ?? off(id);
          const { at, mood, gone, note, busy } = part;
          const late = calm ? 0 : (part.late ?? 0);
          const sign = told.get(id);
          const delay = { transitionDelay: `${late}s` };
          const plate = names.get(id);
          return (
            <li key={id} className="house-one" data-gone={gone} aria-hidden={gone ? true : undefined} style={{ transform: `translate(${at.x}rem, ${-at.y}rem)`, zIndex: 20 - Math.round(at.y), ...delay }}>
              <span className="house-body" style={{ transform: `scale(${at.size / 10})`, ...delay }}>
                <span className={cx("block", busy && "house-dither")} style={{ animationDelay: `${-(participants.indexOf(id) % 4) * 0.4}s` }}>
                  <Character index={p.avatar} mood={p.connected || mood !== "think" ? mood : "asleep"} style={{ fontSize: "10rem" }} />
                </span>
              </span>
              {plate ? (
                <span className="house-name" style={{ width: `${Math.max(plate.width, at.room).toFixed(2)}rem` }}>
                  <span className="plate block truncate" style={{ fontSize: `${plate.size.toFixed(2)}rem` }}>
                    {p.name}
                  </span>
                  {note && <span className="block text-[1.5rem] leading-tight text-balance">{note}</span>}
                </span>
              ) : (
                <span className="sr-only">{p.name}</span>
              )}
              {sign && (
                <span className="house-told animate-pop" style={{ bottom: `${sign.bottom.toFixed(2)}rem`, left: `${sign.dx.toFixed(2)}rem`, ...after(late + 0.6) }}>
                  Told you!
                </span>
              )}
            </li>
          );
        })}
      </ul>

      {torch && (
        <span className="house-hand" style={{ transform: `translate(${torch.x}rem, ${-torch.y}rem) rotate(-11deg)` }}>
          <TorchArt style={{ fontSize: "4.4rem" }} />
        </span>
      )}

      {crowds.map(({ x, ids }) => (
        <p key={x} className="house-names animate-fade text-[1.5rem]" style={{ left: `${x}rem`, width: "25rem", height: "3.7rem", ...after(0.4) }}>
          {linesOf(ids.map((id) => who(id).name), 27, 2).map((text) => (
            <span key={text} className="block truncate">
              {text}
            </span>
          ))}
        </p>
      ))}

      {/* Who stands in front of what, in words. */}
      {lists.map((names, spot) =>
        names.length === 0 || (safe && !out) ? null : (
          <p key={spot} className="house-names animate-fade" style={{ left: `${xOf(spot)}rem`, height: `${lines * LINE + 0.15}rem`, ...after(0.5) }}>
            {names.map((text, i) => (
              <span key={i} className="block truncate" style={{ fontSize: names.length === 1 ? `${Math.min(2, 12 / (text.length * 0.58)).toFixed(2)}rem` : "1.5rem" }}>
                {text}
              </span>
            ))}
          </p>
        ),
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

function Heading({ round, search, safe, open }: { round: HideRoundView; search: Search | null; safe: Safe | null; open: boolean }) {
  const { view, who } = useTv();
  const places = hidingPlaces(view.settings.ages);
  if (search) {
    const spot = places[search.spot];
    const n = search.found.length;
    const pay = POINTS.hideFind * Math.min(n, POINTS.hideFindMax) * round.mult;
    return (
      <>
        <div className="house-words" key={search.no}>
          <p className="text-mute text-[1.7rem] leading-tight font-extrabold">
            Search {search.no} of {search.of}
          </p>
          <h1 className="font-display animate-drop text-[4.4rem] font-extrabold">
            {spot.name}
            {open ? "." : "…"}
          </h1>
        </div>
        {open && (
          <div className="house-verdict">
            {n > 0 ? (
              <>
                <Stamp tone="coral" size={5} tilt="-4deg">
                  Found!
                </Stamp>
                <p className="animate-rise mt-2 text-[1.7rem] leading-tight font-extrabold" style={after(0.5)}>
                  <span className="text-gold">+{fmt(pay)}</span> for {search.seekers.length === 1 ? <Names ids={search.seekers} /> : "everyone who looked"}
                </p>
              </>
            ) : (
              <>
                <Stamp tone="mint" size={5} tilt="-3deg">
                  Empty
                </Stamp>
                <p className="animate-rise mt-3 text-[2.2rem] leading-tight font-extrabold text-balance" style={after(0.4)}>
                  {EMPTY[spot.id]}
                </p>
              </>
            )}
          </div>
        )}
      </>
    );
  }
  if (safe) {
    const { honest, decoys, exposed } = safe;
    const n = safe.safe.length;
    const nobody = exposed.length === round.participants.length;
    const looked = round.beats.some((b) => b.t === "hideSearch");
    const title = nobody ? "Nobody hid." : n === 0 ? (exposed.length ? "They found everyone who hid." : "They found every last one of you.") : looked ? "And you never found…" : "Nobody even looked.";
    // The best liar gets a mention even if they were caught in the end.
    const [liar, sent] = Object.entries(decoys).sort((a, b) => b[1].length - a[1].length)[0] ?? [null, []];
    const line = after(0.9 + n * 0.3);
    const both = liar !== null && sent.length > 0 && honest.length > 0;
    return (
      <div className="house-words" key="safe">
        <h1 className="font-display animate-drop font-extrabold" style={{ fontSize: both ? "3.6rem" : "4.2rem" }}>{title}</h1>
        {liar && sent.length > 0 && (
          <p className="animate-rise mt-1 flex items-center gap-2 text-[1.8rem] leading-none font-bold" style={line}>
            <Avatar index={who(liar).avatar} className="text-[1.1rem]" />
            <Names ids={[liar]} /> sent
            {sent.slice(0, 5).map((id) => (
              <Avatar key={id} index={who(id).avatar} className="text-[1.1rem]" />
            ))}
            {sent.length === 1 ? <Names ids={sent} /> : plural(sent.length, "person", "people")} the wrong way.
          </p>
        )}
        {honest.length > 0 ? (
          <p className="animate-rise mt-0.5 text-[1.8rem] leading-tight font-bold" style={line}>
            {/* Their "Told you!" says who, if the names don't fit. */}
            {honest.length > 2 && round.participants.length > 6 ? <span className="text-gold">{plural(honest.length, "of you", "of you")}</span> : <Names ids={honest} className="text-gold" />} told you exactly where to look. <span className="text-gold">Double points.</span>
          </p>
        ) : nobody ? (
          <p className="animate-rise text-mute mt-1 text-[1.8rem] leading-tight font-bold" style={line}>
            Six perfectly good places, and you all just stood there.
          </p>
        ) : exposed.length > 0 ? (
          <p className="animate-rise text-mute mt-1 text-[1.8rem] leading-tight font-bold" style={line}>
            <Names ids={exposed} /> never hid at all, and just stood there.
          </p>
        ) : (
          n === 0 && !liar && <p className="animate-rise mt-1 text-[1.8rem] font-bold" style={line}>Six places to hide, and not one of them good enough.</p>
        )}
      </div>
    );
  }
  if (round.step === "seek") {
    const silent = round.participants.filter((id) => round.says?.[id] === undefined);
    const nobody = silent.length === round.participants.length;
    return (
      <div className="house-words" key="seek">
        <h1 className="font-display animate-drop text-[4.4rem] font-extrabold">{nobody ? "Nobody hid?" : "Who's telling the truth?"}</h1>
        <PhoneCue size={1.8} className="mt-2">
          {nobody ? "Have a look anyway. You never know." : silent.length === 1 ? `${who(silent[0]).name} never hid. ` : silent.length ? `${silent.length} of you never hid. ` : "They say they're here. "}
          {!nobody && `The ${round.searches} most suspected places get opened.`}
        </PhoneCue>
      </div>
    );
  }
  const all = round.participants.every((id) => round.done.includes(id));
  return (
    <div className="house-words" key="hide">
      <h1 className="font-display animate-drop text-[4.4rem] font-extrabold">{all ? "Not a soul in sight." : "Everybody hide."}</h1>
      <PhoneCue size={1.8} className="mt-2">
        Pick a place, then a story. It doesn&apos;t have to be true.
      </PhoneCue>
    </div>
  );
}

export function HideRound({ round }: { round: HideRoundView }) {
  const { view } = useTv();
  const beat = round.step === "reveal" ? round.beats.at(-1) : undefined;
  if (beat?.t === "scores") return <Scores key={view.seq} deltas={beat.deltas} />;
  if (round.step === "reveal" && beat?.t !== "hideSearch" && beat?.t !== "hideSafe") return null;
  return <House round={round} beat={beat?.t === "hideSearch" || beat?.t === "hideSafe" ? beat : null} />;
}
