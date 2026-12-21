import { clientIp, handle, json, softLimit } from "@/server/http";
import { createRoom } from "@/server/rooms";

/** Create a room. The response holds the only copy of the host token. */
export async function POST(request: Request): Promise<Response> {
  return handle(async () => {
    const ip = clientIp(request);
    softLimit(`create:${ip}`, 6, 60_000);
    const { code, hostToken } = await createRoom(ip);
    return json({ code, hostToken }, 201);
  });
}
