import "server-only";
import { memoryStoreAllowed, supabaseEnv } from "../env";
import { MemoryStore } from "./memory";
import { SupabaseStore } from "./supabase";
import { StoreUnavailableError, type RoomStore } from "./types";

// Kept on globalThis so hot reloads in `next dev` don't wipe the rooms.
const globals = globalThis as unknown as { __tiStore?: RoomStore };

export function getStore(): RoomStore {
  if (globals.__tiStore) return globals.__tiStore;
  const env = supabaseEnv();
  if (env) {
    globals.__tiStore = new SupabaseStore(env);
  } else if (memoryStoreAllowed()) {
    globals.__tiStore = new MemoryStore();
  } else {
    throw new StoreUnavailableError(
      "This deployment has no database yet. Set SUPABASE_URL and SUPABASE_SECRET_KEY (see README).",
    );
  }
  return globals.__tiStore;
}

export function storeStatus(): { ready: boolean; kind: "supabase" | "memory" | "none" } {
  if (supabaseEnv()) return { ready: true, kind: "supabase" };
  if (memoryStoreAllowed()) return { ready: true, kind: "memory" };
  return { ready: false, kind: "none" };
}
