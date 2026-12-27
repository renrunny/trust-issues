"use client";

import { defineClient } from "@/hub/contract";
import type { Move, View } from "./rules";

export default defineClient<View, Move>({
  Pocket: ({ view }) => <p>{JSON.stringify(view)}</p>,
});
