/**
 * A step of the build for every stylesheet: outlined letters for browsers that
 * paint the outline over the letter instead of behind it. Chrome learned
 * `paint-order` for ordinary text in version 123, and the browser inside many
 * TVs is older: a number with a thick outline was a dark blob there.
 *
 * Every rule with both `paint-order: stroke` and `-webkit-text-stroke` gets a
 * twin for those browsers, with sixteen hard shadows around the letter in the
 * place of the outline. They can't be asked about paint-order (it has long
 * worked in drawings), but light-dark() came in the same version.
 */

// eslint-disable-next-line @typescript-eslint/no-require-imports -- the build loads this as it is
const postcss = require("postcss");

const AROUND = Array.from({ length: 16 }, (_, i) => [Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8)].map((k) => Number((k / 2).toFixed(3))));

module.exports = function outlines(css) {
  if (!css.includes("-webkit-text-stroke")) return css;
  const root = postcss.parse(css);
  root.walkRules((rule) => {
    const find = (prop) => rule.nodes.find((n) => n.type === "decl" && n.prop === prop)?.value;
    const [width, ...color] = (find("-webkit-text-stroke") ?? "").split(/\s+/);
    if (!color.length || !/^stroke\b/.test(find("paint-order") ?? "") || find("text-shadow")) return;
    const ring = AROUND.map(([x, y]) => `calc(${x} * ${width}) calc(${y} * ${width}) ${color.join(" ")}`).join(", ");
    const old = postcss.atRule({ name: "supports", params: "not (color: light-dark(#000, #fff))" });
    const twin = rule.clone({ nodes: [] });
    twin.append({ prop: "-webkit-text-stroke", value: "0" }, { prop: "text-shadow", value: ring });
    old.append(twin);
    rule.after(old);
  });
  return root.toString();
};
