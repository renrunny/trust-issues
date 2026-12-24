import { clientIp, cookieFrom, handle, json, readBody, softLimit } from "@/server/http";
import { sessionOf } from "@/server/houses";
import { createRoom } from "@/server/rooms";
import { CreateSchema } from "@/server/schemas";

/** Create a room, with a box already open if a game was picked. The response holds the only copy of the host token. */
export async function POST(request: Request): Promise<Response> {
  return handle(async () => {
    const ip = clientIp(request);
    softLimit(`create:${ip}`, 6, 60_000);
    const { game } = await readBody(request, CreateSchema);
    // Signing in must never be what stops a party.
    const session = await sessionOf(cookieFrom(request)).catch(() => null);
    const { code, hostToken } = await createRoom(ip, { game, house: session ? { id: session.house.id, name: session.house.name } : undefined });
    return json({ code, hostToken }, 201);
  });
}
