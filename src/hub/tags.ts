/**
 * Tags of what each screen has asked for lately, so that nothing is done twice.
 *
 * A try that gets no answer in time is sent again with the same tag. The first
 * one may only have been slow: it can still turn up after the repeat, and after
 * whatever its sender tapped next. So the last few are kept, not just the last.
 */

/** A single tag is what rooms saved before this kept. */
export type Tags = Record<string, string | string[]>;

/** More than anybody taps in the time a request can be stuck on the way. */
const KEPT = 8;

const tagsOf = (tags: Tags | undefined, who: string): string[] => [tags?.[who] ?? []].flat();

export const hasTag = (tags: Tags | undefined, who: string, tag: string | undefined): boolean => !!tag && tagsOf(tags, who).includes(tag);

export const withTag = (tags: Tags | undefined, who: string, tag: string): Tags => ({ ...tags, [who]: [...tagsOf(tags, who), tag].slice(-KEPT) });
