"use client";

/** Identity Theft on a phone: who you are, and who you think they are. */

import type { IdentityView, PlayerId, PublicPlayer } from "../types";
import { Avatar, cx } from "../ui";
import { Aside, EyesUp, Footer, Locked, nameOf, Peek, peopleIn, playerById, Spinner, StepHead, Tick, useSender, type RoundProps, type Sender } from "./parts";

type Props = RoundProps<IdentityView>;

/** "You are DEV." Shown only while it is held. */
function Part({ view, me, round }: Props) {
  const as = playerById(view, round.my?.as);
  const self = as?.id === me.id;
  return (
    <Peek cover="Hold to see who you are" testId="part">
      <span className="text-lg font-bold">You are</span>
      <span className="fc-order">{self ? "Yourself" : (as?.name ?? "?")}</span>
      <span className="text-base font-bold">{self ? "Act natural. It's harder than it sounds." : "Don't say so."}</span>
    </Peek>
  );
}

/** A row of faces for one performer: tap whoever they were being. */
function Suspects({ people, performer, said, sender }: { people: PublicPlayer[]; performer: PlayerId; said?: PlayerId; sender: Sender }) {
  return (
    <div className="fc-suspects" role="radiogroup">
      {people.map((p) => (
        <button
          key={p.id}
          type="button"
          role="radio"
          aria-checked={said === p.id}
          data-testid={`who-${performer}-${p.id}`}
          className={cx("fc-suspect", said === p.id && "fc-is-on")}
          disabled={sender.busy !== null}
          onClick={() => void sender.run(`${performer}${p.id}`, { type: "who", performer, as: p.id })}
        >
          <Avatar index={p.hand} className="text-[1.6rem]" />
          <span>{p.name}</span>
        </button>
      ))}
    </div>
  );
}

function Study(props: Props) {
  const { send, round, me } = props;
  const s = useSender(send);
  const done = round.done.includes(me.id);
  return (
    <>
      <StepHead kicker="Answer this as somebody else" title={round.situation} />
      <Part {...props} />
      <Aside>When it&apos;s your turn, answer out loud, exactly the way they would.</Aside>
      <Footer>
        <button type="button" data-testid="ready" className="fc-btn fc-btn-gold fc-btn-lg fc-btn-block" disabled={done || s.busy !== null} onClick={() => void s.run("ready", { type: "ready" })}>
          {s.busy ? <Spinner /> : done ? <Tick /> : null}
          {done ? "Waiting for the others" : "I'm ready"}
        </button>
      </Footer>
    </>
  );
}

function OnStage(props: Props) {
  const { send, round, me } = props;
  const s = useSender(send);
  return (
    <>
      <StepHead kicker="You're on. Say it out loud" title={round.situation} />
      <Part {...props} />
      <Footer>
        <button type="button" data-testid="ready" className="fc-btn fc-btn-gold fc-btn-lg fc-btn-block" disabled={round.done.includes(me.id) || s.busy !== null} onClick={() => void s.run("ready", { type: "ready" })}>
          {s.busy ? <Spinner /> : null}
          And scene
        </button>
      </Footer>
    </>
  );
}

function Guess({ send, view, round }: Props) {
  const s = useSender(send);
  const performer = round.performer!;
  return (
    <>
      <StepHead kicker="Listen closely" title={`Who is ${nameOf(view, performer)} being?`} sub="It might even be themselves. You can change your mind until the end." />
      <div className="fc-card p-3">
        <Suspects people={peopleIn(view)} performer={performer} said={round.my?.guesses[performer]} sender={s} />
      </div>
    </>
  );
}

function Match({ send, view, round, me }: Props) {
  const s = useSender(send);
  const people = peopleIn(view);
  const performers = round.order.filter((id) => id !== me.id);
  const guesses = round.my?.guesses ?? {};
  const missing = performers.filter((id) => !guesses[id]).length;
  return (
    <>
      <StepHead kicker="Last chance" title="Who was who?" sub="Somebody might have been themselves." />
      {performers.map((id) => (
        <section key={id} className="fc-card flex flex-col gap-2 p-3" aria-label={`${nameOf(view, id)} was being`}>
          <h2 className="px-1 text-lg font-black">{nameOf(view, id)} was being</h2>
          <Suspects people={people} performer={id} said={guesses[id]} sender={s} />
        </section>
      ))}
      <Footer>
        <button type="button" data-testid="ready" className="fc-btn fc-btn-gold fc-btn-lg fc-btn-block" disabled={s.busy !== null} onClick={() => void s.run("ready", { type: "ready" })}>
          {missing ? `Lock it in with ${missing} blank` : "Lock it in"}
        </button>
      </Footer>
    </>
  );
}

export function IdentityScreen(props: Props) {
  const { round, me } = props;
  if (round.step === "study") return <Study {...props} />;
  if (round.step === "perform") return round.performer === me.id ? <OnStage {...props} /> : <Guess {...props} />;
  if (round.done.includes(me.id)) return <Locked />;
  if (!round.order.some((id) => id !== me.id)) return <EyesUp player={me} />;
  return <Match {...props} />;
}
