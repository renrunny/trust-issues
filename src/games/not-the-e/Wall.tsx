"use client";

/** Eight sheets of paper on two strings: what everybody writes and guesses about. */

import type { TableView } from "@/hub/contract";
import { Avatar } from "@/hub/kit";
import { ems, Gain } from "@/party";
import type { View } from "./rules";
import { SHEET, sheetAt } from "./stage";

/** The type size at which a text is this many scene units wide, in rem. */
export const fitted = (text: string, width: number, most: number): number => Math.min(most, width / 16 / (ems(text) * 1.1));

const ROOM = SHEET.w - 34;
/** Up to this many people get their points beside their own face. More than that get them once, for all. */
const FEW = 2;

/** Where a face hangs, from the middle of the sheet. Faces make room as soon as there are points to show. */
function faceX(i: number, of: number, paid: boolean): number {
  if (paid && of <= FEW) return (i - (of - 1) / 2) * 84 - 18;
  const width = SHEET.w - (paid ? 146 : 50);
  return (i - (of - 1) / 2) * Math.min(50, width / Math.max(1, of - 1)) - (paid ? 46 : 0);
}

export function Wall({ view, table, up, faces, turned, told, paid }: { view: View; table: TableView; /** Pulled up out of the picture. */ up: boolean; /** How many faces have landed. */ faces: number; /** The right sheet is on its way round. */ turned: boolean; /** Everybody has seen it. */ told: boolean; paid: boolean }) {
  const { wall, solved, answer, phase, round, rounds } = view;
  const picked = answer ? table.seats.filter((s) => answer.picks[s.id] !== undefined).map((s) => ({ id: s.id, avatar: s.avatar, at: answer.picks[s.id] })) : [];
  const landed = picked.slice(0, faces);
  // Before the last round the wall is already hanging while everybody votes.
  const fresh = phase === "vote" || (phase === "write" && round < rounds);
  return (
    <div className="not-the-e-beam">
      <div className="not-the-e-wall" data-up={up ? "" : undefined}>
        <span className="not-the-e-string" style={{ top: "0.15rem" }} />
        <span className="not-the-e-string" style={{ top: "6.2rem" }} />
        {wall.map((thing, i) => {
          const { x, y } = sheetAt(i);
          const done = solved.find((s) => s.at === i);
          const right = turned && answer?.at === i;
          const faced = landed.some((f) => f.at === i);
          const wrong = told && answer?.at !== i && faced;
          const texts = done?.clues.map((c) => c.text) ?? [];
          return (
            <div key={thing} className="not-the-e-sheet" style={{ transform: `translate(${x / 16}rem, ${y / 16}rem)` }}>
              <div
                className="not-the-e-paper"
                data-new={fresh ? "" : undefined}
                data-right={right ? "" : undefined}
                data-wrong={wrong ? "" : undefined}
                data-solved={done ? "" : undefined}
                data-faced={faced ? "" : undefined}
                style={{ animationDelay: fresh ? `${i * 0.05}s` : undefined, fontSize: done ? undefined : `${fitted(thing, ROOM, 2.35)}rem` }}
              >
                {done ? (
                  <>
                    <span style={{ fontSize: `${fitted(thing, ROOM, 1.4)}rem`, opacity: 0.75 }}>{thing}</span>
                    {/* Two clues get a line each: side by side they would run off the paper. */}
                    {texts.map((text, k) => (
                      <span key={k} style={{ fontSize: `${fitted(text, ROOM + 14, texts.length > 1 ? 1.45 : 2.3)}rem` }}>
                        {text}
                      </span>
                    ))}
                  </>
                ) : (
                  thing
                )}
              </div>
            </div>
          );
        })}
        {landed.map((f) => {
          const same = picked.filter((p) => p.at === f.at);
          const mine = same.findIndex((p) => p.id === f.id);
          const right = f.at === answer!.at;
          const won = paid && right ? (answer!.points[f.id] ?? 0) : 0;
          const { x, y } = sheetAt(f.at);
          return (
            <div key={f.id} className="not-the-e-face" style={{ transform: `translate(${(x + faceX(mine, same.length, won > 0)) / 16}rem, ${(y + SHEET.h + 4) / 16}rem)`, zIndex: 6 + mine }}>
              <span>
                <span className="not-the-e-face-drop">
                  <Avatar index={f.avatar} mood={told ? (right ? "happy" : "shock") : "think"} style={{ fontSize: "1.62rem" }} />
                </span>
                {won > 0 && (same.length <= FEW || mine === same.length - 1) && (
                  <span className="not-the-e-face-gain">
                    <Gain n={won} size={2.1} />
                    {same.length > FEW && <b>each</b>}
                  </span>
                )}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
