import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import {
  api,
  createTestApp,
  migrateDeploy,
  registerTestUser,
  resetDatabase,
  setAuthToken,
} from '../helpers';

/**
 * N-02 tag/category management: rename/delete across all notes, merge on an
 * existing target, no version-history writes, and per-user isolation.
 */

interface NoteDto {
  id: string;
  tags: string[];
  category: string | null;
}

let app: INestApplication;
let tokenA = '';

async function createNote(body: Record<string, unknown>): Promise<NoteDto> {
  const res = await api(app)
    .post('/api/notes')
    .send({ id: crypto.randomUUID(), title: 'Taxonomy note', ...body });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body as NoteDto;
}

beforeAll(async () => {
  migrateDeploy();
  app = await createTestApp();
  await resetDatabase(app);
  tokenA = (await registerTestUser(app, 'notes-taxonomy-a')).token;
  setAuthToken(tokenA);
});

afterAll(async () => {
  await resetDatabase(app);
  await app.close();
});

describe('notes tag management (N-02)', () => {
  it('renames across notes, merges an existing target and writes no version', async () => {
    const one = await createNote({ title: 'One', tags: ['work', 'keep'] });
    const two = await createNote({ title: 'Two', tags: ['work', 'job'] });
    const beforeVersions = await api(app).get(`/api/notes/${one.id}/versions`);
    expect(beforeVersions.status).toBe(200);

    const res = await api(app).patch('/api/notes/tags').send({ from: 'work', to: 'job' });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const counts = res.body as { tag: string; count: number }[];
    expect(counts.find((c) => c.tag === 'work')).toBeUndefined();
    expect(counts.find((c) => c.tag === 'job')?.count).toBe(2);

    const freshOne = (await api(app).get(`/api/notes/${one.id}`)).body as NoteDto;
    const freshTwo = (await api(app).get(`/api/notes/${two.id}`)).body as NoteDto;
    expect(freshOne.tags).toEqual(['job', 'keep']);
    expect(freshTwo.tags).toEqual(['job']);

    const afterVersions = await api(app).get(`/api/notes/${one.id}/versions`);
    expect(afterVersions.body).toHaveLength((beforeVersions.body as unknown[]).length);
  });

  it('removes a tag from every note without deleting notes', async () => {
    const note = await createNote({ title: 'Delete tag', tags: ['remove-me', 'keep'] });
    const res = await api(app).delete(`/api/notes/tags/${encodeURIComponent('remove-me')}`);
    expect(res.status).toBe(200);
    expect((res.body as { tag: string }[]).some((c) => c.tag === 'remove-me')).toBe(false);

    const fresh = (await api(app).get(`/api/notes/${note.id}`)).body as NoteDto;
    expect(fresh.tags).toEqual(['keep']);
  });
});

describe('notes category management (N-02)', () => {
  it('renames/merges categories and deletes one to uncategorized', async () => {
    const a = await createNote({ title: 'Cat A', category: 'Tech' });
    const b = await createNote({ title: 'Cat B', category: 'Technology' });

    const renamed = await api(app).patch('/api/notes/categories').send({ from: 'Tech', to: 'Technology' });
    expect(renamed.status).toBe(200);
    const counts = renamed.body as { tag: string; count: number }[];
    expect(counts).toEqual([{ tag: 'Technology', count: 2 }]);
    expect(((await api(app).get(`/api/notes/${a.id}`)).body as NoteDto).category).toBe('Technology');

    const removed = await api(app).delete('/api/notes/categories/Technology');
    expect(removed.status).toBe(200);
    expect(removed.body).toEqual([]);
    expect(((await api(app).get(`/api/notes/${b.id}`)).body as NoteDto).category).toBeNull();
  });

  it('rejects invalid names and never touches another user\'s notes', async () => {
    const mine = await createNote({ title: 'Owner', tags: ['private'], category: 'Mine' });
    await registerTestUser(app, 'notes-taxonomy-b');

    const otherTags = await api(app).get('/api/notes/tags');
    expect(otherTags.body).toEqual([]);
    expect((await api(app).patch('/api/notes/tags').send({ from: 'private', to: 'x' })).status).toBe(200);
    expect((await api(app).get(`/api/notes/${mine.id}`)).status).toBe(404);

    setAuthToken(tokenA);
    const invalid = await api(app).patch('/api/notes/tags').send({ from: 'job', to: '' });
    expect(invalid.status).toBe(400);
    const owner = (await api(app).get(`/api/notes/${mine.id}`)).body as NoteDto;
    expect(owner.tags).toEqual(['private']);
    expect(owner.category).toBe('Mine');
  });
});
