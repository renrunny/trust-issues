/**
 * Checks one pack file without touching anything else:
 *
 *   npx tsx scripts/check-pack.ts content/packs/my-pack.json
 *
 * Handy while writing questions. `npm run content` checks every pack together
 * (including duplicate ids across packs) and is what the game actually uses.
 */

import { readFileSync } from "node:fs";
import { ContentValidationError, describeLibrary, mergePacks } from "../src/game/content-merge";

const file = process.argv[2];
if (!file) {
  console.error("Usage: npx tsx scripts/check-pack.ts <pack.json>");
  process.exit(1);
}

let data: unknown;
try {
  data = JSON.parse(readFileSync(file, "utf8"));
} catch (err) {
  console.error(`${file} is not valid JSON: ${(err as Error).message}`);
  process.exit(1);
}

try {
  const library = mergePacks([{ file, data }]);
  const forKids = (data as { pack: { ages?: string } }).pack.ages === "kids";
  console.log(`${file} is valid: ${describeLibrary(forKids ? library.kids : library.teens)}`);
} catch (err) {
  if (err instanceof ContentValidationError) {
    console.error(err.message);
    process.exit(1);
  }
  throw err;
}
