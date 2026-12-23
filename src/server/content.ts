import "server-only";
import { mergePacks } from "@/game/content-merge";
import type { Library } from "@/game/types";
import { PACKS } from "../../content/packs.generated";

let cached: Library | null = null;

/**
 * The question library. Loaded on the server only: the real answers must never
 * be bundled into code that ships to phones.
 */
export function getLibrary(): Library {
  cached ??= mergePacks(PACKS);
  return cached;
}
