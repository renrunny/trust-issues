"use client";

/** Ten Thousand on the TV, on the phones, and on phones alone. */

import { defineClient } from "@/hub/contract";
import type { Move, View } from "./rules";
import { Phone } from "./Phone";
import { Pocket } from "./pocket";
import { Tv } from "./Tv";
import "./ten-thousand.css";

export default defineClient<View, Move>({ Tv, Phone, Pocket });
