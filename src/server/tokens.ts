import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { CODE_ALPHABET, CODE_LENGTH } from "@/game/constants";

/** A 192-bit random secret, handed to one device and never stored in the clear. */
export function newToken(): string {
  return randomBytes(24).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Constant-time comparison of two hex digests. */
export function sameHash(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

export function newRoomCode(): string {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
}

/** Normalises what someone typed as a room code; "" if it can't be one. */
export function parseRoomCode(raw: string): string {
  const code = raw.trim().toUpperCase();
  if (code.length !== CODE_LENGTH) return "";
  for (const ch of code) if (!CODE_ALPHABET.includes(ch)) return "";
  return code;
}

/** Short, non-reversible label for an IP address, used only as a rate-limit key. */
export function ipKey(ip: string): string {
  return createHash("sha256").update(`ti-ip:${ip}`).digest("hex").slice(0, 20);
}
