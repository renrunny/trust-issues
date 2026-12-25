/** Roughly how wide a text is in our bold type, in ems. For choosing a size that fits without measuring. */
export function ems(text: string): number {
  let w = 0;
  for (const c of text) w += /[iljtfI.,'|! ]/.test(c) ? 0.33 : /[mwMW@]/.test(c) ? 0.89 : /[A-Z]/.test(c) ? 0.69 : 0.57;
  return w;
}

/**
 * Cuts a text after every full stop with a space behind it: "One. Two." gives
 * ["One.", "Two."]. `ends` lists the marks that end a sentence. Use it instead
 * of a regular expression that looks behind, because iPhones before iOS 16.4
 * can't read those, and then nothing in the same file works.
 */
export function sentences(text: string, ends = "."): string[] {
  const out: string[] = [];
  let from = 0;
  for (let i = 1; i < text.length; i++) {
    if (text[i] !== " " || !ends.includes(text[i - 1])) continue;
    out.push(text.slice(from, i));
    from = i + 1;
  }
  return [...out, text.slice(from)];
}

/** Container units for a style attribute: `cq("22cqw")`. Stylesheets and class names get this by themselves (see scripts/container-units.cjs). */
export const cq = (css: string): string => css.replace(/(-?(?:\d*\.)?\d+)cq(w|h)\b/g, "calc($1 * var(--cq$2, 1cq$2))");
