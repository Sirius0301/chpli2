import { execFileSync } from 'node:child_process';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { ImportBatchDto, PhotoDto, TripDto, TripPlaceDto } from '@chpli2/shared';
import {
  api,
  createTestApp,
  migrateDeploy,
  registerTestUser,
  resetDatabase,
  setAuthToken,
} from '../helpers';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAKklEQVR4nGP8//8/AzGAiShVDAwM/0kBI0Datm0bIcDIyEiCu0eNBgIAAP//w9keAWU54LEAAAAASUVORK5CYII=',
  'base64',
);

function makePdf(lines: string[]): Buffer {
  const content = lines
    .map((line, index) => `BT /F1 12 Tf 40 ${760 - index * 20} Td (${line}) Tj ET`)
    .join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(out.length);
    out += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    out += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, 'latin1');
}

describe('Travel import/export (integration)', () => {
  let app: INestApplication;
  let firstToken = '';

  beforeAll(async () => {
    migrateDeploy();
    app = await createTestApp();
    await resetDatabase(app);
    firstToken = (await registerTestUser(app, 'travel-transfer-tester')).token;
  });

  afterAll(async () => {
    setAuthToken(firstToken);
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

  it('parses text imports, previews and confirms idempotently', async () => {
    const trip = await createTrip('Text import');
    const text = 'Day 1: Museum\nVisit the museum\n\nDay 2: Castle\nCastle tour';
    const created = await api(app)
      .post(`/api/travel/trips/${trip.id}/imports`)
      .attach('file', Buffer.from(text), 'notes.md');
    expect(created.status).toBe(201);
    const batch = created.body as ImportBatchDto;
    expect(batch).toMatchObject({
      status: 'PREVIEW',
      sourceType: 'MARKDOWN',
      preview: { counts: { notes: 2 } },
    });
    const duplicate = await api(app)
      .post(`/api/travel/trips/${trip.id}/imports`)
      .attach('file', Buffer.from(text), 'notes.md');
    expect((duplicate.body as ImportBatchDto).id).toBe(batch.id);
    const list = (await api(app).get(`/api/travel/trips/${trip.id}/imports`)).body as ImportBatchDto[];
    expect(list).toHaveLength(1);

    const confirmed = await api(app).post(`/api/travel/imports/${batch.id}/confirm`);
    expect(confirmed.status).toBe(200);
    expect(confirmed.body).toMatchObject({ status: 'IMPORTED', importedCount: 2 });
    const again = await api(app).post(`/api/travel/imports/${batch.id}/confirm`);
    expect(again.status).toBe(200);
    expect(again.body).toMatchObject({ status: 'IMPORTED', importedCount: 2 });
    const read = (await api(app).get(`/api/travel/trips/${trip.id}`)).body as TripDto;
    expect(read.notes).toHaveLength(2);
  });

  it('extracts PDF text and rejects unsupported files', async () => {
    const trip = await createTrip('PDF import');
    const pdf = makePdf(['Day 1: Museum', 'Visit the museum', 'Day 2: Castle']);
    const created = await api(app)
      .post(`/api/travel/trips/${trip.id}/imports`)
      .attach('file', pdf, 'synthetic.pdf');
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const batch = created.body as ImportBatchDto;
    expect(batch.sourceType).toBe('PDF');
    expect(batch.preview.counts.notes).toBeGreaterThan(0);

    const unsupported = await api(app)
      .post(`/api/travel/trips/${trip.id}/imports`)
      .attach('file', Buffer.from('x'), 'photo.bmp');
    expect(unsupported.status).toBe(422);
  });

  it('exports JSON with privacy options and restores it into a matching trip', async () => {
    const source = await createTrip('Export source');
    const countries: TripPlaceDto[] = [];
    for (const name of ['Germany', 'France']) {
      const place = await api(app)
        .post(`/api/travel/trips/${source.id}/places`)
        .send({ level: 'COUNTRY', name, timezone: 'Europe/Berlin' });
      countries.push(place.body as TripPlaceDto);
    }
    await api(app)
      .post(`/api/travel/trips/${source.id}/transports`)
      .send({
        mode: 'TRAIN',
        code: 'ICE 100',
        origin: { level: 'COUNTRY', id: countries[0]!.id },
        destination: { level: 'COUNTRY', id: countries[1]!.id },
        plannedDepartureAt: '2026-12-02T09:00:00+01:00',
        plannedArrivalAt: '2026-12-02T12:00:00+01:00',
        originTimezone: 'Europe/Berlin',
        destinationTimezone: 'Europe/Berlin',
        confirmationCode: 'CODE-1',
        priceMinor: 9900,
        priceCurrency: 'EUR',
        syncToCalendar: false,
      })
      .expect(201);
    await api(app)
      .post(`/api/travel/trips/${source.id}/activities`)
      .send({
        title: 'Museum',
        date: '2026-12-02',
        locationPlaceId: countries[0]!.id,
        costMinor: 1500,
        costCurrency: 'EUR',
        actualDate: '2026-12-03',
        rating: 4.5,
      })
      .expect(201);
    await api(app)
      .post(`/api/travel/trips/${source.id}/meals`)
      .send({
        restaurant: 'Cafe',
        mealType: 'LUNCH',
        date: '2026-12-02',
        dishes: ['Soup'],
        pricePerPersonMinor: 1200,
        priceCurrency: 'EUR',
      })
      .expect(201);
    await api(app)
      .post(`/api/travel/trips/${source.id}/notes`)
      .send({ title: 'Day note', body: 'Bring tickets', date: '2026-12-02' })
      .expect(201);
    await api(app)
      .post(`/api/travel/trips/${source.id}/stays`)
      .send({
        name: 'Hotel',
        checkInDate: '2026-12-02',
        checkOutDate: '2026-12-03',
        confirmationCode: 'STAY-1',
        priceMinor: 20000,
        priceCurrency: 'EUR',
      })
      .expect(201);
    await api(app)
      .post(`/api/travel/trips/${source.id}/expenses`)
      .send({
        title: 'Museum ticket',
        category: 'ACTIVITY',
        amountMinor: 4500,
        currency: 'EUR',
        date: '2026-12-02',
      })
      .expect(201);
    await api(app)
      .post(`/api/travel/trips/${source.id}/photos`)
      .field('id', '40000000-0000-4000-8000-000000000001')
      .attach('file', PNG, 'memo.png')
      .expect(201);

    const exported = await api(app).get(
      `/api/travel/trips/${source.id}/export?format=JSON&includePhotos=true`,
    );
    expect(exported.status).toBe(200);
    const backup = JSON.parse(exported.text) as {
      format: string;
      places: unknown[];
      transports: Array<{ confirmationCode: string | null; priceMinor: number | null }>;
      activities: unknown[];
      meals: unknown[];
      notes: unknown[];
      stays: Array<{ confirmationCode: string | null; priceMinor: number | null }>;
      photos: Array<{ dataBase64: string }>;
      expenses: Array<{ title: string; amountMinor: number }>;
    };
    expect(backup.format).toBe('chpli2-travel-backup');
    expect(backup.places).toHaveLength(2);
    expect(backup.transports).toHaveLength(1);
    expect(backup.photos[0]?.dataBase64).toBeTruthy();
    expect(backup.expenses).toHaveLength(1);

    const privateExport = await api(app).get(
      `/api/travel/trips/${source.id}/export?format=JSON&includePhotos=false&hideConfirmations=true&hidePrices=true`,
    );
    const privateBackup = JSON.parse(privateExport.text) as typeof backup;
    expect(privateBackup.transports[0]).toMatchObject({
      confirmationCode: null,
      priceMinor: null,
    });
    expect(privateBackup.stays[0]).toMatchObject({
      confirmationCode: null,
      priceMinor: null,
    });
    expect(privateBackup.photos).toHaveLength(0);
    expect(privateBackup.expenses).toHaveLength(0);

    const itinerary = await api(app).get(
      `/api/travel/trips/${source.id}/export?format=ITINERARY`,
    );
    expect(itinerary.status).toBe(200);
    expect(itinerary.text).toContain('| Day | Date | Type | Title | Detail |');
    const memory = await api(app).get(
      `/api/travel/trips/${source.id}/export?format=MEMORY&includePhotos=true`,
    );
    expect(memory.status).toBe(200);
    expect(memory.text).toContain('## Photos');
    expect(memory.text).toContain('data:image/png;base64,');

    const pdf = await api(app).get(
      `/api/travel/trips/${source.id}/export?format=PDF&language=en&includePhotos=true&includeExpenses=true`,
    );
    expect(pdf.status, JSON.stringify(pdf.body)).toBe(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
    expect(pdf.headers['content-disposition']).toContain('.pdf');
    expect(Buffer.isBuffer(pdf.body)).toBe(true);
    const pdfBuffer = pdf.body as Buffer;
    expect(pdfBuffer.subarray(0, 5).toString()).toBe('%PDF-');
    const pdfText = execFileSync('pdftotext', ['-', '-'], {
      input: pdfBuffer,
      maxBuffer: 20 * 1024 * 1024,
    }).toString('utf8');
    expect(pdfText).toContain('Export source');
    expect(pdfText).toContain('Museum');
    expect(pdfText).toContain('Museum ticket');
    expect(pdfText).toContain('Photos');

    const privatePdf = await api(app).get(
      `/api/travel/trips/${source.id}/export?format=PDF&language=en&hidePrices=true`,
    );
    expect(privatePdf.status).toBe(200);
    const privateText = execFileSync('pdftotext', ['-', '-'], {
      input: privatePdf.body as Buffer,
      maxBuffer: 20 * 1024 * 1024,
    }).toString('utf8');
    expect(privateText).not.toContain('Museum ticket');

    const png = await api(app).get(
      `/api/travel/trips/${source.id}/export?format=PNG&language=en&includePhotos=false`,
    );
    expect(png.status).toBe(200);
    expect(png.headers['content-type']).toContain('image/png');
    expect(png.headers['content-disposition']).toContain('.png');
    const pngBuffer = png.body as Buffer;
    expect(pngBuffer.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect(pngBuffer.readUInt32BE(16)).toBe(960);
    expect(pngBuffer.readUInt32BE(20)).toBeGreaterThan(300);

    const target = await createTrip('Export target');
    const imported = await api(app)
      .post(`/api/travel/trips/${target.id}/imports`)
      .attach('file', Buffer.from(exported.text), 'backup.json');
    expect(imported.status, JSON.stringify(imported.body)).toBe(201);
    expect((imported.body as ImportBatchDto).preview.counts).toMatchObject({
      places: 2,
      transports: 1,
      activities: 1,
      meals: 1,
      notes: 1,
      stays: 1,
      photos: 1,
      expenses: 1,
    });
    const confirmed = await api(app).post(
      `/api/travel/imports/${(imported.body as ImportBatchDto).id}/confirm`,
    );
    expect(confirmed.status, JSON.stringify(confirmed.body)).toBe(200);
    const restored = (await api(app).get(`/api/travel/trips/${target.id}`)).body as TripDto;
    expect(restored.places).toHaveLength(2);
    expect(restored.transports).toHaveLength(1);
    expect(restored.activities).toHaveLength(1);
    expect(restored.meals).toHaveLength(1);
    expect(restored.notes).toHaveLength(1);
    expect(restored.stays).toHaveLength(1);
    expect(restored.photos).toHaveLength(1);
    expect(restored.expenses).toHaveLength(1);
    expect(restored.transports[0]?.syncToCalendar).toBe(false);
    expect((restored.photos[0] as PhotoDto).caption).toBeNull();
  });
});
