"use client";

import { defineClient } from "@/hub/contract";
import { Clearing } from "./Backdrop";
import { Phone } from "./Phone";
import type { Move, View } from "./rules";
import { Tv } from "./Tv";

export default defineClient<View, Move>({ Tv, Phone, Backdrop: Clearing });
