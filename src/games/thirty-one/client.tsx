"use client";

/** Thirty-One on the TV (table.tsx), on the phones (phone.tsx), and on phones alone (pocket.tsx). */

import { defineClient } from "@/hub/contract";
import { ThirtyOnePhone } from "./phone";
import { Pocket } from "./pocket";
import type { Move, View } from "./rules";
import { ThirtyOneTv } from "./table";

export default defineClient<View, Move>({ Tv: ThirtyOneTv, Phone: ThirtyOnePhone, Pocket });
