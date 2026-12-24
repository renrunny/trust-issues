import { findClip } from "@/server/clips";
import { clientIp, codeFrom, errorJson, handle, softLimit } from "@/server/http";

/** One picture, for an <img>. See server/clips.ts for who can know its id. */
export async function GET(request: Request, ctx: RouteContext<"/api/rooms/[code]/clips/[id]">): Promise<Response> {
  return handle(async () => {
    const { code, id } = await ctx.params;
    softLimit(`clip-get:${clientIp(request)}`, 300, 60_000);
    const clip = await findClip(codeFrom(code), id);
    if (!clip) return errorJson(404, "not_found", "That picture is gone.");
    return new Response(new Uint8Array(clip), {
      headers: {
        "Content-Type": "image/jpeg",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'",
        // It never changes, and it belongs to one living room: keep it on the device only.
        "Cache-Control": "private, max-age=7200, immutable",
      },
    });
  });
}
