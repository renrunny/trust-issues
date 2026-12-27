"use client";

/** What the TV's menu does with people, for a room that has no TV. For whoever is in charge. */

import { useState } from "react";
import { ErrorNote, Spinner } from "@/components/play/parts";
import { Avatar } from "@/components/ui";
import { useAsk } from "@/hub/client/useAsk";
import type { Hub } from "@/hub/client/useHub";
import type { HubAction, PersonView, RoomView } from "@/hub/types";
import { Sheet } from "./Sheet";

export function PeopleSheet({ hub, room, me, onClose }: { hub: Hub; room: RoomView; me: PersonView; onClose: () => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const { run, busy, problem } = useAsk();
  const ask = (action: HubAction) => void run("person", () => hub.ask(action)).then((r) => r?.ok && setPicked(null));
  return (
    <Sheet label="People" onClose={onClose}>
      <h2 className="font-display text-2xl font-extrabold">Who&apos;s here</h2>
      <ul className="flex flex-col gap-2">
        {room.people.map((p) => {
          const open = picked === p.id;
          const note = p.lead ? "in charge" : !p.connected ? "phone asleep" : p.sitOut ? "sitting out" : null;
          return (
            <li key={p.id} className="rounded-[1rem] bg-black/25" data-testid={`person-${p.id}`}>
              <button
                type="button"
                className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left"
                aria-expanded={open}
                disabled={p.id === me.id}
                onClick={() => {
                  setPicked(open ? null : p.id);
                  setSure(false);
                }}
              >
                <Avatar index={p.avatar} dim={!p.connected} className="text-xl" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-lg leading-tight font-extrabold">{p.id === me.id ? `${p.name} (you)` : p.name}</span>
                  {note && <span className="text-mute text-sm font-bold">{note}</span>}
                </span>
                {p.id !== me.id && (
                  <span aria-hidden className="text-mute text-xl">
                    {open ? "−" : "+"}
                  </span>
                )}
              </button>
              {open && (
                <div className="flex flex-col gap-2 px-3 pb-3">
                  {sure ? (
                    <>
                      <p className="text-base">Remove {p.name}? They can join again with the code.</p>
                      <div className="grid grid-cols-2 gap-2">
                        <button type="button" className="btn btn-danger" disabled={busy.has("person")} onClick={() => ask({ do: "kick", pid: p.id })}>
                          {busy.has("person") ? <Spinner /> : "Yes, remove"}
                        </button>
                        <button type="button" className="btn" onClick={() => setSure(false)}>
                          Cancel
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <button type="button" className="btn btn-block" disabled={busy.has("person")} onClick={() => ask({ do: "lead", pid: p.id })}>
                        Put {p.name} in charge
                      </button>
                      <div className="grid grid-cols-2 gap-2">
                        <button type="button" className="btn" disabled={busy.has("person")} onClick={() => ask({ do: "sit", pid: p.id, out: !p.sitOut })}>
                          {p.sitOut ? "Deal in" : "Sit out"}
                        </button>
                        <button type="button" className="btn" onClick={() => setSure(true)}>
                          Remove
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {problem && <ErrorNote>{problem}</ErrorNote>}
      <button type="button" className="btn btn-gold btn-lg btn-block sticky bottom-0" onClick={onClose}>
        Done
      </button>
    </Sheet>
  );
}

/** Without a TV somebody has to be able to go on when the one in charge has put their phone away. */
export function TakeOver({ hub, room, me }: { hub: Hub; room: RoomView; me: PersonView }) {
  const { run, busy, problem } = useAsk();
  const lead = room.people.find((p) => p.lead);
  if (!room.pocket || me.lead || !lead || lead.connected) return null;
  return (
    <section className="card flex flex-col gap-2.5 p-4 text-center" role="status">
      <p className="text-lg leading-snug">{lead.name} is in charge, but their phone is asleep.</p>
      <button type="button" data-testid="take-charge" className="btn btn-block" disabled={busy.has("lead")} onClick={() => void run("lead", () => hub.ask({ do: "lead", pid: me.id }))}>
        {busy.has("lead") ? <Spinner /> : "Take over"}
      </button>
      {problem && <ErrorNote>{problem}</ErrorNote>}
    </section>
  );
}
