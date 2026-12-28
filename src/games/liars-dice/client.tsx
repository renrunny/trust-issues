"use client";

/** Liar's Dice on the TV (table.tsx), on the phones beside it (phone.tsx), and on phones alone (pocket.tsx). */

import { defineClient } from "@/hub/contract";
import { LiarsDicePhone } from "./phone";
import { Pocket } from "./pocket";
import type { Move, View } from "./rules";
import { LiarsDiceTv } from "./table";
import "./liars-dice.css";

export default defineClient<View, Move>({ Tv: LiarsDiceTv, Phone: LiarsDicePhone, Pocket });
