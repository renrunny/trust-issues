"use client";

import { defineClient } from "@/hub/contract";
import { Phone } from "./Phone";
import { Pocket } from "./pocket";
import type { Move, View } from "./rules";
import { Backdrop, Tv } from "./Tv";

export default defineClient<View, Move>({ Tv, Phone, Pocket, Backdrop });
