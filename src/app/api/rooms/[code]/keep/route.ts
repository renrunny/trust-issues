import { clientIp, codeFrom, cookieFrom, handle, json, limitKey, softLimit, tokenFrom, withCookie } from "@/server/http";
import { keepMe } from "@/server/houses";

/** "Keep my wins": a guest in this room becomes one of the house. */
export async function POST(request: Request, ctx: RouteContext<"/api/rooms/[code]/keep">): Promise<Response> {
  return handle(async () => {
    const code = codeFrom((await ctx.params).code);
    softLimit(`keep:${limitKey(request)}`, 10, 60_000);
    const { cookie } = await keepMe(code, clientIp(request), tokenFrom(request), cookieFrom(request));
    return withCookie(json({ ok: true }, 201), cookie);
  });
}
