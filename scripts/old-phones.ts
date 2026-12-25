/**
 * Reads every script of a finished build and stops it if an old iPhone
 * couldn't.
 *
 * A browser that meets one piece of syntax it doesn't know throws away the
 * whole file. An iPhone 6s or 7 (iOS 15) then shows nothing at all, and says
 * nothing about it. The build turns most new syntax into old by the
 * "browserslist" in package.json; this checks that it did, and looks for what
 * no build can turn into anything else. Runs after every build.
 */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

const dir = join(__dirname, "..", ".next", "static");
const problems: string[] = [];
const files = readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".js"));

for (const file of files) {
  const text = readFileSync(join(dir, file), "utf8");
  const report = (what: string, node: ts.Node) => problems.push(`${what}, near: ${text.slice(node.pos, node.pos + 90).replace(/\s+/g, " ").trim()}  (${file})`);
  const visit = (node: ts.Node): void => {
    if (ts.isClassStaticBlockDeclaration(node)) report("A static block in a class (iOS 16.4)", node);
    if (ts.isRegularExpressionLiteral(node)) {
      const pattern = node.text ?? text.slice(node.pos, node.end);
      if (/\(\?<[=!]/.test(pattern)) report("A regular expression that looks behind (iOS 16.4)", node);
      if (/\/[a-z]*v[a-z]*$/.test(pattern)) report("A regular expression with the v flag (iOS 17)", node);
      if (/\(\?[ims-]+:/.test(pattern)) report("A regular expression that changes its flags halfway (iOS 18)", node);
    }
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(file, text, ts.ScriptTarget.Latest));
}

if (!files.length) problems.push("There are no scripts in .next/static, so nothing was checked.");
if (problems.length) {
  console.error(`old phones: ${problems.length} thing${problems.length === 1 ? "" : "s"} that iPhones on iOS 15.4 can't read:`);
  for (const p of problems.slice(0, 20)) console.error(`  ${p}`);
  process.exit(1);
}
console.log(`old phones: ${files.length} scripts, all readable on iOS 15.4`);
