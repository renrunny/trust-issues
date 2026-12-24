import { clientIp, codeFrom, cookieFrom, handle, json, readBody, softLimit, tokenFrom, withCookie } from "@/server/http";
import { broadcastBump } from "@/server/realtime";
import { changePass, changePeople, createHouse, enterHouse, eraseHouse, houseInfo, leaveHouse, moveHouse } from "@/server/houses";
import { HouseSchema } from "@/server/schemas";
import { getStore } from "@/server/store";
import { after } from "next/server";

/** The house this browser is signed in to, or null. `ready` is false while the database has no place for houses. */
export async function GET(request: Request): Promise<Response> {
  return handle(async () => {
    softLimit(`house:${clientIp(request)}`, 120, 60_000);
    const ready = await getStore().hasHouses();
    return json({ house: ready ? await houseInfo(cookieFrom(request)) : null, ready });
  });
}

/** Everything about a house: making one, signing in and out, and who lives there. */
export async function POST(request: Request): Promise<Response> {
  return handle(async () => {
    const ip = clientIp(request);
    softLimit(`house:${ip}`, 120, 60_000);
    const body = await readBody(request, HouseSchema);
    const cookie = cookieFrom(request);

    /** The room on this TV follows it into the house, or out of it. */
    const follow = async (room: string | undefined, house: { id: string; name: string } | null) => {
      if (!room) return;
      const code = codeFrom(room);
      const res = await moveHouse(code, tokenFrom(request), house, ip);
      if (res.changed) after(() => broadcastBump(code, res.version));
    };

    switch (body.do) {
      case "create":
      case "enter": {
        const res = await (body.do === "create" ? createHouse : enterHouse)(ip, body.name, body.pass);
        await follow(body.room, res.house);
        return withCookie(json({ house: res.info }, 201), res.cookie);
      }
      case "leave": {
        const gone = await leaveHouse(cookie);
        await follow(body.room, null);
        return withCookie(json({ house: null }), gone);
      }
      case "pass":
        return json({ house: await changePass(cookie, body.pass) });
      case "erase":
        return withCookie(json({ house: null }), await eraseHouse(ip, cookie, body.pass));
      default:
        return json({ house: await changePeople(cookie, body) });
    }
  });
}
