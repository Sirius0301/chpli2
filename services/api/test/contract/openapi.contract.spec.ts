import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import {
  api,
  createTestApp,
  migrateDeploy,
  registerTestUser,
  resetDatabase,
  waitFor,
} from '../helpers';

const SNAPSHOT_PATH = resolve(__dirname, '../contracts/openapi.snapshot.json');

// A small OpenAPI schema validator (subset: type, required, properties,
// items, nullable, enum, $ref) used to check live responses against the
// schemas declared in the OpenAPI document.
type Schema = Record<string, unknown> & {
  type?: string;
  required?: string[];
  properties?: Record<string, Schema>;
  items?: Schema;
  nullable?: boolean;
  enum?: unknown[];
  $ref?: string;
};

function validateAgainstSchema(
  value: unknown,
  schema: Schema | undefined,
  schemas: Record<string, Schema>,
  path: string,
): void {
  if (!schema) return;
  if (schema.$ref) {
    const refName = schema.$ref.replace('#/components/schemas/', '');
    const resolved = schemas[refName];
    if (!resolved) throw new Error(`${path}: unresolvable ref ${schema.$ref}`);
    validateAgainstSchema(value, resolved, schemas, path);
    return;
  }
  if (value === null) {
    if (schema.nullable) return;
    throw new Error(`${path}: unexpected null`);
  }
  switch (schema.type) {
    case 'string':
      if (typeof value !== 'string') throw new Error(`${path}: expected string`);
      if (schema.enum && !schema.enum.includes(value)) {
        throw new Error(`${path}: value ${String(value)} not in enum`);
      }
      break;
    case 'integer':
    case 'number':
      if (typeof value !== 'number') throw new Error(`${path}: expected number`);
      break;
    case 'boolean':
      if (typeof value !== 'boolean') throw new Error(`${path}: expected boolean`);
      break;
    case 'array':
      if (!Array.isArray(value)) throw new Error(`${path}: expected array`);
      for (const [i, item] of value.entries()) {
        validateAgainstSchema(item, schema.items, schemas, `${path}[${i}]`);
      }
      break;
    case 'object': {
      if (typeof value !== 'object' || Array.isArray(value)) {
        throw new Error(`${path}: expected object`);
      }
      const record = value as Record<string, unknown>;
      for (const requiredKey of schema.required ?? []) {
        if (!(requiredKey in record)) {
          throw new Error(`${path}: missing required property ${requiredKey}`);
        }
      }
      for (const [key, propSchema] of Object.entries(schema.properties ?? {})) {
        if (key in record) {
          validateAgainstSchema(record[key], propSchema, schemas, `${path}.${key}`);
        }
      }
      break;
    }
  }
}

interface OpenApiDoc {
  components: { schemas: Record<string, Schema> };
  paths: Record<string, unknown>;
}

const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAKklEQVR4nGP8//8/AzGAiShVDAwM/0kBI0Datm0bIcDIyEiCu0eNBgIAAP//w9keAWU54LEAAAAASUVORK5CYII=';

describe('OpenAPI contract', () => {
  let app: INestApplication;
  let doc: OpenApiDoc;
  let schemas: Record<string, Schema>;

  beforeAll(async () => {
    migrateDeploy();
    app = await createTestApp();
    await resetDatabase(app);
    await registerTestUser(app, 'contract-tester');

    const res = await api(app).get('/api/docs-json');
    expect(res.status).toBe(200);
    doc = res.body as OpenApiDoc;
    schemas = doc.components.schemas;
  });

  afterAll(async () => {
    await resetDatabase(app);
    await app.close();
  });

  it('serves the OpenAPI JSON document with all main endpoints', () => {
    for (const route of [
      '/api/travel/trips',
      '/api/travel/trips/{id}',
      '/api/travel/trips/{id}/places',
      '/api/travel/places/{id}',
      '/api/travel/trips/{id}/transports',
      '/api/travel/transports/{id}',
      '/api/travel/trips/{id}/activities',
      '/api/travel/activities/{id}',
      '/api/travel/trips/{id}/meals',
      '/api/travel/meals/{id}',
      '/api/travel/trips/{id}/notes',
      '/api/travel/notes/{id}',
      '/api/travel/trips/{id}/stays',
      '/api/travel/stays/{id}',
      '/api/travel/trips/{id}/photos',
      '/api/travel/photos/{id}',
      '/api/travel/photos/{id}/file',
      '/api/travel/photos/recent',
      '/api/travel/trips/{id}/expenses',
      '/api/travel/expenses/{id}',
      '/api/travel/trips/{id}/imports',
      '/api/travel/imports/{id}/confirm',
      '/api/travel/trips/{id}/export',
      '/api/calendar/calendars',
      '/api/calendar/calendars/{id}',
      '/api/calendar/events',
      '/api/calendar/events/{id}',
      '/api/calendar/events/{id}/reminders',
      '/api/calendar/reminders/due',
      '/api/calendar/holidays',
      '/api/calendar/travel-events',
      '/api/memos',
      '/api/memos/{id}',
      '/api/memos/{id}/completion',
      '/api/memos/tags',
      '/api/memos/{id}/images',
      '/api/memos/{id}/images/{imageId}',
      '/api/memos/images/{imageId}/file',
      '/api/notes',
      '/api/notes/{id}',
      '/api/notes/tags',
      '/api/notes/{id}/backlinks',
      '/api/notes/{id}/versions',
      '/api/notes/{id}/versions/{seq}/restore',
      '/api/notes/{id}/images',
      '/api/notes/{id}/images/{imageId}',
      '/api/notes/images/{imageId}/file',
      '/api/bookmarks',
      '/api/bookmarks/{id}',
      '/api/bookmarks/{id}/click',
      '/api/bookmarks/{id}/cover',
      '/api/bookmarks/{id}/cover/file',
      '/api/goals',
      '/api/goals/{id}',
      '/api/goals/{id}/milestones',
      '/api/goals/{goalId}/milestones/{milestoneId}',
      '/api/goals/{id}/links',
      '/api/goals/{id}/links/{linkId}',
      '/api/skills',
      '/api/skills/{id}',
      '/api/skills/{id}/links',
      '/api/skills/{id}/links/{linkId}',
      '/api/reviews',
      '/api/reviews/{id}',
      '/api/reviews/{id}/links',
      '/api/reviews/{id}/links/{linkId}',
      '/api/reviews/{id}/schedule-next-memo',
      '/api/life-folder/categories',
      '/api/life-folder/categories/{id}',
      '/api/life-folder/templates',
      '/api/life-folder/documents',
      '/api/life-folder/documents/{id}',
      '/api/life-folder/documents/{id}/file',
    ]) {
      expect(doc.paths, `missing route ${route}`).toHaveProperty(route);
    }
  });

  it('matches the committed OpenAPI snapshot', () => {
    const serialized = `${JSON.stringify(doc, null, 2)}\n`;
    if (!existsSync(SNAPSHOT_PATH)) {
      writeFileSync(SNAPSHOT_PATH, serialized);
    }
    expect(readFileSync(SNAPSHOT_PATH, 'utf8')).toBe(serialized);
  });

  it('live responses conform to the declared schemas', async () => {
    const tripRes = await api(app)
      .post('/api/travel/trips')
      .send({ title: 'Contract trip', startDate: '2026-12-01', endDate: '2026-12-03' });
    expect(tripRes.status).toBe(201);
    validateAgainstSchema(tripRes.body, schemas.TripDto, schemas, '$');

    const countryRes = await api(app)
      .post(`/api/travel/trips/${tripRes.body.id}/places`)
      .send({ level: 'COUNTRY', name: 'Contractland', timezone: 'Europe/Berlin' });
    expect(countryRes.status).toBe(201);
    validateAgainstSchema(countryRes.body, schemas.TripPlaceDto, schemas, '$');

    const berlinRes = await api(app)
      .post(`/api/travel/trips/${tripRes.body.id}/places`)
      .send({
        level: 'CITY',
        parentId: countryRes.body.id,
        name: 'Berlin',
        timezone: 'Europe/Berlin',
      });
    expect(berlinRes.status).toBe(201);
    validateAgainstSchema(berlinRes.body, schemas.TripPlaceDto, schemas, '$');

    const munichRes = await api(app)
      .post(`/api/travel/trips/${tripRes.body.id}/places`)
      .send({
        level: 'CITY',
        parentId: countryRes.body.id,
        name: 'Munich',
        timezone: 'Europe/Berlin',
      });
    expect(munichRes.status).toBe(201);
    validateAgainstSchema(munichRes.body, schemas.TripPlaceDto, schemas, '$');

    const transportRes = await api(app)
      .post(`/api/travel/trips/${tripRes.body.id}/transports`)
      .send({
        mode: 'TRAIN',
        origin: { level: 'CITY', id: berlinRes.body.id },
        destination: { level: 'CITY', id: munichRes.body.id },
        plannedDepartureAt: '2026-12-01T09:30:00+01:00',
        plannedArrivalAt: '2026-12-01T11:45:00+01:00',
      });
    expect(transportRes.status).toBe(201);
    validateAgainstSchema(transportRes.body, schemas.TransportDto, schemas, '$');

    const activityRes = await api(app)
      .post(`/api/travel/trips/${tripRes.body.id}/activities`)
      .send({
        title: 'Contract activity',
        date: '2026-12-02',
        timeSlot: 'AFTERNOON',
        locationPlaceId: berlinRes.body.id,
      });
    expect(activityRes.status).toBe(201);
    validateAgainstSchema(activityRes.body, schemas.ActivityDto, schemas, '$');

    const mealRes = await api(app)
      .post(`/api/travel/trips/${tripRes.body.id}/meals`)
      .send({
        restaurant: 'Contract restaurant',
        mealType: 'DINNER',
        date: '2026-12-02',
        timeSlot: '19:30',
        dishes: ['Noodles'],
      });
    expect(mealRes.status).toBe(201);
    validateAgainstSchema(mealRes.body, schemas.MealDto, schemas, '$');

    const tripNoteRes = await api(app)
      .post(`/api/travel/trips/${tripRes.body.id}/notes`)
      .send({ title: 'Contract trip note', body: '# note', date: '2026-12-02', tags: ['c'] });
    expect(tripNoteRes.status).toBe(201);
    validateAgainstSchema(tripNoteRes.body, schemas.TripNoteDto, schemas, '$');

    const stayRes = await api(app)
      .post(`/api/travel/trips/${tripRes.body.id}/stays`)
      .send({
        name: 'Contract hotel',
        checkInDate: '2026-12-01',
        checkOutDate: '2026-12-02',
        roomType: 'Double',
      });
    expect(stayRes.status).toBe(201);
    validateAgainstSchema(stayRes.body, schemas.StayDto, schemas, '$');

    const photoRes = await api(app)
      .post(`/api/travel/trips/${tripRes.body.id}/photos`)
      .field('id', '30000000-0000-4000-8000-000000000001')
      .attach('file', Buffer.from(PNG_BASE64, 'base64'), 'contract.png');
    expect(photoRes.status).toBe(201);
    validateAgainstSchema(photoRes.body, schemas.PhotoDto, schemas, '$');

    const recentRes = await api(app).get('/api/travel/photos/recent');
    expect(recentRes.status).toBe(200);
    validateAgainstSchema(recentRes.body, { type: 'array', items: schemas.RecentPhotoDto }, schemas, '$');

    const expenseRes = await api(app)
      .post(`/api/travel/trips/${tripRes.body.id}/expenses`)
      .send({
        title: 'Contract lunch',
        category: 'FOOD',
        amountMinor: 1200,
        currency: 'EUR',
        date: '2026-12-02',
      });
    expect(expenseRes.status).toBe(201);
    validateAgainstSchema(expenseRes.body, schemas.ExpenseDto, schemas, '$');

    const importRes = await api(app)
      .post(`/api/travel/trips/${tripRes.body.id}/imports`)
      .attach('file', Buffer.from('Day 1: Contract note\nMuseum visit'), 'contract.md');
    expect(importRes.status).toBe(201);
    validateAgainstSchema(importRes.body, schemas.ImportBatchDto, schemas, '$');
    const confirmRes = await api(app).post(`/api/travel/imports/${importRes.body.id}/confirm`);
    expect(confirmRes.status).toBe(200);
    validateAgainstSchema(confirmRes.body, schemas.ImportBatchDto, schemas, '$');

    const exportRes = await api(app).get(
      `/api/travel/trips/${tripRes.body.id}/export?format=JSON&includePhotos=true`,
    );
    expect(exportRes.status).toBe(200);
    expect(exportRes.headers['content-disposition']).toContain('attachment');

    const tripGet = await api(app).get(`/api/travel/trips/${tripRes.body.id}`);
    validateAgainstSchema(tripGet.body, schemas.TripDto, schemas, '$');
    validateAgainstSchema(
      tripGet.body.activities,
      { type: 'array', items: schemas.ActivityDto },
      schemas,
      '$',
    );
    validateAgainstSchema(
      tripGet.body.meals,
      { type: 'array', items: schemas.MealDto },
      schemas,
      '$',
    );
    validateAgainstSchema(
      tripGet.body.notes,
      { type: 'array', items: schemas.TripNoteDto },
      schemas,
      '$',
    );
    validateAgainstSchema(
      tripGet.body.stays,
      { type: 'array', items: schemas.StayDto },
      schemas,
      '$',
    );
    validateAgainstSchema(
      tripGet.body.photos,
      { type: 'array', items: schemas.PhotoDto },
      schemas,
      '$',
    );
    validateAgainstSchema(
      tripGet.body.expenses,
      { type: 'array', items: schemas.ExpenseDto },
      schemas,
      '$',
    );
    validateAgainstSchema(tripGet.body.days, { type: 'array', items: schemas.TripDayDto }, schemas, '$');

    const tripList = await api(app).get('/api/travel/trips');
    expect(tripList.status).toBe(200);
    validateAgainstSchema(
      tripList.body,
      { type: 'array', items: schemas.TripSummaryDto },
      schemas,
      '$',
    );

    await waitFor(
      async () => (await api(app).get('/api/calendar/travel-events')).body.length === 1,
    );
    const events = await api(app).get('/api/calendar/travel-events');
    validateAgainstSchema(
      events.body,
      { type: 'array', items: schemas.CalendarEventDto },
      schemas,
      '$',
    );

    // Error bodies follow the ApiErrorBody contract.
    const err = await api(app).get('/api/travel/trips/missing');
    expect(err.status).toBe(404);
    validateAgainstSchema(
      err.body,
      {
        type: 'object',
        required: ['statusCode', 'message', 'errorCode'],
        properties: {
          statusCode: { type: 'integer' },
          message: { type: 'string' },
          errorCode: { type: 'string' },
        },
      },
      schemas,
      '$',
    );

    // M1: memo responses conform to the declared MemoDto schema.
    const memoRes = await api(app)
      .post('/api/memos')
      .send({ id: crypto.randomUUID(), title: 'Contract memo', date: '2026-11-12' });
    expect(memoRes.status).toBe(201);
    validateAgainstSchema(memoRes.body, schemas.MemoDto, schemas, '$');

    const memoList = await api(app).get('/api/memos?from=2026-11-01&to=2026-11-30');
    expect(memoList.status).toBe(200);
    validateAgainstSchema(memoList.body, { type: 'array', items: schemas.MemoDto }, schemas, '$');

    const memoCompleted = await api(app)
      .put(`/api/memos/${memoRes.body.id}/completion`)
      .send({ date: '2026-11-12', completed: true });
    expect(memoCompleted.status).toBe(200);
    validateAgainstSchema(memoCompleted.body, schemas.MemoDto, schemas, '$');

    // M2: tag aggregate endpoint follows the TagCountDto schema.
    const memoWithTags = await api(app)
      .post('/api/memos')
      .send({
        id: crypto.randomUUID(),
        title: 'Tagged contract memo',
        date: '2026-11-12',
        tags: ['contract'],
      });
    expect(memoWithTags.status).toBe(201);
    const tagCounts = await api(app).get('/api/memos/tags');
    expect(tagCounts.status).toBe(200);
    validateAgainstSchema(tagCounts.body, { type: 'array', items: schemas.TagCountDto }, schemas, '$');

    // M3: image metadata follows MemoImageDto; the file body streams back.
    const PNG_BYTES = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    );
    const imageId = crypto.randomUUID();
    const imageRes = await api(app)
      .post(`/api/memos/${memoRes.body.id}/images`)
      .field('id', imageId)
      .attach('file', PNG_BYTES, 'contract.png');
    expect(imageRes.status).toBe(201);
    validateAgainstSchema(imageRes.body, schemas.MemoImageDto, schemas, '$');

    const imageList = await api(app).get(`/api/memos/${memoRes.body.id}/images`);
    expect(imageList.status).toBe(200);
    validateAgainstSchema(imageList.body, { type: 'array', items: schemas.MemoImageDto }, schemas, '$');

    const file = await api(app).get(`/api/memos/images/${imageId}/file`);
    expect(file.status).toBe(200);
    expect(Buffer.compare(file.body as Buffer, PNG_BYTES)).toBe(0);

    // N1: note responses conform to the declared NoteDto schema.
    const noteRes = await api(app)
      .post('/api/notes')
      .send({ id: crypto.randomUUID(), title: 'Contract note', body: '# hi', tags: ['c'] });
    expect(noteRes.status).toBe(201);
    validateAgainstSchema(noteRes.body, schemas.NoteDto, schemas, '$');

    const noteList = await api(app).get('/api/notes');
    expect(noteList.status).toBe(200);
    validateAgainstSchema(noteList.body, { type: 'array', items: schemas.NoteDto }, schemas, '$');

    const noteTags = await api(app).get('/api/notes/tags');
    expect(noteTags.status).toBe(200);
    validateAgainstSchema(noteTags.body, { type: 'array', items: schemas.TagCountDto }, schemas, '$');

    // N2: backlinks, versions and note images conform to their schemas.
    const linked = await api(app)
      .post('/api/notes')
      .send({ id: crypto.randomUUID(), title: 'Linker', body: `see [[${noteRes.body.id}]]` });
    expect(linked.status).toBe(201);

    const backlinks = await api(app).get(`/api/notes/${noteRes.body.id}/backlinks`);
    expect(backlinks.status).toBe(200);
    validateAgainstSchema(backlinks.body, { type: 'array', items: schemas.NoteSummaryDto }, schemas, '$');

    const versions = await api(app).get(`/api/notes/${noteRes.body.id}/versions`);
    expect(versions.status).toBe(200);
    validateAgainstSchema(versions.body, { type: 'array', items: schemas.NoteVersionDto }, schemas, '$');

    const noteImageId = crypto.randomUUID();
    const noteImageRes = await api(app)
      .post(`/api/notes/${noteRes.body.id}/images`)
      .field('id', noteImageId)
      .attach('file', PNG_BYTES, 'note.png');
    expect(noteImageRes.status).toBe(201);
    validateAgainstSchema(noteImageRes.body, schemas.NoteImageDto, schemas, '$');

    const noteImageFile = await api(app).get(`/api/notes/images/${noteImageId}/file`);
    expect(noteImageFile.status).toBe(200);
    expect(Buffer.compare(noteImageFile.body as Buffer, PNG_BYTES)).toBe(0);

    // B1: bookmark responses conform to BookmarkDto; click and cover flow.
    const bmRes = await api(app)
      .post('/api/bookmarks')
      .send({ id: crypto.randomUUID(), title: 'Contract bookmark', url: 'https://example.com/c' });
    expect(bmRes.status).toBe(201);
    validateAgainstSchema(bmRes.body, schemas.BookmarkDto, schemas, '$');

    const bmList = await api(app).get('/api/bookmarks?sort=clicks');
    expect(bmList.status).toBe(200);
    validateAgainstSchema(bmList.body, { type: 'array', items: schemas.BookmarkDto }, schemas, '$');

    const bmClick = await api(app).post(`/api/bookmarks/${bmRes.body.id}/click`);
    expect(bmClick.status).toBe(201);
    validateAgainstSchema(bmClick.body, schemas.BookmarkDto, schemas, '$');

    const bmCover = await api(app)
      .put(`/api/bookmarks/${bmRes.body.id}/cover`)
      .attach('file', PNG_BYTES, 'cover.png');
    expect(bmCover.status).toBe(200);
    validateAgainstSchema(bmCover.body, schemas.BookmarkDto, schemas, '$');

    const bmCoverFile = await api(app).get(`/api/bookmarks/${bmRes.body.id}/cover/file`);
    expect(bmCoverFile.status).toBe(200);
    expect(Buffer.compare(bmCoverFile.body as Buffer, PNG_BYTES)).toBe(0);

    // G1: goal responses conform to GoalDto with derived progress and links.
    const goalRes = await api(app)
      .post('/api/goals')
      .send({ id: crypto.randomUUID(), title: 'Contract goal', targetDate: '2027-01-01' });
    expect(goalRes.status).toBe(201);
    validateAgainstSchema(goalRes.body, schemas.GoalDto, schemas, '$');

    const goalWithMs = await api(app)
      .post(`/api/goals/${goalRes.body.id}/milestones`)
      .send({ id: crypto.randomUUID(), title: 'M1' });
    expect(goalWithMs.status).toBe(201);
    validateAgainstSchema(goalWithMs.body, schemas.GoalDto, schemas, '$');

    const goalLinked = await api(app)
      .put(`/api/goals/${goalRes.body.id}/links`)
      .send({ module: 'notes', refId: noteRes.body.id });
    expect(goalLinked.status).toBe(200);
    validateAgainstSchema(goalLinked.body, schemas.GoalDto, schemas, '$');
    expect(goalLinked.body.links[0].title).toBe('Contract note');

    // G2: skills and reviews conform to their schemas; schedule is idempotent.
    const skillRes = await api(app)
      .post('/api/skills')
      .send({ id: crypto.randomUUID(), name: 'Contract skill', level: 2 });
    expect(skillRes.status).toBe(201);
    validateAgainstSchema(skillRes.body, schemas.SkillDto, schemas, '$');

    const reviewRes = await api(app)
      .post('/api/reviews')
      .send({ id: crypto.randomUUID(), title: 'Contract review' });
    expect(reviewRes.status).toBe(201);
    validateAgainstSchema(reviewRes.body, schemas.ReviewDto, schemas, '$');

    const today = new Date().toISOString().slice(0, 10);
    const next = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
    const scheduled = await api(app)
      .post(`/api/reviews/${reviewRes.body.id}/schedule-next-memo`)
      .send({ date: next });
    expect(scheduled.status).toBe(201);
    validateAgainstSchema(scheduled.body, schemas.ReviewDto, schemas, '$');
    expect(scheduled.body.nextMemoDate).toBe(next);
    void today;

    // L1: life-folder categories/templates/documents conform to their schemas.
    const lfCategories = await api(app).get('/api/life-folder/categories');
    expect(lfCategories.status).toBe(200);
    validateAgainstSchema(lfCategories.body, { type: 'array', items: schemas.CategoryDto }, schemas, '$');

    const lfTemplates = await api(app).get('/api/life-folder/templates');
    expect(lfTemplates.status).toBe(200);
    validateAgainstSchema(lfTemplates.body, { type: 'array', items: schemas.TemplateDto }, schemas, '$');

    const PDF = Buffer.from(
      '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 100 100]>>endobj\nxref\n0 4\n0000000000 65535 f \ntrailer<</Size 4/Root 1 0 R>>\nstartxref\n0\n%%EOF',
      'ascii',
    );
    const lfDoc = await api(app)
      .post('/api/life-folder/documents')
      .field('id', crypto.randomUUID())
      .field('title', 'Contract PDF')
      .field('categoryId', 'lf-cat-identity')
      .attach('file', PDF, 'contract.pdf');
    expect(lfDoc.status).toBe(201);
    validateAgainstSchema(lfDoc.body, schemas.DocumentDto, schemas, '$');
    expect(lfDoc.body.sensitive).toBe(true);

    const lfDocs = await api(app).get('/api/life-folder/documents?category_id=lf-cat-identity');
    expect(lfDocs.status).toBe(200);
    validateAgainstSchema(lfDocs.body, { type: 'array', items: schemas.DocumentDto }, schemas, '$');

    const lfFile = await api(app).get(`/api/life-folder/documents/${lfDoc.body.id}/file`);
    expect(lfFile.status).toBe(200);
    expect(Buffer.compare(lfFile.body as Buffer, PDF)).toBe(0);
  });
});
