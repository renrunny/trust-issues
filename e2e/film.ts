/**
 * A picture of every moment in a show, on the TV and on two phones.
 *
 *   npx tsx e2e/film.ts --base http://localhost:3000 --out /tmp/film --players 4 [--settings '{"ages":"kids"}'] [--games fib,hot] [--wait 1800]
 *
 * Only some moments (a regular expression over their names, see nameOf): --only 'detector|winner'
 * Only some games: --games hot,fib. Reduced motion: --calm 1. Steps half answered as well: --half 1.
 *
 * One room, one of every game, bots for players. Useful for looking a whole show over after a change.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium, type Page } from "playwright";
import { SHOW_EDITION } from "../src/game/constants";
import { secretsFor } from "../src/game/detector";
import { ALL_STYLES } from "../src/game/pacing";
import type { ClientView, RoundKind, Settings } from "../src/game/types";
import { answer, args, Client, hostOf, sessionOf, setupRoom } from "./lib";
import { hostMove } from "../tests/bot";

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function nameOf(v: ClientView): string {
  const r = v.round;
  const beat = (v.stage === "play" ? r?.beats : v.beats)?.at(-1)?.t;
  if (v.stage === "intro") return `intro-${v.intro?.kind}${v.intro?.sub ? `.${v.intro.sub}` : ""}${v.intro?.first ? "-howto" : ""}`;
  if (v.stage === "play" && r?.kind === "detector") {
    const last = r.beats.at(-1);
    const how = r.dark ? "dark" : r.double ? "double" : "first";
    return `detector-${r.step}-${r.step === "call" ? how : last?.t === "detectorResult" ? `${how}-${last.truth ? "true" : "lie"}` : last?.t}`;
  }
  if (v.stage === "play" && r) return `${r.kind}${"sub" in r ? `.${r.sub}` : ""}-${r.step}${r.step === "reveal" ? `-${beat}` : ""}`;
  if (v.stage === "opening" || v.stage === "finale") return `${v.stage}-${beat}`;
  return v.stage;
}

async function main() {
  const a = args();
  const base = a.base ?? "http://localhost:3000";
  const out = a.out ?? "./shots/film";
  const wait = Number(a.wait ?? 1800);
  const only = a.only ? new RegExp(a.only) : null;
  mkdirSync(out, { recursive: true });
  const kinds = (a.games?.split(",") ?? ALL_STYLES) as RoundKind[];
  const client = new Client(base);
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] });
  const room = await setupRoom(client, Number(a.players ?? 4), {
    mode: "pick",
    amounts: Object.fromEntries(kinds.map((k) => [k, Number(a.each ?? 1)])),
    prophecy: true,
    auto: false,
    ...(a.settings ? (JSON.parse(a.settings) as Partial<Settings>) : {}),
  });
  const pages: { label: string; page: Page }[] = [];
  const motion = a.calm ? "reduced" : "full";
  const tvCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await tvCtx.addInitScript(([code, token, m]) => {
    localStorage.setItem(`ti:host:${code}`, token);
    localStorage.setItem("ti:motion", m);
    localStorage.setItem("ti:mute", "1");
  }, [room.code, room.hostToken, motion]);
  const tv = await tvCtx.newPage();
  tv.on("pageerror", (e) => console.error("[tv]", e.message));
  await tv.goto(`${base}/host/${room.code}`);
  pages.push({ label: "tv", page: tv });
  for (const i of (a.phones ?? "0,1").split(",").filter((x) => x !== "none").map(Number)) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript(([code, json, m]) => {
      localStorage.setItem(`ti:seat:${code}`, json);
      localStorage.setItem("ti:motion", m);
    }, [room.code, JSON.stringify(room.seats[i]), motion]);
    const page = await ctx.newPage();
    page.on("pageerror", (e) => console.error(`[phone${i}]`, e.message));
    await page.goto(`${base}/play/${room.code}`);
    pages.push({ label: `phone${i}`, page });
  }
  await sleep(2500);

  // Give The Lie Detector something to work with.
  const { ages } = (await client.view(room.code, hostOf(room))).settings;
  for (const [i, seat] of room.seats.entries()) {
    for (const q of secretsFor(ages).slice(i, i + 2)) await client.act(room.code, sessionOf(seat), { type: "secret", id: q.id, value: 1 });
  }

  const seen = new Set<string>();
  const index: string[] = [];
  const shoot = async (name: string) => {
    if (seen.has(name)) return;
    seen.add(name);
    if (only && !only.test(name)) return;
    await sleep(wait + (/(ratReveal|memoReveal|faceUnmask|doorsTurn|hideSearch|winner|giftOpen|fibLie|podium|award)/.test(name) ? 1800 : 0));
    const no = String(index.length + 1).padStart(3, "0");
    index.push(`${no}-${name}`);
    await Promise.all(pages.map(({ label, page }) => page.screenshot({ path: `${out}/${no}-${name}-${label}.jpg`, type: "jpeg", quality: 70 })));
  };
  const host = hostOf(room);
  await shoot("lobby");
  await client.act(room.code, host, { type: "start", tv: SHOW_EDITION });
  for (let step = 0; step < 900; step++) {
    let v = await client.view(room.code, host);
    const name = nameOf(v);
    if (v.fuse) {
      await sleep(300);
      if (!seen.has(name)) await client.act(room.code, host, { type: "pause", seq: v.seq });
    }
    await shoot(name);
    if (v.fuse) await client.act(room.code, host, { type: "resume", seq: v.seq });
    if (v.stage === "done") break;
    const move = hostMove(v);
    if (move) {
      await client.act(room.code, host, move);
      continue;
    }
    if (v.fuse) {
      await sleep(300);
      await client.act(room.code, host, { type: "tick", seq: v.seq });
      await answer(client, room, room.seats);
      continue;
    }
    // Some answer first, so that the pictures show a step half done as well.
    const half = `${name}-half`;
    if (!seen.has(half) && a.half) {
      await answer(client, room, room.seats.slice(0, Math.max(1, Math.floor(room.seats.length / 2))));
      v = await client.view(room.code, host);
      if (nameOf(v) === name) await shoot(half);
    }
    if ((await answer(client, room, room.seats)) === 0) await client.act(room.code, host, { type: "skip", seq: v.seq });
  }
  writeFileSync(`${out}/index.txt`, index.join("\n"));
  await browser.close();
  console.log(`${index.length} moments in ${out}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
