import { MAX_CLIP_BYTES, saveClip } from "@/server/clips";
import { codeFrom, handle, json, limitKey, softLimit, tokenFrom } from "@/server/http";
import { ApiError } from "@/server/rooms";

/** A picture from a phone: the JPEG itself is the body. Answers with its id. */
export async function POST(request: Request, ctx: RouteContext<"/api/rooms/[code]/clips">): Promise<Response> {
  return handle(async () => {
    const code = codeFrom((await ctx.params).code);
    softLimit(`clip:${limitKey(request)}`, 20, 30_000);
    const tooLarge = () => new ApiError(413, "too_large", "That picture is too large.");
    if (Number(request.headers.get("content-length") ?? "0") > MAX_CLIP_BYTES) throw tooLarge();
    const bytes = Buffer.from(await request.arrayBuffer());
    if (bytes.length > MAX_CLIP_BYTES) throw tooLarge();
    return json({ id: await saveClip(code, tokenFrom(request), bytes) });
  });
}
