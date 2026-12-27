/**
 * Films a game for phones alone as a neighbour would see it: all phones side by
 * side in the order people sit, in one picture. e2e/pocket.ts looks at single
 * moments on single phones; this one is for what happens between them.
 *
 *   npm run dev                                  (in another terminal)
 *   npx tsx --conditions=react-server e2e/strip.ts --game toast --players 4 --seconds 40 --out /tmp/toast
 *
 * Every phone is played by the game's own bot(), over the network, unless a
 * policy takes over its fingers.
 *
 * Options
 *   --base      server address (default http://localhost:3000)
 *   --players   how many phones (default 4)
 *   --seconds   how long to film (default 40)
 *   --every     a picture every so many seconds (default 1)
 *   --cast      "12,15": between these seconds, ten pictures a second (cast-*.jpg), to judge movement
 *   --until     a regular expression: hurry through the game until a step matches, and start filming there
 *   --policy    a .cjs file: module.exports = async (frame, i, t, state) => {}, called about eight times a second
 *               for each phone with its page (a Playwright Frame). Return false to leave this phone to the bot.
 *   --idle      "2,3": these phones (from 0) never do anything
 *   --options   the game's options as JSON
 *   --size      each phone (default 390x664; 375x553 is the smallest)
 *   --gap       between two phones, in points (default 26, two cases)
 *   --scale     1 for looking at it yourself, 2 for showing it (default 1)
 *   --long      with the longest names people really have
 *   --calm      with reduced motion
 */

import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, type Frame } from "playwright";
import { seededRng } from "../src/game/rng";
import { RULES } from "../src/games/rules.generated";
import type { TableInfo } from "../src/hub/contract";
import { args, Client, type Seat, type Session } from "./lib";

const NAMES = ["Ren", "Maya", "Ethan", "Jo", "Priya", "Sam", "Theresa", "Big Tony"];
const LONG = ["Grandma Jo", "Christopher", "Aunt Theresa", "Grandpa Bill", "Elisabeth", "Wilhelmina", "Uncle Walter", "Maximilian"];
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
type Policy = (frame: Frame, i: number, t: number, state: Record<string, unknown>) => Promise<unknown>;

async function main() {
  const a = args();
  if (!a.game) throw new Error("Which game? For example --game toast");
  const base = a.base ?? "http://localhost:3000";
  const out = a.out ?? `./shots/strip-${a.game}`;
  const players = Number(a.players ?? 4);
  const [width, height] = (a.size ?? "390x664").split("x").map(Number);
  const gap = Number(a.gap ?? 26);
  const [seconds, every] = [Number(a.seconds ?? 40), Number(a.every ?? 1)];
  const cast = a.cast?.split(",").map(Number);
  const idle = new Set((a.idle ?? "").split(",").filter(Boolean).map(Number));
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const policy: Policy | null = a.policy ? require(resolve(a.policy)) : null;
  const names = "long" in a ? LONG : NAMES;
  mkdirSync(out, { recursive: true });
  for (const f of readdirSync(out)) if (/^(strip|cast)-.*\.(png|jpg)$/.test(f)) unlinkSync(`${out}/${f}`);

  const rules = await RULES[a.game]();
  const rng = seededRng(Number(a.seed ?? Date.now() % 1e9));
  const api = new Client(base);
  const must = async (what: Promise<{ status: number; body: unknown }>) => {
    const res = await what;
    if (res.status !== 200) throw new Error(`${res.status} ${JSON.stringify(res.body)}`);
  };
  const { code, hostToken } = await api.createRoom(a.game, true);
  const host: Session = { who: "host", token: hostToken };
  const seats: Seat[] = [];
  for (const name of names.slice(0, players)) seats.push(await api.join(code, name));
  for (const [key, value] of Object.entries(JSON.parse(a.options ?? "{}") as Record<string, string | number | boolean>)) await must(api.hub(code, host, { do: "option", key, value }));

  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] });
  const trouble = new Set<string>();
  const context = await browser.newContext({
    viewport: { width: players * width + (players - 1) * gap, height },
    deviceScaleFactor: Number(a.scale ?? 1),
    hasTouch: true,
    reducedMotion: "calm" in a ? "reduce" : "no-preference",
  });
  await context.addInitScript(
    ([c, all]) => {
      for (const [i, s] of (JSON.parse(all) as { id: string; token: string; name: string }[]).entries()) localStorage.setItem(`ti:seat:${c}:${i + 1}`, JSON.stringify(s));
    },
    [code, JSON.stringify(seats.map(({ id, token, name }) => ({ id, token, name })))],
  );
  // The badge of the development server would lie over the lowest button.
  await context.addInitScript(() => document.addEventListener("DOMContentLoaded", () => document.head.append(Object.assign(document.createElement("style"), { textContent: "nextjs-portal{display:none}" }))));
  const page = await context.newPage();
  page.on("pageerror", (e) => trouble.add(`crash: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Failed to load") && trouble.add(`console: ${m.text().slice(0, 300)}`));
  await page.goto(`${base}/api/health`);
  await page.evaluate(
    ([c, n, w, h, g]) => {
      document.documentElement.style.background = "#4a3324";
      document.body.style.cssText = `margin:0;display:flex;gap:${g}px`;
      document.body.innerHTML = Array.from({ length: n as number }, (_, i) => `<iframe name="phone${i}" src="/play/${c}?seat=${i + 1}" style="border:0;width:${w}px;height:${h}px"></iframe>`).join("");
    },
    [code, players, width, height, gap] as const,
  );
  const frames = await Promise.all(seats.map(async (_, i) => (await (await page.waitForSelector(`iframe[name="phone${i}"]`)).contentFrame())!));
  await Promise.all(frames.map((f) => f.locator('[data-testid="phone"]').first().waitFor({ timeout: 90_000 })));
  await must(api.hub(code, host, { do: "start" }));

  let stop = false;
  /** Seats whose fingers belong to the policy. */
  const handled = new Set<number>();
  const until = a.until ? new RegExp(a.until) : null;
  let hurry = !!until;
  let began = Date.now();
  const time = () => (Date.now() - began) / 1000;

  const bots = async () => {
    while (!stop) {
      const room = await api.room(code, host).catch(() => null);
      const table = room?.table;
      if (!table || table.results) return;
      if (hurry && until!.test(table.step)) {
        hurry = false;
        began = Date.now();
      }
      const waiting = table.seats.filter((s) => s.waiting).map((s) => s.id);
      let moved = false;
      for (const [i, s] of seats.entries()) {
        if (!waiting.includes(s.id) || (handled.has(i) && !hurry) || idle.has(i)) continue;
        if (!hurry && rng() < 0.6) continue;
        const mine = await api.room(code, { who: s.id, token: s.token }).catch(() => null);
        const t = mine?.table;
        if (!t || t.results || t.step !== table.step || !t.seats.find((x) => x.id === s.id)?.waiting) continue;
        const info: TableInfo = { now: mine.now, seats: t.seats, options: t.options, gameNo: t.no, pocket: mine.pocket, clock: null };
        const move = rules.bot(t.view, s.id, rng, info);
        if (move === null) continue;
        const res = await api.req("POST", `/api/rooms/${code}/action`, { move, step: t.step, tag: Math.random().toString(36).slice(2, 10) }, { who: s.id, token: s.token });
        moved ||= res.status === 200;
      }
      if (hurry && !moved) await api.hub(code, host, { do: "skip", step: table.step });
      await sleep(hurry ? 80 : 350);
    }
  };
  const fingers = frames.map(async (frame, i) => {
    if (!policy || idle.has(i)) return;
    const state: Record<string, unknown> = {};
    handled.add(i);
    while (!stop) {
      if (!hurry) {
        const did = await policy(frame, i, time(), state).catch((e) => void (stop || trouble.add(`policy: ${String(e).slice(0, 200)}`)));
        if (did === false) handled.delete(i);
        else handled.add(i);
      }
      await sleep(120);
    }
  });
  const play = bots();
  for (let k = 0; hurry && k < 900; k++) await sleep(100);
  if (hurry) throw new Error(`never came to a step like ${a.until}`);
  began = Date.now();

  if (cast) {
    const cdp = await context.newCDPSession(page);
    let [n, before] = [0, -1];
    cdp.on("Page.screencastFrame", (f) => {
      void cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
      const t = time();
      if (t < cast[0] || t > cast[1] || t - before < 0.09) return;
      before = t;
      writeFileSync(`${out}/cast-${String(n++).padStart(4, "0")}-${t.toFixed(2)}.jpg`, Buffer.from(f.data, "base64"));
    });
    setTimeout(() => void cdp.send("Page.startScreencast", { format: "jpeg", quality: 75, everyNthFrame: 1 }).catch(() => {}), Math.max(0, cast[0] * 1000 - 200));
    setTimeout(() => void cdp.send("Page.stopScreencast").catch(() => {}), cast[1] * 1000 + 200);
  }

  let shots = 0;
  let step = "";
  while (time() < seconds) {
    const t = time();
    step = (await frames[0].locator('[data-testid="phone"]').first().getAttribute("data-step", { timeout: 1000 }).catch(() => null)) ?? step;
    if (!(cast && t > cast[0] - 0.5 && t < cast[1] + 0.3)) {
      await page.screenshot({ path: `${out}/strip-${t.toFixed(1).padStart(5, "0")}-${step.replace(/[^a-z0-9]+/gi, "_").slice(0, 24)}.png` });
      shots++;
    }
    if (await frames[0].locator('[data-testid="over"]').count()) {
      await sleep(1500);
      await page.screenshot({ path: `${out}/strip-${time().toFixed(1).padStart(5, "0")}-over.png` });
      break;
    }
    await sleep(Math.max(0, every * 1000 - (time() - t) * 1000));
  }
  stop = true;
  await Promise.allSettled([play, ...fingers]);
  await browser.close();
  console.log(`${a.game}, ${players} phones: ${shots} pictures in ${out}`);
  const pictures = readdirSync(out).filter((f) => /^strip-.*\.png$/.test(f)).sort();
  try {
    const columns = players <= 2 ? 4 : players <= 4 ? 2 : 1;
    for (let k = 0; k * columns * 6 < pictures.length; k++) {
      const some = pictures.slice(k * columns * 6, (k + 1) * columns * 6);
      execFileSync("montage", ["-label", "%t", ...some.map((f) => `${out}/${f}`), "-resize", `${Math.round(1800 / columns)}x`, "-tile", `${columns}x`, "-geometry", "+8+8", "-background", "#777", `${out}/sheet-${k + 1}.png`]);
      console.log(`contact sheet: ${out}/sheet-${k + 1}.png`);
    }
  } catch {
    console.log("no contact sheet (ImageMagick is missing)");
  }
  if (trouble.size) console.log(`\nLOOK AT THIS\n${[...trouble].map((t) => `  ${t}`).join("\n")}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
