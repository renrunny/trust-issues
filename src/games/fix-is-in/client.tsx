"use client";

import { defineClient } from "@/hub/contract";
import type { Move, View } from "./rules";

export default defineClient<View, Move>({
  Tv: () => <p>Still being built.</p>,
  Phone: () => <p>Still being built.</p>,
});
