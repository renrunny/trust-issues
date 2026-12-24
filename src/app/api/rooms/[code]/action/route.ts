import { clientIp, codeFrom, handle, json, limitKey, readBody, softLimit, tokenFrom } from "@/server/http";
import { broadcastBump } from "@/server/realtime";
import { act, hubAct, moveAct } from "@/server/rooms";
import { ActBodySchema } from "@/server/schemas";
import type { Action } from "@/game/types";
import type { HubAction } from "@/hub/types";
import { after } from "next/server";

/** Every button press in every game arrives here (see ActBodySchema for the three kinds). */
export async function POST(request: Request, ctx: RouteContext<"/api/rooms/[code]/action">): Promise<Response> {
  return handle(async () => {
    const code = codeFrom((await ctx.params).code);
    // Fast games send about four moves a second from one phone.
    softLimit(`act:${limitKey(request)}`, 80, 10_000);
    // Made-up tokens would each get an allowance of their own, so the address has one too: enough for sixteen busy phones.
    const ip = clientIp(request);
    softLimit(`act-ip:${ip}`, 900, 10_000);
    const body = await readBody(request, ActBodySchema);
    const token = tokenFrom(request);
    const res =
      "action" in body
        ? await act(code, token, body.action as Action, ip)
        : "hub" in body
          ? await hubAct(code, token, body.hub as HubAction, ip, body)
          : await moveAct(code, token, body, ip);
    // Tell the other screens after the response has gone out, so the person
    // who pressed the button never waits on the ping.
    const tvOnly = "action" in body && (body.action.type as string) === "cheer";
    if (res.changed) after(() => broadcastBump(code, res.version, tvOnly));
    return json({ room: res.room, view: res.view, changed: res.changed });
  });
}
