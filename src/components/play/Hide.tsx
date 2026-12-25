"use client";

/**
 * Hide and Sneak: pick a place, then a story, then go looking for everybody
 * else. Three screens with the same six places on them, one question each.
 */

import { useState } from "react";
import { useHandIn } from "@/client/useDraft";
import type { RoomHandle } from "@/client/useRoom";
import { hidingPlaces, POINTS } from "@/game/constants";
import type { Ages, ClientView, PublicPlayer, RoundView } from "@/game/types";
import { SpotArt } from "@/components/props";
import { Avatar, cx, fmt } from "@/components/ui";
import { Footer } from "./Shell";
import { Chose, ErrorNote, Locked, participantsOf, progressLine, roundKicker, Spinner, StepHead, Tick, useSender, type ScreenProps } from "./parts";
import { Took } from "./words";
import "./nerve.css";

type Hide = Extract<RoundView, { kind: "hide" }>;

/** The six places, always in the same order as on the TV. They share out whatever height there is. */
function Places({
  ages,
  prefix,
  value,
  busy,
  tag,
  shut,
  disabled,
  flat,
  onPick,
  crowd,
}: {
  ages: Ages;
  prefix: string;
  value?: number | null;
  /** The one being sent. */
  busy?: number | null;
  /** A word on one of them. */
  tag?: { spot: number; text: string };
  /** The tagged one can't be chosen. */
  shut?: boolean;
  disabled: boolean;
  /** Lower tiles, with the picture beside the word. */
  flat?: boolean;
  onPick: (spot: number) => void;
  /** Who says they're there. */
  crowd?: (spot: number) => PublicPlayer[];
}) {
  return (
    <div className="spots" data-flat={flat || undefined} data-crowd={crowd ? true : undefined}>
      {hidingPlaces(ages).map((spot, i) => {
        const on = value === i;
        const mine = tag?.spot === i;
        const people = crowd?.(i) ?? [];
        return (
          <button
            key={spot.id}
            type="button"
            data-testid={`${prefix}-${i}`}
            className={cx("btn spot", on && "is-on")}
            aria-pressed={value === undefined ? undefined : on}
            aria-busy={busy === i || undefined}
            disabled={(disabled && busy !== i) || (mine && shut)}
            onClick={busy === i ? undefined : () => onPick(i)}
          >
            <SpotArt spot={spot.id} className="spot-art" />
            <span className="spot-words">
              <span>{spot.name.replace("The ", "")}</span>
              {mine && <span className="choice-tag">{tag.text}</span>}
              {people.length > 0 && (
                <span className="spot-faces">
                  <span className="sr-only">{people.map((p) => p.name).join(", ")}</span>
                  {people.slice(0, people.length > 4 ? 3 : 4).map((p) => (
                    <Avatar key={p.id} index={p.avatar} />
                  ))}
                  {people.length > 4 && <b aria-hidden>+{people.length - 3}</b>}
                </span>
              )}
            </span>
            {busy === i ? <Spinner className="spot-tick" /> : on ? <Tick className="spot-tick" /> : null}
          </button>
        );
      })}
    </div>
  );
}

/** First the truth, then the story. */
function HideForm({ room, view, r, ages, me }: { room: RoomHandle; view: ClientView; r: Hide; ages: Ages; me: PublicPlayer }) {
  const [at, setAt] = useState<number | null>(null);
  const [say, setSay] = useState<number | null>(null);
  const s = useSender(room.send);
  const busy = s.busy !== null;
  const places = hidingPlaces(ages);
  const submit = () => s.run("hide", { type: "hide", at: at!, say: say! });
  useHandIn({ room, view, busy, ready: at !== null && say !== null, submit });

  if (at === null) {
    return (
      <>
        <StepHead kicker={roundKicker("Step 1 of 2", r)} title="Where are you hiding?" sub="Really. Nobody else sees this." />
        <Places ages={ages} prefix="hide" disabled={false} onPick={setAt} />
        <Footer>
          <button type="button" data-testid="hide-submit" className="btn btn-gold btn-lg btn-block" disabled>
            First, pick a place
          </button>
        </Footer>
      </>
    );
  }

  return (
    <>
      <StepHead kicker={roundKicker("Step 2 of 2", r)} title="What's your story?" />
      <div className="flex items-center gap-3">
        <Avatar index={me.avatar} className="spot-who shrink-0 text-[1.7rem]" />
        <p className="spot-says" aria-live="polite">
          {say === null ? "“I'm…”" : `“I'm ${places[say].in}.”`}
        </p>
      </div>
      <Places ages={ages} prefix="say" value={say} flat disabled={busy} tag={{ spot: at, text: "the truth" }} onPick={setSay} />
      <Footer>
        {s.error ? (
          <ErrorNote>{s.error.message}</ErrorNote>
        ) : (
          <p className="text-mute flex min-h-12 items-center justify-between gap-3 text-base leading-snug">
            <span aria-live="polite">
              {say === null
                ? `You're really ${places[at].in}.`
                : at === say
                  ? `Honest! ${fmt((POINTS.hideSafe + POINTS.hideHonest) * r.mult)} if nobody finds you.`
                  : `A lie. ${fmt(POINTS.hideDecoy * r.mult)} for everyone who falls for it.`}
            </span>
            <button
              type="button"
              data-testid="hide-back"
              className="btn btn-ghost min-h-12 shrink-0 px-3 text-base"
              disabled={busy}
              onClick={() => {
                setAt(null);
                setSay(null);
              }}
            >
              Move
            </button>
          </p>
        )}
        <button
          type="button"
          data-testid="hide-submit"
          className="btn btn-gold btn-lg btn-block"
          disabled={say === null || busy}
          aria-busy={busy || undefined}
          onClick={() => {
            if (say !== null && !busy) void submit();
          }}
        >
          {busy && <Spinner />}
          {say === null ? "Now pick a story" : "Tell them that"}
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
    if (at === undefined || say === undefined) return <HideForm room={room} view={view} r={r} ages={ages} me={me} />;
    return (
      <Locked wait={progressLine(view)}>
        <Took view={view} />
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
  const others = participantsOf(view).filter((p) => p.id !== me.id);
  return (
    <>
      <Took view={view} />
      <StepHead
        kicker={roundKicker("Hide and Sneak", r)}
        title="Where will you look?"
        sub={`${others.some((p) => says[p.id] !== undefined) ? "The faces say they're there." : "Nobody told a story."} The ${r.searches} most suspected places get opened.`}
      />
      <Places
        ages={ages}
        prefix="seek"
        busy={s.busy !== null ? sent : null}
        disabled={s.busy !== null}
        tag={at === undefined ? undefined : { spot: at, text: "you" }}
        shut
        onPick={(spot) => {
          setSent(spot);
          void s.run("seek", { type: "seek", spot });
        }}
        crowd={(spot) => others.filter((p) => says[p.id] === spot)}
      />
      {s.error ? <ErrorNote>{s.error.message}</ErrorNote> : <p className="text-mute text-center text-base">Talk first. One tap, no take-backs.</p>}
    </>
  );
}
