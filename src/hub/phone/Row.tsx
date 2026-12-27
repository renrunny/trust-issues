"use client";

/** Who sits next to whom. At a bar people sit in a row, turns go along it, and some games ask about your neighbour. */

import { useState } from "react";
import { ErrorNote, Spinner } from "@/components/play/parts";
import { Avatar, cx } from "@/components/ui";
import { useAsk } from "@/hub/client/useAsk";
import type { Hub } from "@/hub/client/useHub";
import type { PersonView, RoomView } from "@/hub/types";
import { AddButton } from "./Invite";
import { Sheet } from "./Sheet";

const inRow = (room: RoomView): PersonView[] => room.row.flatMap((id) => room.people.find((p) => p.id === id) ?? []);

/** "between Ana and Bo", or null where that says nothing. */
export function neighbours(room: RoomView, me: string): string | null {
  const row = inRow(room);
  const at = row.findIndex((p) => p.id === me);
  if (at < 0 || row.length < 3) return null;
  const left = row[at - 1]?.name;
  const right = row[at + 1]?.name;
  return left && right ? `between ${left} and ${right}` : left ? `at the right end, next to ${left}` : `at the left end, next to ${right}`;
}

/** Everybody who is here, as they sit. Whoever is in charge can put it right. `asks`: the game that is open depends on it. */
export function RowCard({ hub, room, me, asks }: { hub: Hub; room: RoomView; me: PersonView; asks: boolean }) {
  const [open, setOpen] = useState(false);
  const urgent = asks && !room.rowSet;
  const lead = room.people.find((p) => p.lead);
  return (
    <section className="card flex flex-col gap-3 p-4" style={urgent ? { borderColor: "var(--color-gold)" } : undefined} aria-label="Who sits where" data-testid="row">
      {(urgent || room.rowSet) && (
        <p className="text-base leading-snug font-bold">{room.rowSet ? "From left to right:" : me.lead ? "This game is about the person next to you, so say who sits where first." : `This game is about the person next to you. ${lead?.name ?? "Whoever is in charge"} says who sits where.`}</p>
      )}
      <ol className="grid grid-cols-[repeat(auto-fill,minmax(3.9rem,1fr))] gap-x-1 gap-y-2">
        {inRow(room).map((p) => (
          <li key={p.id} className="flex min-w-0 flex-col items-center gap-1 text-center">
            <Avatar index={p.avatar} ring={p.id === me.id ? "var(--color-gold)" : undefined} dim={p.sitOut || !p.connected} className="text-xl" />
            <span className="w-full truncate text-sm font-bold">{p.name}</span>
          </li>
        ))}
      </ol>
      <div className={cx("grid gap-2", me.lead && "grid-cols-2")}>
        {me.lead && (
          <button type="button" data-testid="row-open" className={cx("btn px-2 text-base", urgent && "btn-gold")} onClick={() => setOpen(true)}>
            Who sits where
          </button>
        )}
        <AddButton hub={hub} className="px-2 text-base" />
      </div>
      {open && <RowSheet hub={hub} room={room} onClose={() => setOpen(false)} />}
    </section>
  );
}

export function RowSheet({ hub, room, onClose }: { hub: Hub; room: RoomView; onClose: () => void }) {
  const [tapped, setTapped] = useState<string[]>([]);
  const { run, busy, problem } = useAsk();
  const row = inRow(room);
  // Somebody may leave while this is open.
  const ids = tapped.filter((id) => row.some((p) => p.id === id));
  const rest = row.filter((p) => !ids.includes(p.id));
  // The last one left over can only sit in one place.
  const complete = rest.length <= 1;
  const save = () => void run("row", () => hub.ask({ do: "order", ids: [...ids, ...rest.map((p) => p.id)] })).then((r) => r?.ok && onClose());
  return (
    <Sheet label="Who sits where" onClose={onClose}>
      <div>
        <h2 className="font-display text-2xl font-extrabold">Tap everybody from left to right</h2>
        <p className="text-mute text-lg leading-snug">Yourself too. Start at the left end, as you see it with everyone facing the bar.</p>
      </div>
      <div className="face-grid">
        {row.map((p) => {
          const at = ids.indexOf(p.id);
          return (
            <button
              key={p.id}
              type="button"
              className="face relative"
              data-testid={`row-${p.id}`}
              data-mine={at >= 0 ? "" : undefined}
              aria-label={at >= 0 ? `${p.name}, number ${at + 1} from the left` : p.name}
              // A second tap takes somebody back, with everybody after them.
              onClick={() => setTapped(at >= 0 ? ids.slice(0, at) : [...ids, p.id])}
            >
              <Avatar index={p.avatar} mood={at >= 0 ? "happy" : "idle"} />
              <span className="face-name">{p.name}</span>
              {at >= 0 && (
                <span aria-hidden className="font-display bg-gold text-gold-ink animate-pop absolute top-1 right-1 grid size-8 place-items-center rounded-full text-lg font-extrabold">
                  {at + 1}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {problem && <ErrorNote>{problem}</ErrorNote>}
      <div className="sticky bottom-0 flex flex-col gap-2">
        <button type="button" data-testid="row-save" className="btn btn-gold btn-lg btn-block" disabled={!complete || busy.has("row")} onClick={save}>
          {busy.has("row") ? <Spinner /> : complete ? "That's how we sit" : `${rest.length} to go`}
        </button>
        <button type="button" className="btn btn-block" onClick={onClose}>
          Back
        </button>
      </div>
    </Sheet>
  );
}
