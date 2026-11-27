import { noteExcerpt } from '@chpli2/shared';

export interface HighlightPart {
  text: string;
  match: boolean;
}

/** Case-insensitive split of `text` around every occurrence of `query`. */
export function highlightParts(text: string, query: string): HighlightPart[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [{ text, match: false }];
  const haystack = text.toLowerCase();
  const parts: HighlightPart[] = [];
  let from = 0;
  let at = haystack.indexOf(needle);
  while (at !== -1) {
    if (at > from) parts.push({ text: text.slice(from, at), match: false });
    parts.push({ text: text.slice(at, at + needle.length), match: true });
    from = at + needle.length;
    at = haystack.indexOf(needle, from);
  }
  if (from < text.length) parts.push({ text: text.slice(from), match: false });
  return parts.length ? parts : [{ text, match: false }];
}

/**
 * Plain-text excerpt centred on the first body match. Falls back to the
 * normal opening excerpt when the query only matched the title/tag.
 */
export function searchSnippet(body: string, query: string, max = 140, radius = 60): string {
  const needle = query.trim();
  if (!needle) return noteExcerpt(body, max);
  const plain = noteExcerpt(body, 4000);
  const at = plain.toLowerCase().indexOf(needle.toLowerCase());
  if (at === -1) return noteExcerpt(body, max);
  const start = Math.max(0, at - radius);
  const end = Math.min(plain.length, at + needle.length + radius);
  return `${start > 0 ? '…' : ''}${plain.slice(start, end)}${end < plain.length ? '…' : ''}`;
}
