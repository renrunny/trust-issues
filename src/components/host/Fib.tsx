"use client";

/** Fib: write a lie, find the truth, then the reveal, one small scene per beat. The Rat lives here too. */

import { POINTS } from "@/game/constants";
import type { Beat, FibView, RoundView } from "@/game/types";
import { BlankPrompt, cx, fmt } from "@/components/ui";
import { Rat } from "@/components/cast/Rat";
import { Polly } from "@/components/cast/Polly";
import { Actor, after, Letter, Mini, Name, Names, PhoneCue, plural, sizeFor, Stamp, TimedHead, useLater, useTv, vars } from "./bits";
import { BEAT_TIMING } from "./hooks";
import { Scores } from "./Scores";

type FibRoundView = RoundView & FibView;
type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;

function CategoryPill({ round }: { round: FibRoundView }) {
  return (
    <p className="flex items-center gap-3">
      <span className="pill text-[1.4rem]">{round.category}</span>
      {round.final && <span className="pill tv-gold text-[1.4rem]">The Final Fib</span>}
    </p>
  );
}

/* ------------------------------------------------------------------ */
/* Input steps                                                         */
/* ------------------------------------------------------------------ */

function Write({ round }: { round: FibRoundView }) {
  return (
    <div className="flex flex-1 flex-col gap-6">
      <TimedHead>
        <CategoryPill round={round} />
        <h1
          className="font-display animate-rise mt-5 font-extrabold text-pretty"
          style={{ fontSize: sizeFor(round.prompt.length, [[60, 4.4], [95, 3.8], [135, 3.2]], 2.7), lineHeight: 1.12 }}
        >
          <BlankPrompt prompt={round.prompt} />
        </h1>
      </TimedHead>
      <div className="mt-auto flex flex-col items-start gap-3 pb-2">
        <PhoneCue size={2.2}>Write a lie on your phone. Make it believable.</PhoneCue>
        <p className="text-mute text-[1.4rem]">The real answer will be hiding among your lies. Fool people and you get paid.</p>
      </div>
    </div>
  );
}

function Pick({ round }: { round: FibRoundView }) {
  const options = round.options ?? [];
  const n = options.length;
  const longest = Math.max(0, ...options.map((o) => o.text.length));
  const cols = n <= 8 ? 2 : 3;
  // The biggest type that keeps every answer to one or two lines. With eleven
  // long lies on screen the letters have to shrink; phones show them too.
  const size =
    n <= 6
      ? sizeFor(longest, [[14, 2.75], [16, 2.5]], 2.15)
      : n <= 8
        ? sizeFor(longest, [[18, 2.4], [22, 2], [25, 1.8]], 1.55)
        : n === 9
          ? sizeFor(longest, [[11, 2.2], [26, 1.9]], 1.55)
          : sizeFor(longest, [[11, 2.2], [15, 1.8], [34, 1.5]], 1.35);
  return (
    <div className="flex flex-1 flex-col gap-4">
      <TimedHead clock={6}>
        <h1
          className="font-display font-extrabold text-pretty"
          style={{ fontSize: sizeFor(round.prompt.length, [[52, 2.4], [130, 2.1]], 1.8), lineHeight: 1.15 }}
        >
          <BlankPrompt prompt={round.prompt} />
        </h1>
      </TimedHead>
      <ol className="grid flex-1 auto-rows-fr gap-x-4 gap-y-[0.6rem]" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, fontSize: size }}>
        {options.map((o, i) => (
          <li key={o.id} className="tv-tile animate-pop stagger" style={{ padding: "0.3em 0.6em", ...vars({ "--i": i, "--step": "60ms" }) }}>
            <Letter i={i} />
            <span className="min-w-0 text-balance">{o.text}</span>
          </li>
        ))}
      </ol>
      <div>
        <PhoneCue size={1.5}>One of these is true. Find it on your phone, then give a ♥ to the best lie.</PhoneCue>
      </div>
    </div>
  );
}

function RatVote({ round }: { round: FibRoundView }) {
  const suspects = round.suspects ?? [];
  const many = suspects.length > 6;
  return (
    <div className="flex flex-1 flex-col gap-4">
      <TimedHead>
        <p className="tv-eyebrow" style={{ color: "var(--color-coral)" }}>
          One of you saw the real answer
        </p>
        <h1 className="font-display mt-2 flex items-center gap-5 text-[5.6rem] font-extrabold">
          <Rat style={{ fontSize: "7rem" }} /> Who was the Rat?
        </h1>
      </TimedHead>
      <ul className="my-auto flex flex-wrap items-start justify-center gap-x-8 gap-y-4" aria-label="Suspects">
        {suspects.map((id, i) => (
          <li key={id} className="animate-pop stagger" style={vars({ "--i": i })}>
            <Actor id={id} mood="sly" flip={i % 2 === 1} size={many ? 5 : 8} nameSize={many ? 1.3 : 1.7} />
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-5">
        <PhoneCue className="shrink-0 whitespace-nowrap">Accuse someone on your phone.</PhoneCue>
        <p className="text-mute text-[1.35rem] leading-snug">
          Right accusation: <strong className="text-gold">+{fmt(POINTS.ratCatch * round.mult)}</strong>. If fewer than half of you catch
          them, the Rat escapes with <strong className="text-gold">+{fmt(POINTS.ratEscape * round.mult)}</strong>.
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Reveal beats                                                        */
/* ------------------------------------------------------------------ */

/** How big a row of characters can be before it crowds the scene. */
function crowdSize(n: number): number {
  return n <= 2 ? 9.5 : n <= 4 ? 7.6 : n <= 6 ? 5.6 : 4.4;
}

function LieBeat({ beat, mult }: { beat: BeatOf<"fibLie">; mult: number }) {
  const T = BEAT_TIMING;
  const n = beat.pickers.length;
  // They walk on pleased with themselves. Then the stamp lands.
  const exposed = useLater(T.lieStamp + 0.15);
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      {/* The stamp bites the edge of the card, never the words. */}
      <div className="flex items-center justify-center">
        <p
          className="card animate-pop py-4 pr-14 pl-10 font-extrabold text-balance"
          style={{ fontSize: sizeFor(beat.text.length, [[14, 4.6], [18, 3.8], [22, 3.2]], 2.8), lineHeight: 1.08, maxWidth: "54rem" }}
        >
          {beat.text}
        </p>
        <Stamp tone="coral" at={T.lieStamp} size={4} tilt="8deg" className="relative -ml-10 shrink-0">
          Lie!
        </Stamp>
      </div>

      <div className="flex w-full items-end justify-center gap-x-12">
        <div className="flex min-w-0 flex-col items-center gap-1">
          <ul className="flex flex-wrap items-end justify-center gap-x-3 gap-y-1">
            {beat.pickers.map((id, i) => (
              <li key={id} className="animate-slide-in" style={after(T.liePickers + i * 0.12)}>
                <Actor id={id} mood={exposed ? (i % 2 ? "sad" : "shock") : "happy"} size={crowdSize(n)} nameSize={n > 6 ? 1.25 : 1.5} />
              </li>
            ))}
          </ul>
          <p className="animate-fade text-coral text-[1.8rem] leading-tight font-extrabold" style={after(T.lieStamp + 0.2)}>
            {n === 1 ? "fell for it" : `${n} fell for it`}
          </p>
        </div>

        <div className="animate-rise flex shrink-0 flex-col items-center gap-1" style={after(T.lieAuthor)}>
          {beat.house ? (
            <>
              <Polly mood="sly" reading="lie" style={{ fontSize: "9.5rem" }} />
              <p className="text-[1.6rem] leading-tight font-extrabold">One of my own</p>
              <p className="text-mute text-[1.5rem] leading-tight font-bold">Nobody gets paid</p>
            </>
          ) : (
            <>
              <span className="flex items-end gap-1">
                {beat.authors.map((id) => {
                  const borrowed = beat.borrowed?.includes(id);
                  const pts = (POINTS.fibFool * (borrowed ? POINTS.borrowedShare : 1) * n + POINTS.fibLike * beat.likes) * mult;
                  return (
                    <Actor
                      key={id}
                      id={id}
                      mood={borrowed ? "sly" : "win"}
                      size={beat.authors.length > 2 ? 5.6 : 9.5}
                      nameSize={beat.authors.length > 2 ? 1.3 : 1.9}
                      note={
                        <span className="text-[1.6rem] leading-tight font-extrabold">
                          {borrowed ? "borrowed it" : "wrote it"} <span className="font-display text-mint">+{fmt(pts)}</span>
                        </span>
                      }
                    />
                  );
                })}
              </span>
              {beat.likes > 0 && (
                <p className="text-coral text-[1.4rem] leading-tight font-extrabold">
                  <span aria-hidden>♥ </span>
                  {plural(beat.likes, "heart")} included
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function TruthBeat({ beat, round }: { beat: BeatOf<"fibTruth">; round: FibRoundView }) {
  const T = BEAT_TIMING;
  const n = beat.pickers.length;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <p className="tv-eyebrow animate-fade">The real answer</p>
      <h1
        className="font-display animate-rise font-extrabold text-pretty"
        style={{ fontSize: sizeFor(round.prompt.length, [[60, 4], [95, 3.4], [135, 2.9]], 2.5), lineHeight: 1.18, maxWidth: "68rem" }}
      >
        <BlankPrompt prompt={round.prompt} fill={beat.text} fillClassName="bg-mint text-mint-ink" />
      </h1>
      <Stamp tone="mint" at={T.truthStamp} size={3.4} tilt="-4deg">
        ✓ True
      </Stamp>

      <div className="flex w-full items-center justify-center gap-10">
        <div className="animate-rise flex min-w-0 flex-col items-center gap-1" style={after(T.truthStamp + 0.4)}>
          {n === 0 ? (
            <>
              <Polly mood="win" reading="lie" style={{ fontSize: "8rem" }} />
              <p className="font-display text-coral text-[2.4rem] leading-tight font-extrabold whitespace-nowrap">Nobody found it!</p>
            </>
          ) : (
            <>
              <ul className="flex flex-wrap items-end justify-center gap-x-3 gap-y-1">
                {beat.pickers.map((id) => (
                  <li key={id}>
                    <Actor id={id} mood="win" size={Math.min(8, crowdSize(n))} nameSize={n > 6 ? 1.25 : 1.5} />
                  </li>
                ))}
              </ul>
              <p className="text-mint text-[1.8rem] leading-tight font-extrabold">
                found the truth <span className="font-display">+{fmt(POINTS.fibTruth * round.mult)}</span>
              </p>
            </>
          )}
        </div>
        {beat.note && (
          <p className="card animate-fade max-w-[30rem] min-w-[20rem] flex-1 p-5 text-left text-[1.7rem] leading-snug font-bold text-pretty" style={after(T.truthStamp + 0.9)}>
            {beat.note}
          </p>
        )}
      </div>
    </div>
  );
}

function LeftBeat({ beat }: { beat: BeatOf<"fibLeft"> }) {
  const n = beat.items.length;
  const two = n > 3;
  // A big room can leave a lot of lies unsold: then every lie gets one tight row.
  const dense = n > 6;
  return (
    <div className={cx("flex flex-1 flex-col justify-center", dense ? "gap-3" : "gap-4")}>
      <div className="flex items-baseline gap-4">
        <h1 className="font-display animate-drop font-extrabold" style={{ fontSize: dense ? "2.6rem" : "3.2rem" }}>
          Lies nobody bought
        </h1>
        <p className="text-mute animate-fade text-[1.5rem]">A moment of silence.</p>
      </div>
      <ul className={cx("grid gap-x-5", two ? "grid-cols-2" : "grid-cols-1")} style={{ rowGap: dense ? "0.4rem" : "0.7rem" }}>
        {beat.items.map((item, i) => (
          <li key={i} className="tv-line animate-rise stagger gap-3 px-4" style={{ paddingBlock: dense ? "0.3rem" : "0.5rem", ...vars({ "--i": i }) }}>
            <span className="min-w-0 flex-1">
              <span className="block font-extrabold" style={{ fontSize: dense ? "1.5rem" : two ? "1.75rem" : "2.2rem", lineHeight: 1.12, overflowWrap: "anywhere" }}>
                {item.text}
              </span>
              {!dense && (
                <span className="text-mute block text-[1.3rem]">
                  by <Names ids={item.authors} className="text-paper font-bold" />
                </span>
              )}
            </span>
            <span className="flex shrink-0 items-center gap-2">
              {item.authors.map((id) => (
                <Mini key={id} id={id} size={dense ? 1.1 : 1.35} mood="sad" />
              ))}
              {dense && (
                <span className="max-w-[10rem] truncate text-[1.25rem] font-bold">
                  <Names ids={item.authors} />
                </span>
              )}
            </span>
            {item.likes > 0 && (
              <span className={cx("pill text-coral shrink-0", dense ? "text-[1.25rem]" : "text-[1.5rem]")} aria-label={plural(item.likes, "heart")}>
                ♥ {item.likes}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function RatAlertBeat() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center" role="alert">
      <Rat className="animate-drop" style={{ fontSize: "13rem" }} />
      <h1 className="font-display animate-pop text-[6.6rem] font-extrabold">
        There was a <span className="text-coral">RAT.</span>
      </h1>
      <p className="animate-rise text-[2.7rem] font-bold text-balance" style={after(0.5)}>
        One of you could see the real answer the whole time.
      </p>
      <p className="tv-cue animate-rise mt-3 text-[2.2rem]" style={after(1.1)}>
        Next: accuse someone.
      </p>
    </div>
  );
}

function RatRevealBeat({ beat, mult }: { beat: BeatOf<"ratReveal">; mult: number }) {
  const T = BEAT_TIMING;
  const voters = Object.keys(beat.votes);
  const stamped = useLater(T.ratStamp + 0.1);
  return (
    <div className="grid flex-1 grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] items-center gap-8">
      <div className="flex flex-col items-center gap-2 text-center">
        <p className="font-display animate-drop text-[3.2rem] leading-tight font-extrabold whitespace-nowrap">
          The Rat was…
        </p>
        <div className="animate-pop" style={after(T.ratName)}>
          <Actor id={beat.ratId} size={13} nameSize={3} mood={!stamped ? "sly" : beat.caught ? "shock" : "win"} />
        </div>
        <Stamp tone={beat.caught ? "mint" : "coral"} at={T.ratStamp} size={3} tilt="-5deg" className="relative">
          {beat.caught ? "Caught" : "Escaped"}
        </Stamp>
        <p className="animate-rise text-[1.7rem] font-bold text-balance" style={after(T.ratStamp + 0.5)}>
          {beat.caught ? (
            <>The room sniffed them out. No escape bonus.</>
          ) : (
            <>
              Not enough of you caught on. <Name id={beat.ratId} /> escapes with{" "}
              <strong className="text-gold font-display">+{fmt(POINTS.ratEscape * mult)}</strong>.
            </>
          )}
        </p>
      </div>

      <div className="card animate-rise flex flex-col gap-4 p-6" style={after(T.ratStamp + 0.3)}>
        <div>
          <h2 className="tv-eyebrow">Who got it right</h2>
          {beat.accusers.length === 0 ? (
            <p className="mt-1 text-[1.8rem] font-bold">Nobody. A clean getaway.</p>
          ) : (
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-[1.8rem] font-bold">
              {beat.accusers.map((id) => (
                <Mini key={id} id={id} size={1.5} mood="happy" ring="var(--color-mint)" />
              ))}
              <span>
                <Names ids={beat.accusers} />
              </span>
              <span className="font-display text-mint font-extrabold">+{fmt(POINTS.ratCatch * mult)} each</span>
            </p>
          )}
        </div>
        <div>
          <h2 className="tv-eyebrow">How the votes fell</h2>
          {voters.length === 0 ? (
            <p className="mt-1 text-[1.5rem] font-bold">Nobody voted at all.</p>
          ) : (
            <ul
              className={cx("mt-2 grid gap-x-6 gap-y-[0.4rem]", voters.length > 5 ? "grid-cols-2 text-[1.25rem]" : "grid-cols-1 text-[1.5rem]")}
            >
              {voters.map((voter) => {
                const right = beat.votes[voter] === beat.ratId;
                return (
                  <li key={voter} className="flex min-w-0 items-center gap-2 font-bold">
                    <span className="min-w-0 truncate">
                      <Name id={voter} />
                    </span>
                    <span aria-hidden className="text-mute">
                      →
                    </span>
                    <span className="sr-only">accused</span>
                    <span className={cx("min-w-0 truncate", right ? "text-mint" : "text-mute")}>
                      {right && <span aria-hidden>✓ </span>}
                      <Name id={beat.votes[voter]} />
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

/** The sentence, kept on screen through the reveal. Once the truth is out, the blank stays filled in. */
function Sentence({ round, truth }: { round: FibRoundView; truth?: string }) {
  return (
    <p className="font-display font-extrabold text-pretty" style={{ fontSize: sizeFor(round.prompt.length, [[75, 2.1], [120, 1.8]], 1.6), lineHeight: 1.2 }}>
      <BlankPrompt prompt={round.prompt} fill={truth} fillClassName="bg-mint text-mint-ink" />
    </p>
  );
}

function Reveal({ round, seq }: { round: FibRoundView; seq: number }) {
  const beat = round.beats.at(-1);
  if (!beat) return null;
  if (beat.t === "scores") return <Scores key={seq} deltas={beat.deltas} />;
  if (beat.t === "ratAlert") return <RatAlertBeat key={seq} />;
  if (beat.t === "fibTruth") return <TruthBeat key={seq} beat={beat} round={round} />;

  const truth = round.beats.find((b): b is BeatOf<"fibTruth"> => b.t === "fibTruth")?.text;
  return (
    <div className="flex flex-1 flex-col gap-3">
      <Sentence round={round} truth={truth} />
      {beat.t === "fibLie" && <LieBeat key={seq} beat={beat} mult={round.mult} />}
      {beat.t === "fibLeft" && <LeftBeat key={seq} beat={beat} />}
      {beat.t === "ratReveal" && <RatRevealBeat key={seq} beat={beat} mult={round.mult} />}
    </div>
  );
}

export function FibRound({ round }: { round: FibRoundView }) {
  const { view } = useTv();
  switch (round.step) {
    case "write":
      return <Write round={round} />;
    case "pick":
      return <Pick round={round} />;
    case "ratVote":
      return <RatVote round={round} />;
    case "reveal":
      return <Reveal round={round} seq={view.seq} />;
  }
}
