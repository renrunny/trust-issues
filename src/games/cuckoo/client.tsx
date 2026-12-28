"use client";

import { defineClient } from "@/hub/contract";
import { Pocket } from "./pocket";
import type { Move, View } from "./rules";

export default defineClient<View, Move>({ Pocket });
