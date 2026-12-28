"use client";

/** Cut Me In on a phone: the sliders for whoever drives, and demands for everybody else. */

import { useState } from "react";
import { CUT } from "../constants";
import type { CutView, PlayerId } from "../types";
import { Avatar, cx, fmt } from "../ui";
import { Aside, EyesUp, Footer, Locked, nameOf, peopleIn, Slider, Spinner, StepHead, Tick, useLatest, useSender, type RoundProps } from "./parts";

type Props = RoundProps<CutView>;
type Shares = Record<PlayerId, number>;

const sum = (shares: Shares) => Object.values(shares).reduce((a, b) => a + b, 0);
const toStep = (n: number) => Math.floor(n / CUT.step) * CUT.step;

function Drive({ send, view, me, round }: Props) {
  const others = peopleIn(view, me.id);
  const s = useSender(send);
  const push = useLatest<Shares>(send, (cuts) => ({ type: "cut", cuts }), 350);
  const [given, setGiven] = useState<Shares>(() => Object.fromEntries(others.map((p) => [p.id, round.cuts[p.id] ?? 0])));
  const mine = round.pot - sum(given);

  const change = (next: Shares) => {
    setGiven(next);
    push(next);
  };
  /** Nobody can be given more than there is. */
  const give = (id: PlayerId, wanted: number) => change({ ...given, [id]: Math.max(0, Math.min(wanted, given[id] + mine)) });
  const even = () => change(Object.fromEntries(others.map((p) => [p.id, toStep(round.pot / (others.length + 1))])));

  return (
    <>
      <section className="fc-card flex items-center justify-between gap-3 px-4 py-3">
        <div>
          <p className="fc-text-red text-sm font-extrabold">You&apos;re dividing {fmt(round.pot)}</p>
          <p className="text-lg font-bold">
            You need {round.need} yes {round.need === 1 ? "vote" : "votes"}
          </p>
        </div>
        <p className="text-right leading-none">
          <span className="text-mute text-sm font-bold">Your cut</span>
          <span data-testid="my-cut" className="tabular block text-4xl font-black">
            {fmt(mine)}
          </span>
        </p>
      </section>
      <div className="flex flex-col gap-2.5">
        {others.map((p) => {
          const demand = round.demands[p.id];
          return (
            <section key={p.id} className="fc-card flex flex-col px-3 pt-2 pb-1">
              <div className="flex items-center gap-2">
                <Avatar index={p.hand} className="text-lg" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-lg leading-tight font-black">{p.name}</span>
                  <span className={cx("block text-sm leading-tight font-bold", round.sworn.includes(p.id) ? "fc-text-teal-deep" : "text-mute")}>
                    {round.sworn.includes(p.id) ? "Promised you a yes" : demand !== undefined ? `Wants ${fmt(demand)}` : "Waiting to hear"}
                  </span>
                </span>
                <span className="tabular text-3xl font-black">{fmt(given[p.id])}</span>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" className="fc-btn fc-nudge" aria-label={`Less for ${p.name}`} disabled={given[p.id] === 0} onClick={() => give(p.id, given[p.id] - CUT.step)}>
                  {"\u2212"}
                </button>
                <Slider testId={`cut-${p.id}`} label={`${p.name}'s cut`} value={given[p.id]} max={round.pot} step={CUT.step} onChange={(v) => give(p.id, v)} />
                <button type="button" className="fc-btn fc-nudge" aria-label={`More for ${p.name}`} disabled={mine === 0} onClick={() => give(p.id, given[p.id] + CUT.step)}>
                  +
                </button>
              </div>
            </section>
          );
        })}
      </div>
      <Footer>
        <div className="grid grid-cols-[1fr_2fr] gap-3">
          <button type="button" data-testid="even" className="fc-btn" onClick={even}>
            Split evenly
          </button>
          <button type="button" data-testid="ready" className="fc-btn fc-btn-gold fc-btn-lg" disabled={s.busy !== null || round.done.includes(me.id)} onClick={() => void s.run("ready", { type: "ready" })}>
            {s.busy ? <Spinner /> : "Call the vote"}
          </button>
        </div>
      </Footer>
    </>
  );
}

function Haggle({ send, view, me, round }: Props) {
  const s = useSender(send);
  const driver = nameOf(view, round.driver);
  const offer = round.cuts[me.id] ?? 0;
  const wanted = round.demands[me.id];
  const fair = round.pot / round.participants.length;
  const asks = [...new Set([fair, fair * 1.25, fair * 1.6, round.pot / 2].map(toStep))].sort((a, b) => a - b);
  return (
    <>
      <section className="fc-card flex flex-col items-center gap-0.5 px-4 py-4 text-center" aria-live="polite">
        <p className="fc-text-red text-sm font-extrabold">{driver} is offering you</p>
        <p data-testid="offer" className="tabular text-6xl leading-none font-black">
          {fmt(offer)}
        </p>
        <p className="text-mute text-base font-medium">of {fmt(round.pot)}. Complain out loud.</p>
      </section>
      <section className="fc-card flex flex-col gap-2.5 px-4 py-3.5" aria-label="Your demand">
        <h2 className="text-lg font-black">Put a demand on the TV</h2>
        <div className="grid grid-cols-2 gap-2.5">
          {asks.map((amount) => (
            <button
              key={amount}
              type="button"
              data-testid={`ask-${amount}`}
              aria-pressed={wanted === amount}
              className={cx("fc-btn", wanted === amount && "fc-btn-gold")}
              disabled={s.busy !== null}
              onClick={() => void s.run(`ask${amount}`, { type: "demand", amount })}
            >
              {fmt(amount)}
              {wanted === amount && <Tick />}
            </button>
          ))}
        </div>
      </section>
      <Footer>
        {round.my?.vow ? (
          <p className="fc-card px-4 py-3 text-center text-lg font-bold">You promised {driver} a yes. Shake on it.</p>
        ) : (
          <button type="button" data-testid="swear" className="fc-btn fc-btn-gold fc-btn-lg fc-btn-block" disabled={s.busy !== null} onClick={() => void s.run("vow", { type: "vow", to: round.driver })}>
            {s.busy === "vow" ? <Spinner /> : `Promise ${driver} my vote`}
          </button>
        )}
      </Footer>
    </>
  );
}

function Vote({ send, view, me, round }: Props) {
  const s = useSender(send);
  const driver = nameOf(view, round.driver);
  const vote = (yes: boolean) => void s.run(yes ? "yes" : "no", { type: "vote", yes });
  return (
    <>
      <StepHead
        kicker={round.my?.vow ? `You promised ${driver} a yes` : `${driver}'s deal`}
        title={`${fmt(round.cuts[me.id] ?? 0)} for you. Deal?`}
        sub={round.deal + 1 < round.deals ? "If it fails, a quarter of the money burns and somebody else gets to divide it." : "If it fails, all of the money burns."}
      />
      <div className="mt-auto grid grid-cols-2 gap-3">
        <button type="button" data-testid="vote-yes" className="fc-btn fc-verdict fc-is-teal" disabled={s.busy !== null} onClick={() => vote(true)}>
          Yes
        </button>
        <button type="button" data-testid="vote-no" className="fc-btn fc-verdict fc-is-red" disabled={s.busy !== null} onClick={() => vote(false)}>
          No
        </button>
      </div>
      <p className="fc-phone-line">Not voting is a no.</p>
    </>
  );
}

export function CutScreen(props: Props) {
  const { round, me } = props;
  const driving = round.driver === me.id;
  // Keyed on the deal: a new driver starts from an empty table.
  if (round.step === "offer") return driving ? <Drive key={round.deal} {...props} /> : <Haggle {...props} />;
  if (driving) {
    return (
      <EyesUp title="They're voting" player={me} mood="glam" pose="cross">
        <Aside>Smile. You need {round.need} of them.</Aside>
      </EyesUp>
    );
  }
  return round.my?.vote === undefined ? <Vote {...props} /> : <Locked title="Vote cast" />;
}
