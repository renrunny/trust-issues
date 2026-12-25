"use client";

/**
 * The "eyes up" screens: every moment the phone has nothing to ask.
 * Opening, title cards, reveals, standings, the finale and the end.
 *
 * What they say is worked out in aside.ts. Nothing here may run ahead of the
 * TV: see useShown for how a phone stays behind it.
 */

import type { Beat, ClientView, PublicPlayer } from "@/game/types";
import { TWISTS } from "@/game/twists";
import { GameBadge, GAMES } from "@/components/games";
import { TwistTag } from "@/components/twists";
import { fmt } from "@/components/ui";
import { asidesFor, gapLine, points, roundStory, scoresBefore } from "./aside";
import { HOLD } from "../timing";
import { ErrorNote, EyesUp, HowtoSwitch, ordinal, playerById, revealedPlace, seatedPlayers, Spinner, Tick, useSender, type ScreenProps } from "./parts";
import { DoorsWatch } from "./Doors";
import { ReportCard } from "./Report";
import { Ladder, Receipt } from "./Story";
import { useShown } from "./useShown";

const SITTING_OUT = "You're in from the next game, level with last place.";

/** "2nd of 6" */
function standing(view: ClientView, me: PublicPlayer): string {
  return `${ordinal(me.rank)} of ${seatedPlayers(view).filter((p) => !p.waiting).length}`;
}

/** Whether anybody has a point yet. Before that, everybody is first and nobody cares. */
const scored = (view: ClientView) => view.players.some((p) => p.role === "player" && p.score > 0);

/** What this phone has to say about the beat on the TV, one line after the other, never before the TV. */
function BeatAside({ room, view, me, beat, children }: ScreenProps & { beat: Beat; children?: React.ReactNode }) {
  const frames = asidesFor(view, me, beat);
  const passed = useShown(
    room,
    view,
    frames.map((f) => f.at),
  );
  const f = frames[Math.max(1, passed) - 1] ?? frames[0];
  const others = (f.with?.ids ?? []).map((id) => playerById(view, id)).filter((p): p is PublicPlayer => !!p);
  return (
    <EyesUp title={f.title} sub={f.sub} player={me} mood={f.mood} crowned={f.crowned} others={others} othersMood={f.with?.mood} sticker={f.sticker}>
      {children}
    </EyesUp>
  );
}

/** Your round: how it went, what paid, and where that leaves you. */
function RoundScores({ room, view, me, beat }: ScreenProps & { beat: Extract<Beat, { t: "scores" }> }) {
  const seen = useShown(room, view, [0, HOLD.gains, HOLD.scores]);
  const added = seen > 2;
  const delta = beat.deltas[me.id];
  if (!delta) return <EyesUp player={me} mood="wave" title="You sat this one out." sub="Next one's yours." />;
  const story = roundStory(view, me, beat);
  return (
    <EyesUp
      player={me}
      // The TV is still counting: the first line takes the place of the second, so that nothing moves.
      {...(added ? { title: story.title, sub: story.sub, mood: story.mood, crowned: story.to === 1 && story.from > 1, sticker: points(delta.total) } : { title: "And that makes…", sub: "\u00a0", mood: "think" as const })}
    >
      {/* The room as it was, then what paid, and then where that leaves everybody: in the order of the TV, and never moving the picture. */}
      {delta.parts.length > 0 && (
        <div key={seen > 1 ? "paid" : "wait"} className={seen > 1 ? undefined : "invisible"} aria-hidden={seen > 1 ? undefined : true}>
          <Receipt delta={delta} />
        </div>
      )}
      <Ladder key={added ? "now" : "was"} view={view} me={me} {...(added ? { from: story.from } : { was: scoresBefore(view, beat) })} />
    </EyesUp>
  );
}

/** A title card. If the TV is explaining the game for this player, they can say when they've heard enough. */
function Intro({ room, view, me }: ScreenProps) {
  const s = useSender(room.send);
  const intro = view.intro;
  if (!intro || intro.kind === "board") return <EyesUp player={me} mood="sly" />;
  const learning = intro.first && !!intro.newTo?.includes(me.id);
  const ready = !!intro.ready?.includes(me.id);
  const twist = intro.twist;
  const lucky = twist === "underdog" && !!intro.underdogs?.includes(me.id);
  const gap = gapLine(view, me);
  const sub = me.waiting
    ? SITTING_OUT
    : intro.first && !learning
      ? "The TV is explaining this one for somebody new."
      : lucky
        ? "That's you. Everything you earn this round counts double."
        : twist
          ? TWISTS[twist].rule
          : intro.final && scored(view) && gap
            ? `Last one of the night. You're ${ordinal(me.rank)}, ${gap.charAt(0).toLowerCase()}${gap.slice(1)}`
            : GAMES[intro.kind].line;
  const tags = intro.run || intro.mult > 1 || twist;
  return (
    <EyesUp
      kicker={intro.final ? "The last game" : "Up next"}
      title={intro.title}
      sub={sub}
      player={me}
      mood={learning && !ready ? "think" : lucky ? "win" : "sly"}
      prop={<GameBadge kind={intro.kind} style={{ fontSize: "1em" }} />}
    >
      {tags && (
        <p className="flex flex-wrap justify-center gap-2">
          {twist && <TwistTag id={twist} className="text-base" />}
          {intro.run && (
            <span className="pill text-base">
              {intro.run.no} of {intro.run.of} in a row
            </span>
          )}
          {intro.mult > 1 && <span className="pill text-base">Points ×{intro.mult}</span>}
        </p>
      )}
      {learning && !me.waiting && (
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
      )}
      {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
    </EyesUp>
  );
}

/** The standings between acts. */
function Board({ view, me }: { view: ClientView; me: PublicPlayer }) {
  if (me.waiting) return <EyesUp player={me} mood="wave" title="You made it." sub={SITTING_OUT} />;
  if (!scored(view)) return <EyesUp player={me} mood="deadpan" title="Nobody has anything." sub="It can only go up from here." />;
  const n = seatedPlayers(view).filter((p) => !p.waiting).length;
  const first = me.rank === 1;
  const last = me.rank === n;
  return (
    <EyesUp title={first ? "You're in front." : `You're ${standing(view, me)}.`} sub={gapLine(view, me)} player={me} mood={first ? "win" : last ? "sad" : me.rank === 2 ? "sly" : "think"} crowned={first}>
      <Ladder view={view} me={me} />
    </EyesUp>
  );
}

function Done({ view, me }: { view: ClientView; me: PublicPlayer }) {
  const mine = revealedPlace(view, me.id);
  const won = mine?.place === 1;
  const title = !mine ? "That's the show." : won ? "You won!" : `You finished ${ordinal(mine.place)}.`;
  const sub = won ? "Same again? Somebody will want revenge." : "Same again? You'll want revenge.";
  // The card has the picture, the place and the points on it already.
  if (view.me.report) {
    return (
      <>
        <header className="flex flex-col gap-0.5 text-center">
          <h1 className="font-display animate-rise text-[2rem] leading-none font-extrabold">{title}</h1>
          <p className="text-mute text-base">{sub}</p>
        </header>
        <ReportCard view={view} me={me} />
      </>
    );
  }
  return <EyesUp title={title} sub={sub} player={me} mood={won ? "win" : "wave"} crowned={won} sticker={mine ? { text: fmt(mine.score), tone: "good" } : undefined} />;
}

export function Watch(props: ScreenProps) {
  const { room, view, me } = props;
  switch (view.stage) {
    case "opening": {
      const beat = view.beats.at(-1);
      if (!beat) return <EyesUp player={me} mood="sly" />;
      return (
        <BeatAside {...props} beat={beat}>
          {beat.t === "howto" && me.role === "player" && <HowtoSwitch room={room} me={me} />}
        </BeatAside>
      );
    }
    case "intro":
      return <Intro {...props} />;
    case "board":
      return <Board view={view} me={me} />;
    case "play": {
      const r = view.round;
      if (!r) return <EyesUp player={me} />;
      if (!r.participants.includes(me.id)) return <EyesUp player={me} mood="wave" title={me.role === "player" ? "Nearly your turn." : "You're watching."} sub={me.role === "player" ? SITTING_OUT : "Shout advice. Good or bad."} />;
      const beat = r.beats.at(-1);
      if (!beat) return <EyesUp player={me} />;
      if (beat.t === "scores") return <RoundScores {...props} beat={beat} />;
      // The bag you have been staring at all round has something to say here.
      if (beat.t === "doorsTurn") return <DoorsWatch room={room} view={view} me={me} beat={beat} />;
      return <BeatAside {...props} beat={beat} />;
    }
    case "finale": {
      const beat = view.beats.at(-1);
      return beat ? <BeatAside {...props} beat={beat} /> : <EyesUp player={me} mood="think" />;
    }
    case "done":
      return <Done view={view} me={me} />;
    default:
      return <EyesUp player={me} />;
  }
}
