/** Roughly how wide a text is in our bold type, in ems. For choosing a size that fits without measuring. */
export function ems(text: string): number {
  let w = 0;
  for (const c of text) w += /[iljtfI.,'|! ]/.test(c) ? 0.33 : /[mwMW@]/.test(c) ? 0.89 : /[A-Z]/.test(c) ? 0.69 : 0.57;
  return w;
}
