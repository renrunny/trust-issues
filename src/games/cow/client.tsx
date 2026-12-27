"use client";

import { defineClient } from "@/hub/contract";
import { Phone } from "./Phone";
import { Pocket } from "./Pocket";
import type { Move, View } from "./rules";
import { Tv } from "./Tv";
import { Gorge } from "./world";

export default defineClient<View, Move>({ Tv, Phone, Pocket, Backdrop: Gorge });
