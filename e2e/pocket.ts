/**
 * Photographs a game that is played on phones alone, moment by moment.
 *
 * The game's own computer players decide every move, so a whole game goes by in
 * a minute or two and every kind of moment comes up. Each new moment is
 * photographed on the phones you name, checked for things that don't fit, and
 * put on a contact sheet.
 *
 *   npm run dev                                  (in another terminal)
 *   npx tsx --conditions=react-server e2e/pocket.ts --game oh-heck --players 5 --out /tmp/oh
 *
 * Options
 *   --base      server address (default http://localhost:3000)
 *   --players   how many phones (default 4)
 *   --bots      how many computer players on top (default: what the game asks for)
 *   --phones    whose phones to photograph: seats from 0, or "turn" for whoever is asked (default "0,turn")
 *   --size      the page as the browser shows it (default 390x664, an iPhone with its address bar; 375x553 is the smallest)
 *   --max       stop after so many moments (default 24)
 *   --each      photograph each kind of moment at most so many times (default 2). A kind is the step without its numbers
 *   --only      a regular expression: only steps like this
 *   --options   the game's options as JSON
 *   --seconds   give up after so long (default 100)
 *   --wait      ms for entrances to finish (default 650)
 *   --long      with the longest names people really have
 *   --calm      with reduced motion
 *   --tap       tap this first (a CSS selector), such as ".pk-news" or "[data-testid=cover]". Several with ";;" between
 *   --when      JavaScript about the view `v` and the table `t`: only moments where it holds, "t.waiting.length > 1"
 *   --whose     JavaScript that gives the ids of whose phones to photograph
 *   --waits     several pictures of one moment, after so many ms: "700,3500"
 *   --all       also let people move who may, without being waited for
 *   --patch     JavaScript that changes the view a phone gets, for moments that hardly ever come up
 *   --keep      leave the pictures of the last time where they are
 *   --tile      the grid of the contact sheet (default "6x")
 *   --tv        with a TV in the room, so that the ordinary phone screens are shown
 *
 * Set CHROME_PATH to use an installed Chrome instead of Playwright's download.
 */

import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, unlinkSync } from "node:fs";
import { chromium, type Page } from "playwright";
import { seededRng } from "../src/game/rng";
import { RULES } from "../src/games/rules.generated";
import type { TableInfo } from "../src/hub/contract";
import { args, Client, type Seat, type Session } from "./lib";

const NAMES = ["Ren", "Maya", "Ethan", "Jo", "Priya", "Sam", "Theresa", "Big Tony"];
const LONG = ["Grandma Jo", "Christopher", "Aunt Theresa", "Grandpa Bill", "Elisabeth", "Wilhelmina", "Uncle Walter", "Maximilian"];
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Runs in the page: what doesn't fit, is too small to read or too small to hit. */
function inspect(asked: boolean): string[] {
  const out: string[] = [];
  const area = document.querySelector(".game-area");
  if (!area) return out;
  const over = document.documentElement.scrollHeight - window.innerHeight;
  if (over > 2 && asked) out.push(`scrolls by ${over}px while this phone is asked something`);
  if (document.documentElement.scrollWidth > window.innerWidth + 1) out.push(`wider than the phone by ${document.documentElement.scrollWidth - window.innerWidth}px`);
  const seen = (el: Element) => {
    const s = getComputedStyle(el);
    return s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.05;
  };
  const words = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
  while (words.nextNode()) {
    const text = words.currentNode.textContent?.trim() ?? "";
    const el = words.currentNode.parentElement!;
    if (!text || el.closest("svg, .sr-only") || !seen(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(words.currentNode);
    const box = range.getBoundingClientRect();
    if (!box.width) continue;
    const size = parseFloat(getComputedStyle(el).fontSize);
    if (size < 11) out.push(`${size.toFixed(1)}px is too small to read: "${text.slice(0, 30)}"`);
    if (box.left < -1 || box.right > window.innerWidth + 1) out.push(`off the side: "${text.slice(0, 30)}"`);
    let up: Element | null = el;
    while (up && up !== area) {
      const s = getComputedStyle(up);
      if (s.overflowX !== "visible" && up.scrollWidth > up.clientWidth + 1 && s.textOverflow === "ellipsis") {
        out.push(`cut off: "${text.slice(0, 30)}"`);
        break;
      }
      up = up.parentElement;
    }
  }
  for (const b of area.querySelectorAll("button:not([disabled])")) {
    const box = b.getBoundingClientRect();
    if (!box.width || !seen(b) || b.closest(".tb-hand")) continue;
    if (box.height < 43.5 || box.width < 39.5) out.push(`${Math.round(box.width)} x ${Math.round(box.height)} is a small button: "${(b.textContent ?? b.getAttribute("aria-label") ?? "").trim().slice(0, 30)}"`);
  }
  return out;
}

async function main() {
  const a = args();
  if (!a.game) throw new Error("Which game? For example --game oh-heck");
  const base = a.base ?? "http://localhost:3000";
  const out = a.out ?? `./shots/pocket-${a.game}`;
  const players = Number(a.players ?? 4);
  const [width, height] = (a.size ?? "390x664").split("x").map(Number);
  const [max, each, wait, limit] = [Number(a.max ?? 24), Number(a.each ?? 2), Number(a.wait ?? 650), Number(a.seconds ?? 100) * 1000];
  const only = a.only ? new RegExp(a.only) : null;
  const names = "long" in a ? LONG : NAMES;
  const wanted = (a.phones ?? "0,turn").split(",");
  const waits = (a.waits ?? String(wait)).split(",").map(Number);
  const when = a.when ? (new Function("v", "t", `return (${a.when})`) as (v: unknown, t: unknown) => unknown) : null;
  const whose = a.whose ? (new Function("v", "t", `return (${a.whose})`) as (v: unknown, t: unknown) => string[]) : null;
  mkdirSync(out, { recursive: true });
  if (!("keep" in a)) for (const f of readdirSync(out)) if (/^\d{3}-.*\.png$/.test(f) || f === "sheet.png") unlinkSync(`${out}/${f}`);

  const rules = await RULES[a.game]();
  const rng = seededRng(Number(a.seed ?? Date.now() % 1e9));
  const api = new Client(base);
  const must = async (what: Promise<{ status: number; body: unknown }>) => {
    const res = await what;
    if (res.status !== 200) throw new Error(`${res.status} ${JSON.stringify(res.body)}`);
  };
  const { code, hostToken } = await api.createRoom(a.game, !("tv" in a));
  const host: Session = { who: "host", token: hostToken };
  const seats: Seat[] = [];
  for (const name of names.slice(0, players)) seats.push(await api.join(code, name));
  for (const [key, value] of Object.entries(JSON.parse(a.options ?? "{}") as Record<string, string | number | boolean>)) await must(api.hub(code, host, { do: "option", key, value }));
  if (a.bots) await must(api.hub(code, host, { do: "bots", count: Number(a.bots) }));
  await must(api.hub(code, host, { do: "start" }));

  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] });
  const trouble = new Map<string, string>();
  const pages = new Map<number, Page>();
  // The checks are handed to the page as text, and tsx has put calls of its own into them.
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: "calm" in a ? "reduce" : "no-preference" });
  await context.addInitScript(
    ([c, all]) => {
      for (const [i, s] of (JSON.parse(all) as { id: string; token: string; name: string }[]).entries()) localStorage.setItem(`ti:seat:${c}:${i + 1}`, JSON.stringify(s));
    },
    [code, JSON.stringify(seats.map(({ id, token, name }) => ({ id, token, name })))],
  );
  await context.addInitScript("globalThis.__name = (f) => f");
  // The round badge of `next dev` lies on the bottom left button.
  await context.addInitScript("addEventListener('DOMContentLoaded', () => document.head.insertAdjacentHTML('beforeend', '<style>nextjs-portal{display:none}</style>'))");
  if (a.patch) {
    const patch = new Function("v", "t", a.patch) as (v: unknown, t: unknown) => void;
    await context.route(/\/api\/rooms\/[^/]+(\?.*)?$/, async (route) => {
      const res = await route.fetch().catch(() => null);
      if (!res) return route.abort();
      const text = await res.text();
      try {
        const body = JSON.parse(text);
        if (body?.room?.table?.view) patch(body.room.table.view, body.room.table);
        await route.fulfill({ response: res, body: JSON.stringify(body) });
      } catch {
        await route.fulfill({ response: res, body: text });
      }
    });
  }
  const phone = async (i: number): Promise<Page> => {
    const have = pages.get(i);
    if (have) return have;
    const page = await context.newPage();
    page.on("pageerror", (e) => trouble.set(`crash: ${e.message}`, names[i]));
    page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Failed to load") && trouble.set(`console: ${m.text().slice(0, 300)}`, names[i]));
    await page.goto(`${base}/play/${code}?seat=${i + 1}`);
    await page.locator(".game-area").first().waitFor({ timeout: 60_000 });
    pages.set(i, page);
    return page;
  };

  // One phone has to be there from the start: it is the phones that nudge the computer players on.
  await phone(0);

  const began = Date.now();
  const kinds = new Map<string, number>();
  let last = "";
  let shots = 0;
  try {
    while (shots < max && Date.now() - began < limit) {
      const room = await api.room(code, host);
      const table = room.table;
      if (!table || table.results) break;
      const waiting = table.seats.filter((s) => s.waiting).map((s) => s.id);
      const moment = `${table.step}|${waiting.join()}`;
      const fresh = moment !== last;
      last = moment;
      const kind = table.step.replace(/\d+/g, "#");
      const turn = seats.findIndex((s) => waiting.includes(s.id));
      if (fresh && (!when || when(table.view, table)) && (!only || only.test(table.step)) && (kinds.get(kind) ?? 0) < each) {
        kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
        shots++;
        const who = whose ? whose(table.view, table).map((id) => seats.findIndex((s) => s.id === id)).filter((i) => i >= 0) : [...new Set(wanted.map((w) => (w === "turn" ? turn : Number(w))).filter((i) => i >= 0 && i < seats.length))];
        for (const i of who) {
          const page = await phone(i);
          await page.waitForFunction((step) => document.querySelector('[data-testid="phone"]')?.getAttribute("data-step") === step, table.step, { timeout: 6000 }).catch(() => {});
        }
        if (a.tap) for (const i of who) for (const tap of a.tap.split(";;")) await (await phone(i)).locator(tap).first().click({ timeout: 1000 }).catch(() => console.log(`nothing to tap on ${names[i]}'s phone at ${table.step}`));
        let slept = 0;
        for (const w of waits) {
          await sleep(Math.max(0, w - slept));
          slept = w;
          await Promise.all(who.map(async (i) => {
            const page = await phone(i);
            const label = `${String(shots).padStart(3, "0")}-${kind.replace(/[^a-z#-]+/gi, "_")}-${names[i].replace(/ /g, "_")}${waits.length > 1 ? `-${w}` : ""}`;
            for (const p of await page.evaluate(inspect, waiting.includes(seats[i].id)).catch((e: Error) => [`the checks failed: ${e.message.split("\n")[0]}`])) if (!trouble.has(p)) trouble.set(p, label);
            await page.screenshot({ path: `${out}/${label}.png` });
          }));
        }
      }
      // Everybody who is asked something answers as the computer would.
      let moved = false;
      for (const s of seats) {
        if (!waiting.includes(s.id)) {
          // Still here, says their phone.
          if (!pages.has(seats.indexOf(s)) || "all" in a) {
            const mine = await api.room(code, { who: s.id, token: s.token });
            const t = mine.table;
            if ("all" in a && t && !t.results && t.step === table.step) {
              const move = rules.bot(t.view, s.id, rng, { now: mine.now, seats: t.seats, options: t.options, gameNo: t.no, pocket: mine.pocket, clock: null });
              if (move !== null) await api.req("POST", `/api/rooms/${code}/action`, { move, step: t.step, tag: Math.random().toString(36).slice(2, 10) }, { who: s.id, token: s.token });
            }
          }
          continue;
        }
        const mine = await api.room(code, { who: s.id, token: s.token });
        const t = mine.table;
        if (!t || t.results || t.step !== table.step || !t.seats.find((x) => x.id === s.id)?.waiting) continue;
        const info: TableInfo = { now: mine.now, seats: t.seats, options: t.options, gameNo: t.no, pocket: mine.pocket, clock: null };
        const move = rules.bot(t.view, s.id, rng, info);
        if (move === null) continue;
        const res = await api.req("POST", `/api/rooms/${code}/action`, { move, step: t.step, tag: Math.random().toString(36).slice(2, 10) }, { who: s.id, token: s.token });
        moved ||= res.status === 200;
      }
      // Nobody is asked anything: the picture has been taken, so on with it.
      if (!moved && !waiting.length) await api.hub(code, host, { do: "skip", step: table.step });
      await sleep(moved ? 60 : 160);
    }
  } finally {
    const end = (await api.room(code, host)).table;
    if (end?.results && !only) {
      const page = await phone(0);
      await page.locator('[data-testid="over"]').first().waitFor({ timeout: 6000 }).catch(() => {});
      await sleep(wait);
      await page.screenshot({ path: `${out}/999-over.png` });
    }
    await browser.close();
    console.log(`${a.game}, ${players} phones at ${width}x${height}: ${shots} moments in ${Math.round((Date.now() - began) / 1000)} s, ${end?.results ? "played to the end" : `stopped at ${end?.step}`}`);
    console.log(`kinds: ${[...kinds].map(([k, n]) => `${k} x${n}`).join(", ")}`);
  }
  const pictures = readdirSync(out).filter((f) => /^\d{3}-.*\.png$/.test(f)).sort();
  if (pictures.length) {
    try {
      execFileSync("montage", ["-label", "%t", ...pictures.map((f) => `${out}/${f}`), "-resize", "390x", "-tile", a.tile ?? "6x", "-geometry", "+10+10", "-background", "#777", `${out}/sheet.png`]);
      console.log(`contact sheet: ${out}/sheet.png`);
    } catch {
      console.log("no contact sheet (ImageMagick is missing)");
    }
  }
  if (trouble.size) console.log(`\nLOOK AT THIS\n${[...trouble].map(([what, where]) => `  ${what}   (${where})`).join("\n")}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
