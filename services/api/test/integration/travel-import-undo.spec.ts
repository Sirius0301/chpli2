import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { ImportBatchDto, TripDto } from '@chpli2/shared';
import {
  api,
  createTestApp,
  migrateDeploy,
  registerTestUser,
  resetDatabase,
  setAuthToken,
} from '../helpers';

describe('Travel import undo (integration)', () => {
  let app: INestApplication;
  let token = '';

  beforeAll(async () => {
    migrateDeploy();
    app = await createTestApp();
    await resetDatabase(app);
    token = (await registerTestUser(app, 'travel-undo-tester')).token;
  });

  afterAll(async () => {
    setAuthToken(token);
    await resetDatabase(app);
    await app.close();
  });

  async function createTrip(title: string): Promise<TripDto> {
    const response = await api(app)
      .post('/api/travel/trips')
      .send({ title, startDate: '2026-12-01', endDate: '2026-12-03' });
    expect(response.status).toBe(201);
    return response.body as TripDto;
  }

  it('undoes notes created by a text import and allows the same file to be imported again', async () => {
    const trip = await createTrip('Text undo');
    const text = Buffer.from('Day 1: Museum\nVisit the museum');
    const created = await api(app)
      .post(`/api/travel/trips/${trip.id}/imports`)
      .attach('file', text, 'notes.md');
    expect(created.status).toBe(201);
    const batch = created.body as ImportBatchDto;
    expect(batch.canUndo).toBe(false);

    const confirmed = await api(app).post(`/api/travel/imports/${batch.id}/confirm`);
    expect(confirmed.status).toBe(200);
    expect(confirmed.body).toMatchObject({ status: 'IMPORTED', canUndo: true });
    expect(((await api(app).get(`/api/travel/trips/${trip.id}`)).body as TripDto).notes).toHaveLength(1);

    const undone = await api(app).post(`/api/travel/imports/${batch.id}/undo`);
    expect(undone.status).toBe(200);
    expect(undone.body).toMatchObject({ status: 'UNDONE', canUndo: false });
    expect(((await api(app).get(`/api/travel/trips/${trip.id}`)).body as TripDto).notes).toHaveLength(0);

    const reimport = await api(app)
      .post(`/api/travel/trips/${trip.id}/imports`)
      .attach('file', text, 'notes.md');
    expect(reimport.status).toBe(201);
    expect((reimport.body as ImportBatchDto).id).not.toBe(batch.id);
    expect((reimport.body as ImportBatchDto).status).toBe('PREVIEW');
  });

  it('undoes places and notes created by a JSON backup import', async () => {
    const trip = await createTrip('JSON undo');
    const backup = {
      format: 'chpli2-travel-backup',
      version: 1,
      trip: {
        title: 'Undo backup',
        startDate: '2026-12-01',
        endDate: '2026-12-03',
        status: 'PLANNED',
        travelers: [],
        budgetMinor: null,
        budgetCurrency: null,
      },
      places: [
        {
          id: 'undo-country',
          level: 'COUNTRY',
          name: 'UndoLand',
          parentId: null,
          timezone: null,
          latitude: null,
          longitude: null,
          address: null,
          category: null,
          openHours: null,
          bookingUrl: null,
          status: null,
          notes: null,
        },
      ],
      transports: [],
      activities: [],
      meals: [],
      notes: [
        {
          id: 'undo-note',
          tripId: 'source-trip',
          title: 'Imported note',
          body: 'Imported body',
          date: '2026-12-01',
          tags: [],
          locationPlaceId: null,
          createdAt: '2026-12-01T00:00:00.000Z',
          updatedAt: '2026-12-01T00:00:00.000Z',
        },
      ],
      stays: [],
      photos: [],
      expenses: [],
    };
    const created = await api(app)
      .post(`/api/travel/trips/${trip.id}/imports`)
      .attach('file', Buffer.from(JSON.stringify(backup)), 'backup.json');
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const batch = created.body as ImportBatchDto;
    await api(app).post(`/api/travel/imports/${batch.id}/confirm`).expect(200);
    const imported = (await api(app).get(`/api/travel/trips/${trip.id}`)).body as TripDto;
    expect(imported.places.some((place) => place.name === 'UndoLand')).toBe(true);
    expect(imported.notes.some((note) => note.title === 'Imported note')).toBe(true);

    const undone = await api(app).post(`/api/travel/imports/${batch.id}/undo`);
    expect(undone.status).toBe(200);
    const after = (await api(app).get(`/api/travel/trips/${trip.id}`)).body as TripDto;
    expect(after.places.some((place) => place.name === 'UndoLand')).toBe(false);
    expect(after.notes.some((note) => note.title === 'Imported note')).toBe(false);
  });
});
