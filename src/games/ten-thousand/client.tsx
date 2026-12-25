"use client";

/** Ten Thousand on the TV and on the phones. */

import { defineClient } from "@/hub/contract";
import type { Move, View } from "./rules";
import { Phone } from "./Phone";
import { Tv } from "./Tv";
import "./ten-thousand.css";

export default defineClient<View, Move>({ Tv, Phone });
