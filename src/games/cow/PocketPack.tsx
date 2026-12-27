"use client";

/** What's in your suitcase? The question is pinned to the picture, the number goes on the tag. */

import { useState } from "react";
import type { PhoneProps, SeatView, TableView } from "@/hub/contract";
import { ems, listNames } from "@/hub/kit";
import { Pad } from "@/party";
import { SuitcaseArt } from "./crates";
import { Figure } from "./figure";
import { units } from "./lines";
import { DeleteSign, Key, KEYS, usePacking } from "./packing";
import { Banks, fitted, Hills, Layer, Name, seenFrom, Sky, Still } from "./pocketArt";
import { bank, deepest, ledge, lookout, span, WIDE } from "./reel";
import type { Move, View } from "./rules";
import { move } from "./scene";
import { LEDGE } from "./stage";
import { Prop, Rock } from "./world";

export function PocketPack({ view, tv, table, me, send, h }: { view: View; tv: View; table: TableView; me: SeatView; send: PhoneProps<View, Move>["send"]; h: number }) {
  const pack = usePacking({ view, table, send });
  const { question, bag, typed, n, asked, again, shutting } = pack;
  const [peek, setPeek] = useState(false);
  const { calm } = table;
  const shot = lookout(h);
  const sp = span(4, "luggage");
  const others = table.seats.filter((s) => s.id !== me.id && !s.gone);
  const spots = bank(others.length, h);
  if (!question) return null;
  const { ask, unit, most } = question;
  const done = shutting || (bag !== undefined && !again && asked === null);
  const top = ledge(h);
  /** Me on the rock, beside my suitcase if I have one, and clear of the button on a small phone. */
  const mine = { x: WIDE / 2 - (bag === null ? 0 : 82), y: top + Math.min(176, h - top - 94) };
  const late = others.filter((s) => !tv.in.includes(s.id)).map((s) => s.name);

  const title = shutting ? "The suitcases are shut." : bag === null ? "No suitcase for you." : "Don't say it.";
  const hint = shutting ? (bag === undefined || bag === null ? "You can still carry somebody else's." : "Somebody else will carry yours.") : bag === null ? "You can still carry somebody else's." : late.length ? "Point at whoever has the most." : "Everybody is packed.";

  return (
    <>
      <Layer>
        <Sky h={h} />
      </Layer>
      <Layer style={{ transform: move(16, 0.47 * h + (shot.land - 0.5 * h) * 0.4) }}>
        <Hills />
      </Layer>
      <div className="cow-p-world" style={{ transform: seenFrom(shot) }}>
        <Prop z={1}>
          <Banks long={sp.long} rise={156} />
        </Prop>
        <Still kind="luggage" sp={sp} sag={deepest(sp.long) * 0.16} />
      </div>

      {done ? (
        <>
          {others.map((s, i) => {
            const ready = tv.in.includes(s.id);
            const spot = spots.at[i];
            return (
              <div key={s.id} className="contents">
                <Figure ref={(el) => void (el && (el.style.transform = move(spot.x, spot.y)))} avatar={s.avatar} size={spots.size} z={spot.back ? 3 : 5} calm={calm} mood={ready ? "sly" : "think"} l={ready ? "hip" : "hang"} r="hang" hop={ready} />
                {ready && (
                  <div className="party-at" style={{ zIndex: spot.back ? 4 : 6, transform: move(spot.x + spots.size * 0.26, spot.y + 5) }}>
                    <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
                      <g transform={`scale(${(spots.size / 200) * 0.62})`}>
                        <SuitcaseArt avatar={s.avatar} id={`packed-${s.id}`} />
                      </g>
                    </svg>
                  </div>
                )}
              </div>
            );
          })}
          <div className="cow-p-rock">
            <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
              <g transform={`translate(0 ${top - LEDGE})`}>
                <Rock />
              </g>
            </svg>
            <div className="party-at" style={{ transform: move(mine.x, mine.y) }}>
              <Figure avatar={me.avatar} size={132} z={1} calm={calm} mood={bag === null ? "deadpan" : "sly"} l="hip" r="hang" />
            </div>
            {bag !== null && (
              <Pad testid="peek" label="Hold to look" className="cow-p-hold cow-p-bag" style={{ left: `${(WIDE / 2 - 20) / 16}rem`, top: `${(mine.y - 136) / 16}rem`, width: "9.6rem", height: "9.6rem" }} onDown={() => setPeek(true)} onUp={() => setPeek(false)}>
                <span className="cow-p-crate" style={{ top: "8.4rem" }}>
                  <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
                    <g transform="scale(0.88)">
                      <SuitcaseArt avatar={me.avatar} id="bag" />
                    </g>
                  </svg>
                </span>
                {peek && typeof bag === "number" ? (
                  <span className="cow-p-luggage-tag" style={{ fontSize: `${fitted(units(bag, unit), 128, 1.3, 0.8)}rem` }}>
                    {units(bag, unit)}
                  </span>
                ) : (
                  typeof bag === "number" && <span className="cow-p-under" style={{ top: "8.7rem" }}>Hold to look</span>
                )}
              </Pad>
            )}
            {!shutting && (
              <button type="button" className="btn cow-p-change" data-testid="change" onClick={pack.change}>
                {bag === null ? "I'll pack after all" : "Change it"}
              </button>
            )}
          </div>
          <div className="cow-p-ask" data-high="">
            <h1 style={{ fontSize: `${fitted(title, 362, 1.62, 1.1)}rem` }}>{title}</h1>
            <p style={{ fontSize: "1.06rem" }}>{hint}</p>
            {!shutting && late.length > 0 && <p style={{ fontSize: `${fitted(`Waiting for ${listNames(late)}`, 362, 0.95, 0.82)}rem`, opacity: 0.85 }}>{late.length > 3 ? `Waiting for ${late.length} people` : `Waiting for ${listNames(late)}`}</p>}
          </div>
        </>
      ) : (
        <>
          <div className="cow-p-rock">
            <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
              <g transform={`translate(0 ${h - 262 - LEDGE})`}>
                <Rock />
              </g>
            </svg>
          </div>
          <div className="cow-p-pack">
            <div className="cow-p-paper">
              <Pin />
              <h1 style={{ fontSize: `${Math.min(1.5, Math.max(1.2, 34 / ems(ask)))}rem` }}>{asked !== null ? `${units(asked, unit)}?` : ask}</h1>
              <p>{asked !== null ? "That's a lot." : pack.full ? `The scale stops at ${most.toLocaleString("en-US")}.` : "Be honest. It goes over the bridge with your name on it."}</p>
            </div>
            {asked !== null ? (
              <div className="cow-p-sure">
                <button type="button" className="btn btn-mint" data-testid="sure" onClick={() => pack.shut(asked)}>
                  Yes, really
                </button>
                <button type="button" className="btn" data-testid="fix" onClick={pack.fix}>
                  Fix it
                </button>
              </div>
            ) : (
              <>
                <div className="cow-p-typed" aria-live="polite">
                  <svg viewBox="-84 -134 168 138" aria-hidden>
                    <SuitcaseArt avatar={me.avatar} id="typing" />
                  </svg>
                  <p className="cow-p-luggage-tag">
                    <b>{typed || "?"}</b> <span style={{ fontSize: `${fitted(n === 1 ? unit[0] : unit[1], 130, 1.05, 0.82)}rem` }}>{n === 1 ? unit[0] : unit[1]}</span>
                  </p>
                </div>
                <div className="cow-p-keys">
                  {KEYS.map((k) => (
                    <Key key={k} id={k} onPress={() => pack.press(k)}>
                      {k}
                    </Key>
                  ))}
                  <Key id="del" label="Delete" onPress={pack.wipe}>
                    <DeleteSign />
                  </Key>
                  <Key id="0" onPress={() => pack.press("0")}>
                    0
                  </Key>
                  <button type="button" data-testid="pack" data-go="" disabled={n === null} onClick={pack.done}>
                    That&apos;s it
                  </button>
                </div>
                <button type="button" className="cow-p-quiet" data-testid="rather-not" onClick={() => pack.shut(null)}>
                  Rather not say
                </button>
              </>
            )}
          </div>
        </>
      )}
      {done && (
        <div className="party-at" style={{ zIndex: 40, transform: move(mine.x, mine.y + 5) }}>
          <Name table={table} id={me.id} me={me.id} room={90} most={0.95} />
        </div>
      )}
    </>
  );
}

function Pin() {
  return (
    <svg viewBox="0 0 24 24" className="cow-p-pin" aria-hidden>
      <circle cx="12" cy="12" r="8.5" fill="#b98cff" stroke="#22143f" strokeWidth="4" />
    </svg>
  );
}
