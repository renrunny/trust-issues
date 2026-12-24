import { clientIp, codeFrom, cookieFrom, handle, json, readBody, softLimit, withCookie } from "@/server/http";
import { broadcastBump } from "@/server/realtime";
import { joinAs } from "@/server/houses";
import { JoinSchema } from "@/server/schemas";
import { after } from "next/server";

/** Take a seat (or take back the one you had). Nobody needs an account. */
export async function POST(request: Request, ctx: RouteContext<"/api/rooms/[code]/join">): Promise<Response> {
  return handle(async () => {
    const code = codeFrom((await ctx.params).code);
    const ip = clientIp(request);
    softLimit(`join:${ip}`, 30, 60_000);
    const body = await readBody(request, JoinSchema);
    const { joined, cookie } = await joinAs(code, ip, cookieFrom(request), body);
    after(() => broadcastBump(code, joined.version));
    return withCookie(json({ playerId: joined.playerId, token: joined.token, how: joined.how, room: joined.room, view: joined.view }, 201), cookie);
  });
}
