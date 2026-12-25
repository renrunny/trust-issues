/**
 * Makes Chrome behave like the Safari of an old iPhone (iOS 15.4 to 15.8), as
 * far as a newer browser can: what that Safari lacks is taken away.
 *
 *  - Scripts with syntax it can't read don't run.
 *  - Functions it doesn't have are gone.
 *  - Styles it doesn't know are spoiled, so that they are skipped like there.
 *
 * It isn't Safari, so it says nothing about Safari's own faults.
 */

import type { BrowserContext } from "playwright";

const UNREADABLE = /\bstatic\s*\{|\(\?<[=!]/;

/** Values that iOS 15 skips. The same words stand in style attributes, which are written by scripts. */
function spoil(text: string): string {
  return text.replace(/color-mix\(/g, "no-mix(").replace(/light-dark\(/g, "no-dark(").replace(/\bin (oklab|oklch|lab|srgb)\b/g, "in no$1");
}

function spoilCss(css: string): string {
  return spoil(css)
    // Not in the names of classes. And not in scripts: those go through cq() from "@/hub/kit", and the linter sees to it.
    .replace(/(\d)(cqw|cqh|cqi|cqb|cqmin|cqmax)\b(?!\\)/g, "$1no$2")
    .replace(/@property\b/g, "@no-property")
    .replace(/@container\b/g, "@no-container")
    .replace(/\b(container-type|container-name|container|text-wrap|text-wrap-style|overscroll-behavior(?:-[xy])?|offset-path|animation-composition|scrollbar-width|scrollbar-gutter)(\s*:)/g, "no-$1$2")
    .replace(/(overflow(?:-[xy])?\s*:\s*)clip\b/g, "$1no-clip")
    // Tailwind's own way to find browsers without @property, which this is one of now.
    .replace(/@supports \(\(\(-webkit-hyphens:\s*none\)\)/g, "@supports (((color:red))");
}

export async function makeOld(ctx: BrowserContext): Promise<void> {
  await ctx.route(/\/_next\/static\/.*\.(js|css)(\?.*)?$/, async (route) => {
    const res = await route.fetch();
    const text = await res.text();
    const css = route.request().url().includes(".css");
    const body = css ? spoilCss(text) : UNREADABLE.test(text) ? 'throw new SyntaxError("An old iPhone can\'t read this file")' : spoil(text);
    await route.fulfill({ response: res, body });
  });
  // As text, because the helpers that tsx adds to a function don't exist in the page.
  await ctx.addInitScript({ content: REMOVE });
}

const REMOVE = `{
  const drop = (from, ...names) => { for (const name of names) delete from[name]; };
  drop(AbortSignal, "timeout", "any");
  drop(Array.prototype, "toSorted", "toReversed", "toSpliced", "with");
  drop(Array, "fromAsync");
  drop(Object, "groupBy");
  drop(Map, "groupBy");
  drop(Promise, "withResolvers", "try");
  drop(Set.prototype, "union", "intersection", "difference", "symmetricDifference", "isSubsetOf", "isSupersetOf", "isDisjointFrom");
  drop(String.prototype, "isWellFormed", "toWellFormed");
  drop(URL, "canParse", "parse");
  drop(Navigator.prototype, "wakeLock", "userActivation", "vibrate", "connection");
  drop(Element.prototype, "checkVisibility", "setHTMLUnsafe");
  drop(HTMLElement.prototype, "popover", "showPopover", "hidePopover", "togglePopover", "inert");
  drop(Document.prototype, "startViewTransition");
  drop(window, "requestIdleCallback", "cancelIdleCallback", "navigation", "scheduler", "CompressionStream", "DecompressionStream");
  const iterator = Object.getPrototypeOf(Object.getPrototypeOf([][Symbol.iterator]()));
  drop(iterator, "map", "filter", "take", "drop", "flatMap", "reduce", "toArray", "forEach", "some", "every", "find");
  drop(window, "Iterator");
  const supports = CSS.supports;
  CSS.supports = (...args) => !/cq[whib]|color-mix|container-type|@property/.test(args.join(" ")) && supports.apply(CSS, args);
}`;
