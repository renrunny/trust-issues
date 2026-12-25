"use client";

import { useState, type ReactNode } from "react";
import type { PhoneProps, PlayerId, TableView } from "@/hub/contract";
import { Avatar, buzz, cx } from "@/hub/kit";
import { ems, LookUp, Pad, tapSound, useBeats, useWish, Won } from "@/party";
import { Dish } from "./dishes";
import "./eleven-pears.css";
import { callTimes } from "./engine";
import { Pear } from "./figures";
import { useMoments, type Moment } from "./moments";
import { Breeze, Diner } from "./people";
import { Lid, Plate } from "./plates";
import type { FoodView, Move, View } from "./rules";

/** A page that nobody has touched since it was loaded may not shake, and complains about it. */
const rumble = (ms: number): void => {
  if (navigator.userActivation?.hasBeenActive ?? true) buzz(ms);
};

type Mine = NonNullable<View["mine"]>;

/** So many rem on a phone of the usual width (375). On a narrower one, or with large type, it shrinks with the screen. */
const fitted = (rem: number): string => `min(${rem.toFixed(3)}rem, ${((rem * 1600) / 375).toFixed(2)}vw)`;

/** Two words, as large as the phone is wide. Without them it is the same card, blank. */
function Order({ food }: { food: FoodView | null }) {
  if (!food) return <p className="eleven-pears-order" />;
  const size = (word: string) => Math.min(5.2, 18.6 / (ems(word.toUpperCase()) * 1.04));
  return (
    <p className="eleven-pears-order" data-testid="order">
      <span style={{ fontSize: `${size(food.number.word)}em` }}>{food.number.word}</span> <span style={{ fontSize: `${size(food.dish.word)}em` }}>{food.dish.word}</span>
    </p>
  );
}

/** A face with a name, and what to do with them. */
function Who({ table, id, verb, size, testid, children }: { table: TableView; id: PlayerId; verb: string; size: "big" | "mid" | "strip"; testid: string; children?: ReactNode }) {
  const s = table.who(id);
  const most = { big: 3.1, mid: 2.4, strip: 1.7 }[size];
  const room = { big: 19.5, mid: 14.4, strip: 13 }[size];
  return (
    <div className="eleven-pears-who" data-size={size} data-testid={testid}>
      <Avatar index={s.avatar} mood={size === "strip" ? "wave" : "idle"} className="eleven-pears-face" />
      <div>
        <small>{verb}</small>
        <b style={{ fontSize: fitted(Math.min(most, room / (ems(s.name.toUpperCase()) * 1.05))) }}>{s.name}</b>
      </div>
      {children}
    </div>
  );
}

/**
 * The order. Once it is `hidden` it comes back for as long as a thumb is on it. It is a pad before that already, because
 * people press on the card while they read, and the thumb that is there when the drum comes has to count.
 */
function Peek({ food, hidden }: { food: FoodView | null; hidden: boolean }) {
  const [held, setHeld] = useState(false);
  return (
    <Pad testid={hidden ? "peek" : undefined} className={cx("eleven-pears-peek", !hidden && "eleven-pears-open")} onDown={() => setHeld(true)} onUp={() => setHeld(false)}>
      {held || !hidden ? (
        <Order food={food} />
      ) : (
        <>
          <svg viewBox="30 0 140 160" aria-hidden>
            <Pear fill="#ffe3c4" shade="#ffd0a8" />
          </svg>
          <span>Hold to see your order</span>
        </>
      )}
    </Pad>
  );
}

const SPEAK = ["You speak first", "You speak second"];

function Call({ view, table, me, mine }: { view: View; table: TableView; me: PhoneProps["me"]; mine: Mine }) {
  const { turns } = view;
  const { say, hear, fan } = mine;
  const times = callTimes(view.n, view.helping, turns.length);
  const moments: Moment[] = [
    { at: 0, name: "here" },
    ...times.drums.map((at, i) => ({ at, name: `drum:${i}` })),
    ...times.turns.flatMap((t, k) => [{ at: t.say, name: `say:${k}` }, { at: t.hush, name: `hush:${k}` }]),
  ].sort((a, b) => a.at - b.at);
  const { past } = useMoments(table, moments, table.step, (what) => {
    if (what.startsWith("drum")) rumble(40);
    else if (what === `say:${say}`) rumble(120);
  });
  const reading = !past("drum:0");
  // For its first blink this screen doesn't know yet what time it is. The order might already have to be hidden, so the card is blank.
  const order = past("here") ? mine.order : null;
  const several = turns.length > 1;
  const turn = turns.reduce((now, _, k) => (k === 0 || past(`drum:${k + 2}`) ? k : now), 0);
  const drums = times.drums.filter((_, i) => past(`drum:${i}`)).length;
  const live = drums > 0 && !past(`hush:${turns.length - 1}`);

  let body: ReactNode;
  if (fan) {
    body = (
      <div className="eleven-pears-fan" data-testid="fan">
        <div style={{ fontSize: "9rem" }}>
          <Diner index={me.avatar} legs {...(view.mode === "lips" ? { mood: "shock" as const, l: "up" as const, r: "out" as const } : { mood: "deadpan" as const, lips: "puff" as const, l: "hip" as const, r: "hip" as const })}>
            {view.mode !== "lips" && <Breeze index={me.avatar} look={1} />}
          </Diner>
        </div>
        <h1>{fan}</h1>
      </div>
    );
  } else if (past(`hush:${turns.length - 1}`)) {
    return (
      <LookUp me={me} mood="deadpan" title="Not a word.">
        {null}
      </LookUp>
    );
  } else if (reading) {
    body = (
      <>
        {several && say !== null && <p className="eleven-pears-pill">{say === turns.length - 1 ? "You speak last" : SPEAK[say]}</p>}
        {say !== null && (
          <div className="eleven-pears-say">
            <Who table={table} id={mine.to} verb={mine.verb} size="mid" testid="to" />
            <Peek key={0} food={order} hidden={false} />
          </div>
        )}
        {hear !== null && (
          <div className="eleven-pears-hear" data-alone={say === null ? "" : undefined}>
            <Who table={table} id={mine.from} verb={mine.earVerb} size={say === null ? "big" : "strip"} testid="from" />
          </div>
        )}
      </>
    );
  } else {
    const speaking = say !== null && (!several || say === turn);
    const hearing = hear !== null && (!several || hear === turn);
    body = (
      <>
        {several && (speaking || hearing) && (
          <p className="eleven-pears-pill" data-now={past(`say:${turn}`) ? "" : undefined}>
            {past(`say:${turn}`) ? "NOW" : "Get ready"}
          </p>
        )}
        {speaking && (
          <div className="eleven-pears-say">
            <Who table={table} id={mine.to} verb={mine.verb} size="big" testid="to" />
            <Peek key={turn} food={mine.order} hidden />
          </div>
        )}
        {hearing && (
          <div className="eleven-pears-hear" data-alone={speaking ? undefined : ""}>
            <Who table={table} id={mine.from} verb={mine.earVerb} size={speaking ? "strip" : "big"} testid="from" />
          </div>
        )}
        {!speaking && !hearing && (
          <LookUp me={me} mood="sly" title="Not your turn. Watch.">
            {null}
          </LookUp>
        )}
      </>
    );
  }
  return (
    <section className="eleven-pears-call">
      {live && !table.calm && <i key={drums} className="eleven-pears-pulse" />}
      {body}
    </section>
  );
}

function PlateButton({ i, food, on, dim, disabled, onPick }: { i: number; food: FoodView; on: boolean; dim: boolean; disabled: boolean; onPick: () => void }) {
  const longest = Math.max(ems(food.number.word.toUpperCase()), ems(food.dish.word.toUpperCase()));
  return (
    <button
      type="button"
      data-testid={`plate-${i}`}
      aria-pressed={on}
      data-dim={dim ? "" : undefined}
      disabled={disabled}
      className="eleven-pears-choice"
      onClick={() => {
        tapSound();
        onPick();
      }}
    >
      <svg viewBox="-24 -6 248 184" aria-hidden>
        <Plate />
        <Dish id={food.dish.id} />
      </svg>
      <span style={{ fontSize: fitted(Math.min(1.45, 9.3 / (longest * 1.02))) }}>
        {food.number.word}
        <br />
        {food.dish.word}
      </span>
    </button>
  );
}

function Pick({ view, table, mine, send }: { view: View; table: TableView; mine: Mine; send: PhoneProps<View, Move>["send"] }) {
  const { locked, helping } = view;
  const [wish, want] = useWish<{ plate?: number; again: boolean }>(table, { plate: mine.picked, again: mine.again }, (w) => send(w.again ? { type: "again" } : { type: "serve", plate: w.plate! }));
  const { name, avatar } = table.who(mine.from);
  const chosen = wish.again ? undefined : wish.plate;
  const settled = wish.again || chosen !== undefined;
  const points = `${mine.worth} points`;
  return (
    <section className="eleven-pears-pick">
      <header>
        <Avatar index={avatar} mood="wave" style={{ fontSize: "2.7rem" }} />
        <div>
          <h1 style={{ fontSize: fitted(Math.min(1.9, 28 / (ems(name.toUpperCase()) + 8.2))) }}>
            What did <b>{name}</b> order?
          </h1>
          <p>{locked && !settled ? "Lids on. Too late for this one." : helping === 2 ? `Last chance: ${points}` : `Perfect plate: ${points}`}</p>
        </div>
      </header>
      <div className="eleven-pears-plates">
        {mine.plates!.map((food, i) => (
          <PlateButton key={i} i={i} food={food} on={chosen === i} dim={(settled || locked) && chosen !== i} disabled={locked} onPick={() => want({ plate: i, again: false })} />
        ))}
      </div>
      {mine.canAsk ? (
        <button type="button" data-testid="again" aria-pressed={wish.again} disabled={locked} className="eleven-pears-again" onClick={() => want({ again: true })}>
          <b>{view.mode === "lips" ? "See it again" : "Hear it again"}</b>
          <small>{wish.again ? "In a moment. Or take a guess now." : `For a plate worth ${mine.worthLater} at best.`}</small>
        </button>
      ) : (
        <p className="eleven-pears-again" data-plain="">
          {helping === 1 && "No second try this time."}
        </p>
      )}
    </section>
  );
}

export function Phone({ view, table, me, send }: PhoneProps<View, Move>) {
  const { phase, mine, won } = view;
  // Points only once the TV has shown them, so that nobody reads the end on their phone.
  const paid = useBeats(table, won && phase === "show" ? [won.at] : [], undefined, table.step) > 0;

  if (phase === "course") return <LookUp me={me}>{view.card.sign}</LookUp>;
  if (phase === "over") return <Won me={me} n={view.scores[me.id] ?? 0} title="The kitchen is closed" mood="happy" />;
  if (phase === "show" ? !won : !mine)
    return (
      <LookUp me={me} mood="asleep" title={view.n < view.of ? "You're in from the next order on." : "Last order. Enjoy the show."}>
        {null}
      </LookUp>
    );
  if (phase === "show")
    return paid ? (
      <div className="flex flex-1 flex-col" data-testid="won">
        <Won me={me} n={won!.points} title={won!.title}>
          {won!.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </Won>
      </div>
    ) : (
      <LookUp me={me} />
    );
  if (phase === "call") return <Call view={view} table={table} me={me} mine={mine!} />;
  if (mine!.done)
    return (
      <section className="eleven-pears-call eleven-pears-served" role="status">
        <svg viewBox="-24 -26 248 204" style={{ width: "13rem" }} aria-hidden>
          <Plate />
          <Lid />
        </svg>
        <h1>Your plate is on the table.</h1>
        <p>Not a word.</p>
      </section>
    );
  return <Pick view={view} table={table} mine={mine!} send={send} />;
}
