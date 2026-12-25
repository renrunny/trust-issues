/**
 * A step of the build for every stylesheet: container units for Safari before
 * version 16, which has none. (iPhones 6s and 7 stay on 15.) Without this, a
 * hand of cards that is sized by the room it has comes out as small as text.
 *
 *  - `22cqw` becomes `calc(22 * var(--cqw, 1cqw))`. Where nobody sets --cqw
 *    that is the same thing. On an old phone src/instrumentation-client.ts
 *    measures the containers and sets it.
 *  - Every container gets a tiny animation there, and only there. The start of
 *    it is how the script learns that a new container is on the screen.
 *
 * In a style attribute, write `cq("22cqw")` from "@/hub/kit".
 */

// eslint-disable-next-line @typescript-eslint/no-require-imports -- the build loads this as it is
const postcss = require("postcss");

const UNIT = /(-?(?:\d*\.)?\d+)cq(w|h)\b/g;
const OTHER = /\dcq(i|b|min|max)\b/;

module.exports = function containerUnits(css) {
  if (!/\dcq|container/.test(css)) return css;
  const root = postcss.parse(css);
  const rooms = [];
  root.walkDecls((decl) => {
    if (OTHER.test(decl.value)) throw decl.error("Use cqw or cqh: old iPhones get no other container units (see scripts/container-units.cjs).");
    decl.value = decl.value.replace(UNIT, "calc($1 * var(--cq$2, 1cq$2))");
    const kind = decl.prop === "container-type" ? decl.value.trim() : decl.prop === "container" ? (decl.value.split("/")[1] ?? "").trim() : "";
    if (kind === "size" || kind === "inline-size") rooms.push([decl.parent, kind]);
  });
  for (const [rule, kind] of rooms) {
    const old = postcss.atRule({ name: "supports", params: "not (width: 1cqw)" });
    const twin = rule.clone({ nodes: [] });
    // Being a container also means that what is inside doesn't change its size.
    twin.append({ prop: "contain", value: kind === "size" ? "size layout style" : "layout style" }, { prop: "animation", value: `cq-${kind} 1ms both` });
    old.append(twin);
    rule.after(old);
  }
  return root.toString();
};
