import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { ExpenseDto, TripDto, TripExchangeRatesDto } from '@chpli2/shared';
import {
  api,
  createTestApp,
  migrateDeploy,
  registerTestUser,
  resetDatabase,
  setAuthToken,
} from '../helpers';
import { TravelExchangeRatesService } from '../../src/travel/travel-exchange-rates.service';

describe('Travel exchange rates (integration)', () => {
  let app: INestApplication;
  let token = '';

  beforeAll(async () => {
    migrateDeploy();
    app = await createTestApp();
    await resetDatabase(app);
    token = (await registerTestUser(app, 'travel-rates-tester')).token;
  });

  afterAll(async () => {
    vi.unstubAllGlobals();
    setAuthToken(token);
    await resetDatabase(app);
    await app.close();
  });

  async function createTrip(title: string): Promise<TripDto> {
    const response = await api(app).post('/api/travel/trips').send({
      title,
      startDate: '2026-12-01',
      endDate: '2026-12-03',
      budgetMinor: 100000,
      budgetCurrency: 'EUR',
    });
    expect(response.status).toBe(201);
    return response.body as TripDto;
  }

  it('saves manual conversion snapshots and recalculates from the saved rate when the amount changes', async () => {
    const trip = await createTrip('Manual rates');
    const setRate = await api(app)
      .put(`/api/travel/trips/${trip.id}/exchange-rates/USD`)
      .send({ rate: 0.9 });
    expect(setRate.status).toBe(200);
    expect(setRate.body).toMatchObject({ currency: 'USD', baseCurrency: 'EUR', rate: 0.9, source: 'MANUAL' });

    const created = await api(app)
      .post(`/api/travel/trips/${trip.id}/expenses`)
      .send({
        title: 'Hotel deposit',
        category: 'LODGING',
        amountMinor: 10000,
        currency: 'USD',
        date: '2026-12-02',
      });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const expense = created.body as ExpenseDto;
    expect(expense).toMatchObject({
      amountMinor: 10000,
      currency: 'USD',
      baseCurrency: 'EUR',
      baseAmountMinor: 9000,
      exchangeRate: 0.9,
      rateSource: 'MANUAL',
    });
    const snapshotAt = expense.rateAt;

    const titleOnly = await api(app)
      .patch(`/api/travel/expenses/${expense.id}`)
      .send({ title: 'Hotel deposit final' });
    expect(titleOnly.status).toBe(200);
    expect(titleOnly.body).toMatchObject({ baseAmountMinor: 9000, rateAt: snapshotAt });

    const amountChanged = await api(app)
      .patch(`/api/travel/expenses/${expense.id}`)
      .send({ amountMinor: 20000 });
    expect(amountChanged.status).toBe(200);
    expect(amountChanged.body).toMatchObject({ baseAmountMinor: 18000, exchangeRate: 0.9 });

    const rates = (await api(app).get(`/api/travel/trips/${trip.id}/exchange-rates`)).body as TripExchangeRatesDto;
    expect(rates.baseCurrency).toBe('EUR');
    expect(rates.rates[0]).toMatchObject({
      currency: 'USD',
      baseCurrency: 'EUR',
      rate: 0.9,
      source: 'MANUAL',
    });

    const changedBase = await api(app)
      .patch(`/api/travel/trips/${trip.id}`)
      .send({ budgetCurrency: 'CNY' });
    expect(changedBase.status).toBe(200);
    const afterBase = (await api(app).get(`/api/travel/trips/${trip.id}`)).body as TripDto;
    expect(afterBase.expenses[0]).toMatchObject({
      baseCurrency: null,
      baseAmountMinor: null,
      exchangeRate: null,
      rateSource: null,
      rateAt: null,
    });
  });

  it('uses a cached online rate by default and manual rates take precedence', async () => {
    const trip = await createTrip('Online rates');
    const ratesService = app.get(TravelExchangeRatesService);
    ratesService.clearOnlineCache();
    const fetchMock = vi.fn(async () => {
      return new Response(JSON.stringify({ rates: { EUR: 0.25 } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const first = await api(app)
      .post(`/api/travel/trips/${trip.id}/expenses`)
      .send({
        title: 'Online converted',
        category: 'ACTIVITY',
        amountMinor: 10000,
        currency: 'USD',
        date: '2026-12-01',
      });
    expect(first.status, JSON.stringify(first.body)).toBe(201);
    expect(first.body).toMatchObject({
      baseCurrency: 'EUR',
      baseAmountMinor: 2500,
      exchangeRate: 0.25,
      rateSource: 'ONLINE',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const second = await api(app)
      .post(`/api/travel/trips/${trip.id}/expenses`)
      .send({
        title: 'Cached converted',
        category: 'ACTIVITY',
        amountMinor: 10000,
        currency: 'USD',
        date: '2026-12-01',
      });
    expect(second.status).toBe(201);
    expect(second.body).toMatchObject({ baseAmountMinor: 2500, rateSource: 'ONLINE' });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await api(app).put(`/api/travel/trips/${trip.id}/exchange-rates/USD`).send({ rate: 0.5 }).expect(200);
    const manual = await api(app)
      .post(`/api/travel/trips/${trip.id}/expenses`)
      .send({
        title: 'Manual precedence',
        category: 'ACTIVITY',
        amountMinor: 10000,
        currency: 'USD',
        date: '2026-12-01',
      });
    expect(manual.status).toBe(201);
    expect(manual.body).toMatchObject({
      baseAmountMinor: 5000,
      exchangeRate: 0.5,
      rateSource: 'MANUAL',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});
