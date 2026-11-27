import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import {
  api,
  createTestApp,
  migrateDeploy,
  registerTestUser,
  resetDatabase,
} from '../helpers';

/**
 * Integration coverage of the M2 memo slice: tags validation (E52),
 * two-level filtering (tags AND / priorities OR, A49/A50), the tag
 * aggregate endpoint (A51) and cross-user isolation of tag data.
 */

interface MemoDto {
  id: string;
  title: string;
  date: string;
  priority: string;
  repeat: string;
  tags: string[];
}

interface TagCountDto {
  tag: string;
  count: number;
}

let app: INestApplication;

async function createMemo(body: Record<string, unknown>): Promise<MemoDto> {
  const res = await api(app)
    .post('/api/memos')
    .send({ title: 'Test memo', priority: 'none', repeat: 'none', ...body });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body as MemoDto;
}

async function listTitles(query: string): Promise<string[]> {
  const res = await api(app).get(`/api/memos?from=2026-11-01&to=2026-11-30${query}`);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return (res.body as MemoDto[]).map((m) => m.title);
}

beforeAll(async () => {
  migrateDeploy();
  app = await createTestApp();
  await resetDatabase(app);
  await registerTestUser(app, 'memo-m2-tester');
});

afterAll(async () => {
  await resetDatabase(app);
  await app.close();
});

describe('memo tags (M2)', () => {
  it('stores tags on create, trims and dedupes them (A48)', async () => {
    const memo = await createMemo({
      id: crypto.randomUUID(),
      title: 'Tagged',
      date: '2026-11-10',
      tags: [' work ', 'work', ' urgent '],
    });
    expect(memo.tags).toEqual(['work', 'urgent']);
  });

  it('E52: empty tags are 422 (service); oversized / too many are 400 (DTO layer)', async () => {
    const empty = await api(app)
      .post('/api/memos')
      .send({ id: crypto.randomUUID(), title: 'x', date: '2026-11-10', tags: ['  '] });
    expect(empty.status).toBe(422);
    expect(empty.body.errorCode).toBe('VALIDATION_ERROR');

    const oversized = await api(app)
      .post('/api/memos')
      .send({
        id: crypto.randomUUID(),
        title: 'x',
        date: '2026-11-10',
        tags: ['a'.repeat(33)],
      });
    expect(oversized.status).toBe(400);
    expect(oversized.body.errorCode).toBe('VALIDATION_ERROR');

    const tooMany = await api(app)
      .post('/api/memos')
      .send({
        id: crypto.randomUUID(),
        title: 'x',
        date: '2026-11-10',
        tags: Array.from({ length: 11 }, (_, i) => `t${i}`),
      });
    expect(tooMany.status).toBe(400);
  });

  it('PATCH replaces the tag set wholesale', async () => {
    const memo = await createMemo({
      id: crypto.randomUUID(),
      title: 'Retag',
      date: '2026-11-10',
      tags: ['old'],
    });
    const res = await api(app).patch(`/api/memos/${memo.id}`).send({ tags: ['new'] });
    expect(res.status).toBe(200);
    expect(res.body.tags).toEqual(['new']);
  });
});

describe('two-level filtering (M2)', () => {
  beforeAll(async () => {
    await createMemo({ id: crypto.randomUUID(), title: 'F-work-home', date: '2026-11-05', tags: ['work', 'home'], priority: 'high' });
    await createMemo({ id: crypto.randomUUID(), title: 'F-work-only', date: '2026-11-06', tags: ['work'], priority: 'low' });
    await createMemo({ id: crypto.randomUUID(), title: 'F-home-medium', date: '2026-11-07', tags: ['home'], priority: 'medium' });
    await createMemo({ id: crypto.randomUUID(), title: 'F-none-top', date: '2026-11-08', priority: 'high' });
  });

  it('single tag filter matches tagged memos only (A49)', async () => {
    const titles = await listTitles('&tags=work');
    expect(titles).toContain('F-work-home');
    expect(titles).toContain('F-work-only');
    expect(titles).not.toContain('F-home-medium');
  });

  it('two tags use AND semantics: only memos carrying both (A49)', async () => {
    const titles = await listTitles('&tags=work,home');
    expect(titles).toEqual(['F-work-home']);
  });

  it('AND with no shared memo yields an empty list (E54)', async () => {
    const titles = await listTitles('&tags=work,missing');
    expect(titles).toEqual([]);
  });

  it('priority filter uses OR semantics (A50)', async () => {
    const titles = await listTitles('&priorities=high,medium');
    expect(titles).toContain('F-work-home');
    expect(titles).toContain('F-home-medium');
    expect(titles).toContain('F-none-top');
    expect(titles).not.toContain('F-work-only');
  });

  it('tag AND + priority OR combine with AND between levels (A50)', async () => {
    const titles = await listTitles('&tags=work&priorities=low');
    expect(titles).toEqual(['F-work-only']);
  });

  it('E53: invalid priority enum in the filter is rejected (422)', async () => {
    const res = await api(app).get('/api/memos?from=2026-11-01&to=2026-11-30&priorities=urgent');
    expect(res.status).toBe(422);
    expect(res.body.errorCode).toBe('VALIDATION_ERROR');
  });

  it('E52: oversized tag in the filter is rejected (422)', async () => {
    const res = await api(app).get(
      `/api/memos?from=2026-11-01&to=2026-11-30&tags=${'a'.repeat(33)}`,
    );
    expect(res.status).toBe(422);
  });
});

describe('tag aggregate (M2)', () => {
  it('aggregates tags with counts across all memos, independent of the window (A51)', async () => {
    const res = await api(app).get('/api/memos/tags');
    expect(res.status).toBe(200);
    const tags = res.body as TagCountDto[];
    const byTag = new Map(tags.map((t) => [t.tag, t.count]));
    expect(byTag.get('work')).toBe(3); // F-work-home, F-work-only, Tagged
    expect(byTag.get('home')).toBe(2); // F-work-home, F-home-medium
    expect(byTag.get('missing')).toBeUndefined();
    // Sorted by count desc.
    for (let i = 1; i < tags.length; i += 1) {
      expect(tags[i - 1]!.count).toBeGreaterThanOrEqual(tags[i]!.count);
    }
  });

  it('excludes other users\' tags (E48)', async () => {
    await registerTestUser(app, 'memo-m2-intruder');
    const res = await api(app).get('/api/memos/tags');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});

describe('tag management (rename/delete)', () => {
  beforeAll(async () => {
    // Fresh user: the previous describe left an intruder token active.
    await registerTestUser(app, 'memo-m2-manager');
    await createMemo({ id: crypto.randomUUID(), title: 'M-one', date: '2026-11-03', tags: ['old', 'keep'] });
    await createMemo({ id: crypto.randomUUID(), title: 'M-two', date: '2026-11-04', tags: ['old', 'new'] });
  });

  it('renames a tag across all memos and merges with an existing target', async () => {
    const res = await api(app).patch('/api/memos/tags').send({ from: 'old', to: 'new' });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const tags = res.body as TagCountDto[];
    const byTag = new Map(tags.map((t) => [t.tag, t.count]));
    expect(byTag.get('old')).toBeUndefined();
    expect(byTag.get('new')).toBe(2); // M-one renamed, M-two merged (deduped)
    expect(byTag.get('keep')).toBe(1);

    const list = await api(app).get('/api/memos?from=2026-11-01&to=2026-11-30&tags=new');
    expect((list.body as MemoDto[]).map((m) => m.title).sort()).toEqual(['M-one', 'M-two']);
  });

  it('rejects an empty rename target (400 DTO layer)', async () => {
    const res = await api(app).patch('/api/memos/tags').send({ from: 'new', to: '' });
    expect(res.status).toBe(400);
  });

  it('removes a tag from all memos', async () => {
    const res = await api(app).delete(`/api/memos/tags/${encodeURIComponent('new')}`);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const tags = res.body as TagCountDto[];
    expect(tags.map((t) => t.tag)).toEqual(['keep']);

    const memo = await api(app).get('/api/memos?from=2026-11-01&to=2026-11-30');
    for (const row of memo.body as MemoDto[]) {
      expect(row.tags).not.toContain('new');
    }
  });
});

describe('memo search (M-01)', () => {
  it('searches title, note and tags; includes completed but excludes deleted memos', async () => {
    const byTitle = await createMemo({
      id: crypto.randomUUID(),
      title: 'Search needle title',
      date: '2026-11-20',
      note: 'nothing here',
    });
    const byNote = await createMemo({
      id: crypto.randomUUID(),
      title: 'Note match',
      date: '2026-11-21',
      note: 'contains a NEEDLE in the note',
    });
    const byTag = await createMemo({
      id: crypto.randomUUID(),
      title: 'Tag match',
      date: '2026-11-22',
      tags: ['needle'],
    });
    const deleted = await createMemo({
      id: crypto.randomUUID(),
      title: 'Deleted needle',
      date: '2026-11-23',
    });
    const completed = await createMemo({
      id: crypto.randomUUID(),
      title: 'Completed needle',
      date: '2026-11-24',
    });

    await api(app).put(`/api/memos/${completed.id}/completion`).send({
      date: '2026-11-24',
      completed: true,
    });
    await api(app).delete(`/api/memos/${deleted.id}`);

    const res = await api(app).get('/api/memos?q=needle');
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const rows = res.body as { id: string; title: string; completedAt: string | null }[];
    const ids = rows.map((row) => row.id);
    expect(ids).toContain(byTitle.id);
    expect(ids).toContain(byNote.id);
    expect(ids).toContain(byTag.id);
    expect(ids).toContain(completed.id);
    expect(ids).not.toContain(deleted.id);
    expect(rows.find((row) => row.id === completed.id)?.completedAt).not.toBeNull();
  });

  it('combines search with tag/priority filters and rejects an oversized query', async () => {
    await createMemo({
      id: crypto.randomUUID(),
      title: 'Filtered needle',
      date: '2026-11-25',
      priority: 'high',
      tags: ['search-filter'],
    });
    await createMemo({
      id: crypto.randomUUID(),
      title: 'Filtered needle low',
      date: '2026-11-26',
      priority: 'low',
      tags: ['search-filter'],
    });

    const res = await api(app).get('/api/memos?q=needle&tags=search-filter&priorities=high');
    expect(res.status).toBe(200);
    expect((res.body as { title: string }[]).map((row) => row.title)).toEqual(['Filtered needle']);

    const tooLong = await api(app).get(`/api/memos?q=${'x'.repeat(129)}`);
    expect(tooLong.status).toBe(400);
  });
});

describe('memo search pagination (N-03)', () => {
  it('returns a bounded search page and advances by offset', async () => {
    for (let i = 1; i <= 3; i++) {
      await createMemo({
        id: crypto.randomUUID(),
        title: `Paged memo ${i}`,
        date: '2026-11-27',
        note: 'paged-search',
      });
    }
    const first = await api(app).get('/api/memos?q=paged-search&limit=2&offset=0');
    expect(first.status).toBe(200);
    expect(first.body).toHaveLength(2);

    const second = await api(app).get('/api/memos?q=paged-search&limit=2&offset=2');
    expect(second.status).toBe(200);
    expect(second.body).toHaveLength(1);
    expect((first.body as { id: string }[])[0]!.id).not.toBe(
      (second.body as { id: string }[])[0]!.id,
    );
  });
});
