import { codeFrom, handle, json, limitKey, readBody, softLimit, tokenFrom } from "@/server/http";
import { broadcastBump } from "@/server/realtime";
import { act } from "@/server/rooms";
import { ActBodySchema } from "@/server/schemas";
import type { Action } from "@/game/types";
import { after } from "next/server";

/** Every button press in the game arrives here. */
export async function POST(request: Request, ctx: RouteContext<"/api/rooms/[code]/action">): Promise<Response> {
  return handle(async () => {
    const code = codeFrom((await ctx.params).code);
    softLimit(`act:${limitKey(request)}`, 50, 10_000);
    const body = await readBody(request, ActBodySchema);
    const res = await act(code, tokenFrom(request), body.action as Action);
    // Tell the other screens after the response has gone out, so the person
    // who pressed the button never waits on the ping.
    if (res.changed) after(() => broadcastBump(code, res.version));
    return json({ view: res.view, changed: res.changed });
  });
}
