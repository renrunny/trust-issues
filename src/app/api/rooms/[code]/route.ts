import { publicOrigin } from "@/server/env";
import { clientIp, codeFrom, handle, json, limitKey, softLimit, tokenFrom, whoFrom } from "@/server/http";
import { publicRealtimeConfig, roomTopic } from "@/server/realtime";
import { getScreen } from "@/server/rooms";

/**
 * What this viewer may see right now: the room, and the Trust Issues show if
 * that is what is on (`view`).
 *
 * Also doubles as the "I'm still here" check-in: a request that carries a
 * valid token marks that seat as connected.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/rooms/[code]">): Promise<Response> {
  return handle(async () => {
    const code = codeFrom((await ctx.params).code);
    // Signed-in devices are counted one by one. Everyone still on the join
    // screen is counted by address, and a whole party shares one Wi-Fi address,
    // so that allowance is much wider.
    const token = tokenFrom(request);
    softLimit(`view:${limitKey(request)}`, token ? 60 : 300, 10_000);
    const { room, view } = await getScreen(code, whoFrom(request), token, clientIp(request));
    const rt = publicRealtimeConfig();
    return json({ room, view, rt: rt ? { ...rt, topic: roomTopic(code) } : null, site: publicOrigin() });
  });
}
