"use client";

import { defineClient } from "@/hub/contract";
import { Countryside } from "./Countryside";
import { Phone } from "./Phone";
import type { Move, View } from "./rules";
import { Tv } from "./Tv";

export default defineClient<View, Move>({ Tv, Phone, Backdrop: Countryside });
