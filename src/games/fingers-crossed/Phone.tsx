"use client";

/** The show on a phone: whatever this player is being asked, on the colour of the set that is on the TV. */

import { useEffect, type CSSProperties } from "react";
import type { PhoneProps } from "@/hub/contract";
import { cx } from "@/hub/kit";
import "./fingers-crossed.css";
import { face } from "./face";
import { ButtonScreen } from "./phone/Button";
import { CutScreen } from "./phone/Cut";
import { DiveScreen } from "./phone/Dive";
import { IdentityScreen } from "./phone/Identity";
import { Aside, EyesUp, type ScreenProps } from "./phone/parts";
import { PriceScreen } from "./phone/Price";
import { SpeedScreen } from "./phone/Speed";
import { Watch } from "./phone/Watch";
import { setFor } from "./tv/Scenery";
import type { ClientView, Move } from "./types";

/** `at` changes when a new question does, so that nobody finds a half-typed answer from the last one. */
function Screen({ at, ...props }: ScreenProps & { at: string }) {
  const { view, me } = props;
  const round = view.round;
  if (view.stage !== "play" || !round || round.step === "reveal" || !round.participants.includes(me.id)) return <Watch key={at} {...props} />;
  switch (round.kind) {
    case "speed":
      return <SpeedScreen key={at} {...props} round={round} />;
    case "price":
      return <PriceScreen key={at} {...props} round={round} />;
    case "button":
      return <ButtonScreen key={at} {...props} round={round} />;
    case "identity":
      return <IdentityScreen key={at} {...props} round={round} />;
    case "dive":
      return <DiveScreen key={at} {...props} round={round} />;
    case "cut":
      return <CutScreen key={at} {...props} round={round} />;
  }
}

export function Phone({ view, table, me: seat, send }: PhoneProps<ClientView, Move>) {
  const { step, paused } = table;
  // A new question starts at the top of the page.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  const me = view.players.find((p) => p.id === seat.id);
  const set = setFor(view);
  return (
    <div className={cx("fc fc-phone", face.variable)} data-dark={set.dark || undefined} style={{ "--fc-set": set.a } as CSSProperties}>
      {!me || me.role === "audience" ? (
        <EyesUp player={me}>
          <Aside>The palms are being read. You play in the next show.</Aside>
        </EyesUp>
      ) : (
        <Screen at={step} view={view} me={me} send={send} paused={paused} />
      )}
    </div>
  );
}
