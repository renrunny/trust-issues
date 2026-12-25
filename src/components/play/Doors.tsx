"use client";

/**
 * One More Door: run with the bag, or stay for more. The two buttons are the
 * two ways the corridor on the TV goes: the way out on the left, the next
 * door on the right.
 */

import { DOORS } from "@/game/constants";
import { doorRisk } from "@/game/scoring";
import { doorLoot, doorStart } from "@/game/twists";
import type { Beat, ClientView, PlayerId, PublicPlayer, RoundView } from "@/game/types";
import { AlarmArt, BagArt, sleepFor, VaultLeaf, WayOutArt } from "@/components/props";
import { Avatar, cx, fmt } from "@/components/ui";
import { cq } from "@/hub/kit/text";
import { BEAT_TIMING } from "../timing";
import { Flood, Onlooker, useJolt } from "./nerve";
import { ErrorNote, Locked, playerById, roundKicker, Spinner, StepHead, useSender, type ScreenProps } from "./parts";
import { useShown } from "./useShown";

/** A sack with what is in it printed on the side. `size` is any CSS length. */
export function Sack({ amount, size, empty, className }: { amount: number; size: string; empty?: boolean; className?: string }) {
  const text = fmt(amount);
  const letters = [...text].reduce((sum, c) => sum + (c === "," ? 0.3 : 0.68), 0);
  return (
    <span className={cx("sack", className)} style={{ fontSize: size }}>
      <BagArt empty={empty} />
      {!empty && (
        <strong className="sack-print" style={{ fontSize: `${Math.min(0.34, 0.76 / letters).toFixed(3)}em` }}>
          {text}
        </strong>
      )}
    </span>
  );
}

/** What somebody still inside carries when they reach this door. */
function carried(door: number, twist: Parameters<typeof doorLoot>[1]): number {
  let bag = doorStart(twist);
  for (let i = 0; i < door; i++) bag += doorLoot(i, twist);
  return bag;
}

type Doors = Extract<RoundView, { kind: "doors" }>;

/** What a point in the bag is worth in the end: the round, and double for an underdog. */
const worth = (r: Doors, id: PlayerId) => r.mult * (r.underdogs?.includes(id) ? 2 : 1);

/** Only the ones still inside have anything to decide. */
function waiting(view: ClientView, r: Doors): string {
  const left = r.inside.filter((id) => !r.done.includes(id));
  if (left.length === 0) return "Everyone is in.";
  return `Waiting for ${left.length === 1 ? (playerById(view, left[0])?.name ?? "one more") : `${left.length} more`}.`;
}

export function DoorsScreen({ room, view, me }: ScreenProps) {
  const s = useSender(room.send);
  const r = view.round;
  if (!r || r.kind !== "doors" || !r.my) return null;
  const mult = worth(r, me.id);
  const bag = (r.bags[me.id] ?? 0) * mult;
  if (!r.my.inside) return <Outside view={view} me={me} bag={bag} />;

  if (r.my.choice !== undefined) {
    return (
      <Locked wait={waiting(view, r)}>
        <Sack amount={bag} size="7rem" className="mx-auto" />
        <p>{r.my.choice === "run" ? "You're running. So is this." : "You're staying. So is this."}</p>
      </Locked>
    );
  }

  const busy = s.busy !== null;
  const loot = doorLoot(r.door, r.twist) * mult;
  const crowd = r.inside.length;
  const risk = doorRisk(r.door, crowd, r.crew, r.twist);
  const alone = doorRisk(r.door, 1, r.crew, r.twist);
  const last = r.door === DOORS.loot.length - 1;
  return (
    <>
      <StepHead kicker={roundKicker("One More Door", r)} title={last ? "The last door" : `Door ${r.door + 1} of ${DOORS.loot.length}`} />

      <div className="way-mid">
        <div className="way-bag">
          <p className="sr-only">In your bag: {fmt(bag)}</p>
          <span aria-hidden>
            <Sack amount={bag} size={cq("clamp(5rem, 100cqh, 12rem)")} />
          </span>
        </div>
        <div className="way-risk">
          <AlarmArt sleep={sleepFor(risk)} className="way-alarm" />
          <strong className={cx("font-display text-4xl leading-none font-extrabold", risk >= 30 ? "text-alert" : "text-gold")}>{risk}%</strong>
          <p className="text-base leading-snug">
            <strong>{crowd === 1 ? "that it wakes up" : crowd === 2 ? "if you both stay" : `if all ${crowd} of you stay`}</strong>
            <br />
            <span className="text-mute">{crowd > 1 ? `${alone}% if it's only you` : "You're the only one left"}</span>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          data-testid="door-run"
          className="btn btn-mint way"
          disabled={busy && s.busy !== "run"}
          aria-busy={s.busy === "run" || undefined}
          onClick={() => !busy && void s.run("run", { type: "door", choice: "run" })}
        >
          <span className="way-art">
            <WayOutArt />
          </span>
          <span className="way-word">{s.busy === "run" ? <Spinner /> : "Run"}</span>
          <span className="way-sub">keep {fmt(bag)}</span>
        </button>
        <button
          type="button"
          data-testid="door-stay"
          className="btn btn-coral way"
          disabled={busy && s.busy !== "stay"}
          aria-busy={s.busy === "stay" || undefined}
          onClick={() => !busy && void s.run("stay", { type: "door", choice: "stay" })}
        >
          <span className="way-art">
            <VaultLeaf door={r.door} />
          </span>
          <span className="way-word">{s.busy === "stay" ? <Spinner /> : "Stay"}</span>
          <span className="way-sub">
            +{fmt(loot)} or {loot < 1000 ? "nothing" : "zero"}
          </span>
        </button>
      </div>
      {s.error ? <ErrorNote>{s.error.message}</ErrorNote> : (
        <p className="text-mute text-center text-base">{r.underdogs?.includes(me.id) ? "Underdog: that's doubled already." : "Freeze, and you leave with nothing."}</p>
      )}
    </>
  );
}

/** Out on the pavement while the others go on: what you have, and what you would have had. */
function Outside({ view, me, bag }: { view: ClientView; me: PublicPlayer; bag: number }) {
  const r = view.round;
  if (r?.kind !== "doors") return null;
  const each = carried(r.door, r.twist);
  const theirs = r.inside.map((id) => each * worth(r, id));
  const least = Math.min(...theirs);
  const could = each * worth(r, me.id);
  const inside = r.inside.map((id) => playerById(view, id)).filter((p): p is PublicPlayer => p !== undefined);
  return (
    <>
      <Flood tone="night" />
      <Onlooker player={me} mood={bag > 0 ? "sly" : "sad"} title={bag > 0 ? "Safe outside" : "Out, with nothing"} prop={bag > 0 && <Sack amount={bag} size="6.4rem" />}>
        <div className="card flex w-full flex-col gap-3 px-4 py-3.5 text-left">
          <p className="flex items-center gap-1.5">
            <span className="sr-only">Still in there: {inside.map((p) => p.name).join(", ")}</span>
            {inside.slice(0, 7).map((p) => (
              <Avatar key={p.id} index={p.avatar} className="text-[2.1rem]" />
            ))}
          </p>
          <p className="text-lg leading-snug">
            <strong>{inside.length === 1 ? `${inside[0].name} is still in there` : `${inside.length} of them are still in there`}</strong>, with{" "}
            {theirs.some((t) => t !== least) && "at least "}
            <strong className="text-gold tabular">{fmt(least)}</strong>
            {inside.length === 1 ? "." : " each."}
          </p>
          <p className="text-mute text-base">{bag >= could ? "But yours is safe." : `${could === least ? `${fmt(could - bag)} more than you.` : `You'd have ${fmt(could)}.`} Not that anybody's counting.`}</p>
        </div>
      </Onlooker>
    </>
  );
}

/** While the door on the TV creaks open, and after. The alarm is the TV's to announce: nothing here gives it away early. */
export function DoorsWatch({ room, view, me, beat }: ScreenProps & { beat: Extract<Beat, { t: "doorsTurn" }> }) {
  const nobody = beat.stayed.length === 0;
  // With nobody left inside there is no door to wait for, only the dash for the exit.
  const shown = useShown(room, view, [0, (nobody ? BEAT_TIMING.doorRoll : BEAT_TIMING.doorResult) + 0.5]) > 1;
  useJolt(shown && beat.alarm && beat.stayed.includes(me.id));
  const r = view.round;
  if (r?.kind !== "doors") return null;
  const mult = worth(r, me.id);
  const mine = (beat.bags[me.id] ?? 0) * mult;
  const before = carried(beat.door, r.twist) * mult;
  const loot = doorLoot(beat.door, r.twist) * mult;

  if (beat.froze.includes(me.id)) {
    return (
      <Onlooker player={me} mood="sad" title="You froze">
        <p className="text-mute max-w-xs text-lg text-balance">They found you standing there, took the bag and showed you out.</p>
      </Onlooker>
    );
  }

  if (beat.stayed.includes(me.id)) {
    if (!shown) {
      return (
        <Onlooker player={me} mood="deadpan" title="Don't breathe" prop={<Sack amount={before} size="6.4rem" />}>
          <p className="text-mute max-w-xs text-lg text-balance">The door on the TV is opening.</p>
        </Onlooker>
      );
    }
    if (beat.alarm) {
      return (
        <>
          <Flood tone="red" />
          <Onlooker key="caught" player={me} mood="shock" title="Caught!" prop={<Sack amount={0} size="6rem" empty />}>
            <p className="text-2xl font-extrabold">
              <s className="text-gold tabular decoration-4">{fmt(before)}</s> <span>gone.</span>
            </p>
            <p className="max-w-xs text-lg text-balance">{beat.risk <= 20 ? `It was only ${beat.risk}%. Somebody has to be the ${beat.risk}%.` : `${beat.risk}%. You saw the number, and you stayed.`}</p>
          </Onlooker>
        </>
      );
    }
    return (
      <>
        <Flood tone="gold" />
        <Onlooker key="clear" player={me} mood="win" title={beat.over ? "You took the lot" : "All clear"} prop={<Sack amount={mine} size="7.4rem" className="animate-pop" />}>
          <p className="text-2xl font-extrabold">
            <span className="text-gold tabular">+{fmt(loot)}</span> in the bag.
          </p>
        </Onlooker>
      </>
    );
  }

  // Out of it: just now, or a while ago.
  const ran = beat.ran.includes(me.id);
  // The only one who was still in there.
  const last = nobody && beat.ran.length + beat.froze.length === 1 ? view.players.find((p) => p.id === (beat.ran[0] ?? beat.froze[0])) : undefined;
  const prop = mine > 0 && <Sack amount={mine} size="6.4rem" />;
  if (nobody || !shown) {
    // Until the TV has shown who came running, nobody hears about it here.
    const empty = nobody && shown;
    return (
      <>
        <Flood tone="night" />
        <Onlooker
          player={me}
          mood={ran ? "happy" : mine > 0 ? "think" : "sad"}
          title={ran ? "You ran" : !empty ? "Listen…" : last ? (beat.ran.length ? `${last.name} ran` : `${last.name} froze`) : !beat.froze.length ? "They all ran" : beat.ran.length ? "Nobody's left" : "They all froze"}
          prop={prop}
        >
          <p className="text-mute max-w-xs text-lg text-balance">
            {ran
              ? !empty
                ? `${fmt(mine)}, and nobody can take it off you.`
                : last
                  ? "Last one out. That took some nerve."
                  : beat.froze.length
                    ? "And nobody stayed. Very brave, all of you."
                    : "So did everybody else. Very brave, all of you."
              : !empty
                ? "You're out here. They're in there."
                : last
                  ? beat.ran.length
                    ? `Out with ${fmt((beat.bags[last.id] ?? 0) * worth(r, last.id))}. Try not to look at it.`
                    : "And left the bag in there."
                  : "It's getting crowded out here."}
          </p>
        </Onlooker>
      </>
    );
  }
  return (
    <>
      <Flood tone="night" />
      <Onlooker key="after" player={me} mood={beat.alarm ? "win" : "sad"} title={beat.alarm ? "Not your problem" : "They got away with it"} prop={prop}>
        <p className="max-w-xs text-lg text-balance">
          {beat.alarm ? (
            mine > 0 ? "You're out here with a bag. They're in there with a policeman." : "At least you've got company now."
          ) : (
            <>
              You&apos;d have <strong className="text-gold tabular">{fmt(before + loot)}</strong> if you&apos;d stayed.
            </>
          )}
        </p>
      </Onlooker>
    </>
  );
}
