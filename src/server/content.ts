import "server-only";
import { mergePacks } from "@/game/content-merge";
import type { ContentLibrary } from "@/game/types";
import { PACKS } from "../../content/packs.generated";

let cached: ContentLibrary | null = null;

/**
 * The question library. Loaded on the server only: the real answers must never
 * be bundled into code that ships to phones.
 */
export function getContent(): ContentLibrary {
  cached ??= mergePacks(PACKS);
  return cached;
}
