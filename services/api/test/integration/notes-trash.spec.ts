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
 * N-01 recycle bin: soft-deleted notes are listed separately, restore is
 * idempotent, and emptying permanently removes the rows. No automatic purge.
 */

let app: INestApplication;
let tokenA = '';
let tokenB = '';

async function createNote(title: string): Promise<{ id: string; title: string }> {
  const res = await api(app)
    .post('/api/notes')
    .send({ id: crypto.randomUUID(), title });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body as { id: string; title: string };
}

async function trashNote(id: string): Promise<void> {
  const res = await api(app).delete(`/api/notes/${id}`);
  expect(res.status).toBe(204);
}

beforeAll(async () => {
  migrateDeploy();
  app = await createTestApp();
  await resetDatabase(app);
  tokenA = (await registerTestUser(app, 'notes-trash-a')).token;
  tokenB = (await registerTestUser(app, 'notes-trash-b')).token;
  setAuthToken(tokenA);
});

afterAll(async () => {
  await resetDatabase(app);
  await app.close();
});

describe('notes recycle bin (N-01)', () => {
  it('lists only soft-deleted notes and hides them from normal reads/lists', async () => {
    const keep = await createNote('Keep me');
    const gone = await createNote('Trash me');
    await trashNote(gone.id);

    const list = await api(app).get('/api/notes');
    expect(list.status).toBe(200);
    expect((list.body as { id: string }[]).map((n) => n.id)).toEqual([keep.id]);

    const trash = await api(app).get('/api/notes/trash');
    expect(trash.status).toBe(200);
    expect(trash.body).toHaveLength(1);
    expect(trash.body[0]).toMatchObject({ id: gone.id, title: 'Trash me' });
    expect(typeof trash.body[0].deletedAt).toBe('string');

    const direct = await api(app).get(`/api/notes/${gone.id}`);
    expect(direct.status).toBe(404);
  });

  it('restores a note idempotently and returns it to the normal list', async () => {
    const note = await createNote('Restore me');
    await trashNote(note.id);

    const restored = await api(app).post(`/api/notes/${note.id}/restore`);
    expect(restored.status).toBe(200);
    expect(restored.body).toMatchObject({ id: note.id, title: 'Restore me' });

    const again = await api(app).post(`/api/notes/${note.id}/restore`);
    expect(again.status).toBe(200);

    const list = await api(app).get('/api/notes');
    expect((list.body as { id: string }[]).some((n) => n.id === note.id)).toBe(true);
    const trash = await api(app).get('/api/notes/trash');
    expect((trash.body as { id: string }[]).some((n) => n.id === note.id)).toBe(false);
  });

  it('empties the bin permanently and does not touch active notes', async () => {
    const active = await createNote('Active');
    const a = await createNote('Trash A');
    const b = await createNote('Trash B');
    await trashNote(a.id);
    await trashNote(b.id);

    const emptied = await api(app).delete('/api/notes/trash');
    expect(emptied.status).toBe(204);

    const trash = await api(app).get('/api/notes/trash');
    expect(trash.body).toEqual([]);

    const list = await api(app).get('/api/notes');
    const ids = (list.body as { id: string }[]).map((n) => n.id);
    expect(ids).toContain(active.id);
    expect(ids).not.toContain(a.id);
    expect(ids).not.toContain(b.id);
    expect((await api(app).get(`/api/notes/${a.id}`)).status).toBe(404);
    expect((await api(app).get(`/api/notes/${b.id}`)).status).toBe(404);
  });

  it('keeps the recycle bin private per user', async () => {
    const mine = await createNote('Private trash');
    await trashNote(mine.id);

    setAuthToken(tokenB);
    const otherTrash = await api(app).get('/api/notes/trash');
    expect(otherTrash.status).toBe(200);
    expect(otherTrash.body).toEqual([]);
    expect((await api(app).post(`/api/notes/${mine.id}/restore`)).status).toBe(404);

    setAuthToken(tokenA);
    expect((await api(app).get('/api/notes/trash')).body).toHaveLength(1);
  });
});
