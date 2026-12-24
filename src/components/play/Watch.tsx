"use client";

/**
 * The "eyes up" screens: every moment the phone has nothing to ask.
 * Opening, title cards, reveals, standings, the finale and the end.
 *
 * Nothing here may run ahead of the TV: a line of context only ever uses
 * beats the server has already released to this view.
 */

import type { ReactNode } from "react";
import type { Beat, ClientView, Delta, PublicPlayer } from "@/game/types";
import type { Mood } from "@/components/cast/Character";
import { GameBadge, GAMES } from "@/components/games";
import { fmt, signed } from "@/components/ui";
import { ReportCard } from "./Report";
import { NerveWatch, showsNerve } from "./NerveWatch";
import { ErrorNote, EyesUp, HowtoSwitch, ordinal, revealedPlace, seatedPlayers, Spinner, Tick, useSender, type ScreenProps } from "./parts";

function Line({ children }: { children: ReactNode }) {
  return <p className="text-mute max-w-xs text-lg text-balance">{children}</p>;
}

/** "2nd of 6" */
function standing(view: ClientView, me: PublicPlayer): string {
  return `${ordinal(me.rank)} of ${seatedPlayers(view).length}`;
}

/** The player's own slice of a scores beat. */
function RoundResult({ view, me, delta }: { view: ClientView; me: PublicPlayer; delta: Delta | undefined }) {
  return (
    <div className="card animate-rise flex w-full flex-col gap-2 px-4 py-3.5 text-left" role="status">
      <h2 className="text-mute text-sm font-extrabold tracking-[0.14em] uppercase">Your round</h2>
      {!delta ? (
        <p className="text-lg">You sat this one out.</p>
      ) : delta.parts.length === 0 ? (
        <p className="text-lg">No points this time. Plenty of lying left to do.</p>
      ) : (
        <>
          <ul className="flex flex-col gap-1 text-lg">
            {delta.parts.map((part, i) => (
              <li key={i} className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 [overflow-wrap:anywhere]">{part.label}</span>
                <span className={part.pts < 0 ? "text-alert tabular font-extrabold" : "text-mint tabular font-extrabold"}>{signed(part.pts)}</span>
              </li>
            ))}
          </ul>
          <p className="border-line flex items-baseline justify-between gap-3 border-t-2 pt-2 text-lg font-extrabold">
            <span>This round</span>
            <span className="text-gold tabular font-display text-2xl">{signed(delta.total)}</span>
          </p>
        </>
      )}
      <p className="text-base">
        Total <strong className="tabular">{fmt(me.score)}</strong>
        <span className="text-mute"> · </span>
        <strong>{standing(view, me)}</strong>
      </p>
    </div>
  );
}

/** A short personal aside for the beat on the TV right now, or null. */
function beatLine(view: ClientView, me: PublicPlayer, beat: Beat): string | null {
  const r = view.round;
  const rat = r?.kind === "fib" && !!r.my?.rat;
  switch (beat.t) {
    case "fibLie":
      if (beat.authors.includes(me.id)) {
        const n = beat.pickers.length;
        return n === 1 ? "That one is yours. It fooled 1 person." : `That one is yours. It fooled ${n} people.`;
      }
      if (beat.pickers.includes(me.id) && !rat) return "You believed it. It was a good lie.";
      return null;
    case "fibTruth":
      return beat.pickers.includes(me.id) && !rat ? "You found the truth." : null;
    case "ratAlert":
      return rat ? "Stay calm. Act natural." : "Get ready to accuse someone.";
    case "ratReveal":
      if (beat.ratId === me.id) return beat.caught ? "They caught you. It happens to the best rats." : "You got away with it.";
      return beat.accusers.includes(me.id) ? "You caught the Rat." : null;
    case "readGuesses": {
      const result = beat.result[me.id];
      return result === "top" ? "You read the room." : result === "near" ? "Close. You guessed the runner-up." : null;
    }
    case "scaleGuesses": {
      const off = beat.off[me.id];
      if (off === undefined) return null;
      return off < 0.05 ? "Your guess was spot on." : `Your guess was ${off.toFixed(1)} away from the room.`;
    }
    case "trustAnswer":
      return beat.answers[me.id] === beat.correct ? "You got it right." : null;
    case "dilemmaOutcome":
      return beat.winners.includes(me.id) ? "That went well for you." : null;
    case "memoVotes":
      return r?.kind === "memo" && r.my?.odd ? "Look relaxed. More relaxed than that." : null;
    case "faceTop":
      return "Get ready to point at someone.";
    case "doorsTurn":
      // The alarm is the TV's to announce, so nothing here gives it away.
      if (beat.ran.includes(me.id)) return `You ran, with ${fmt((beat.bags[me.id] ?? 0) * (r?.mult ?? 1))}.`;
      if (beat.stayed.includes(me.id)) return "You're still in there. Listen…";
      return beat.froze.includes(me.id) ? "You froze, and left with nothing." : null;
    case "hotBoom":
      if (beat.victim === me.id) return "It went off in your hands. Try not to touch anything.";
      return `Not you, this time. You have ${fmt((beat.bags[me.id] ?? 0) * (r?.mult ?? 1))} put away.`;
    case "hideSearch":
      // Opening the door is the TV's job, so nothing here says who was behind it.
      return beat.seekers.includes(me.id) ? "You looked in there. Hold your breath." : null;
    case "hideSafe": {
      const sent = beat.decoys[me.id]?.length ?? 0;
      if (beat.honest.includes(me.id)) return "You told them exactly where you were. Magnificent.";
      if (beat.safe.some((s) => s.id === me.id)) return sent ? `Never found, and you sent ${sent} the wrong way.` : "Never found.";
      return sent ? `You sent ${sent} the wrong way, at least.` : null;
    }
    case "giftOpen":
      return "The boxes are opening. Watch for yours.";
    case "giftBest":
      if (beat.from === me.id) return "They believed every word.";
      return beat.takers.includes(me.id) ? "You believed that. You really did." : null;
    case "detectorResult":
      if (beat.who === me.id) return beat.swore === null ? "You said nothing. The chair noticed." : beat.wrong.length ? `You fooled ${beat.wrong.length}.` : "Nobody bought it.";
      return beat.right.includes(me.id) ? "You called it." : beat.wrong.includes(me.id) ? "You believed that face." : null;
    case "sealed":
      return "The scores are in the envelope. You'll have to wait like everybody else.";
    case "sortResult":
      return `You got ${beat.right[me.id] ?? 0} right and ${beat.wrong[me.id] ?? 0} wrong.`;
    case "doomed":
      if (beat.doomed.includes(me.id)) return "The room thinks you will finish last. Prove them wrong.";
      return beat.doomed.length ? "The prophecy is in." : "The room could not agree on anyone. Nobody is doomed.";
    case "howto":
      return "Tonight's games are on the TV.";
    case "award":
      return beat.winners.includes(me.id) ? `${beat.emoji} ${beat.title}. That is you.` : null;
    default:
      return null;
  }
}

/** How this player's character takes the beat on the TV. Only for things the TV has already made plain. */
function beatMood(view: ClientView, me: PublicPlayer, beat: Beat | undefined): Mood {
  if (!beat) return "idle";
  switch (beat.t) {
    case "scores": {
      const total = beat.deltas[me.id]?.total ?? 0;
      return total > 0 ? (total === Math.max(...Object.values(beat.deltas).map((d) => d.total)) ? "win" : "happy") : total < 0 ? "shock" : "sad";
    }
    case "fibLie":
      return beat.authors.includes(me.id) ? "sly" : beat.pickers.includes(me.id) ? "shock" : "idle";
    case "ratAlert":
      return "shock";
    case "doorsTurn":
      return beat.ran.includes(me.id) ? "happy" : beat.stayed.includes(me.id) ? "think" : "sad";
    case "hotBoom":
      return beat.victim === me.id ? "shock" : "happy";
    case "hideSearch":
    case "giftOpen":
      return "think";
    case "hideSafe":
      return beat.safe.some((s) => s.id === me.id) ? "win" : "idle";
    case "giftBest":
      return beat.from === me.id ? "sly" : beat.takers.includes(me.id) ? "sad" : "idle";
    case "doomed":
      return beat.doomed.includes(me.id) ? "shock" : "sly";
    case "faceTop":
      return "deadpan";
    case "fibTruth":
      return beat.pickers.includes(me.id) ? "win" : "idle";
    case "ratReveal":
      return beat.ratId === me.id ? (beat.caught ? "shock" : "win") : beat.accusers.includes(me.id) ? "win" : "idle";
    case "readGuesses":
      return beat.result[me.id] === "top" ? "win" : beat.result[me.id] === "near" ? "happy" : "idle";
    case "trustAnswer":
      return beat.answers[me.id] === beat.correct ? "win" : "idle";
    case "dilemmaOutcome":
      return beat.winners.includes(me.id) ? "win" : beat.losers.includes(me.id) ? "sad" : "idle";
    case "award":
      return beat.winners.includes(me.id) ? "win" : "idle";
    default:
      return "idle";
  }
}

const SITTING_OUT = "You're in. You'll join at the next game, level with last place.";

/** Place and score once the TV has announced them. */
function FinalPlace({ place, score }: { place: number; score: number }) {
  return (
    <div className="card animate-pop flex w-full flex-col items-center gap-1 px-4 py-4" role="status">
      <p className="font-display text-3xl font-extrabold">{place === 1 ? "You won!" : `You finished ${ordinal(place)}`}</p>
      <p className="text-lg">
        <strong className="text-gold tabular font-display text-2xl">{fmt(score)}</strong> points
      </p>
    </div>
  );
}

/** A title card. If the TV is explaining the game for this player, they can say when they've heard enough. */
function Intro({ room, view, me }: ScreenProps) {
  const s = useSender(room.send);
  const intro = view.intro;
  if (!intro || intro.kind === "board") return <EyesUp player={me} mood="sly" />;
  const learning = intro.first && !!intro.newTo?.includes(me.id);
  const ready = !!intro.ready?.includes(me.id);
  return (
    <EyesUp player={me} mood={learning && !ready ? "think" : "sly"}>
      <div className="flex flex-col items-center gap-2">
        <p className="text-mute text-sm font-extrabold tracking-[0.14em] uppercase">Up next</p>
        <p className="font-display text-gold flex items-center gap-3 text-3xl font-extrabold">
          <GameBadge kind={intro.kind} className="shrink-0" style={{ fontSize: "3.2rem" }} />
          {intro.title}
        </p>
        <Line>{GAMES[intro.kind].line}</Line>
        {(intro.run || intro.mult > 1) && (
          <p className="flex flex-wrap justify-center gap-2">
            {intro.run && (
              <span className="pill text-base">
                {intro.run.no} of {intro.run.of} in a row
              </span>
            )}
            {intro.mult > 1 && <span className="pill text-base">Points ×{intro.mult}</span>}
          </p>
        )}
      </div>
      {me.waiting ? (
        <Line>{SITTING_OUT}</Line>
      ) : learning ? (
        <button
          type="button"
          data-testid="got-it"
          className="btn btn-gold btn-lg btn-block"
          disabled={ready}
          aria-busy={s.busy !== null || undefined}
          onClick={() => {
            if (s.busy === null) void s.run("gotit", { type: "gotit" });
          }}
        >
          {s.busy !== null ? <Spinner /> : ready ? <Tick /> : null}
          {ready ? "Waiting for the others" : "Got it"}
        </button>
      ) : intro.first ? (
        <Line>The TV is explaining this one for someone new.</Line>
      ) : null}
      {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
    </EyesUp>
  );
}

export function Watch({ room, view, me }: ScreenProps) {
  const waiting = me.waiting;

  switch (view.stage) {
    case "opening": {
      const beat = view.beats.at(-1);
      const line = beat ? beatLine(view, me, beat) : null;
      return (
        <EyesUp player={me} mood={beatMood(view, me, beat)}>
          {line && <Line>{line}</Line>}
          {beat?.t === "howto" && me.role === "player" && <HowtoSwitch room={room} me={me} />}
        </EyesUp>
      );
    }

    case "intro":
      return <Intro room={room} view={view} me={me} />;

    case "board":
      return (
        <EyesUp player={me} mood={waiting ? "wave" : me.rank === 1 && me.score > 0 ? "win" : "idle"} crowned={!waiting && me.rank === 1 && me.score > 0}>
          {waiting ? (
            <Line>{SITTING_OUT}</Line>
          ) : (
            <div className="card flex w-full flex-col items-center gap-1 px-4 py-4" role="status">
              <p className="text-mute text-sm font-extrabold tracking-[0.14em] uppercase">{view.intro?.title ?? "Scores so far"}</p>
              <p className="font-display text-3xl font-extrabold">You are {standing(view, me)}</p>
              <p className="text-lg">
                <strong className="text-gold tabular font-display text-2xl">{fmt(me.score)}</strong> points
              </p>
            </div>
          )}
        </EyesUp>
      );

    case "play": {
      const r = view.round;
      if (!r) return <EyesUp player={me} />;
      const playing = r.participants.includes(me.id);
      if (!playing) return <EyesUp player={me} mood="wave">{<Line>{me.role === "player" ? SITTING_OUT : "You're watching this one."}</Line>}</EyesUp>;
      const beat = r.beats.at(-1);
      if (beat?.t === "scores") {
        return (
          <EyesUp title="How you did" player={me} mood={beatMood(view, me, beat)}>
            <RoundResult view={view} me={me} delta={beat.deltas[me.id]} />
          </EyesUp>
        );
      }
      // One More Door, Hot Goods and Hide and Sneak draw their own.
      if (beat && showsNerve(beat)) return <NerveWatch view={view} me={me} beat={beat} />;
      const line = beat ? beatLine(view, me, beat) : null;
      return (
        <EyesUp player={me} mood={beatMood(view, me, beat)}>
          {line && <Line>{line}</Line>}
        </EyesUp>
      );
    }

    case "finale": {
      const mine = revealedPlace(view, me.id);
      const beat = view.beats.at(-1);
      const line = beat ? beatLine(view, me, beat) : null;
      return (
        <EyesUp player={me} mood={mine ? (mine.place === 1 ? "win" : mine.place <= 3 ? "happy" : "sad") : beat?.t === "award" ? beatMood(view, me, beat) : "think"} crowned={mine?.place === 1}>
          {mine ? <FinalPlace place={mine.place} score={mine.score} /> : line ? <Line>{line}</Line> : null}
        </EyesUp>
      );
    }

    case "done": {
      const mine = revealedPlace(view, me.id);
      return (
        <EyesUp title="That's the show" player={me} mood={mine?.place === 1 ? "win" : "wave"} crowned={mine?.place === 1}>
          {mine && <FinalPlace place={mine.place} score={mine.score} />}
          <ReportCard view={view} me={me} />
          <Line>Thanks for playing. The TV can start another game whenever you are ready.</Line>
        </EyesUp>
      );
    }

    default:
      return <EyesUp />;
  }
}
