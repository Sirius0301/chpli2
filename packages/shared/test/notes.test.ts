import { describe, expect, it } from 'vitest';
import {
  countNoteWikiLinks,
  firstNoteImageId,
  noteExcerpt,
  noteLinkSnippet,
  noteWikiLinkIds,
} from '../src/notes.js';

describe('noteExcerpt (N3 home cards)', () => {
  it('strips markdown syntax and collapses whitespace', () => {
    const out = noteExcerpt('# 标题\n\n这是 **正文** 内容，[链接](https://x.dev) 和 `代码`。\n\n- 项目一');
    expect(out).toContain('标题');
    expect(out).toContain('正文 内容，链接 和 代码');
    expect(out).not.toContain('**');
    expect(out).not.toContain('https://x.dev');
    expect(out).not.toContain('#');
  });

  it('drops images entirely and keeps blockquote text', () => {
    expect(noteExcerpt('![截图](note-image://abc-123)\n\n> 引用文字')).toBe('引用文字');
  });

  it('caps long bodies with an ellipsis', () => {
    const out = noteExcerpt('字'.repeat(200));
    expect(out.length).toBeLessThanOrEqual(101);
    expect(out.endsWith('…')).toBe(true);
  });

  it('handles an empty body', () => {
    expect(noteExcerpt('')).toBe('');
  });
});

describe('firstNoteImageId', () => {
  it('returns the first inline note-image id', () => {
    const id = '11111111-2222-3333-4444-555555555555';
    expect(firstNoteImageId(`![a](note-image://${id})\n\n![b](note-image://aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee)`)).toBe(id);
  });

  it('returns null when the body has no note image', () => {
    expect(firstNoteImageId('plain markdown')).toBeNull();
  });
});


describe('wiki link context helpers (N-05)', () => {
  const A = '11111111-2222-3333-4444-555555555555';
  const B = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';

  it('lists unique link ids in first-appearance order (lower-cased)', () => {
    expect(noteWikiLinkIds(`[[${A}]] then [[${B}]] then [[${A.toUpperCase()}]]`)).toEqual([A, B]);
  });

  it('counts literal link occurrences', () => {
    expect(countNoteWikiLinks(`[[${A}]] and [[${A}]]`, A)).toBe(2);
    expect(countNoteWikiLinks('no links here', A)).toBe(0);
  });

  it('builds a plain-text snippet with resolved titles around the link', () => {
    const titles = new Map([
      [A, 'Alpha'],
      [B, 'Beta'],
    ]);
    const body = `# Head\n\nSome **bold** context before [[${A}]] and after [[${B}]] plus more text.`;
    const snippet = noteLinkSnippet(body, A, titles, 200);
    expect(snippet).toContain('[[Alpha]]');
    expect(snippet).toContain('[[Beta]]');
    expect(snippet).not.toContain('**');
    expect(snippet).not.toContain('#');
  });

  it('marks unknown links as broken and returns empty when the link is absent', () => {
    expect(noteLinkSnippet(`see [[${A}]]`, A, new Map())).toContain('[[broken]]');
    expect(noteLinkSnippet('nothing here', A, new Map())).toBe('');
  });
});
