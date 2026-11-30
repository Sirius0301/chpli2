import { describe, expect, it } from 'vitest';
import { diffLines } from '../version-diff';

describe('version diff (N-04)', () => {
  it('returns same lines for identical bodies', () => {
    expect(diffLines('a\nb', 'a\nb')).toEqual([
      { type: 'same', text: 'a' },
      { type: 'same', text: 'b' },
    ]);
  });

  it('reports added, removed and changed lines with common context', () => {
    expect(diffLines('keep\nold\ntail', 'keep\nnew\ntail')).toEqual([
      { type: 'same', text: 'keep' },
      { type: 'removed', text: 'old' },
      { type: 'added', text: 'new' },
      { type: 'same', text: 'tail' },
    ]);
  });

  it('handles append-only edits and empty bodies', () => {
    expect(diffLines('', 'new line')).toEqual([{ type: 'added', text: 'new line' }]);
    expect(diffLines('old', '')).toEqual([{ type: 'removed', text: 'old' }]);
  });
});
