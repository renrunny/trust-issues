"use client";

import { defineClient } from "@/hub/contract";
import { Phone } from "./Phone";
import type { Move, View } from "./rules";
import { Tv } from "./Tv";
import { TownHall } from "./world";

export default defineClient<View, Move>({ Tv, Phone, Backdrop: TownHall });
