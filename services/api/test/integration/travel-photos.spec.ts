import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { PhotoDto, RecentPhotoDto, TripDto, TripPlaceDto, TripSummaryDto } from '@chpli2/shared';
import {
  api,
  createTestApp,
  migrateDeploy,
  registerTestUser,
  resetDatabase,
  setAuthToken,
} from '../helpers';

const PHOTO_ID = '30000000-0000-4000-8000-000000000011';
const PHOTO_ID_2 = '30000000-0000-4000-8000-000000000012';
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAKklEQVR4nGP8//8/AzGAiShVDAwM/0kBI0Datm0bIcDIyEiCu0eNBgIAAP//w9keAWU54LEAAAAASUVORK5CYII=',
  'base64',
);

/** Photo upload, metadata, object download, recent list and ownership. */
describe('Travel photos (integration)', () => {
  let app: INestApplication;
  let firstToken = '';
  let tripId = '';
  let placeId = '';

  beforeAll(async () => {
    migrateDeploy();
    app = await createTestApp();
    await resetDatabase(app);
    firstToken = (await registerTestUser(app, 'travel-photo-tester')).token;
    const tripRes = await api(app)
      .post('/api/travel/trips')
      .send({ title: 'Photo fixture', startDate: '2026-12-01', endDate: '2026-12-03' });
    tripId = (tripRes.body as TripDto).id;
    const placeRes = await api(app)
      .post(`/api/travel/trips/${tripId}/places`)
      .send({ level: 'COUNTRY', name: 'Germany', timezone: 'Europe/Berlin' });
    placeId = (placeRes.body as TripPlaceDto).id;
  });

  afterAll(async () => {
    setAuthToken(firstToken);
    await resetDatabase(app);
    await app.close();
  });

  it('uploads, updates, lists, downloads and deletes photos', async () => {
    const upload = await api(app)
      .post(`/api/travel/trips/${tripId}/photos`)
      .field('id', PHOTO_ID)
      .field('uploadBatchId', 'batch-1')
      .attach('file', PNG, 'alps.png');
    expect(upload.status, JSON.stringify(upload.body)).toBe(201);
    expect(upload.body).toMatchObject({
      id: PHOTO_ID,
      tripId,
      fileName: 'alps.png',
      mimeType: 'image/png',
      uploadBatchId: 'batch-1',
      isCover: false,
      hidden: false,
    });
    const first = upload.body as PhotoDto;

    const duplicate = await api(app)
      .post(`/api/travel/trips/${tripId}/photos`)
      .field('id', PHOTO_ID)
      .attach('file', PNG, 'again.png');
    expect(duplicate.status).toBe(201);
    expect((duplicate.body as PhotoDto).id).toBe(PHOTO_ID);

    const updated = await api(app)
      .patch(`/api/travel/photos/${PHOTO_ID}`)
      .send({
        caption: 'Alpine lake',
        takenAt: '2026-12-02T10:30:00.000Z',
        date: '2026-12-02',
        locationPlaceId: placeId,
        isCover: true,
      });
    expect(updated.status).toBe(200);
    expect(updated.body).toMatchObject({
      caption: 'Alpine lake',
      date: '2026-12-02',
      locationPlaceId: placeId,
      isCover: true,
    });

    const file = await api(app).get(`/api/travel/photos/${PHOTO_ID}/file`);
    expect(file.status).toBe(200);
    expect(file.headers['content-type']).toContain('image/png');

    const second = await api(app)
      .post(`/api/travel/trips/${tripId}/photos`)
      .field('id', PHOTO_ID_2)
      .attach('file', PNG, 'second.png');
    expect(second.status).toBe(201);
    expect(first.isCover).toBe(false);

    await api(app)
      .patch(`/api/travel/photos/${PHOTO_ID_2}`)
      .send({ caption: 'Hidden', hidden: true })
      .expect(200);

    const recent = (await api(app).get('/api/travel/photos/recent')).body as RecentPhotoDto[];
    expect(recent.some((photo) => photo.id === PHOTO_ID)).toBe(true);
    expect(recent.some((photo) => photo.id === PHOTO_ID_2)).toBe(false);
    expect(recent[0]).toMatchObject({ tripTitle: 'Photo fixture' });

    const trip = (await api(app).get(`/api/travel/trips/${tripId}`)).body as TripDto;
    expect(trip.photos).toHaveLength(2);
    expect(trip.photos.find((photo) => photo.id === PHOTO_ID)?.caption).toBe('Alpine lake');

    await api(app).patch(`/api/travel/photos/${PHOTO_ID}`).send({ isCover: true }).expect(200);
    const secondUpload = await api(app)
      .post(`/api/travel/trips/${tripId}/photos`)
      .field('id', '30000000-0000-4000-8000-000000000013')
      .attach('file', PNG, 'third.png');
    expect(secondUpload.status).toBe(201);
    await api(app)
      .patch(`/api/travel/photos/${secondUpload.body.id}`)
      .send({ isCover: true })
      .expect(200);
    const afterCover = (await api(app).get(`/api/travel/trips/${tripId}`)).body as TripDto;
    expect(afterCover.photos.filter((photo) => photo.isCover)).toHaveLength(1);
    expect(afterCover.photos.find((photo) => photo.isCover)?.id).toBe(secondUpload.body.id);
    expect(afterCover.coverPhotoId).toBe(secondUpload.body.id);
    const summaries = (await api(app).get('/api/travel/trips')).body as TripSummaryDto[];
    expect(summaries.find((summary) => summary.id === tripId)?.coverPhotoId).toBe(
      secondUpload.body.id,
    );

    await api(app).delete(`/api/travel/photos/${PHOTO_ID}`).expect(204);
    const afterDelete = (await api(app).get(`/api/travel/trips/${tripId}`)).body as TripDto;
    expect(afterDelete.photos.some((photo) => photo.id === PHOTO_ID)).toBe(false);
  });

  it('rejects invalid files, dates and foreign places and keeps photos private', async () => {
    const badMime = await api(app)
      .post(`/api/travel/trips/${tripId}/photos`)
      .field('id', '30000000-0000-4000-8000-000000000021')
      .attach('file', Buffer.from('not an image'), 'bad.txt');
    expect(badMime.status).toBe(422);
    expect(badMime.body).toMatchObject({ errorCode: 'VALIDATION_ERROR' });

    const outsideDate = await api(app)
      .patch(`/api/travel/photos/${PHOTO_ID_2}`)
      .send({ date: '2026-12-09' });
    expect(outsideDate.status).toBe(400);

    const foreignTitle = await api(app)
      .post('/api/travel/trips')
      .send({ title: 'Foreign photo trip', startDate: '2026-12-01', endDate: '2026-12-03' });
    const foreignPlace = (
      await api(app)
        .post(`/api/travel/trips/${foreignTitle.body.id}/places`)
        .send({ level: 'COUNTRY', name: 'Other' })
    ).body as TripPlaceDto;
    const foreignPlaceRes = await api(app)
      .patch(`/api/travel/photos/${PHOTO_ID_2}`)
      .send({ locationPlaceId: foreignPlace.id });
    expect(foreignPlaceRes.status).toBe(400);

    await api(app).patch(`/api/travel/photos/${PHOTO_ID_2}`).send({ date: '2026-12-02' }).expect(200);
    const shrink = await api(app)
      .patch(`/api/travel/trips/${tripId}`)
      .send({ endDate: '2026-12-01' });
    expect(shrink.status).toBe(400);

    await registerTestUser(app, 'travel-photo-other');
    expect((await api(app).patch(`/api/travel/photos/${PHOTO_ID_2}`).send({ caption: 'Hijack' })).status).toBe(404);
    expect((await api(app).delete(`/api/travel/photos/${PHOTO_ID_2}`)).status).toBe(404);
    expect((await api(app).get(`/api/travel/photos/${PHOTO_ID_2}/file`)).status).toBe(404);

    setAuthToken(firstToken);
    const missing = await api(app).patch('/api/travel/photos/missing').send({ caption: 'x' });
    expect(missing.status).toBe(404);
    expect(missing.body).toMatchObject({ errorCode: 'PHOTO_NOT_FOUND' });
  });
});
