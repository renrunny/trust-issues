import { clientIp, codeFrom, cookieFrom, handle, json, softLimit } from "@/server/http";
import { facesFor } from "@/server/houses";

/** "Who's playing?": the people of the house that is signed in on this room's TV. */
export async function GET(request: Request, ctx: RouteContext<"/api/rooms/[code]/faces">): Promise<Response> {
  return handle(async () => {
    const code = codeFrom((await ctx.params).code);
    const ip = clientIp(request);
    softLimit(`faces:${ip}`, 60, 60_000);
    return json({ faces: await facesFor(code, ip, cookieFrom(request)) });
  });
}
