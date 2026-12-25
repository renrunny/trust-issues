"use client";

/** The whole TV, behind the hub's bars and the kennels: more fields, darker the later it gets. */

import type { TvProps } from "@/hub/contract";
import type { View } from "./rules";
import { Beyond } from "./world";

export function Countryside({ view }: TvProps<View>) {
  const night = view.last;
  const key = night ? "night" : view.field.scene;
  return (
    <div className="kevin-no-country">
      {(["meadow", "wedding", "evening", "night"] as const).map((k) => (
        <div key={k} data-on={k === key ? "" : undefined}>
          <Beyond scene={k === "night" ? "evening" : k} night={k === "night"} />
        </div>
      ))}
    </div>
  );
}
