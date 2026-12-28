"use client";

/** Taking a Dive on a phone: decide in secret, promise in public, and judge the rest. */

import { useState } from "react";
import type { DiveView } from "../types";
import { Hand } from "../cast/Hand";
import { Aside, Choice, EyesUp, Footer, JudgeButtons, Locked, nameOf, peopleIn, PromisePicker, Spinner, StepHead, useLatest, useSender, type RoundProps } from "./parts";

type Props = RoundProps<DiveView>;

/** The performer's half of the deal: try or fail, then who to look in the eye. */
function Decide({ send, view, me, round }: Props) {
  const s = useSender(send);
  const my = round.my!;
  if (!my.choice) {
    return (
      <>
        <StepHead kicker={`Your turn. ${round.seconds} seconds`} title={round.challenge} sub="Screen to yourself. Which is it?" />
        <div className="grid gap-3">
          <Choice testId="straight" className="fc-is-teal" sub="Make it: 400. Miss, and you earn 100 for everyone who calls it a dive." disabled={s.busy !== null} busy={s.busy === "straight"} onClick={() => void s.run("straight", { type: "deal", choice: "straight" })}>
            Really try
          </Choice>
          <Choice testId="dive" className="fc-is-red" sub="Fail on purpose. Fool them: 600. Get caught: lose 200." disabled={s.busy !== null} busy={s.busy === "dive"} onClick={() => void s.run("dive", { type: "deal", choice: "dive" })}>
            Take a dive
          </Choice>
        </div>
        {my.canReroll && (
          <button type="button" data-testid="reroll" className="fc-btn fc-btn-block mt-auto" disabled={s.busy !== null} onClick={() => void s.run("reroll", { type: "reroll" })}>
            {s.busy === "reroll" ? <Spinner /> : "Not that one. Give me another"}
          </button>
        )}
      </>
    );
  }
  if (my.vow === undefined) {
    return (
      <>
        <StepHead kicker="Whatever you just picked" title="Promise somebody you'll really try" sub="Keep it and you both get 100. Break it and they get a Grudge." />
        <PromisePicker people={peopleIn(view, me.id)} nobody="I'm promising nobody" sender={s} onPick={(to) => void s.run(to ?? "nobody", { type: "vow", to })} />
      </>
    );
  }
  return (
    <Locked title={my.vow ? "Now say it" : "Warm up"}>
      <p>{my.vow ? `Look at ${nameOf(view, my.vow)} and say it out loud: "I promise I'll really try."` : "You promised nobody. Everyone will notice."}</p>
    </Locked>
  );
}

function Bet({ send, view, round }: Props) {
  const s = useSender(send);
  const name = nameOf(view, round.performer);
  const bet = (make: boolean) => void s.run(make ? "yes" : "no", { type: "bet", make });
  return (
    <>
      <StepHead kicker={`${name} has ${round.seconds} seconds to`} title={round.challenge} />
      <h2 className="fc-font-display mt-auto text-center text-2xl">Will {name} make it?</h2>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" data-testid="bet-yes" className="fc-btn fc-verdict fc-is-teal" disabled={s.busy !== null} onClick={() => bet(true)}>
          Yes
        </button>
        <button type="button" data-testid="bet-no" className="fc-btn fc-verdict fc-is-red" disabled={s.busy !== null} onClick={() => bet(false)}>
          No
        </button>
      </div>
      <p className="fc-phone-line">100 points if you&apos;re right.</p>
    </>
  );
}

/** Everyone counts out loud; the TV shows the middle of what they heard. */
function Tally({ send, view, round }: Props) {
  const [n, setN] = useState(round.my?.count ?? 0);
  const push = useLatest<number>(send, (count) => ({ type: "count", n: count }), 250);
  const to = (next: number) => {
    setN(next);
    push(next);
  };
  return (
    <>
      <StepHead kicker={`${nameOf(view, round.performer)} needs ${round.target}`} title={round.challenge} />
      <button type="button" data-testid="tally" className="fc-btn fc-btn-gold fc-tally" onClick={() => to(Math.min(99, n + 1))}>
        <span className="tabular text-[6.5rem] leading-none font-black">{n}</span>
        <span className="text-lg font-bold">Tap once for each one you hear</span>
      </button>
      <button type="button" data-testid="tally-minus" className="fc-btn fc-btn-block" disabled={n === 0} onClick={() => to(Math.max(0, n - 1))}>
        One too many
      </button>
    </>
  );
}

function Go({ send, me, round }: Props) {
  const s = useSender(send);
  return (
    <>
      <StepHead kicker="Go!" title={round.challenge} sub={round.target ? `You need ${round.target}.` : undefined} />
      <div className="flex flex-1 items-end justify-center">
        <Hand index={me.hand} pose="jazz" mood="shock" cuff={30} className="animate-pop" style={{ fontSize: "11rem" }} />
      </div>
      {round.target !== null && (
        <Footer>
          <button type="button" data-testid="ready" className="fc-btn fc-btn-block" disabled={s.busy !== null || round.done.includes(me.id)} onClick={() => void s.run("ready", { type: "ready" })}>
            That&apos;s all I&apos;ve got
          </button>
        </Footer>
      )}
    </>
  );
}

function Accuse({ send, view, round }: Props) {
  const s = useSender(send);
  const name = nameOf(view, round.performer);
  const call = (dive: boolean) => void s.run(dive ? "dive" : "honest", { type: "accuse", dive });
  return (
    <>
      <StepHead
        kicker={`${name} missed`}
        title="Honest miss, or a dive?"
        sub={round.swore ? `${name} promised ${round.swore === view.me.id ? "you" : nameOf(view, round.swore)} they'd really try.` : `${name} promised nobody anything.`}
      />
      <div className="mt-auto grid grid-cols-2 gap-3">
        <button type="button" data-testid="call-honest" className="fc-btn fc-verdict fc-is-teal" disabled={s.busy !== null} onClick={() => call(false)}>
          Honest miss
        </button>
        <button type="button" data-testid="call-dive" className="fc-btn fc-verdict fc-is-red" disabled={s.busy !== null} onClick={() => call(true)}>
          It&apos;s a dive
        </button>
      </div>
      <p className="fc-phone-line">200 points if you&apos;re right.</p>
    </>
  );
}

export function DiveScreen(props: Props) {
  const { send, view, me, round } = props;
  const mine = round.performer === me.id;
  const my = round.my!;
  switch (round.step) {
    case "deal":
      if (mine) return <Decide {...props} />;
      // Keyed on the challenge: a swap takes the bets off the table.
      return my.bet === undefined ? <Bet key={round.challengeNo} {...props} /> : <Locked title="Bet placed" />;
    case "act":
      if (mine) return <Go {...props} />;
      if (round.target !== null) return <Tally {...props} />;
      break;
    case "accuse":
      if (!mine) return my.call === undefined ? <Accuse {...props} /> : <Locked title="Noted" />;
      return (
        <EyesUp title="Look innocent" player={me} mood="sad">
          <Aside>They&apos;re deciding whether that was real.</Aside>
        </EyesUp>
      );
  }
  if (mine) {
    return (
      <EyesUp title="And stop" player={me} mood="shock">
        <Aside>They&apos;re deciding whether that counts.</Aside>
      </EyesUp>
    );
  }
  if (my.judged !== undefined) return <Locked title="Noted" />;
  const name = nameOf(view, round.performer);
  return (
    <>
      <StepHead kicker={`${name} has to`} title={round.challenge} />
      <JudgeButtons send={send} ask={`Did ${name} do it?`} yes="They did it" no="Nope" />
    </>
  );
}
