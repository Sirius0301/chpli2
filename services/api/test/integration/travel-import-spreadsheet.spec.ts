import * as XLSX from 'xlsx';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { ExpenseDto, ImportBatchDto, TripDto } from '@chpli2/shared';
import {
  api,
  createTestApp,
  migrateDeploy,
  registerTestUser,
  resetDatabase,
  setAuthToken,
} from '../helpers';

describe('Travel CSV/Excel import (integration)', () => {
  let app: INestApplication;
  let token = '';

  beforeAll(async () => {
    migrateDeploy();
    app = await createTestApp();
    await resetDatabase(app);
    token = (await registerTestUser(app, 'travel-spreadsheet-tester')).token;
  });

  afterAll(async () => {
    setAuthToken(token);
    await resetDatabase(app);
    await app.close();
  });

  async function createTrip(title: string): Promise<TripDto> {
    const response = await api(app)
      .post('/api/travel/trips')
      .send({
        title,
        startDate: '2026-12-01',
        endDate: '2026-12-03',
        budgetMinor: 500000,
        budgetCurrency: 'EUR',
      });
    expect(response.status).toBe(201);
    return response.body as TripDto;
  }

  it('imports CSV expense rows, uses trip currency fallback and rejects invalid rows', async () => {
    const trip = await createTrip('CSV expenses');
    const csv = Buffer.from(
      [
        'title,category,amount,currency,date,notes',
        'Lunch,餐饮,12.5,EUR,2026-12-02,Team lunch',
        'Taxi,交通,20,,2026-12-01,Airport',
      ].join('\n'),
    );
    const created = await api(app)
      .post(`/api/travel/trips/${trip.id}/imports`)
      .attach('file', csv, 'expenses.csv');
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const batch = created.body as ImportBatchDto;
    expect(batch).toMatchObject({
      sourceType: 'CSV',
      preview: {
        counts: { expenses: 2 },
        mapping: ['spreadsheet_expenses'],
      },
    });
    const confirmed = await api(app).post(`/api/travel/imports/${batch.id}/confirm`);
    expect(confirmed.status).toBe(200);
    expect(confirmed.body).toMatchObject({ status: 'IMPORTED', canUndo: true });
    const read = (await api(app).get(`/api/travel/trips/${trip.id}`)).body as TripDto;
    expect(read.expenses).toHaveLength(2);
    expect(read.expenses[0]).toMatchObject({
      title: 'Taxi',
      category: 'TRANSPORT',
      amountMinor: 2000,
      currency: 'EUR',
      date: '2026-12-01',
    });
    expect(read.expenses[1]).toMatchObject({
      title: 'Lunch',
      category: 'FOOD',
      amountMinor: 1250,
      currency: 'EUR',
      date: '2026-12-02',
    });

    const invalid = await api(app)
      .post(`/api/travel/trips/${trip.id}/imports`)
      .attach(
        'file',
        Buffer.from('title,amount,date\nLate,10,2027-01-01'),
        'invalid.csv',
      );
    expect(invalid.status).toBe(422);
  });

  it('imports Excel expense rows, including typed date cells', async () => {
    const trip = await createTrip('Excel expenses');
    const sheet = XLSX.utils.aoa_to_sheet(
      [
        ['title', 'category', 'amount', 'currency', 'date', 'notes'],
        ['Museum', '活动', 25, null, new Date(Date.UTC(2026, 11, 2)), 'Ticket'],
      ],
      { cellDates: true },
    );
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'Expenses');
    const excel = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
    const created = await api(app)
      .post(`/api/travel/trips/${trip.id}/imports`)
      .attach('file', excel, 'expenses.xlsx');
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const batch = created.body as ImportBatchDto;
    expect(batch.sourceType).toBe('EXCEL');
    expect(batch.preview.counts.expenses).toBe(1);
    await api(app).post(`/api/travel/imports/${batch.id}/confirm`).expect(200);
    const read = (await api(app).get(`/api/travel/trips/${trip.id}`)).body as TripDto;
    const expense = read.expenses[0] as ExpenseDto;
    expect(expense).toMatchObject({
      title: 'Museum',
      category: 'ACTIVITY',
      amountMinor: 2500,
      currency: 'EUR',
      date: '2026-12-02',
    });
  });
});
