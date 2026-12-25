"use client";

import { useEffect, useRef } from "react";
import type { TvProps } from "@/hub/contract";
import { fx, Scene } from "@/party";
import { Curtain, Dictionary, Final } from "./Final";
import { Glory, Naming } from "./Naming";
import type { View } from "./rules";
import { Round } from "./Round";
import "./sad-croissant.css";
import { useScene } from "./scene";

/** The museum. Between two scenes somebody switches the light off and on again. */
export function Tv(props: TvProps<View>) {
  const { view, table, scene, dark } = useScene(props.view, props.table);
  const { phase } = view;
  const switched = useRef(false);
  useEffect(() => {
    // The switch by the door. Not when the first scene comes up.
    if (dark) switched.current = true;
    if (switched.current) fx.tick(0, dark ? 0.1 : 0.07);
  }, [dark]);
  return (
    <Scene className="sad-scene">
      <div key={scene} className="absolute inset-0" data-calm={table.calm ? "" : undefined}>
        {phase === "deal" || phase === "hunt" || phase === "lock" || phase === "reveal" ? (
          <Round view={view} table={table} />
        ) : phase === "name" ? (
          <Naming view={view} table={table} />
        ) : phase === "plaque" ? (
          <Glory view={view} table={table} />
        ) : phase === "ready" || phase === "final" ? (
          <Final view={view} table={table} />
        ) : phase === "tally" ? (
          <Curtain view={view} table={table} />
        ) : (
          <Dictionary view={view} table={table} />
        )}
      </div>
      <div className="sad-dim sad-black sad-out" style={{ zIndex: 90, opacity: dark ? 1 : 0 }} />
    </Scene>
  );
}
