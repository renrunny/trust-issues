"use client";

/** Speed Lying on a phone: a question and a secret order, or somebody to see through. */

import type { SpeedView } from "../types";
import { Hand } from "../cast/Hand";
import { Avatar, cx } from "../ui";
import { Aside, EyesUp, Footer, nameOf, Peek, playerById, Spinner, StepHead, Tick, useSender, type RoundProps } from "./parts";

type Props = RoundProps<SpeedView>;

/** "I'm ready" and "Got it": the same button with different words on it. */
function ReadyButton({ send, view, me, label }: Props & { label: string }) {
  const s = useSender(send);
  const done = !!view.round?.done.includes(me.id);
  return (
    <Footer>
      <button type="button" data-testid="ready" className="fc-btn fc-btn-gold fc-btn-lg fc-btn-block" disabled={done || s.busy !== null} aria-busy={s.busy !== null || undefined} onClick={() => void s.run("ready", { type: "ready" })}>
        {s.busy ? <Spinner /> : done ? <Tick /> : null}
        {done ? "Waiting for the others" : label}
      </button>
    </Footer>
  );
}

function Meet(props: Props) {
  const { view, round } = props;
  const my = round.my!;
  const partner = playerById(view, my.partner);
  if (!partner) {
    const [a, b] = my.watching ?? [null, null];
    return (
      <>
        <StepHead kicker={`Partner ${round.bell + 1} of ${round.bells}`} title="You're the eavesdropper" sub={`Sit where you can see ${nameOf(view, a)} and ${nameOf(view, b)}. You judge them both.`} />
        <ReadyButton {...props} label="I'm close enough" />
      </>
    );
  }
  return (
    <>
      <StepHead kicker={`Partner ${round.bell + 1} of ${round.bells}`} title={`Go and sit with ${partner.name}`} sub="Face to face. Phones up, screens to yourself." />
      <div className="flex flex-1 items-end justify-center">
        <Hand index={partner.hand} pose="open" mood="sly" cuff={30} className="animate-pop" style={{ fontSize: "11rem" }} />
      </div>
      <ReadyButton {...props} label={`I'm facing ${partner.name}`} />
    </>
  );
}

function Answering({ send, view, round }: Props) {
  const s = useSender(send);
  const my = round.my!;
  const card = my.card!;
  return (
    <>
      <StepHead kicker={`Tell ${nameOf(view, my.partner)}, out loud`} title={card.text} />
      <Peek cover="Hold to see your order" testId="order">
        <span className={cx("fc-order", card.lie ? "fc-is-lie" : "fc-is-truth")}>{card.lie ? "Lie" : "Tell the truth"}</span>
        <span className="text-base font-bold">{card.lie ? "Make it up. Add a boring detail." : "The real answer. Try to look shifty."}</span>
      </Peek>
      {card.canSwap && (
        <button type="button" data-testid="swap" className="fc-btn fc-btn-block mt-auto" disabled={s.busy !== null} onClick={() => void s.run("swap", { type: "swap" })}>
          {s.busy ? <Spinner /> : "Swap the question"}
        </button>
      )}
    </>
  );
}

function Listening({ send, view, round }: Props) {
  const s = useSender(send);
  const my = round.my!;
  const who = playerById(view, my.subject);
  if (!who) return null;
  const call = (lie: boolean) => void s.run(lie ? "lie" : "truth", { type: "call", who: who.id, lie });
  return (
    <>
      <StepHead kicker="Listen. Interrupt. Stare." title={`Is ${who.name} lying?`} />
      {my.nosy && (
        <p className="fc-card px-4 py-3 text-lg font-medium">
          <strong className="text-mute block text-sm font-extrabold">Stuck? Ask:</strong>
          {my.nosy}
        </p>
      )}
      <div className="mt-auto grid grid-cols-2 gap-3">
        <button type="button" data-testid="call-truth" aria-pressed={my.said === "truth"} className="fc-btn fc-verdict fc-is-teal" disabled={s.busy !== null} onClick={() => call(false)}>
          True
          {my.said === "truth" && <Tick />}
        </button>
        <button type="button" data-testid="call-lie" aria-pressed={my.said === "lie"} className="fc-btn fc-verdict fc-is-red" disabled={s.busy !== null} onClick={() => call(true)}>
          Lie
          {my.said === "lie" && <Tick />}
        </button>
      </div>
      <p className="fc-phone-line">{my.said ? "You can change your mind until everyone has decided." : "Tap when you know."}</p>
    </>
  );
}

function Bell(props: Props) {
  const { send, view, round } = props;
  const s = useSender(send);
  const my = round.my!;
  return (
    <>
      <header className="text-center">
        <h1 className="fc-font-display fc-phone-shout text-4xl">Ding ding!</h1>
      </header>
      {my.results?.map((r) => {
        const name = nameOf(view, r.who);
        const right = r.said !== null && (r.said === "lie") === r.lie;
        return (
          <section key={r.who} className="fc-card flex flex-col gap-3 px-4 py-4 text-center" role="status">
            <p className="fc-font-display text-[1.6rem]">
              {name} {r.lie ? "was lying" : "told the truth"}.
            </p>
            <p className={cx("text-lg font-extrabold", r.disputed || r.said === null ? "text-mute" : right ? "fc-text-teal-deep" : "fc-text-red-deep")}>
              {r.disputed ? "Struck out. Nobody scores." : r.said === null ? "You never said." : right ? "You had them. +200" : r.lie ? "And you believed it." : "And you called them a liar."}
            </p>
            <button type="button" data-testid={`dispute-${r.who}`} aria-pressed={r.disputed} className="fc-btn fc-btn-sm self-center" disabled={s.busy !== null} onClick={() => void s.run(r.who, { type: "dispute", who: r.who, on: !r.disputed })}>
              {r.disputed ? "Put it back" : r.lie ? "That wasn't really a lie" : "That wasn't really true"}
            </button>
          </section>
        );
      })}
      {my.own && (
        <p className="fc-card flex items-center gap-3 px-4 py-3 text-lg font-medium">
          <Avatar index={playerById(view, my.own.judge)?.hand ?? 0} className="text-xl" />
          <span>
            {my.own.said === null
              ? `${nameOf(view, my.own.judge)} didn't decide about you.`
              : (my.own.said === "lie") === my.own.lie
                ? `${nameOf(view, my.own.judge)} read you like a book.`
                : `You fooled ${nameOf(view, my.own.judge)}. +200`}
          </span>
        </p>
      )}
      <ReadyButton {...props} label={round.bell + 1 < round.bells ? "Next partner" : "Done"} />
    </>
  );
}

export function SpeedScreen(props: Props) {
  const { round, me } = props;
  if (round.step === "meet") return <Meet {...props} />;
  if (round.step === "bell") return <Bell {...props} />;
  switch (round.my?.role) {
    case "answer":
      return <Answering {...props} />;
    case "listen":
      return <Listening {...props} />;
    default:
      return (
        <EyesUp title="Sit tight" player={me}>
          <Aside>Your turn comes round in a moment.</Aside>
        </EyesUp>
      );
  }
}
