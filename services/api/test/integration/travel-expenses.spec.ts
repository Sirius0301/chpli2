import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { ExpenseDto, TripDto } from '@chpli2/shared';
import {
  api,
  createTestApp,
  migrateDeploy,
  registerTestUser,
  resetDatabase,
  setAuthToken,
} from '../helpers';

/** Expense CRUD, validation, date guard and user isolation. */
describe('Travel expenses (integration)', () => {
  let app: INestApplication;
  let firstToken = '';
  let tripId = '';

  beforeAll(async () => {
    migrateDeploy();
    app = await createTestApp();
    await resetDatabase(app);
    firstToken = (await registerTestUser(app, 'travel-expense-tester')).token;
    const trip = await api(app)
      .post('/api/travel/trips')
      .send({ title: 'Expense fixture', startDate: '2026-12-01', endDate: '2026-12-03' });
    tripId = (trip.body as TripDto).id;
  });

  afterAll(async () => {
    setAuthToken(firstToken);
    await resetDatabase(app);
    await app.close();
  });

  it('creates, updates, lists and deletes expenses with integer minor units', async () => {
    const created = await api(app).post(`/api/travel/trips/${tripId}/expenses`).send({
      title: 'Lunch',
      category: 'FOOD',
      amountMinor: 1250,
      currency: 'EUR',
      date: '2026-12-02',
      notes: 'Noodles',
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    expect(created.body).toMatchObject({
      title: 'Lunch',
      category: 'FOOD',
      amountMinor: 1250,
      currency: 'EUR',
      date: '2026-12-02',
    });
    const expense = created.body as ExpenseDto;
    const updated = await api(app)
      .patch(`/api/travel/expenses/${expense.id}`)
      .send({ amountMinor: 1500, category: 'OTHER', notes: null });
    expect(updated.status).toBe(200);
    expect(updated.body).toMatchObject({ amountMinor: 1500, category: 'OTHER', notes: null });
    const trip = (await api(app).get(`/api/travel/trips/${tripId}`)).body as TripDto;
    expect(trip.expenses).toHaveLength(1);
    await api(app).delete(`/api/travel/expenses/${expense.id}`).expect(204);
    expect(((await api(app).get(`/api/travel/trips/${tripId}`)).body as TripDto).expenses).toHaveLength(0);
  });

  it('validates dates, amounts, categories and owns expenses', async () => {
    const outside = await api(app).post(`/api/travel/trips/${tripId}/expenses`).send({
      title: 'Outside',
      category: 'FOOD',
      amountMinor: 100,
      currency: 'EUR',
      date: '2026-12-09',
    });
    expect(outside.status).toBe(400);
    const badCategory = await api(app).post(`/api/travel/trips/${tripId}/expenses`).send({
      title: 'Bad category',
      category: 'UNKNOWN',
      amountMinor: 100,
      currency: 'EUR',
      date: '2026-12-02',
    });
    expect(badCategory.status).toBe(400);
    const negative = await api(app).post(`/api/travel/trips/${tripId}/expenses`).send({
      title: 'Negative',
      category: 'FOOD',
      amountMinor: -1,
      currency: 'EUR',
      date: '2026-12-02',
    });
    expect(negative.status).toBe(400);
    const expense = (
      await api(app).post(`/api/travel/trips/${tripId}/expenses`).send({
        title: 'Guard',
        category: 'FOOD',
        amountMinor: 100,
        currency: 'EUR',
        date: '2026-12-03',
      })
    ).body as ExpenseDto;
    const shrink = await api(app)
      .patch(`/api/travel/trips/${tripId}`)
      .send({ endDate: '2026-12-02' });
    expect(shrink.status).toBe(400);

    await registerTestUser(app, 'travel-expense-other');
    expect((await api(app).patch(`/api/travel/expenses/${expense.id}`).send({ title: 'Hijack' })).status).toBe(404);
    expect((await api(app).delete(`/api/travel/expenses/${expense.id}`)).status).toBe(404);
    setAuthToken(firstToken);
    const missing = await api(app).patch('/api/travel/expenses/missing').send({ title: 'x' });
    expect(missing.status).toBe(404);
    expect(missing.body).toMatchObject({ errorCode: 'EXPENSE_NOT_FOUND' });
  });
});
