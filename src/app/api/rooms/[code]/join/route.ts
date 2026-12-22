import { clientIp, codeFrom, handle, json, readBody, softLimit } from "@/server/http";
import { broadcastBump } from "@/server/realtime";
import { joinRoom } from "@/server/rooms";
import { JoinSchema } from "@/server/schemas";
import { after } from "next/server";

/** Take a seat (or take back the seat with the same name). No account needed. */
export async function POST(request: Request, ctx: RouteContext<"/api/rooms/[code]/join">): Promise<Response> {
  return handle(async () => {
    const code = codeFrom((await ctx.params).code);
    const ip = clientIp(request);
    softLimit(`join:${ip}`, 30, 60_000);
    const body = await readBody(request, JoinSchema);
    const res = await joinRoom(code, body.name, ip, body.avatar);
    after(() => broadcastBump(code, res.version));
    return json({ playerId: res.playerId, token: res.token, how: res.how, view: res.view }, 201);
  });
}
