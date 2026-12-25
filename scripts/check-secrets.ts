/**
 * Checks a file of lobby questions (content/secrets.json unless you name another):
 *
 *   npx tsx scripts/check-secrets.ts [file.json]
 */

import { readFileSync } from "node:fs";
import { SecretsSchema } from "../src/game/content-schema";

const file = process.argv[2] ?? "content/secrets.json";
const parsed = SecretsSchema.safeParse(JSON.parse(readFileSync(file, "utf8")));
if (!parsed.success) {
  console.error(parsed.error.issues.map((i) => `${file}: ${i.path.join(".") || "(root)"}: ${i.message}`).join("\n"));
  process.exit(1);
}
const count = (ages: string) => parsed.data.filter((q) => q.ages === ages || q.ages === "all").length;
console.log(`${file} is valid: ${count("teens")} for 15 and up, ${count("kids")} for 5 and up`);
