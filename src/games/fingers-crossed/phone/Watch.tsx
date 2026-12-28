"use client";

/**
 * The "eyes up" screens: every moment the phone has nothing to ask.
 * Opening, title cards, reveals, the palm reading and the end.
 *
 * Nothing here may run ahead of the TV: a line only ever uses beats the
 * server has already released, and never gives away what is about to open.
 */

import type { Beat, Delta, PublicPlayer } from "../types";
import type { Mood, Pose } from "../cast/Hand";
import { GAMES } from "../games";
import { Prop } from "../props";
import { cx, fmt, listNames, ordinal, signed } from "../ui";
import { Aside, Choice, EyesUp, nameOf, revealedPlace, seatedPlayers, Spinner, Tick, useSender, type ScreenProps } from "./parts";

const SITTING_OUT = "You're in. You play from the next game, level with last place.";

/** The player's own slice of a scores beat. */
function RoundResult({ view, me, delta }: { view: ScreenProps["view"]; me: PublicPlayer; delta: Delta | undefined }) {
  return (
    <div className="fc-card animate-rise flex w-full flex-col gap-2 px-4 py-3.5 text-left" role="status">
      {!delta ? (
        <p className="text-lg font-medium">You sat this one out.</p>
      ) : delta.lines.length === 0 ? (
        <p className="text-lg font-medium">Nothing this time. Honesty rarely pays.</p>
      ) : (
        <>
          <ul className="flex flex-col gap-1 text-lg font-medium">
            {delta.lines.map((line, i) => (
              <li key={i} className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 [overflow-wrap:anywhere]">{line.label}</span>
                <span className={cx("tabular font-extrabold", line.points < 0 ? "fc-text-red-deep" : "fc-text-teal-deep")}>{signed(line.points)}</span>
              </li>
            ))}
          </ul>
          <p className="flex items-baseline justify-between gap-3 border-t-[0.15rem] border-ink pt-2 text-lg font-black">
            <span>This game</span>
            <span className="tabular text-2xl">{signed(delta.total)}</span>
          </p>
        </>
      )}
      <p className="text-base font-medium">
        Total <strong className="tabular font-black">{fmt(me.score)}</strong>, {ordinal(me.rank)} of {seatedPlayers(view).length}
      </p>
    </div>
  );
}

/** A short personal aside for the moment on the TV, or null. */
function asideFor(props: ScreenProps, beat: Beat): string | null {
  const { view, me } = props;
  switch (beat.t) {
    case "cast":
      return "That's you up there. Wave.";
    case "vows": {
      const mine = beat.rows.find((r) => r.from === me.id);
      const toMe = beat.rows.filter((r) => r.to === me.id).map((r) => nameOf(view, r.from));
      if (mine) return `Say it out loud, to ${nameOf(view, mine.to)}. Eye contact.`;
      if (toMe.length) return `${toMe.join(" and ")} ${toMe.length === 1 ? "is" : "are"} promising you. Remember this moment.`;
      return null;
    }
    case "tags":
      return "Dearest first. Lowest does it.";
    case "nextUp":
      return beat.performer === me.id ? "It's you now. Sorry." : null;
    case "paid":
      return beat.performer === me.id ? (beat.done ? `${fmt(beat.pay)} points. Was it worth it?` : "They say it didn't count.") : null;
    case "bang":
      return "Hands where we can see them.";
    case "hands":
      return beat.rows.length > 1 ? "Whose fingers are crossed?" : null;
    case "unmask":
      return beat.performer === me.id ? "This one's you." : null;
    case "verdict":
      return beat.performer === me.id ? "Here it comes." : null;
    case "count":
      return beat.driver === me.id ? "Watch their faces." : "One hand at a time.";
    case "payout": {
      const share = beat.cuts.find((c) => c.id === me.id)?.amount ?? 0;
      return share ? `${fmt(share)} is yours.` : "You got nothing. You could shout about it.";
    }
    case "ashes":
      return "Not one point for anybody.";
    case "palm":
      return beat.palm.id === me.id ? "She's reading your palm." : null;
    default:
      return null;
  }
}

/** How this player's hand takes it. Only for things the TV has already made plain. */
function actFor(me: PublicPlayer, beat: Beat | undefined): { mood: Mood; pose?: Pose } {
  switch (beat?.t) {
    case "cast":
      return { mood: "laugh" };
    case "vows":
      return beat.rows.some((r) => r.from === me.id) ? { mood: "glam", pose: "pinky" } : { mood: "sly" };
    case "bang":
      return { mood: "shock", pose: "jazz" };
    case "scores": {
      const total = beat.deltas[me.id]?.total ?? 0;
      return total > 0 ? { mood: "laugh", pose: "thumb" } : total < 0 ? { mood: "shock" } : { mood: "sad" };
    }
    case "paid":
      return beat.performer === me.id ? (beat.done ? { mood: "laugh", pose: "thumb" } : { mood: "sad" }) : { mood: "laugh" };
    case "payout":
      return (beat.cuts.find((c) => c.id === me.id)?.amount ?? 0) > 0 ? { mood: "laugh" } : { mood: "angry", pose: "fist" };
    case "ashes":
      return { mood: "sad" };
    case "palm":
      return beat.palm.id === me.id ? { mood: "shock" } : { mood: "sly" };
    default:
      return { mood: "grin" };
  }
}

/** A title card. The first time round people can say they've got it, and anyone with a Grudge can decide to use it. */
function Intro({ send, view, me }: ScreenProps) {
  const s = useSender(send);
  const intro = view.intro;
  if (!intro) return <EyesUp player={me} mood="sly" />;
  const game = GAMES[intro.kind];
  const learning = intro.first && !me.waiting;
  const striking = intro.strikers.includes(me.id);
  const ready = intro.ready.includes(me.id);
  return (
    <section className="flex flex-1 flex-col justify-center gap-4 py-2">
      <div className="fc-card flex items-center gap-4 px-4 py-4">
        <Prop name={game.prop} style={{ fontSize: "4.5rem" }} />
        <div className="min-w-0">
          <p className="fc-text-red text-sm font-extrabold">{intro.final ? "The last game" : "Up next"}</p>
          <h1 className="fc-font-display text-[1.7rem]">{game.name}</h1>
          <p className="text-mute text-base font-medium">{game.line}</p>
        </div>
      </div>
      {me.waiting && <Aside>{SITTING_OUT}</Aside>}
      {striking && (
        <div className="fc-card flex flex-col gap-3 px-4 py-4" data-testid="grudges">
          <h2 className="fc-font-display flex items-center gap-2 text-xl">
            <Prop name="grudge" style={{ fontSize: "2.2rem" }} /> You hold a Grudge
          </h2>
          <p className="text-mute text-base font-medium">Set it now and you take half of what they win in this game. Nobody is told until it happens.</p>
          {view.me.grudges.map((g) => (
            <Choice key={g.id} testId={`grudge-${g.id}`} selected={g.armed} busy={s.busy === `g${g.id}`} disabled={s.busy !== null || ready} onClick={() => void s.run(`g${g.id}`, { type: "grudge", id: g.id, on: !g.armed })}>
              Use it on {nameOf(view, g.against)}
            </Choice>
          ))}
        </div>
      )}
      {intro.final && view.me.grudges.length > 0 && (
        <Aside>
          {view.me.grudges.length === 1 ? "Your Grudge goes" : "Your Grudges go"} off in this one, whatever happens. Half of what {listNames([...new Set(view.me.grudges.map((g) => nameOf(view, g.against)))])} wins is yours.
        </Aside>
      )}
      {learning && <Aside>The TV is explaining this one.</Aside>}
      {(learning || striking) && (
        <button type="button" data-testid="got-it" className="fc-btn fc-btn-gold fc-btn-lg fc-btn-block" disabled={ready || s.busy !== null} aria-busy={s.busy === "ready" || undefined} onClick={() => void s.run("ready", { type: "ready" })}>
          {s.busy === "ready" ? <Spinner /> : ready ? <Tick /> : null}
          {ready ? "Waiting for the others" : striking ? (view.me.grudges.some((g) => g.armed) ? "It's set. Say nothing" : "Save it for later") : "Got it"}
        </button>
      )}
    </section>
  );
}

/** Place and score, once the TV has read them out. */
function FinalPlace({ place, score }: { place: number; score: number }) {
  return (
    <div className="fc-card animate-pop flex w-full flex-col items-center gap-1 px-4 py-4" role="status">
      <p className="fc-font-display text-3xl">{place === 1 ? "You won!" : `You finished ${ordinal(place)}`}</p>
      <p className="tabular text-xl font-black">{fmt(score)} points</p>
    </div>
  );
}

export function Watch(props: ScreenProps) {
  const { view, me } = props;
  switch (view.stage) {
    case "opening": {
      const beat = view.beats.at(-1);
      return (
        <EyesUp player={me} {...actFor(me, beat)}>
          {beat && asideFor(props, beat) && <Aside>{asideFor(props, beat)}</Aside>}
        </EyesUp>
      );
    }

    case "intro":
      return <Intro {...props} />;

    case "play": {
      const r = view.round;
      if (!r) return <EyesUp player={me} />;
      if (!r.participants.includes(me.id)) {
        return (
          <EyesUp player={me}>
            <Aside>{SITTING_OUT}</Aside>
          </EyesUp>
        );
      }
      const beat = r.beats.at(-1);
      if (beat?.t === "scores") {
        return (
          <EyesUp title="How you did" player={me} {...actFor(me, beat)}>
            <RoundResult view={view} me={me} delta={beat.deltas[me.id]} />
          </EyesUp>
        );
      }
      const line = beat && asideFor(props, beat);
      return (
        <EyesUp player={me} {...actFor(me, beat)}>
          {line && <Aside>{line}</Aside>}
        </EyesUp>
      );
    }

    case "finale": {
      const mine = revealedPlace(view, me.id);
      const beat = view.beats.at(-1);
      const line = !mine && beat ? asideFor(props, beat) : null;
      return (
        <EyesUp player={me} pose={mine?.place === 1 ? "jazz" : "open"} mood={mine ? (mine.place === 1 ? "laugh" : "sad") : "sly"}>
          {mine && <FinalPlace {...mine} />}
          {line && <Aside>{line}</Aside>}
        </EyesUp>
      );
    }
  }
}
