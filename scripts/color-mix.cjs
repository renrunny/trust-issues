/**
 * A step of the build for every stylesheet: colors made with color-mix() for
 * browsers that have none (Safari before 16.2, Chrome before 111, so many a TV
 * and every iPhone that stays on iOS 15). They skip the whole line, and what
 * should have been a dark curtain is see-through.
 *
 * Every rule with a mixed color gets a twin for those browsers, in which the
 * color that there is more of stands in for the mixture. Not in keyframes,
 * where a rule can't ask what the browser knows. In a style attribute nothing
 * stands in: don't let anything depend on a mixture there.
 */

// eslint-disable-next-line @typescript-eslint/no-require-imports -- the build loads this as it is
const postcss = require("postcss");

/** "var(--a, #fff) 20%, #000" in its parts: commas inside brackets don't count. */
function parts(text) {
  const out = [""];
  let depth = 0;
  for (const c of text) {
    if (c === "(") depth++;
    if (c === ")") depth--;
    if (c === "," && !depth) out.push("");
    else out[out.length - 1] += c;
  }
  return out.map((p) => p.trim());
}

/** The same value with a plain color in the place of each mixture. */
function plain(value) {
  const from = value.indexOf("color-mix(");
  if (from < 0) return value;
  let to = from + "color-mix(".length;
  for (let depth = 1; depth && to < value.length; to++) depth += value[to] === "(" ? 1 : value[to] === ")" ? -1 : 0;
  const [, one, two] = parts(value.slice(from + "color-mix(".length, to - 1));
  const share = (color) => /\s([\d.]+)%$/.exec(color)?.[1];
  const first = share(one) ?? (share(two) === undefined ? 50 : 100 - share(two));
  const more = (first >= 50 ? one : two).replace(/\s[\d.]+%$/, "");
  return value.slice(0, from) + plain(more) + plain(value.slice(to));
}

module.exports = function colorMix(css) {
  if (!css.includes("color-mix(")) return css;
  const root = postcss.parse(css);
  const mixed = new Set();
  root.walkDecls(/./, (decl) => {
    const rule = decl.parent;
    if (!decl.value.includes("color-mix(") || rule.type !== "rule" || /keyframes$/.test(rule.parent.name ?? "")) return;
    // Tailwind has written these with a stand-in of its own, and asks first.
    for (let up = rule.parent; up; up = up.parent) if (up.name === "supports" && up.params.includes("color-mix")) return;
    mixed.add(rule);
  });
  for (const rule of mixed) {
    const twin = rule.clone({ nodes: rule.nodes.filter((n) => n.type === "decl" && n.value.includes("color-mix(")).map((n) => n.clone({ value: plain(n.value) })) });
    const old = postcss.atRule({ name: "supports", params: "not (color: color-mix(in srgb, red, blue))" });
    old.append(twin);
    rule.after(old);
  }
  return root.toString();
};
