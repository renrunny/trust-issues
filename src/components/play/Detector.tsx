"use client";

/** The Lie Detector on a phone: the chair swears, everyone else calls it. */

import { Choice, Locked, StepHead, useSender, type ScreenProps } from "./parts";

export function DetectorScreen({ room, view }: ScreenProps) {
  const s = useSender(room.send);
  const r = view.round;
  if (r?.kind !== "detector" || !r.my) return null;
  const { chair, truth, swear, call } = r.my;
  const said = chair ? swear : call;
  if (said !== undefined) return <Locked>{said ? "True" : "A lie"}</Locked>;
  const send = (yes: boolean) => void s.run(String(yes), chair ? { type: "swear", truth: yes } : { type: "call", truth: yes });
  return (
    <>
      <StepHead title={r.text} sub={chair ? (truth ? "This is true." : "This is a lie.") : undefined} />
      <Choice testId="say-true" onClick={() => send(true)} busy={s.busy === "true"}>
        True
      </Choice>
      <Choice testId="say-lie" onClick={() => send(false)} busy={s.busy === "false"}>
        A lie
      </Choice>
    </>
  );
}
