"use client";

/** Everyone Has a Price on a phone: a slider, a hunch, and afterwards a verdict. */

import { useState } from "react";
import { PRICE } from "../constants";
import type { PriceView } from "../types";
import { Hand } from "../cast/Hand";
import { fmt } from "../ui";
import { Aside, ChoiceGrid, EyesUp, Footer, JudgeButtons, Locked, nameOf, peopleIn, PlayerChoice, Slider, StepHead, useSender, type RoundProps } from "./parts";

type Props = RoundProps<PriceView>;

function Bid({ send, round }: Props) {
  const s = useSender(send);
  const [price, setPrice] = useState(250);
  return (
    <>
      <StepHead kicker="What would you do this for?" title={round.dare} />
      <section className="fc-card flex flex-col items-center gap-3 px-4 py-4">
        <p className="tabular text-6xl leading-none font-black" aria-hidden>
          {fmt(price)}
        </p>
        <Slider testId="price" label="Your price" value={price} max={PRICE.max} step={PRICE.step} onChange={setPrice} />
        <p className="text-mute text-center text-base font-medium">Lowest does it, and is paid the next price up. So just be honest.</p>
      </section>
      <div className="mt-auto grid grid-cols-[2fr_1fr] gap-3">
        <button type="button" data-testid="bid" className="fc-btn fc-btn-gold fc-btn-lg" disabled={s.busy !== null} aria-busy={s.busy === "bid" || undefined} onClick={() => void s.run("bid", { type: "bid", price })}>
          {fmt(price)} it is
        </button>
        <button type="button" data-testid="no-way" className="fc-btn fc-btn-lg" disabled={s.busy !== null} onClick={() => void s.run("no", { type: "bid", price: null })}>
          No way
        </button>
      </div>
    </>
  );
}

function Spot({ send, view, me, round }: Props) {
  const s = useSender(send);
  const people = peopleIn(view, me.id).filter((p) => p.id !== round.resting);
  return (
    <>
      <StepHead kicker={round.resting === me.id ? "You're resting. Fair enough" : "Now, a bet"} title="Who will be cheapest?" sub={`Spot them and it's ${PRICE.spotted} points.`} />
      <ChoiceGrid count={people.length}>
        {people.map((p) => (
          <PlayerChoice key={p.id} testId={`spot-${p.id}`} player={p} busy={s.busy === p.id} disabled={s.busy !== null} onClick={() => void s.run(p.id, { type: "spot", target: p.id })} />
        ))}
      </ChoiceGrid>
    </>
  );
}

function OnStage({ send, round, me }: Props) {
  const s = useSender(send);
  const [sure, setSure] = useState(false);
  return (
    <>
      <StepHead kicker={`You're doing this for ${fmt(round.pay)}`} title={round.dare} />
      <div className="flex flex-1 items-end justify-center">
        <Hand index={me.hand} pose="jazz" mood="shock" cuff={30} className="animate-pop" style={{ fontSize: "11rem" }} />
      </div>
      <Aside>Off you go. The others decide whether it counts.</Aside>
      <Footer>
        <button
          type="button"
          data-testid="quit"
          className={sure ? "fc-btn fc-btn-red fc-btn-block" : "fc-btn fc-btn-block"}
          disabled={s.busy !== null}
          onClick={() => {
            if (sure) void s.run("quit", { type: "quit" });
            else setSure(true);
          }}
        >
          {sure ? `Really back out? It costs ${-PRICE.backedOut}` : "I can't do it"}
        </button>
      </Footer>
    </>
  );
}

function Judge({ send, view, round }: Props) {
  const name = nameOf(view, round.performer);
  return (
    <>
      <StepHead kicker={`${name} is on, for ${fmt(round.pay)}`} title={round.dare} sub={round.slow ? "This one goes on a while. Say yes once it has started." : undefined} />
      <JudgeButtons send={send} ask={round.slow ? "Has it started?" : `Did ${name} do it?`} yes="Yes" no="Not really" />
    </>
  );
}

export function PriceScreen(props: Props) {
  const { round, me } = props;
  const my = round.my!;
  if (round.step === "perform") {
    if (round.performer === me.id) return <OnStage {...props} />;
    return my.judged === undefined ? <Judge {...props} /> : <Locked title="Noted" />;
  }
  if (my.bid === undefined && round.resting !== me.id) return <Bid {...props} />;
  if (my.guess === undefined) return <Spot {...props} />;
  if (round.resting === me.id) {
    return (
      <EyesUp title="Sit this one out" player={me} mood="laugh">
        <Aside>You&apos;ve suffered enough. For now.</Aside>
      </EyesUp>
    );
  }
  return (
    <Locked>
      <p>Tags go up as soon as everyone has named a price.</p>
    </Locked>
  );
}
