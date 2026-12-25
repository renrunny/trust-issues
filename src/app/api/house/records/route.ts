import { clientIp, cookieFrom, errorJson, handle, json, softLimit } from "@/server/http";
import { houseRecords } from "@/server/houses";
import { connection } from "next/server";

/** Who has won what, for the house this browser is signed in to. */
export async function GET(request: Request): Promise<Response> {
  // Outside the error wrapper, as in the health check: this is how Next.js learns that the route runs per request.
  await connection();
  return handle(async () => {
    softLimit(`records:${clientIp(request)}`, 60, 60_000);
    const records = await houseRecords(cookieFrom(request));
    return records ? json(records) : errorJson(403, "signed_out", "Sign in to your house first.");
  });
}
