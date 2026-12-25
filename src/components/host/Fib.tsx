"use client";

/**
 * Fib: write a lie, find the truth, then the reveal, one small scene per beat.
 * Every answer is pasted into the sentence, so that the room hears the whole
 * nonsense read out. The Rat lives here too.
 */

import type { ReactNode } from "react";
import { POINTS } from "@/game/constants";
import type { Beat, FibView, PlayerId, RoundView } from "@/game/types";
import { BlankPrompt, cx, fmt } from "@/components/ui";
import { Rat } from "@/components/cast/Rat";
import { Polly } from "@/components/cast/Polly";
import { after, FitName, Mini, PhoneCue, plural, Stamp, TimedHead, useLater, useTv, vars } from "./bits";
import { BEAT_TIMING } from "../timing";
import { Scores } from "./Scores";
import { askHeight, Blame, cellFor, Crowd, Desks, fill, fillEach, Papers, Person, snug, Spot } from "./words";

type FibRoundView = RoundView & FibView;
type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;

/* ------------------------------------------------------------------ */
/* Input steps                                                         */
/* ------------------------------------------------------------------ */

function Write({ round }: { round: FibRoundView }) {
  return (
    <div className="flex flex-1 flex-col">
      <TimedHead>
        <div className="flex items-center gap-4">
          <span className={cx("pill text-[1.6rem]", round.final && "tv-gold")}>{round.final ? "The Final Fib" : round.category}</span>
          <PhoneCue size={1.6}>Write a lie. Make it believable.</PhoneCue>
        </div>
        <h1 className="font-display animate-rise mt-4 font-extrabold text-balance" style={{ fontSize: fill(round.prompt, 64, askHeight(round.participants.length), 5.6, 2.6), lineHeight: 1.1 }}>
          <BlankPrompt prompt={round.prompt} />
        </h1>
      </TimedHead>
      <Desks ids={round.participants} done={new Set(round.done)} biggest={round.prompt.length > 120 ? 8.8 : 10} />
    </div>
  );
}

function Pick({ round }: { round: FibRoundView }) {
  const options = round.options ?? [];
  const n = options.length;
  return (
    <div className="flex flex-1 flex-col gap-4">
      <TimedHead clock={6.4}>
        <h1 className="font-display font-extrabold text-balance" style={{ fontSize: fill(round.prompt, 66, 5.4, 3.2, 1.9), lineHeight: 1.12 }}>
          <BlankPrompt prompt={round.prompt} />
        </h1>
      </TimedHead>
      <Papers options={options} cols={n <= 3 ? 1 : n <= 8 ? 2 : 3} height={n > 8 ? 22 : 18.6} max={3} />
      {/* With eleven answers up there, the answers get the room. */}
      {n <= 8 && (
        <div className="flex justify-center">
          <PhoneCue size={1.7}>One of these is true. Find it. Then give a ♥ to the best lie.</PhoneCue>
        </div>
      )}
    </div>
  );
}

function RatVote({ round }: { round: FibRoundView }) {
  const suspects = round.suspects ?? [];
  const cell = cellFor(suspects.length, 16) * 0.98;
  const size = Math.min(13.5, cell);
  return (
    <div className="flex flex-1 flex-col gap-3">
      <TimedHead>
        <h1 className="font-display flex items-center gap-6 text-[6rem] font-extrabold">
          <Rat style={{ fontSize: "7.4rem" }} />
          Who was the Rat?
        </h1>
        <div className="mt-2 flex items-center gap-5 text-[1.8rem] font-bold">
          <PhoneCue size={1.8}>Accuse someone.</PhoneCue>
          <span>
            Catch them: <strong className="text-mint font-display">+{fmt(POINTS.ratCatch * round.mult)}</strong>. Miss, and they get{" "}
            <strong className="text-coral font-display">{fmt(POINTS.ratEscape * round.mult)}</strong>.
          </span>
        </div>
      </TimedHead>
      <ul className="w-lineup flex flex-1 items-end justify-center" aria-label="Suspects">
        {suspects.map((id, i) => (
          <li key={id} className="animate-slide-in stagger" style={vars({ "--i": i })}>
            <Person id={id} mood="sly" flip={i % 2 === 1} size={size} width={cell} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Reveal beats                                                        */
/* ------------------------------------------------------------------ */

/** The sentence with an answer pasted into its gap. */
function Pasted({ prompt, text, tone, at }: { prompt: string; text: string; tone: "lie" | "truth"; at: number }) {
  const [before, rest] = prompt.split("____");
  // Capitals take more room, and the answer is set bigger than the sentence.
  const big = text.length <= 16 ? 1.55 : text.length <= 26 ? 1.3 : 1.12;
  return (
    <h1
      className="font-display text-mute mx-auto text-center font-extrabold text-balance"
      style={{ fontSize: fill(`${before}${text}${text.slice(0, Math.round(text.length * (big - 1) + 3))}${rest}`, 70, 10, 3.25, 2.15, 1.42), lineHeight: 1.2, maxWidth: "74rem" }}
    >
      {before}
      {/* What was in the gap, or the gap itself while the truth takes its time. */}
      <span className={cx("max-w-full", tone === "truth" ? "w-gap" : "inline-block align-middle")} style={{ fontSize: `${big}em`, ...vars({ "--at": `${at}s`, "--tilt": text.length > 24 ? "-0.5deg" : "-1.2deg" }) }}>
        <span className={cx("w-strip", tone === "lie" ? "w-strip-lie" : "w-strip-truth")}>{text}</span>
      </span>
      {rest}
    </h1>
  );
}

function Caption({ children, at, tone }: { children: ReactNode; at: number; tone?: string }) {
  return (
    <p className={cx("animate-pop mb-1 text-center text-[2.1rem] leading-tight font-extrabold whitespace-nowrap", tone)} style={after(at)}>
      {children}
    </p>
  );
}

function LieBeat({ beat, round }: { beat: BeatOf<"fibLie">; round: FibRoundView }) {
  const T = BEAT_TIMING;
  const n = beat.pickers.length;
  // They walk on pleased with themselves. Then the stamp lands.
  const exposed = useLater(T.lieStamp + 0.12);
  const many = n > 4;
  const pay = (id: PlayerId) => (POINTS.fibFool * (beat.borrowed?.includes(id) ? POINTS.borrowedShare : 1) * n + POINTS.fibLike * beat.likes) * round.mult;
  const authors = beat.authors;
  // Two people with the same lie get the same money, unless one of them borrowed it.
  const alike = authors.every((id) => pay(id) === pay(authors[0]));
  return (
    <div className="flex flex-1 flex-col gap-2">
      <div className="flex flex-1 items-center">
        <Pasted prompt={round.prompt} text={beat.text} tone="lie" at={T.lieStamp} />
      </div>
      <div className="w-floor grid items-end gap-3" style={{ gridTemplateColumns: `minmax(0,${n > 2 ? 1.5 : 1}fr) auto minmax(0,1fr)` }}>
        <div>
          <Caption at={T.lieStamp + 0.25} tone="text-coral">
            {n === 1 ? "Fell for it" : `${n} fell for it`}
          </Caption>
          <Crowd
            ids={beat.pickers}
            width={n > 2 ? 34 : 26}
            max={many ? 11 : 13}
            mood={(_, i) => (exposed ? (i % 3 === 1 ? "sad" : "shock") : "happy")}
            enter={(i) => ({ className: "w-walk", style: after(T.liePickers + i * 0.09) })}
          />
        </div>
        <Stamp tone="coral" at={T.lieStamp} size={many ? 5.4 : n > 2 ? 6 : 7} tilt="-7deg" className="mb-[5rem]">
          Lie!
        </Stamp>
        <div>
          <Caption at={T.lieAuthor + 0.35}>
            {beat.house ? (
              "One of mine"
            ) : (
              <>
                {authors.length > 2 ? `All ${authors.length} wrote it` : authors.length > 1 ? "Both wrote it" : beat.borrowed?.length ? "Borrowed it" : "Wrote it"}{" "}
                {alike && <span className="font-display text-mint text-[2.7rem]">+{fmt(pay(authors[0]))}</span>}
              </>
            )}
          </Caption>
          <div className="w-up flex items-end justify-center" style={after(T.lieAuthor)}>
            {beat.house ? (
              <span className="w-cast">
                <Polly mood="win" reading="lie" style={{ fontSize: "10.5rem" }} />
                <span className="w-plate text-[1.6rem]" style={{ marginTop: "-1.4rem" }}>
                  Nobody gets paid
                </span>
              </span>
            ) : (
              authors.map((id) => (
                <Person
                  key={id}
                  id={id}
                  mood="point"
                  flip
                  tone="gold"
                  size={Math.min(13, 22 / (authors.length + 0.24))}
                  width={Math.min(15.5, 23 / authors.length)}
                  over={
                    <>
                      {!alike && (
                        <span className="font-display text-mint animate-pop text-[2.4rem] leading-none font-extrabold" style={after(T.lieAuthor + 0.35)}>
                          +{fmt(pay(id))}
                        </span>
                      )}
                      {beat.likes > 0 && id === authors[0] && (
                        <span className="pill tv-coral animate-pop absolute right-[-1.5rem] bottom-[4rem] z-2 text-[1.6rem]" style={after(T.lieAuthor + 0.6)} aria-label={plural(beat.likes, "heart")}>
                          ♥ {beat.likes}
                        </span>
                      )}
                    </>
                  }
                />
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function TruthBeat({ beat, round }: { beat: BeatOf<"fibTruth">; round: FibRoundView }) {
  const T = BEAT_TIMING;
  const n = beat.pickers.length;
  const out = useLater(T.truthStamp + 0.2);
  const missed = round.participants.filter((id) => !beat.pickers.includes(id));
  // Without a word from Polly there is that much more floor to stand on.
  const room = beat.note ? 36 : 46;
  return (
    <div className="flex flex-1 flex-col gap-2">
      <div className="flex flex-1 items-center">
        <Pasted prompt={round.prompt} text={beat.text} tone="truth" at={T.truthStamp - 0.12} />
      </div>
      <div className="w-floor flex items-end justify-center gap-8">
        <div style={{ width: `${room}rem` }}>
          <Caption at={T.truthStamp + 0.5} tone={n ? "text-mint" : "text-coral"}>
            {n ? (
              <>
                Found the truth <span className="font-display text-[2.7rem]">+{fmt(POINTS.fibTruth * round.mult)}</span>
              </>
            ) : (
              <span className="font-display text-[3rem]">Nobody found it!</span>
            )}
          </Caption>
          <Crowd
            ids={n ? beat.pickers : missed}
            width={room}
            max={n > 4 ? 9.8 : n ? 11.6 : missed.length > 4 ? 9.6 : 10.8}
            mood={(_, i) => (n ? "win" : !out ? "think" : i % 2 ? "sad" : "shock")}
            enter={(i) => ({ className: "w-up", style: after((n ? T.truthStamp + 0.25 : 0.1) + i * 0.08) })}
          />
        </div>
        {/* The one who checked. */}
        <div className="flex shrink-0 items-end gap-6">
          {beat.note && (
            <p className="w-say animate-pop mb-[4.5rem] px-2 py-4 text-center" data-tail="right" style={{ ...snug(beat.note, 17, 9.6, 2.4, 1.5), boxSizing: "content-box", ...after(T.truthStamp + 0.9) }}>
              {beat.note}
            </p>
          )}
          <span className="w-up shrink-0" style={after(T.truthStamp + 0.35)}>
            <Polly mood={n ? "happy" : "win"} reading="truth" style={{ fontSize: "10.5rem" }} />
          </span>
        </div>
      </div>
    </div>
  );
}

function LeftBeat({ beat, round }: { beat: BeatOf<"fibLeft">; round: FibRoundView }) {
  const { who } = useTv();
  const n = beat.items.length;
  // One row of big stones with the bereaved in front, or a whole graveyard with the names carved in.
  const small = n > 5;
  const cols = small ? Math.ceil(n / 2) : n;
  const width = Math.min(23, 75 / cols - 1);
  const sizes = fillEach(
    beat.items.map((i) => i.text),
    width - (small ? 3.4 : 3),
    small ? 5 : 6.4,
    small ? 2.2 : 3,
    1.35,
  );
  const figure = Math.min(7.4, width * 0.42);
  return (
    <div className="flex flex-1 flex-col">
      <Known round={round} />
      <div className="my-auto flex items-baseline justify-center gap-5 py-1">
        <h1 className="font-display animate-drop font-extrabold" style={{ fontSize: small ? "3rem" : "4rem" }}>
          Lies nobody bought
        </h1>
        {!small && <p className="text-mute animate-fade text-[1.9rem] font-bold">A moment of silence.</p>}
      </div>
      <ul className="w-floor flex flex-wrap items-end justify-center gap-x-4" style={{ rowGap: "0.6rem" }}>
        {beat.items.map((item, i) => (
          <li key={i} className="w-up relative" style={{ width: `${width}rem`, ...after(0.25 + i * (small ? 0.15 : 0.35)) }}>
            <div className="w-grave" style={{ height: small ? "9.8rem" : "19rem", padding: small ? undefined : "1.9rem 1.1rem 0.8rem", fontSize: sizes[i] }}>
              <span className="flex flex-1 items-center">{item.text}</span>
              {small ? (
                <span className="flex w-full items-center justify-center gap-3 text-[1.5rem]">
                  {item.authors.slice(0, 2).map((id) => (
                    <span key={id} className="flex min-w-0 items-center gap-[0.35em] whitespace-nowrap">
                      <Mini id={id} size={1.45} mood="sad" />
                      <FitName name={who(id).name} width={(width - 3) / Math.min(2, item.authors.length) - 3} most={1.5} least={1.1} split={1.15} />
                    </span>
                  ))}
                </span>
              ) : (
                <span style={{ height: `${figure * 1.27 + 0.6}rem` }} />
              )}
            </div>
            {!small && (
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-center">
                {item.authors.slice(0, 2).map((id) => (
                  <Person key={id} id={id} mood="sad" size={figure} width={Math.min(width / item.authors.length, figure * 1.9)} />
                ))}
              </div>
            )}
            {item.likes > 0 && (
              <span className="absolute inset-x-0 -top-[1.1rem] flex justify-center">
                <span className="pill tv-coral animate-pop text-[1.5rem]" style={after(0.8 + i * 0.35)} aria-label={plural(item.likes, "heart")}>
                  ♥ {item.likes}
                </span>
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
    <div className="flex flex-1 items-center justify-center gap-10" role="alert">
      <Rat className="w-up shrink-0" style={{ fontSize: "25rem" }} />
      <div>
        <h1 className="font-display font-extrabold">
          <span className="animate-pop block text-[4.4rem]" style={after(0.3)}>
            There was a
          </span>
          <span className="text-coral animate-stamp block text-[14rem] leading-[0.86]" style={{ ...after(0.7), ...vars({ "--stamp-tilt": "-3deg" }) }}>
            RAT
          </span>
        </h1>
        <p className="animate-rise mt-5 max-w-[32rem] text-[2.3rem] leading-snug font-bold" style={after(1.5)}>
          One of you could see the real answer the whole time.
        </p>
      </div>
    </div>
  );
}

function RatRevealBeat({ beat, round }: { beat: BeatOf<"ratReveal">; round: FibRoundView }) {
  const T = BEAT_TIMING;
  const { calm } = useTv();
  const out = useLater(T.ratName);
  const stamped = useLater(T.ratStamp + 0.1);
  const fooled = Object.keys(beat.votes).filter((id) => !beat.accusers.includes(id));
  // Nobody gets paid for getting away with nothing.
  const wrote = round.beats.some((b) => (b.t === "fibLie" && b.authors.includes(beat.ratId)) || (b.t === "fibLeft" && b.items.some((i) => i.authors.includes(beat.ratId))));
  return (
    <div className="grid flex-1 grid-cols-[29rem_minmax(0,1fr)] gap-8">
      <div className="flex flex-col items-center">
        <h1 className="font-display animate-drop text-[4.2rem] font-extrabold whitespace-nowrap">The Rat was…</h1>
        <div className="w-floor mt-auto flex justify-center self-stretch">
          <Spot width={24} />
          <div className="w-unmasked" style={after(T.ratName + 0.12)}>
            <Person id={beat.ratId} size={17} width={22} tone="gold" mood={!stamped ? "sly" : beat.caught ? "shock" : "win"} />
          </div>
          {!calm && (
            <span className="absolute inset-x-0 bottom-0 flex justify-center">
              <Rat className={out ? "w-mask-off" : undefined} style={{ fontSize: "17rem" }} />
            </span>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-3 pb-1">
        <div className="flex items-center gap-7">
          <Stamp tone={beat.caught ? "mint" : "coral"} at={T.ratStamp} size={5} tilt="-4deg">
            {beat.caught ? "Caught" : "Escaped"}
          </Stamp>
          {!beat.caught && (
            <span className={cx("font-display animate-pop leading-none font-extrabold", wrote ? "text-mint text-[4rem]" : "text-[2.4rem]")} style={after(T.ratStamp + 0.3)}>
              {wrote ? `+${fmt(POINTS.ratEscape * round.mult)}` : "No lie, no money."}
            </span>
          )}
        </div>
        <div className="animate-rise my-auto flex flex-col gap-2" style={after(T.ratStamp + 0.5)}>
          {beat.accusers.length ? (
            <>
              <p className="text-[2.1rem] font-extrabold">
                Smelled it <span className="font-display text-mint text-[2.6rem]">+{fmt(POINTS.ratCatch * round.mult)}</span>
              </p>
              <Crowd ids={beat.accusers} width={42} max={beat.accusers.length > 4 ? 8 : fooled.length > 4 ? 6.7 : 9.4} mood={() => "win"} className="self-start" />
            </>
          ) : (
            <p className="font-display text-[3.4rem] font-extrabold text-balance">Not one of you smelled it.</p>
          )}
        </div>
        {fooled.length > 0 && (
          <div className="animate-rise flex flex-col gap-2" style={after(T.ratStamp + 0.9)}>
            <p className="text-mute text-[1.7rem] font-extrabold">Barking up the wrong tree</p>
            <Blame votes={beat.votes} ids={fooled} />
          </div>
        )}
      </div>
    </div>
  );
}

/** The sentence, small, once everybody knows how it ends. */
function Known({ round }: { round: FibRoundView }) {
  const truth = round.beats.find((b): b is BeatOf<"fibTruth"> => b.t === "fibTruth")?.text;
  return (
    <p className="font-display text-mute text-center font-extrabold text-balance" style={{ fontSize: fill(round.prompt.replace("____", `${truth ?? "____"} xx`), 74, 5, 2.2, 1.5, 1.25), lineHeight: 1.25 }}>
      <BlankPrompt prompt={round.prompt} fill={truth} fillClassName="bg-mint text-mint-ink" />
    </p>
  );
}

function Reveal({ round, seq }: { round: FibRoundView; seq: number }) {
  const beat = round.beats.at(-1);
  switch (beat?.t) {
    case "fibLie":
      return <LieBeat key={seq} beat={beat} round={round} />;
    case "fibTruth":
      return <TruthBeat key={seq} beat={beat} round={round} />;
    case "fibLeft":
      return <LeftBeat key={seq} beat={beat} round={round} />;
    case "ratAlert":
      return <RatAlertBeat key={seq} />;
    case "ratReveal":
      return <RatRevealBeat key={seq} beat={beat} round={round} />;
    case "scores":
      return <Scores key={seq} deltas={beat.deltas} />;
    default:
      return null;
  }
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
