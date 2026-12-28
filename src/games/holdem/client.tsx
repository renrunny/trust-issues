"use client";

/** Hold'em on the TV and on the phones. */

import { defineClient } from "@/hub/contract";
import { Phone } from "./phone";
import { Pocket } from "./pocket";
import type { Move, View } from "./rules";
import { Tv } from "./table";
import "./holdem.css";

export default defineClient<View, Move>({ Tv, Phone, Pocket });
