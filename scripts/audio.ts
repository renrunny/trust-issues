/**
 * Records the show's audio once, while the site builds.
 *
 *   npm run audio          (also runs automatically before every build)
 *
 * Nothing is generated while people play. Each clip's file name is a hash of
 * exactly what was asked for, so a clip is only ever recorded once:
 *   1. a copy in the build cache is used if there is one,
 *   2. otherwise the copy on the live site,
 *   3. otherwise it is recorded with ElevenLabs, if ELEVENLABS_API_KEY is set.
 *
 * A missing key, a refused request or a slow service never fails the build.
 * Whatever could not be recorded is left out of content/audio.generated.ts,
 * and the game falls back to captions and its built-in sound effects.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { scriptedLines, speechClip } from "../src/audio/host";
import { audioJobs, type AudioJob } from "../src/audio/jobs";

const root = join(__dirname, "..");
const outDir = join(root, "public", "audio");
const cacheDir = join(root, ".next", "cache", "audio");
mkdirSync(outDir, { recursive: true });
mkdirSync(cacheDir, { recursive: true });

const key = process.env.ELEVENLABS_API_KEY?.trim();
const live = process.env.TI_PUBLIC_URL?.trim() || process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
const liveBase = live ? `${/^https?:/.test(live) ? live : `https://${live}`}`.replace(/\/+$/, "") : null;
/** Stop starting new recordings after this long, so a slow day can't sink a deploy. */
const TIME_BUDGET_MS = 20 * 60 * 1000;
const startedAt = Date.now();
/** The service turns requests away when it is busy, so each clip gets a few chances. */
const TRIES = 8;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const looksLikeAudio = (b: Buffer) => b.length > 800 && (b.subarray(0, 3).toString("latin1") === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0));

const tally = { cached: 0, live: 0, recorded: 0, failed: 0, credits: 0 };
const problems = new Map<string, number>();
/** Set when the service says no in a way that retrying can't fix. */
let refused: string | null = null;

async function fromLiveSite(job: AudioJob): Promise<Buffer | null> {
  if (!liveBase) return null;
  try {
    const res = await fetch(`${liveBase}/audio/${job.file}`, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) return null;
    const body = Buffer.from(await res.arrayBuffer());
    return looksLikeAudio(body) ? body : null;
  } catch {
    return null;
  }
}

async function record(job: AudioJob): Promise<Buffer | null> {
  if (!key || refused || Date.now() - startedAt > TIME_BUDGET_MS) return null;
  for (let attempt = 0; attempt < TRIES; attempt++) {
    try {
      const res = await fetch(`https://api.elevenlabs.io${job.path}`, {
        method: "POST",
        headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" },
        body: JSON.stringify(job.body),
        signal: AbortSignal.timeout(180_000),
      });
      if (res.ok) {
        const body = Buffer.from(await res.arrayBuffer());
        tally.credits += Number(res.headers.get("character-cost") ?? 0);
        if (looksLikeAudio(body)) return body;
        problems.set("response was not an mp3", (problems.get("response was not an mp3") ?? 0) + 1);
        return null;
      }
      const text = (await res.text()).slice(0, 300);
      // 409: the first requests for a new voice trip over each other while it is added to the account.
      if (res.status === 409 || res.status === 429 || res.status >= 500) {
        if (attempt === TRIES - 1) {
          const why = `${job.kind}: still HTTP ${res.status} after ${TRIES} tries`;
          problems.set(why, (problems.get(why) ?? 0) + 1);
          return null;
        }
        await sleep(Math.min(20_000, 1500 * 2 ** attempt) + Math.random() * 1500);
        continue;
      }
      const why = `${job.kind}: HTTP ${res.status} ${text}`;
      problems.set(why, (problems.get(why) ?? 0) + 1);
      if (res.status === 401) refused = why;
      return null;
    } catch (err) {
      if (attempt === TRIES - 1) {
        const why = `${job.kind}: ${(err as Error).message}`;
        problems.set(why, (problems.get(why) ?? 0) + 1);
      }
      await sleep(Math.min(20_000, 1000 * 2 ** attempt));
    }
  }
  return null;
}

async function main() {
  const jobs = audioJobs();
  const have = new Map<string, number>();

  const handle = async (job: AudioJob) => {
    const cached = join(cacheDir, job.file);
    let body: Buffer | null = existsSync(cached) ? readFileSync(cached) : null;
    if (body) tally.cached++;
    else if ((body = await fromLiveSite(job))) tally.live++;
    else if ((body = await record(job))) tally.recorded++;
    if (!body) {
      tally.failed++;
      return;
    }
    writeFileSync(join(outDir, job.file), body);
    if (!existsSync(cached)) writeFileSync(cached, body);
    have.set(job.file, Math.max(0.1, Math.round(((body.length * 8) / job.bitrate) * 10) / 10));
  };

  // The service allows different numbers of requests at once for each kind of audio.
  const lanes: Record<AudioJob["kind"], number> = { speech: 6, effect: 4, music: 2 };
  await Promise.all(
    (Object.keys(lanes) as AudioJob["kind"][]).map(async (kind) => {
      const queue = jobs.filter((j) => j.kind === kind);
      await Promise.all(
        Array.from({ length: lanes[kind] }, async () => {
          for (let job = queue.shift(); job; job = queue.shift()) await handle(job);
        }),
      );
    }),
  );

  const rows = jobs.filter((j) => have.has(j.file)).map((j) => `  ${JSON.stringify(j.file.replace(/\.mp3$/, ""))}: ${have.get(j.file)},`);
  writeFileSync(
    join(root, "content", "audio.generated.ts"),
    [
      "// AUTO-GENERATED by scripts/audio.ts. Clip name -> length in seconds. Do not edit by hand.",
      "export const CLIPS: Readonly<Record<string, number>> = {",
      ...new Set(rows),
      "};",
      "",
    ].join("\n"),
  );

  console.log(
    `Audio: ${have.size} of ${jobs.length} clips ready (${tally.cached} from the build cache, ${tally.live} from the live site, ${tally.recorded} newly recorded, ${tally.failed} missing). Credits used: ${tally.credits}.`,
  );
  // A copy of the summary next to the clips, so a deploy can be checked without digging through its logs.
  // The length of each scripted line is there to compare with the clocks in src/game/pacing.ts.
  const script = Object.fromEntries(scriptedLines().map((text) => [text, have.get(`${speechClip(text)}.mp3`) ?? null]));
  writeFileSync(
    join(outDir, "report.json"),
    JSON.stringify({ wanted: jobs.length, ready: have.size, ...tally, problems: [...problems].slice(0, 12), script }, null, 1),
  );
  if (!key) console.log("Audio: ELEVENLABS_API_KEY is not set, so nothing new was recorded. The game works without it.");
  for (const [why, n] of [...problems].slice(0, 8)) console.log(`Audio problem (${n}x): ${why}`);
}

main().catch((err) => {
  console.log(`Audio step skipped: ${(err as Error).message}`);
});
