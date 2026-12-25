"use client";

/** Liar's Dice on the TV (table.tsx) and on the phones (phone.tsx). */

import { defineClient } from "@/hub/contract";
import { LiarsDicePhone } from "./phone";
import type { Move, View } from "./rules";
import { LiarsDiceTv } from "./table";
import "./liars-dice.css";

export default defineClient<View, Move>({ Tv: LiarsDiceTv, Phone: LiarsDicePhone });
