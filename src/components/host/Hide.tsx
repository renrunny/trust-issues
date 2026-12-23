"use client";

/**
 * Hide and Sneak: six places in one room. Everyone hides in secret and tells
 * the room a story about it; then the most suspected places are opened.
 */

import type { ReactNode } from "react";
import { HIDE, hidingPlaces, POINTS } from "@/game/constants";
import type { Beat, HideView, PlayerId, RoundView } from "@/game/types";
import { SpotArt } from "@/components/props";
import { cx, fmt } from "@/components/ui";
import { Actor, after, Mini, Names, PhoneCue, plural, Stamp, TimedHead, useLater, useTv, vars } from "./bits";
import { BEAT_TIMING } from "./hooks";
import { castSize } from "./Memo";
import { Scores } from "./Scores";

type HideRoundView = RoundView & HideView;
type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;

/** The six places along the wall, with whatever belongs under each. */
function Room({
  size = 9.6,
  opened = [],
  bright,
  under,
}: {
  size?: number;
  opened?: readonly number[];
  /** The only one lit, if the room has gone dark. */
  bright?: number;
  under?: (spot: number) => ReactNode;
}) {
  const { view } = useTv();
  return (
    <ul className="hide-room grid grid-cols-6 items-end" aria-label="The hiding places">
      {hidingPlaces(view.settings.ages).map((spot, i) => (
        <li
          key={spot.id}
          className="flex min-w-0 flex-col items-center gap-1"
          style={{ opacity: bright === undefined || bright === i ? 1 : 0.35, transition: "opacity 0.4s" }}
        >
          <SpotArt spot={spot.id} open={opened.includes(i)} style={{ fontSize: `${size}rem` }} />
          <span className="tv-placard px-3 text-[1.35rem] leading-tight font-extrabold">{spot.name.replace("The ", "")}</span>
          {under && <span className="flex min-h-[7.6rem] w-full flex-col items-center gap-1 pt-1">{under(i)}</span>}
        </li>
      ))}
    </ul>
  );
}

function HideStep({ round }: { round: HideRoundView }) {
  const done = new Set(round.done);
  const waiting = round.participants.filter((id) => !done.has(id));
  const size = castSize(Math.max(4, round.participants.length), 6.4);
  return (
    <div className="flex flex-1 flex-col gap-3">
      <TimedHead>
        <h1 className="font-display animate-drop text-[4.8rem] font-extrabold">Everybody hide.</h1>
        <p className="mt-1 text-[1.9rem] leading-snug font-bold">
          Then tell the room where you are. <strong className="text-coral">Nobody said it has to be true.</strong>
        </p>
      </TimedHead>
      <div className="my-auto">
        <Room />
      </div>
      <div className="flex min-h-[9.5rem] items-end justify-between gap-6">
        <PhoneCue size={1.9} className="mb-4 shrink-0">
          Pick your place. Pick your story.
        </PhoneCue>
        <ul className="flex items-end" aria-label="Still out in the open">
          {waiting.map((id) => (
            <li key={id} className="hide-scurry min-w-0">
              <Actor id={id} size={size} nameSize={1.25} mood="think" />
            </li>
          ))}
          {waiting.length === 0 && <li className="font-display text-mint mb-4 text-[2.4rem] font-extrabold">Not a soul in sight.</li>}
        </ul>
      </div>
    </div>
  );
}

function SeekStep({ round }: { round: HideRoundView }) {
  const says = round.says ?? {};
  const silent = round.participants.filter((id) => says[id] === undefined);
  const busiest = Math.max(1, ...HIDE.spots.map((_, i) => round.participants.filter((id) => says[id] === i).length));
  const many = busiest > 4;
  return (
    <div className="flex flex-1 flex-col gap-3">
      <TimedHead>
        <h1 className="font-display animate-drop text-[4.8rem] font-extrabold">Who&apos;s telling the truth?</h1>
        <p className="mt-1 text-[1.9rem] leading-snug font-bold">
          This is where they <em>say</em> they are. The {plural(round.searches, "place")} you suspect most get searched.
        </p>
      </TimedHead>
      <div className="my-auto">
        <Room
          size={9}
          under={(spot) => {
            const here = round.participants.filter((id) => says[id] === spot);
            return here.length === 0 ? (
              <span className="text-mute mt-1 text-[1.3rem] font-bold">nobody says so</span>
            ) : (
              <span className="flex flex-wrap items-start justify-center gap-x-2 gap-y-1">
                {here.map((id, k) => (
                  <Claim key={id} id={id} at={k} small={many} />
                ))}
              </span>
            );
          }}
        />
      </div>
      <div className="flex items-center gap-5">
        <PhoneCue size={1.9}>Argue. Then pick where to look.</PhoneCue>
        {silent.length > 0 && (
          <p className="text-mute text-[1.4rem] font-bold">
            <Names ids={silent} /> never hid at all.
          </p>
        )}
      </div>
    </div>
  );
}

function Claim({ id, at, small }: { id: PlayerId; at: number; small?: boolean }) {
  const { who } = useTv();
  return (
    <span className="animate-pop stagger flex w-[5.6rem] flex-col items-center" style={vars({ "--i": at + 2 })}>
      <Mini id={id} size={small ? 1.3 : 1.7} mood="sly" />
      <span className="line-clamp-2 max-w-full text-center text-[1.2rem] leading-none font-bold">{who(id).name}</span>
    </span>
  );
}

function SearchBeat({ round, beat }: { round: HideRoundView; beat: BeatOf<"hideSearch"> }) {
  const T = BEAT_TIMING;
  const open = useLater(T.hideOpen);
  const places = hidingPlaces(useTv().view.settings.ages);
  const spot = places[beat.spot];
  const earlier = round.beats.filter((b): b is BeatOf<"hideSearch"> => b.t === "hideSearch" && b.no < beat.no).map((b) => b.spot);
  const found = beat.found;
  const size = castSize(Math.max(3, found.length), 10);
  return (
    <div className="flex flex-1 flex-col gap-2">
      <p className="tv-eyebrow">
        Search {beat.no} of {beat.of}
      </p>
      <h1 className="font-display animate-drop text-[4.4rem] font-extrabold">
        {spot.name}
        {open ? "." : "…"}
      </h1>
      <div className="grid flex-1 grid-cols-[24rem_minmax(0,1fr)] items-center gap-8">
        <div className="flex flex-col items-center gap-2">
          <span className={cx("block", !open && "hide-rattle")}>
            <SpotArt spot={spot.id} open={open} style={{ fontSize: "20rem" }} />
          </span>
          <p className="flex flex-wrap items-center justify-center gap-1 text-[1.35rem] font-bold">
            <span className="text-mute">Searched by</span>
            {beat.seekers.map((id) => (
              <Mini key={id} id={id} size={1.4} mood={open ? (found.length ? "win" : "sad") : "sly"} />
            ))}
          </p>
        </div>
        <div className="flex min-h-[18rem] flex-col justify-center">
          {open &&
            (found.length > 0 ? (
              <div className="flex flex-col gap-3">
                <ul className="flex items-end justify-center" aria-label="Found">
                  {found.map((id, i) => (
                    <li key={id} className="hide-out min-w-0" style={after(i * 0.12)}>
                      <Actor
                        id={id}
                        size={size}
                        mood="shock"
                        note={
                          round.says?.[id] !== undefined ? (
                            <span className="text-mute text-[1.25rem] leading-tight font-bold">
                              {round.says[id] === beat.spot ? "told you so" : `“${places[round.says[id]].in}”`}
                            </span>
                          ) : null
                        }
                      />
                    </li>
                  ))}
                </ul>
                <div className="flex items-center justify-center gap-5">
                  <Stamp tone="coral" at={0.35} size={3.2} tilt="-4deg">
                    Found
                  </Stamp>
                  {beat.seekers.length > 0 && (
                    <p className="animate-rise text-[1.6rem] font-extrabold" style={after(0.7)}>
                      <span className="text-mint">+{fmt(POINTS.hideFind * Math.min(found.length, POINTS.hideFindMax) * round.mult)}</span> to everyone who looked
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 text-center">
                <Stamp tone="mint" size={4} tilt="-3deg">
                  Empty
                </Stamp>
                <p className="animate-rise font-display text-[2.4rem] font-extrabold" style={after(0.4)}>
                  One sock. No suspects.
                </p>
              </div>
            ))}
        </div>
      </div>
      <div className="flex items-center justify-center gap-4" aria-hidden>
        {places.map((s, i) => (
          <SpotArt key={s.id} spot={s.id} open={earlier.includes(i) || (i === beat.spot && open)} style={{ fontSize: "3.4rem", opacity: i === beat.spot || earlier.includes(i) ? 1 : 0.45 }} />
        ))}
      </div>
    </div>
  );
}

function SafeBeat({ beat }: { beat: BeatOf<"hideSafe"> }) {
  const places = hidingPlaces(useTv().view.settings.ages);
  const { safe, honest, decoys, exposed } = beat;
  const n = safe.length;
  const size = castSize(Math.max(3, n), 10);
  // The best liar gets a mention even if they were caught in the end.
  const [liar, sent] = Object.entries(decoys).sort((a, b) => b[1].length - a[1].length)[0] ?? [null, []];
  return (
    <div className="flex flex-1 flex-col gap-3">
      <h1 className="font-display animate-drop text-[4.4rem] font-extrabold">{n === 0 ? "They found every last one of you." : "And still hiding…"}</h1>
      {n > 0 && (
        <ul className="my-auto flex items-end justify-center" aria-label="Never found">
          {safe.map(({ id, at }, i) => (
            <li key={id} className="hide-out min-w-0" style={{ ...after(0.6 + i * 0.35), paddingInline: `${size * 0.14}rem` }}>
              <span className="relative flex flex-col items-center">
                {/* Stepping out of wherever it was. */}
                <SpotArt spot={places[at].id} open className="absolute left-1/2 -translate-x-1/2" style={{ fontSize: `${size * 1.25}rem`, bottom: "4.4rem" }} />
                <Actor
                  id={id}
                  size={size * 0.9}
                  mood="win"
                  className="relative"
                  note={
                    <span className={cx("text-[1.3rem] leading-tight font-extrabold", honest.includes(id) ? "text-gold" : "text-mint")}>
                      {honest.includes(id) ? "told you!" : places[at].in}
                    </span>
                  }
                />
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="animate-rise flex flex-col gap-1 text-[1.7rem] leading-snug font-bold" style={after(0.8 + n * 0.35)}>
        {honest.length > 0 && (
          <p>
            <Names ids={honest} className="text-gold" /> told you exactly where to look. <span className="text-gold">Double points.</span>
          </p>
        )}
        {liar && sent.length > 0 && (
          <p>
            <Names ids={[liar]} /> sent {sent.length === 1 ? <Names ids={sent} /> : plural(sent.length, "person", "people")} to the wrong place.
          </p>
        )}
        {exposed.length > 0 && (
          <p className="text-mute">
            <Names ids={exposed} /> never picked a hiding place, and just stood there.
          </p>
        )}
        {n === 0 && !liar && <p className="text-mute">Six places to hide. Not one of them good enough.</p>}
      </div>
    </div>
  );
}

export function HideRound({ round }: { round: HideRoundView }) {
  const { view } = useTv();
  if (round.step === "hide") return <HideStep round={round} />;
  if (round.step === "seek") return <SeekStep round={round} />;
  const beat = round.beats.at(-1);
  if (!beat) return null;
  if (beat.t === "scores") return <Scores key={view.seq} deltas={beat.deltas} />;
  if (beat.t === "hideSearch") return <SearchBeat key={view.seq} round={round} beat={beat} />;
  if (beat.t === "hideSafe") return <SafeBeat key={view.seq} beat={beat} />;
  return null;
}
