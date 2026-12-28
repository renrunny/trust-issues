"use client";

import { defineClient } from "@/hub/contract";
import { Phone } from "./Phone";
import { Backdrop, Tv } from "./Tv";
import type { ClientView, Move } from "./types";

export default defineClient<ClientView, Move>({ Tv, Phone, Backdrop });
