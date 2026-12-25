"use client";

import { saveAvatar } from "@/client/storage";
import { AVATAR_COUNT } from "@/game/constants";
import { memberOf } from "@/components/cast/Character";
import { ErrorNote } from "@/components/play/parts";
import { Avatar, cx } from "@/components/ui";
import { useAsk } from "@/hub/client/useAsk";
import type { Hub } from "@/hub/client/useHub";
import type { PersonView } from "@/hub/types";

/** Every character there is. One each: whoever taps first gets it. */
export function Wardrobe({ hub, me, people, bots = [], onPicked }: { hub: Hub; me: PersonView; people: PersonView[]; /** Computer players in the game that is on. */ bots?: readonly { id: string; name: string; avatar: number }[]; onPicked?: () => void }) {
  const { run, busy, problem } = useAsk();
  const wearer = new Map([...bots, ...people].map((p) => [p.avatar, p]));
  const pick = async (index: number) => {
    const res = await run("avatar", () => hub.ask({ do: "avatar", avatar: index }));
    if (!res?.ok) return;
    // Next time this phone joins a room, it asks for the same one.
    saveAvatar(index);
    onPicked?.();
  };
  return (
    <>
      <div role="radiogroup" aria-label="Characters" className="wardrobe">
        {Array.from({ length: AVATAR_COUNT }, (_, i) => {
          const owner = wearer.get(i);
          const mine = i === me.avatar;
          const taken = !!owner && !mine;
          const name = memberOf(i).name;
          return (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={mine}
              aria-label={taken ? `${name}, taken by ${owner.name}` : name}
              data-testid={`avatar-${i}`}
              className={cx("wardrobe-item", mine && "is-mine")}
              disabled={taken || busy.has("avatar")}
              onClick={() => (mine ? onPicked?.() : void pick(i))}
            >
              <Avatar index={i} mood={mine ? "happy" : "idle"} dim={taken} ring={mine ? "var(--color-gold)" : undefined} />
              <span className="wardrobe-name">{taken ? owner.name : name}</span>
            </button>
          );
        })}
      </div>
      {problem && <ErrorNote>{problem}</ErrorNote>}
    </>
  );
}
