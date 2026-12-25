import { json } from "@/server/http";
import { connection } from "next/server";

/** The server's clock and nothing else, so that a screen can set its own by the quickest of a few answers. */
export async function GET(): Promise<Response> {
  await connection();
  return json({ now: Date.now() });
}
