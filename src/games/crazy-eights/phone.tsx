"use client";

import type { PhoneProps } from "@/hub/contract";
import type { Move, View } from "./rules";

export function CrazyEightsPhone({ view }: PhoneProps<View, Move>) {
  return <p>{view.status}</p>;
}
