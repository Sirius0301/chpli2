import { describe, expect, it } from 'vitest';
import { highlightParts, searchSnippet } from '../search';

describe('search highlighting (N-03)', () => {
  it('splits every case-insensitive match into highlight parts', () => {
    expect(highlightParts('Core content and CORE notes', 'core')).toEqual([
      { text: 'Core', match: true },
      { text: ' content and ', match: false },
      { text: 'CORE', match: true },
      { text: ' notes', match: false },
    ]);
  });

  it('returns the full text unchanged for an empty query', () => {
    expect(highlightParts('plain', '  ')).toEqual([{ text: 'plain', match: false }]);
  });

  it('centres a snippet on the first body match', () => {
    const body = `${'prefix '.repeat(20)}needle in the middle ${'suffix '.repeat(20)}`;
    const snippet = searchSnippet(body, 'needle', 80, 20);
    expect(snippet).toContain('needle in the middle');
    expect(snippet.startsWith('…')).toBe(true);
    expect(snippet.endsWith('…')).toBe(true);
  });

  it('falls back to the opening excerpt when only the title/tag matched', () => {
    expect(searchSnippet('hello world', 'zzz', 80)).toBe('hello world');
  });
});
