"use client";

/** What the night will be remembered for: the envelope, the line of the night, and who did what to whom. */

import type { Beat, Bond, BondKind, PublicPlayer } from "@/game/types";
import { Character, type Mood } from "@/components/cast/Character";
import { ParcelArt } from "@/components/props";
import { BlankPrompt, cx } from "@/components/ui";
import { after, ems, fitLines, sizeFor, useLater, useTv, vars } from "./bits";
import { FINALE_TIMING } from "../timing";
import { ChipArt, DaggerArt, Envelope, HeartArt, ScoreCard, TorchArt } from "./FinaleArt";
import { Bubble, PollyNow } from "./host-voice";
import "./finale.css";

type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;

/** Where card number `i` of `n` stands in the envelope, and how it leans. */
export function fan(i: number, n: number): Record<`--${string}`, string> {
  const at = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
  const reach = n === 1 ? 0 : n === 2 ? 17 : n === 3 ? 27 : 34;
  return { "--x": `${50 + at * reach}%`, "--tilt": `${(at * (n > 4 ? 9 : 7)).toFixed(1)}deg` };
}

/** "Ana", "Ana and Bo", "Ana, Bo and Cy". Without the skulls: this is a sentence, not a scoreboard. */
export function listOf(names: readonly string[]): string {
  return names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/* ------------------------------------------------------------------ */
/* The envelope                                                        */
/* ------------------------------------------------------------------ */

const ONLOOKERS: Mood[] = ["shock", "think", "sly", "deadpan", "happy"];

/** While this is on stage, the strip along the bottom keeps its scores to itself (see finale.css). */
export const SealedStrip = () => <span data-scores-sealed hidden />;

/** The scores of the last round go in, and nobody gets to see them. */
export function SealedBeat() {
  const { view } = useTv();
  const cast = view.players.filter((p) => p.role === "player");
  // The last round isn't in these scores yet, so this is where things stood before it.
  const best = Math.max(0, ...cast.map((p) => p.score));
  const ahead = best > 0 ? cast.filter((p) => p.score === best).map((p) => p.name) : [];
  const n = cast.length;
  const card = n <= 4 ? 0.23 : n <= 6 ? 0.2 : 0.165;
  const shut = useLater(1.6);
  return (
    <div className="grid flex-1 grid-cols-[46rem_minmax(0,1fr)] items-end gap-3">
      {shut && <SealedStrip />}
      <div className="relative flex h-full flex-col items-center justify-end">
        <div className="absolute inset-x-0 top-0 text-center">
          <h1 className="font-display animate-drop text-[4.3rem] font-extrabold whitespace-nowrap" style={after(2.2)}>
            The scores are sealed.
          </h1>
          <p className="animate-fade mt-1 text-[1.8rem] font-bold text-balance" style={after(3)}>
            {ahead.length === 0 || ahead.length > 3 || ahead.length === n ? (
              "Anybody could have won this."
            ) : (
              <>
                Before that last round, {listOf(ahead)} {ahead.length > 1 ? "were" : "was"} winning. <span className="text-gold">Before.</span>
              </>
            )}
          </p>
        </div>
        <Envelope state="closing" style={{ fontSize: "31rem" }}>
          {cast.map((p, i) => (
            <span key={p.id} className="env-slot" style={{ fontSize: `${card}em`, ...vars({ ...fan(i, n), "--at": `${0.85 + i * (0.3 / n)}s` }) }}>
              <ScoreCard avatar={p.avatar} mood={ONLOOKERS[i % ONLOOKERS.length]} className="animate-rise stagger" style={vars({ "--i": i, "--step": "30ms" })} />
            </span>
          ))}
        </Envelope>
      </div>
      <div className="flex flex-col items-center">
        <div className="flex min-h-[8rem] items-end pb-3">
          <Bubble tail="down" className="max-w-[25rem] text-center text-[1.75rem]" />
        </div>
        <PollyNow style={{ fontSize: "16rem" }} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The line of the night                                               */
/* ------------------------------------------------------------------ */

/** The line lands with the laugh, and only then does anybody take a bow. */
const { quoteLine: LINE_AT, quoteAuthor: AUTHOR_AT } = FINALE_TIMING;

/** "A goose" becomes "a goose". "TV dinners for a year" stays as it is. */
const midSentence = (name: string) => (/^[A-Z][A-Z]/.test(name) || /^I\b/.test(name) ? name : name[0].toLowerCase() + name.slice(1));

function verdictOn(q: BeatOf<"quote">): string {
  const all = q.n >= q.of;
  switch (q.kind) {
    case "lie":
      return all ? "fooled everybody" : `fooled ${q.n} of ${q.of}`;
    case "joke":
      return all ? "got everybody's vote" : `got ${q.n} of ${q.of} votes`;
    case "pitch":
      return all ? "sold it to everybody" : `sold it to ${q.n} of ${q.of}`;
  }
}

/** Hung on the wall like the masterpiece it is. */
export function QuoteBeat({ beat }: { beat: BeatOf<"quote"> }) {
  const { who } = useTv();
  const signed = useLater(AUTHOR_AT);
  const crowd = beat.by.length;
  const by = listOf(beat.by.map((id) => who(id).name));
  // Nobody wants to read MARSHMALL and then OWS.
  const longest = beat.text.split(/\s+/).reduce((a, b) => (ems(b) > ems(a) ? b : a), "");
  return (
    <div className="grid flex-1 grid-cols-[minmax(0,1fr)_21rem] items-end gap-6">
      <div className="fin-hung animate-drop my-auto">
        <h1 className="font-display text-gold mb-2 text-[3.2rem] font-extrabold">The line of the night</h1>
        <figure className="fin-frame">
          <div className="fin-canvas min-h-[14.5rem] gap-3 px-8 py-4">
            <p className="animate-fade leading-snug font-bold text-balance" style={{ fontSize: beat.prompt.length > 90 ? "1.6rem" : "1.9rem", ...after(0.4) }}>
              {beat.kind === "pitch" ? <>For sale: {midSentence(beat.prompt)}</> : beat.prompt.includes("__") ? <BlankPrompt prompt={beat.prompt} /> : beat.prompt}
            </p>
            <blockquote
              className="font-display fin-slap font-extrabold text-balance [overflow-wrap:anywhere]"
              style={{
                lineHeight: 1.04,
                fontSize: `min(${sizeFor(
                  beat.text.length,
                  [
                    [14, 6.6],
                    [24, 5.4],
                    [40, 4.3],
                    [56, 3.6],
                  ],
                  3.2,
                )}, ${fitLines([`“${longest}”`], 43, 6.6, 1.6)}rem)`,
                ...after(LINE_AT),
              }}
            >
              “{beat.text}”
            </blockquote>
          </div>
        </figure>
        <p role="status" className="flex justify-center">
          <span key={signed ? "signed" : "unsigned"} className={cx("fin-plate font-display mt-[0.9rem] min-w-[26rem] px-6 py-2 font-extrabold", signed && "fin-turn")}>
            {signed ? (
              <span className="flex max-w-[49rem] items-baseline gap-[0.5em]" style={{ fontSize: by.length > 36 ? "1.6rem" : by.length > 21 ? "1.95rem" : "2.5rem" }}>
                <span className="min-w-0 truncate">{by}</span>
                <span className="shrink-0 text-[1.65rem]">{verdictOn(beat)}</span>
              </span>
            ) : (
              <span className="text-[2.5rem] opacity-60">Artist unknown</span>
            )}
          </span>
        </p>
      </div>
      <div className="flex items-end justify-center">
        {beat.by.slice(0, 3).map((id, i) => (
          <span key={id} className="fin-enter" style={{ marginLeft: i ? "-3rem" : undefined, ...after(AUTHOR_AT + i * 0.15) }}>
            <Character index={who(id).avatar} mood="win" label={who(id).name} style={{ fontSize: crowd > 2 ? "7.2rem" : crowd > 1 ? "9.6rem" : "17rem" }} />
          </span>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Who did what to whom                                                */
/* ------------------------------------------------------------------ */

interface Act {
  /** Goes between the two names. */
  did: string;
  /** What gets said while it happens, and by which of the two. */
  says: string;
  victim?: boolean;
  from: Mood;
  to: Mood;
}

const ACTS: Record<BondKind, Act> = {
  fooled: { did: "lied to", says: "Trust me.", from: "sly", to: "shock" },
  stabbed: { did: "betrayed", says: "Oops.", from: "deadpan", to: "shock" },
  loved: { did: "cheered for", says: "Big fan.", from: "wave", to: "happy" },
  backed: { did: "bet on", says: "All in.", from: "happy", to: "win" },
  caught: { did: "saw through", says: "Oh, come on.", victim: true, from: "point", to: "shock" },
};

const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);

/** What goes from one to the other: as many of them as it happened, up to a handful. */
function Exchange({ bond, at, size }: { bond: Bond; at: number; size: number }) {
  const { view } = useTv();
  const few = Array.from({ length: Math.min(5, bond.n) }, (_, i) => i);
  switch (bond.kind) {
    case "fooled":
      return null; // Words are all it takes.
    case "stabbed":
      // Children pass each other the parcel instead.
      if (view.settings.ages === "kids") {
        return (
          <span className="bond-prop animate-pop" style={{ left: "50%", bottom: "8%", marginLeft: `${size * -0.22}rem`, ...after(at) }}>
            <ParcelArt heat={0.6} style={{ fontSize: `${size * 0.44}rem` }} />
          </span>
        );
      }
      return few.map((i) => (
        <span key={i} className="bond-prop" style={{ left: "46%", bottom: `${[44, 30, 57, 37, 51][i]}%`, rotate: `${[-6, 9, -14, 2, -10][i]}deg`, translate: `${i > 2 ? 0.6 : 0}rem`, fontSize: `${size * 0.4}rem` }}>
          <span className="bond-stab" style={after(at + i * 0.16)}>
            <DaggerArt style={{ transform: "scaleX(-1)" }} />
          </span>
        </span>
      ));
    case "loved":
      return few.map((i) => (
        <span
          key={i}
          className="bond-prop"
          style={{ left: `${41 + i * 6 + (i % 2) * 2}%`, bottom: `${70 + [0, 17, 8, 26, 14][i]}%`, rotate: `${[-14, 10, 4, -8, 16][i]}deg`, fontSize: `${size * [0.24, 0.2, 0.28, 0.18, 0.22][i]}rem` }}
        >
          <span className="bond-heart" style={after(at + i * 0.14)}>
            <HeartArt />
          </span>
        </span>
      ));
    case "backed":
      return (
        <span className="bond-prop flex flex-col-reverse" style={{ left: "50%", bottom: "2%", marginLeft: `${size * -0.17}rem`, fontSize: `${size * 0.34}rem` }}>
          {few.map((i) => (
            <span key={i} className="bond-chip" style={{ marginTop: i === few.length - 1 ? 0 : "-0.24em", translate: `${[0, 0.05, -0.04, 0.03, -0.05][i]}em`, ...after(at + i * 0.16) }}>
              <ChipArt />
            </span>
          ))}
        </span>
      );
    case "caught":
      return (
        <span className="bond-prop bond-lit" style={{ left: "41%", bottom: "8%", fontSize: `${size * 0.5}rem`, ...after(at) }}>
          <TorchArt style={after(at)} />
        </span>
      );
  }
}

function BondScene({ bond, at, size, only }: { bond: Bond; at: number; size: number; only: boolean }) {
  const { who } = useTv();
  const act = ACTS[bond.kind];
  const done = useLater(at + 0.75);
  const [from, to] = [who(bond.from), who(bond.to)];
  // The second line is the long one: "saw through Wilhelmina Mmm" has to fit a third of the screen, or half of it.
  const longest = Math.max(act.did.length + to.name.length + 1, from.name.length) * 0.54;
  const text = only ? Math.min(3.4, 37 / longest) : Math.min(2.1, 23.5 / longest);
  const person = (p: PublicPlayer, side: -1 | 1, mood: Mood) => (
    <span className="fin-enter relative flex min-w-0 flex-col items-center" style={{ zIndex: side > 0 ? 3 : 1, ...after(at + (side > 0 ? 0.12 : 0)), ...vars({ "--from": `${side * 9}rem`, "--lean": `${side * 7}deg` }) }}>
      <Character index={p.avatar} mood={mood} flip={side > 0} style={{ fontSize: `${size}rem`, marginInline: `${size * -0.06}rem` }} />
    </span>
  );
  return (
    <li className={cx("flex min-w-0", only ? "items-end justify-between gap-6" : "flex-col items-center text-center")}>
      <p className={cx("animate-rise leading-[1.12] font-bold", only && "self-center")} style={{ fontSize: `${text}rem`, ...after(at + 0.2) }}>
        <span className="block font-extrabold whitespace-nowrap">{from.name}</span>
        <span className="block whitespace-nowrap">
          <span className="text-mute">{act.did}</span> <span className="font-extrabold">{to.name}</span>
        </span>
        <span
          className="font-display text-gold animate-stamp mt-[0.14em] inline-block leading-none font-extrabold"
          style={{ fontSize: only ? "7rem" : "4.2rem", ...after(at + 0.75), ...vars({ "--stamp-tilt": "-3deg" }) }}
        >
          {times(bond.n)}
        </span>
      </p>
      {/* The figures overlap a little, so the outer two stick out by as much. */}
      <div className="bond mt-auto shrink-0" style={{ paddingInline: `${size * 0.06}rem` }}>
        {person(from, -1, act.from)}
        {person(to, 1, done ? act.to : "idle")}
        <Exchange bond={bond} at={at + 0.55} size={size} />
        <span className={cx("bond-prop tv-bubble bond-says animate-pop", act.victim && "bond-says-back")} data-tail="down" style={{ fontSize: only ? "2rem" : "1.6rem", ...after(at + (act.victim ? 1.15 : 0.45)) }}>
          {act.says}
        </span>
      </div>
    </li>
  );
}

/** Up to three pairs, one after another, doing it to each other again. */
export function BondsBeat({ beat }: { beat: BeatOf<"bonds"> }) {
  const n = beat.lines.length;
  return (
    <div className="flex flex-1 flex-col gap-3">
      <h1 className="font-display animate-drop text-[3.4rem] leading-[1.05] font-extrabold">What you did to each other</h1>
      <ul className="grid flex-1 gap-4" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {beat.lines.map((bond, i) => (
          <BondScene key={`${bond.kind}${bond.from}${bond.to}`} bond={bond} at={FINALE_TIMING.bondFirst + i * FINALE_TIMING.bondEach} size={n === 1 ? 15.6 : 10.6} only={n === 1} />
        ))}
      </ul>
    </div>
  );
}
