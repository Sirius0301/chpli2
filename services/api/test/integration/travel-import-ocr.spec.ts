import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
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

const OCR_IMAGE = readFileSync(resolve(__dirname, '../fixtures/ocr-day1.png'));
const OCR_PDF = readFileSync(resolve(__dirname, '../fixtures/ocr-scan.pdf'));

describe('Travel image OCR import (integration)', () => {
  let app: INestApplication;
  let token = '';

  beforeAll(async () => {
    migrateDeploy();
    app = await createTestApp();
    await resetDatabase(app);
    token = (await registerTestUser(app, 'travel-ocr-tester')).token;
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

  it('OCRs an itinerary image, previews notes and imports them after confirmation', async () => {
    const trip = await createTrip('Image OCR');
    const created = await api(app)
      .post(`/api/travel/trips/${trip.id}/imports`)
      .attach('file', OCR_IMAGE, 'itinerary.png');
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const batch = created.body as ImportBatchDto;
    expect(batch.sourceType).toBe('IMAGE');
    expect(batch.preview.counts.notes).toBeGreaterThan(0);
    expect(batch.preview.mapping).toContain('image_ocr_to_notes');
    expect(batch.preview.sourceTextPreview).toContain('Day 1');

    const duplicate = await api(app)
      .post(`/api/travel/trips/${trip.id}/imports`)
      .attach('file', OCR_IMAGE, 'itinerary.png');
    expect((duplicate.body as ImportBatchDto).id).toBe(batch.id);

    const confirmed = await api(app).post(`/api/travel/imports/${batch.id}/confirm`);
    expect(confirmed.status).toBe(200);
    expect(confirmed.body).toMatchObject({ status: 'IMPORTED' });
    const read = (await api(app).get(`/api/travel/trips/${trip.id}`)).body as TripDto;
    expect(read.notes.length).toBeGreaterThan(0);
    expect(read.notes.some((note) => note.title.includes('Museum'))).toBe(true);
  });


  it('falls back to OCR for a scanned PDF with no text layer', async () => {
    const trip = await createTrip('Scanned PDF OCR');
    const created = await api(app)
      .post(`/api/travel/trips/${trip.id}/imports`)
      .attach('file', OCR_PDF, 'scanned.pdf');
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const batch = created.body as ImportBatchDto;
    expect(batch.sourceType).toBe('PDF');
    expect(batch.preview.counts.notes).toBeGreaterThan(0);
    expect(batch.preview.mapping).toContain('text_day_sections_to_notes');
    expect(batch.preview.sourceTextPreview).toContain('Day 1');
  });

  it('rejects image files whose bytes are not an image', async () => {
    const trip = await createTrip('Bad image');
    const response = await api(app)
      .post(`/api/travel/trips/${trip.id}/imports`)
      .attach('file', Buffer.from('not an image'), 'fake.png');
    expect(response.status).toBe(422);
  });
});
