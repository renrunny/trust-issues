"use client";

import type { CSSProperties, ReactNode } from "react";
import { Avatar, cx } from "@/components/ui";
import { Qr } from "@/components/host/Qr";
import type { PersonView } from "@/hub/types";
import { Crowns } from "@/hub/art";
import "./code.css";

export const vars = (v: Record<string, string | number>) => v as CSSProperties;

/** The colours of the sides, whatever a game calls them. */
export const TEAM_COLORS = ["#ff5470", "#4aa8ff", "#34e8ad", "#ffcc3d"];

export function Code({ code, className }: { code: string; className?: string }) {
  return (
    <p className={cx("hub-code", className)} aria-label={`Room code ${code.split("").join(" ")}`} data-testid="room-code">
      {code.split("").map((letter, i) => (
        <span key={i} aria-hidden>
          {letter}
        </span>
      ))}
    </p>
  );
}

/** How to get in: scan, or type. */
export function JoinCard({ code, origin, host, small }: { code: string; origin: string; host: string; small?: boolean }) {
  const url = `${origin}/play/${code}`;
  const size = small ? "9.5rem" : "13.6rem";
  return (
    <section aria-label="How to join" className="flex flex-col items-center gap-2 text-center">
      <div className="rounded-[1.1rem] bg-white p-[0.35rem] shadow-[0_0.4rem_0_#00000055]">
        <div style={{ width: size, height: size }}>{origin && <Qr text={url} label={`QR code that opens ${url}`} className="block w-full" />}</div>
      </div>
      <p className="text-[1.3rem] leading-tight font-bold">
        Scan it, or go to
        <br />
        <strong className="text-gold break-all" style={{ fontSize: host.length > 24 ? "1.15rem" : "1.3rem" }}>
          {host}
        </strong>
      </p>
      <Code code={code} className="text-[2.7rem]" />
    </section>
  );
}

/** Join instructions in one line, for the top bar. */
/** `short` leaves out the address, where a full row has something more urgent to say. */
export function JoinLine({ code, host, short }: { code: string; host: string; short?: boolean }) {
  return (
    <p className="text-mute flex items-baseline gap-[0.45em] text-[1.25rem] whitespace-nowrap">
      {short ? (
        "Code"
      ) : (
        <>
          Join at <strong className="text-paper">{host}</strong>
        </>
      )}
      <strong className="font-display text-gold text-[1.6rem]" style={{ letterSpacing: "0.1em" }}>
        {code}
      </strong>
    </p>
  );
}

/** Everybody in the room, with tonight's crowns. */
export function PeopleList({ people, onPick }: { people: PersonView[]; onPick?: (p: PersonView) => void }) {
  const ranked = [...people].sort((a, b) => b.crowns - a.crowns);
  const many = people.length > 4;
  return (
    <ul className={cx("grid content-start", many ? "grid-cols-2 gap-x-2 gap-y-1" : "grid-cols-1 gap-y-1.5")}>
      {ranked.map((p) => {
        const inner: ReactNode = (
          <>
            <Avatar index={p.avatar} dim={!p.connected} className={many ? "text-[1.05rem]" : "text-[1.4rem]"} />
            <span className="flex min-w-0 flex-1 flex-col text-left leading-tight">
              <span className={cx("truncate font-bold", many ? "text-[1.15rem]" : "text-[1.4rem]", !p.connected && "text-mute")}>{p.name}</span>
              {(!p.connected || p.sitOut || p.lead) && !many && (
                <span className="text-mute text-[1rem] font-bold">{!p.connected ? "phone asleep" : p.sitOut ? "sitting out" : "in charge"}</span>
              )}
            </span>
            {p.crowns > 0 && <Crowns n={p.crowns} className={many ? "text-[1.15rem]" : "text-[1.4rem]"} />}
          </>
        );
        return (
          <li key={p.id} data-testid={`person-${p.id}`} className="animate-pop min-w-0">
            {onPick ? (
              <button type="button" className="flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-[0.8rem] px-1.5 py-1 hover:bg-white/10" onClick={() => onPick(p)} title={`Options for ${p.name}`}>
                {inner}
              </button>
            ) : (
              <span className="flex min-w-0 items-center gap-2 px-1.5 py-1">{inner}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
