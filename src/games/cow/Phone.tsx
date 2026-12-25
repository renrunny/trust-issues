"use client";

import { useState } from "react";
import type { PhoneProps } from "@/hub/contract";
import { Avatar, ems } from "@/hub/kit";
import { Ask, Choice, LookUp, tapSound, useBeats, useWish, Won } from "@/party";
import "./cow.css";
import { CrateArt } from "./crates";
import { SHOW } from "./engine";
import { called, phoneLine, talkLine, units, weigh, type Who } from "./lines";
import type { Move, PileItem, View } from "./rules";

type Props = PhoneProps<View, Move>;

export function Phone(props: Props) {
  const { view, table, me } = props;
  const { phase, show, scores } = view;
  const who: Who = (id) => table.who(id).name;
  // Points only once the TV has them on screen, so that nobody reads the end on their phone.
  const paid = useBeats(table, show && phase === "show" ? [show.times.pay + (view.times > 1 ? SHOW.sum : 0)] : [], undefined, `${view.crossing}:${phase}`) > 0;

  // It stays through the second in which the suitcases shut, because somebody may still be typing.
  if (phase === "pack" || (phase === "lock" && view.from === "pack")) return <Pack key={table.step} {...props} who={who} />;
  if (phase === "pick") return <Pick {...props} who={who} />;
  if (phase === "over") return <Won me={me} n={scores[me.id] ?? 0} title="Everybody's back on dry land" mood="happy" />;
  if (phase === "show" && show && paid) return <Won me={me} n={show.trip.points[me.id] ?? 0} title={phoneLine(show, me.id)} />;
  if (phase === "show") {
    const mine = show?.trip.walk.find((w) => w.id === me.id)?.what;
    return mine === undefined ? <LookUp me={me} title="You're going the long way around" mood="deadpan" /> : <LookUp me={me} title={`You're carrying ${called(view, mine, who)}`} mood="sly" />;
  }
  return <LookUp me={me} title="Here they go" mood="sly" />;
}

/* ------------------------------------------------------------------ */
/* What do you carry?                                                  */
/* ------------------------------------------------------------------ */

function Pick({ view, table, me, send, who }: Props & { who: Who }) {
  const [mine, take] = useWish<string | undefined>(table, view.mine, (what) => send({ type: "take", what: what! }));
  const luggage = view.kind === "luggage";
  const { limit, question, passenger, bag } = view;
  const many = view.pile.length > 5;
  const choose = (item: PileItem) => {
    tapSound();
    take(item.id);
  };
  const holds = limit ? `The bridge holds ${weigh(view, limit.n)}` : "";
  const hint = () => {
    if (mine !== undefined) return "You can still change it. Say something misleading.";
    if (luggage) return question && me && bag === undefined ? "You didn't pack. You can still carry somebody else's." : "Whose number is it safe to carry?";
    if (view.noBags) return "Those suitcases won't do. These will.";
    return view.times > 1 ? "Everything counts three times." : "Heavier scores more, if the bridge holds.";
  };
  return (
    <Ask
      className="cow-ask"
      title={luggage ? "Whose suitcase?" : "What are you carrying?"}
      hint={hint()}
    >
      <div className="cow-list" data-two={many ? "" : undefined}>
        {view.pile.map((item) => {
          const label = item.owner ? who(item.owner) : item.name;
          return (
            <Choice key={item.id} testid={`take-${item.id}`} on={mine === item.id} onPick={() => choose(item)}>
              {item.owner ? (
                <Avatar index={table.who(item.owner).avatar} mood={mine === item.id ? "happy" : "idle"} className={many ? "shrink-0 text-[1.3rem]" : "shrink-0 text-[2rem]"} />
              ) : (
                <svg viewBox="-95 -208 190 212" aria-hidden>
                  <CrateArt id={item.id} look={item.look} still />
                </svg>
              )}
              <span style={many ? { fontSize: `${Math.min(1.1, 5.7 / Math.max(...label.split(" ").map(ems)))}rem` } : undefined}>{label}</span>
            </Choice>
          );
        })}
      </div>
      <p className="cow-small">
        {holds}
        {passenger && <span className="cow-rider">, with {passenger.name} already on it</span>}.
        <span className="block">If it snaps, the lightest gets {view.salvage}.</span>
        {luggage && question && typeof bag === "number" && me && <span className="block">Yours, {units(bag, question.unit)}, goes with somebody else.</span>}
      </p>
    </Ask>
  );
}

/* ------------------------------------------------------------------ */
/* What's in your suitcase?                                            */
/* ------------------------------------------------------------------ */

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

function Pack({ view, table, me, send, who }: Props & { who: Who }) {
  const [bag, pack] = useWish<number | null | undefined>(table, view.bag, (n) => send({ type: "pack", n: n ?? null, ...(n !== null && n !== undefined && n > view.question!.sureAbove ? { sure: true } : {}) }));
  const [typed, setTyped] = useState("");
  const [full, setFull] = useState(false);
  /** A number that sounds like a slip of the thumb. */
  const [asked, setAsked] = useState<number | null>(null);
  const [again, setAgain] = useState(false);
  const { question } = view;

  // The clock runs out on whoever is slow. A number that is on the screen by then counts, "That's it" or not:
  // it goes off just before the suitcases shut, and again while they do, in case that was too late.
  const shutting = view.phase === "lock";
  const draft = asked ?? (typed === "" ? null : Number(typed));
  const rescue = () => {
    if (bag === undefined && draft !== null) pack(draft);
  };
  useBeats(table, shutting ? [0, 0.35, 0.7] : table.clock ? [table.clock.total / 1000 - 0.15] : [], rescue, `${table.step}:${view.phase}`);

  if (!question) return null;
  const { ask, unit, most, sureAbove } = question;
  if (shutting)
    return (
      <LookUp me={me} title={talkLine(view, who, 0, 0)} mood="sly">
        {typeof bag === "number" && <p>Yours: {units(bag, unit)}.</p>}
      </LookUp>
    );

  const press = (key: string) => {
    tapSound();
    const next = Number(typed + key);
    setFull(next > most);
    setTyped(String(Math.min(most, next)));
  };
  const wipe = () => {
    tapSound();
    setFull(false);
    setTyped(typed.slice(0, -1));
  };
  const shut = (n: number | null) => {
    tapSound();
    setAsked(null);
    setAgain(false);
    pack(n);
  };

  if (asked !== null)
    return (
      <Ask className="cow-ask justify-center" title={`${units(asked, unit)}?`}>
        <button type="button" className="btn btn-mint" data-testid="sure" onClick={() => shut(asked)}>
          Yes, really
        </button>
        <button type="button" className="btn" data-testid="fix" onClick={() => setAsked(null)}>
          Fix it
        </button>
      </Ask>
    );

  if (bag !== undefined && !again)
    return (
      <Ask className="cow-ask justify-center" title={bag === null ? "No suitcase." : `Your suitcase: ${units(bag, unit)}`} hint={bag === null ? "You can still carry somebody else's." : "Don't tell them."}>
        <button
          type="button"
          className="btn mx-auto"
          data-testid="change"
          onClick={() => {
            setTyped("");
            setFull(false);
            setAgain(true);
          }}
        >
          Change it
        </button>
      </Ask>
    );

  const n = typed === "" ? null : Number(typed);
  return (
    <Ask className="cow-ask" title={<span className="block text-[min(1.55rem,3.7svh)] leading-tight">{ask}</span>}>
      <div>
        <div className="cow-scale" aria-live="polite">
          <b>{typed || "?"}</b>
          <span>{n === 1 ? unit[0] : unit[1]}</span>
        </div>
        <p className="cow-note" data-full={full ? "" : undefined}>
          {full ? `The scale stops at ${most.toLocaleString("en-US")}.` : "Be honest. The TV shows it with your name on it."}
        </p>
      </div>
      <div className="cow-keys">
        {KEYS.map((k) => (
          <button key={k} type="button" data-testid={`key-${k}`} onClick={() => press(k)}>
            {k}
          </button>
        ))}
        <button type="button" aria-label="Delete" data-testid="key-del" onClick={wipe}>
          <svg viewBox="0 0 32 24" className="mx-auto w-9" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
            <path d="M10 3H29V21H10L2 12zM15 8.5l7 7M22 8.5l-7 7" />
          </svg>
        </button>
        <button type="button" data-testid="key-0" onClick={() => press("0")}>
          0
        </button>
        <button type="button" className="btn-mint text-[1.2rem]!" data-testid="pack" disabled={n === null} style={{ opacity: n === null ? 0.45 : 1, background: "var(--color-mint)", color: "var(--color-mint-ink)" }} onClick={() => n !== null && (n > sureAbove ? setAsked(n) : shut(n))}>
          That&apos;s it
        </button>
      </div>
      <button type="button" className="cow-quiet mt-auto" data-testid="rather-not" onClick={() => shut(null)}>
        Rather not say
      </button>
    </Ask>
  );
}
