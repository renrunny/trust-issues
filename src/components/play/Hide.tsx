"use client";

/** Hide and Sneak: pick a place, tell the room where you are (or aren't), then go looking for everybody else. */

import { useState } from "react";
import type { RoomHandle } from "@/client/useRoom";
import { hidingPlaces } from "@/game/constants";
import type { Ages, PlayerId, RoundView } from "@/game/types";
import { SpotArt } from "@/components/props";
import { Avatar, cx } from "@/components/ui";
import { Footer } from "./Shell";
import { Chose, ErrorNote, Locked, playerById, progressLine, roundKicker, Spinner, StepHead, Tick, useSender, type ScreenProps } from "./parts";

type Hide = Extract<RoundView, { kind: "hide" }>;

/** The six places, always in the same order as on the TV. */
function Places({
  ages,
  prefix,
  value,
  busy,
  shut,
  disabled,
  onPick,
  crowd,
}: {
  ages: Ages;
  prefix: string;
  value?: number | null;
  /** The one being sent. */
  busy?: number | null;
  /** A place that can't be chosen, and why. */
  shut?: { spot: number; why: string };
  disabled: boolean;
  onPick: (spot: number) => void;
  /** Small faces under a place. */
  crowd?: (spot: number) => { id: PlayerId; avatar: number }[];
}) {
  return (
    <div className="grid grid-cols-3 gap-2.5">
      {hidingPlaces(ages).map((spot, i) => {
        const on = value === i;
        const closed = shut?.spot === i;
        return (
          <button
            key={spot.id}
            type="button"
            data-testid={`${prefix}-${i}`}
            className={cx("btn place", on && "is-on")}
            aria-pressed={value === undefined ? undefined : on}
            aria-busy={busy === i || undefined}
            disabled={(disabled && busy !== i) || closed}
            onClick={busy === i ? undefined : () => onPick(i)}
          >
            <SpotArt spot={spot.id} style={{ fontSize: "3.6rem" }} />
            <span className="place-name">{spot.name.replace("The ", "")}</span>
            {closed && <span className="choice-tag">{shut.why}</span>}
            {crowd && (
              <span className="flex min-h-5 flex-wrap justify-center gap-0.5" aria-hidden>
                {crowd(i).map((p) => (
                  <Avatar key={p.id} index={p.avatar} className="text-[0.7rem]" />
                ))}
              </span>
            )}
            {busy === i ? <Spinner className="place-tick" /> : on ? <Tick className="place-tick" /> : null}
          </button>
        );
      })}
    </div>
  );
}

function HideForm({ room, r, ages }: { room: RoomHandle; r: Hide; ages: Ages }) {
  const [at, setAt] = useState<number | null>(null);
  const [say, setSay] = useState<number | null>(null);
  const s = useSender(room.send);
  const busy = s.busy !== null;
  const ready = at !== null && say !== null;
  return (
    <>
      <StepHead kicker={roundKicker("Hide and Sneak", r.mult)} title="Where are you really hiding?" sub="Nobody sees this. Keep your face still." />
      <Places ages={ages} prefix="hide" value={at} disabled={busy} onPick={setAt} />
      <fieldset className="flex min-w-0 flex-col gap-2.5">
        <legend className="font-display mb-2.5 text-xl font-extrabold">Now tell the room you&apos;re in…</legend>
        <Places ages={ages} prefix="say" value={say} disabled={busy} onPick={setSay} />
      </fieldset>
      <Footer>
        {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
        <p className="text-mute text-center text-base" aria-live="polite">
          {at === null
            ? "Pick a real hiding place."
            : say === null
              ? "Now your story. It can be true."
              : at === say
                ? "The honest truth. Double points if nobody looks."
                : "A lie. You're paid for everyone who falls for it."}
        </p>
        <button
          type="button"
          data-testid="hide-submit"
          className="btn btn-gold btn-lg btn-block"
          disabled={!ready || busy}
          aria-busy={busy || undefined}
          onClick={() => {
            if (at !== null && say !== null && !busy) void s.run("hide", { type: "hide", at, say });
          }}
        >
          {busy && <Spinner />}
          Hide
        </button>
      </Footer>
    </>
  );
}

export function HideScreen({ room, view, me }: ScreenProps) {
  const s = useSender(room.send);
  const [sent, setSent] = useState<number | null>(null);
  const r = view.round;
  if (!r || r.kind !== "hide" || !r.my) return null;
  const { at, say, seek } = r.my;
  const { ages } = view.settings;
  const places = hidingPlaces(ages);

  if (r.step === "hide") {
    if (at === undefined || say === undefined) return <HideForm room={room} r={r} ages={ages} />;
    return (
      <Locked wait={progressLine(view)}>
        <Chose label="You're really">{places[at].in}.</Chose>
        <Chose label="You told them">{places[say].in}.</Chose>
      </Locked>
    );
  }

  if (seek !== undefined) {
    return (
      <Locked wait={progressLine(view)}>
        <Chose label="You're searching">{places[seek].name.toLowerCase()}.</Chose>
        {at !== undefined && <p className="text-mute">Don&apos;t look at {places[at].name.toLowerCase()}.</p>}
      </Locked>
    );
  }

  const says = r.says ?? {};
  return (
    <>
      <StepHead
        kicker={roundKicker("Hide and Sneak", r.mult)}
        title="Where will you look?"
        sub={`The ${r.searches} places with the most searchers get opened. Little faces show who says they're where.`}
      />
      <Places
        ages={ages}
        prefix="seek"
        busy={s.busy !== null ? sent : null}
        disabled={s.busy !== null}
        shut={at === undefined ? undefined : { spot: at, why: "you" }}
        onPick={(spot) => {
          setSent(spot);
          void s.run("seek", { type: "seek", spot });
        }}
        crowd={(spot) =>
          Object.entries(says)
            .filter(([id, claim]) => claim === spot && id !== me.id)
            .map(([id]) => ({ id, avatar: playerById(view, id)?.avatar ?? 0 }))
        }
      />
      {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
      <p className="text-mute text-center text-base">Talk first. One tap, no take-backs.</p>
    </>
  );
}
