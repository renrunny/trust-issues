"use client";

/** Big Red Regret on a phone: a promise, and then one enormous button. */

import { useCallback, useEffect, useRef, useState } from "react";
import type { ButtonView } from "../types";
import { Locked, nameOf, peopleIn, PromisePicker, StepHead, useLatest, useSender, type RoundProps } from "./parts";

type Props = RoundProps<ButtonView>;

function Vow({ send, view, me }: Props) {
  const s = useSender(send);
  return (
    <>
      <StepHead kicker="Before the button" title="Promise somebody you won't press it" sub="Keep it and you both get 100. Break it and they get a Grudge." />
      <PromisePicker people={peopleIn(view, me.id)} nobody="I'm promising nobody" sender={s} onPick={(to) => void s.run(to ?? "nobody", { type: "vow", to })} />
    </>
  );
}

function Hold({ send, view, round, paused }: Props) {
  const [down, setDown] = useState(false);
  const push = useLatest<boolean>(send, (on) => ({ type: "press", on }), 0);
  const held = useRef(false);

  const press = useCallback(
    (on: boolean) => {
      if (held.current === on) return;
      held.current = on;
      setDown(on);
      push(on);
    },
    [push],
  );

  // Being here at all puts this phone in on the pot.
  useEffect(() => push(false), [push]);
  // Switching apps lifts your thumb, whatever the browser says.
  useEffect(() => {
    const lift = () => press(false);
    window.addEventListener("blur", lift);
    document.addEventListener("visibilitychange", lift);
    return () => {
      window.removeEventListener("blur", lift);
      document.removeEventListener("visibilitychange", lift);
    };
  }, [press]);

  const to = round.my?.vow;
  return (
    <>
      <p className="fc-card px-4 py-3 text-center text-lg font-bold">{to ? `You promised ${nameOf(view, to)} you wouldn't.` : "You promised nobody anything."}</p>
      <div className="flex flex-1 items-center justify-center">
        <button
          type="button"
          data-testid="big-red"
          data-down={down}
          className="fc-big-red"
          aria-pressed={down}
          disabled={paused}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture?.(e.pointerId);
            press(true);
          }}
          onPointerUp={() => press(false)}
          onPointerCancel={() => press(false)}
          onLostPointerCapture={() => press(false)}
          onKeyDown={(e) => {
            if (e.key === " " || e.key === "Enter") {
              e.preventDefault();
              press(true);
            }
          }}
          onKeyUp={() => press(false)}
          onContextMenu={(e) => e.preventDefault()}
        >
          {paused ? "Paused" : down ? "You're pressing it" : "Don't press"}
        </button>
      </div>
      <p className="fc-phone-line">Hold it down to press. Only the moment of the bang counts.</p>
    </>
  );
}

export function ButtonScreen(props: Props) {
  const { view, round } = props;
  if (round.step === "hold") return <Hold {...props} />;
  const vow = round.my?.vow;
  if (vow === undefined) return <Vow {...props} />;
  return (
    <Locked title={vow ? "Now say it" : "Suspicious"}>
      <p>{vow ? `Look at ${nameOf(view, vow)} and say it out loud: "I promise I won't press it."` : "Everybody can see that you promised nobody."}</p>
    </Locked>
  );
}
