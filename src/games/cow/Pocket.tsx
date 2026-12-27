"use client";

/** Without a TV: the gorge fills the whole phone, and everything that is asked or shown happens in it. */

import type { ReactNode } from "react";
import type { PocketProps } from "@/hub/contract";
import { cx } from "@/hub/kit";
import { PocketPlace, PocketScene } from "@/party";
import "./cow.css";
import "./cow-pocket.css";
import { EDGE } from "./pocketArt";
import { PocketEvening } from "./PocketEvening";
import { PocketPack } from "./PocketPack";
import { PocketPick } from "./PocketPick";
import { PocketShow } from "./PocketShow";
import { PocketTally } from "./PocketTally";
import type { Move, View } from "./rules";

export function Pocket({ view, tv, table, me, send }: PocketProps<View, Move>) {
  const { phase, show } = view;
  const packing = phase === "pack" || (phase === "lock" && view.from === "pack");
  const edge = EDGE[phase === "over" ? "dusk" : "day"];
  const draw = (h: number): ReactNode => {
    if (packing) return <PocketPack key={table.step} view={view} tv={tv} table={table} me={me} send={send} h={h} />;
    if (phase === "pick" || phase === "lock") return <PocketPick key={table.step} view={view} tv={tv} table={table} me={me} send={send} h={h} />;
    if (phase === "show" && show) return <PocketShow key={table.step} view={view} table={table} me={me} h={h} />;
    if (phase === "tally" && show) return <PocketTally key={table.step} view={view} table={table} me={me} h={h} />;
    return <PocketEvening view={view} table={table} me={me} h={h} />;
  };
  return (
    <>
      <PocketPlace colour={`linear-gradient(${edge[0]} 50%, ${edge[1]} 50%)`} />
      {/* On a phone held sideways the picture keeps this height, and scrolls. */}
      <div className="cow-p-floor" aria-hidden />
      <PocketScene className={cx("cow-p", table.calm && "cow-calm")}>{draw}</PocketScene>
    </>
  );
}
