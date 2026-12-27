"use client";

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { PhoneProps, PlayerId, TableView } from "@/hub/contract";
import { Avatar, Character, ems } from "@/hub/kit";
import { Ask, canSound, Choice, hiss, LookUp, Pad, PickSomeone, Say, tone, useBeats, usePhoneSound, useWish, wakePhoneSound, Won } from "@/party";
import { names } from "@/party/rules";
import type { Trick } from "./engine";
import "./fix-is-in.css";
import { Bell, EmptyGloves, Peel, Pillow, Rosette, Signpost } from "./props";
import { Racer } from "./racer";
import type { Move, RunnerView, View } from "./rules";
import { BELL, watchThumbs } from "./thumbs";

type Props = PhoneProps<View, Move>;

const THING: Record<Trick, string> = { banana: "banana", nap: "pillow", wrong: "wrong-way sign" };
/** The same, where it has to fit into a question on one row. */
const SHORT: Record<Trick, string> = { ...THING, wrong: "sign" };
const TOO_LATE = "Too late this time. Watch the TV.";

/** What everybody has in their pocket. */
function Thing({ trick, className }: { trick: Trick; className?: string }) {
  return (
    <svg viewBox="-56 -44 112 76" className={className} aria-hidden>
      {trick === "banana" ? <Peel /> : trick === "nap" ? <Pillow /> : <Signpost />}
    </svg>
  );
}

export function Phone(props: Props) {
  const { view, me } = props;
  const mine = view.mine;
  switch (view.phase) {
    case "pick":
    case "deal":
    case "talk":
    case "fix":
    case "lock":
      return view.phase === "deal" ? <Deal {...props} /> : view.backers ? <Fix {...props} /> : <Pick {...props} />;
    case "race":
      return <Race {...props} />;
    case "replay":
      if (!mine?.trip) return <LookUp me={me} title="Eyes on the TV." />;
      return mine.trip === "nobody" ? <LookUp me={me} mood="happy" title="Nothing to hide. Enjoy it." /> : <LookUp me={me} mood="shock" title="Look surprised." />;
    case "points":
      return <Paid {...props} />;
    case "over":
      return <Won me={me} n={view.scores[me.id] ?? 0} title="The fair is closed." mood="happy" />;
  }
}

/* ------------------------------------------------------------------ */
/* Before the race                                                     */
/* ------------------------------------------------------------------ */

function Pick({ view, table, send }: Props) {
  const [pick, choose] = useWish<string | null>(table, view.mine?.pick ?? null, (racer) => send({ type: "pick", racer: racer! }));
  const shut = view.phase === "lock";
  const { first, second } = view.prize;
  return (
    <Ask title={shut && !pick ? TOO_LATE : "Pick your racer"} hint={shut ? "Hands off." : pick ? "You can still switch." : `First pays ${first}, second pays ${second}.`}>
      <div className="fix-field" data-many={view.field.length > 4 ? "" : undefined}>
        {view.field.map((r) => (
          <Choice key={r.id} tall testid={`racer-${r.id}`} on={pick === r.id} disabled={shut} onPick={() => choose(r.id)}>
            <Racer cast={r.cast} mood={pick === r.id ? "happy" : "idle"} champion={r.champion} className="fix-pick" />
            <span className="font-display text-xl leading-none font-extrabold">{r.name}</span>
          </Choice>
        ))}
      </div>
    </Ask>
  );
}

function Deal({ view, table, me }: Props) {
  const { say, trick } = view.mine ?? {};
  const have = trick && (
    <p className="fix-have" data-alone={say ? undefined : ""}>
      <Thing trick={trick} />
      You have a {THING[trick]} this time.
    </p>
  );
  if (!say) return <section className="flex flex-1 flex-col items-center justify-center">{have}</section>;
  return (
    <section className="flex flex-1 flex-col items-center text-center">
      <h1 className="font-display text-[1.9rem] font-extrabold text-balance">Say this to {table.who(say.to).name}</h1>
      <div className="flex flex-1 flex-col items-center justify-center py-3">
        <Say size={1.7}>
          <span className="block text-balance">{say.line}</span>
        </Say>
        <Character index={me.avatar} mood="sly" style={{ fontSize: "8.5rem", marginTop: "1rem" }} />
        {say.promise && <p className="text-mute text-lg">You don&apos;t have to mean it.</p>}
      </div>
      {have}
    </section>
  );
}

/** How wide the words in an answer may get, next to a ribbon or without one: less than usual where the phone is narrow or its type is large. */
const ROOM = { ribbon: "min(11.7rem, 100vw - 11.1rem)", plain: "min(14rem, 100vw - 8.8rem)" } as const;

/** The size at which a text fits on one row, in rem. Below `least` it takes a second row instead. */
const oneRow = (text: string, room: string, least: number, most: number): string => `clamp(${least}rem, (${room}) / ${ems(text).toFixed(2)}, ${most}rem)`;

/** Some of these are people's racers, some are nobody's, and one is nobody at all. From the next cushion they look alike: always two rows, and never a sound. */
function Trip({ id, on, shut, onPick, faces, big, small, ribbon }: { id: string; on: boolean; shut: boolean; onPick: () => void; faces: ReactNode; big: string; small: string; ribbon?: boolean }) {
  const room = ribbon ? ROOM.ribbon : ROOM.plain;
  return (
    <Choice testid={`trip-${id}`} on={on} disabled={shut} className="fix-trip" onPick={onPick}>
      <span className="fix-trip-faces">{faces}</span>
      <span className="min-w-0 flex-1">
        <b style={{ fontSize: oneRow(big, room, 0.86, 1.3) }}>{big}</b>
        <small style={{ fontSize: oneRow(small, room, 0.82, 0.98) }}>{small}</small>
      </span>
      {ribbon && (
        <svg viewBox="-34 -34 68 80" className="w-7 shrink-0" aria-label="The favorite">
          <Rosette />
        </svg>
      )}
    </Choice>
  );
}

const crowd = (ids: readonly PlayerId[], table: TableView): string => (ids.length <= 2 ? names(ids, table.seats) : `${table.who(ids[0]).name} and ${ids.length - 1} others`);

function Fix({ view, table, send }: Props) {
  const { pick, trick, trip, say } = view.mine ?? { pick: null, trick: null, trip: null, say: null };
  const [choice, choose] = useWish<string | null>(table, trip, (racer) => send({ type: "trip", racer: racer! }));
  const shut = view.phase === "lock";
  const backers = view.backers!;
  const others = view.field.filter((r) => r.id !== pick);
  const rows = [...others.filter((r) => backers[r.id].length), ...others.filter((r) => !backers[r.id].length)];
  const about = (r: RunnerView): string => {
    if (!backers[r.id].length) return "nobody's";
    if (say?.promise && backers[r.id].includes(say.to)) return "You promised. Sort of.";
    const best = `${r.name}, favorite`;
    // The ribbon says it too, if the name is a long one and both wouldn't fit on one row.
    return r.id === view.favorite && ems(best) <= 13.6 ? best : r.name;
  };
  const hint = shut
    ? "Hands off."
    : choice
      ? "Now look innocent. You can still switch."
      : pick
        ? "Nobody finds out until the replay."
        : "You can still ruin somebody's day.";
  return (
    <Ask className="fix-ask" title={shut && !choice ? TOO_LATE : `Who gets your ${SHORT[trick ?? "banana"]}?`} hint={hint}>
      <div className="fix-trips" data-many={rows.length > 5 ? "" : undefined}>
        {rows.map((r) => (
          <Trip
            key={r.id}
            id={r.id}
            on={choice === r.id}
            shut={shut}
            onPick={() => choose(r.id)}
            faces={backers[r.id].length ? backers[r.id].slice(0, 3).map((id) => <Avatar key={id} index={table.who(id).avatar} />) : <Avatar index={r.cast} />}
            big={backers[r.id].length ? crowd(backers[r.id], table) : r.name}
            small={about(r)}
            ribbon={r.id === view.favorite}
          />
        ))}
        <Trip id="nobody" on={choice === "nobody"} shut={shut} onPick={() => choose("nobody")} faces={<EmptyGloves />} big="Nobody. Clean hands." small={pick ? `Win like this and get ${view.prize.clean} extra` : "No racer, no points."} />
      </div>
    </Ask>
  );
}

/* ------------------------------------------------------------------ */
/* During the race                                                     */
/* ------------------------------------------------------------------ */

/** Two notes that don't belong together, and a knock. */
function clank(): void {
  const off = 1 + (Math.random() - 0.5) * 0.03;
  tone({ f: 562 * off, len: 0.34, type: "square", gain: 0.13, attack: 0.002 });
  tone({ f: 845 * off, len: 0.26, type: "square", gain: 0.11, attack: 0.002 });
  hiss({ len: 0.03, f: 2600, gain: 0.25 });
}

/** It swings away from the thumb that hit it, left and right in turn. */
function swing(bell: SVGGElement | null, clapper: SVGGElement | null, side: 1 | -1): void {
  const turn = (deg: number, offset?: number) => ({ transform: `rotate(${deg * side}deg)`, offset });
  bell?.animate?.([turn(0), turn(16, 0.35), turn(0)], { duration: 250, easing: "ease-out" });
  clapper?.animate?.([turn(0), turn(-13, 0.3), turn(11, 0.7), turn(0)], { duration: 330, easing: "ease-in-out" });
}

const buttonAt = (el: EventTarget): string => (el as Element).closest<HTMLElement>("button")?.dataset.testid ?? "";

function Race({ view, table, me, send }: Props) {
  usePhoneSound();
  const [thumbs] = useState(watchThumbs);
  const bell = useRef<SVGGElement>(null);
  const clapper = useRef<SVGGElement>(null);
  const side = useRef<1 | -1>(1);
  const ring = () => {
    // The very first sound has to wait until the phone has switched its speaker on.
    const late = !canSound();
    wakePhoneSound();
    if (late) setTimeout(clank, 160);
    else clank();
    // In calm mode the pad goes down under the thumb, and that is all.
    if (!table.calm) swing(bell.current, clapper.current, (side.current = side.current === 1 ? -1 : 1));
  };
  const { pick, down, suspects, blame } = view.mine ?? { pick: null, down: [], suspects: [], blame: null };
  const [who, accuse] = useWish<PlayerId | null>(table, blame, (id) => send({ type: "blame", who: id! }));
  const trip = down.find((d) => d.kind !== "slip");
  const slip = down.find((d) => d.kind === "slip");
  // Whoever is ringing the bell at that moment shouldn't blame the first face that turns up under their thumb. For whoever
  // goes on ringing after that, see thumbs.ts.
  const upset = useBeats(table, trip ? [trip.at + 0.6, trip.at + 1.15] : [], undefined, `${table.step}:trip`);
  const muddy = useBeats(table, slip ? [slip.at + 0.3, slip.at + 3.3] : [], undefined, `${table.step}:slip`) === 1;
  const mine = view.field.find((r) => r.id === pick);
  if (!mine) return <LookUp me={me} title="You have no racer. Enjoy the hats." />;

  const asking = upset > 0 && suspects.length > 1;
  const sure = upset > 0 && suspects.length === 1;
  const title = who ? `Noted. You blame ${table.who(who).name}.` : "Who did that?";
  /** How much of the screen the question above it needs. */
  const above = !asking ? (sure ? "one" : undefined) : suspects.length < 4 ? "row" : "rows";
  return (
    <section
      className="fix-race flex flex-1 flex-col gap-4 text-center"
      // Touches and not pointers, like the pad: see there.
      onTouchStartCapture={(e) => Array.from(e.changedTouches, (t) => thumbs.land(buttonAt(t.target), t.clientX, t.clientY, e.timeStamp))}
      onPointerDownCapture={(e) => e.pointerType !== "touch" && thumbs.land(buttonAt(e.target), e.clientX, e.clientY, e.timeStamp)}
    >
      {asking && (
        <>
          {/* One row either way, or all the faces would move under the thumb that has just picked one. */}
          <h1 className="font-display text-[1.9rem] leading-tight font-extrabold text-balance">
            <span style={{ fontSize: oneRow(title, "min(25rem, 100vw - 3rem)", 0.9, 1.9) }}>{title}</span>
          </h1>
          <PickSomeone table={table} among={suspects} chosen={who} disabled={upset < 2} onPick={(id) => thumbs.blind(`pick-${id}`) || accuse(id)} />
        </>
      )}
      {sure && (
        <div className="flex flex-col items-center gap-2">
          <Avatar index={table.who(suspects[0]).avatar} mood="sly" className="text-[3.4rem]" />
          <h1 className="font-display text-[1.6rem] leading-tight font-extrabold text-balance">It was {table.who(suspects[0]).name}. There is nobody else.</h1>
        </div>
      )}
      {muddy && !asking && !sure && <h1 className="font-display text-[1.9rem] leading-tight font-extrabold">That was the mud.</h1>}
      <Pad testid={BELL} className="fix-bell" label={`Ring it for ${mine.name}`} drum disabled={table.paused} onDown={ring} style={{ "--pad": "#d9a05f", "--pad-ink": "#22143f" } as CSSProperties}>
        <svg viewBox="-60 -70 120 138" data-above={above} aria-hidden>
          <Bell bell={bell} clapper={clapper} />
        </svg>
        <span style={{ fontSize: `${Math.min(asking ? 1.15 : 1.7, 34 / (12 + mine.name.length)).toFixed(2)}rem` }}>Ring it for {mine.name}</span>
      </Pad>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Afterwards                                                          */
/* ------------------------------------------------------------------ */

function Paid({ view, me }: Props) {
  if (view.off) return <LookUp me={me} title="Nobody picked a racer. No race." />;
  const pick = view.mine?.pick;
  const racer = view.field.find((r) => r.id === pick);
  if (!racer) return <LookUp me={me} title="No racer, no points." />;
  const place = view.run?.order.indexOf(racer.id);
  const n = view.gained?.[me.id] ?? 0;
  const clean = view.replay?.clean.includes(me.id);
  return <Won me={me} n={n} title={place === 0 ? (clean ? "A clean win" : `${racer.name} came first`) : place === 1 ? "Second place" : "Nothing this time"} />;
}
