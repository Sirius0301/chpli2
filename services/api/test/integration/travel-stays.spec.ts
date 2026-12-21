import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { StayDto, TripDto, TripPlaceDto } from '@chpli2/shared';
import {
  api,
  createTestApp,
  migrateDeploy,
  registerTestUser,
  resetDatabase,
  setAuthToken,
} from '../helpers';

interface Fixture {
  trip: TripDto;
  place: TripPlaceDto;
}

/** Stay CRUD, date-order validation, trip-range guard and data ownership. */
describe('Travel stays (integration)', () => {
  let app: INestApplication;
  let firstToken = '';

  beforeAll(async () => {
    migrateDeploy();
    app = await createTestApp();
    await resetDatabase(app);
    firstToken = (await registerTestUser(app, 'travel-stay-tester')).token;
  });

  afterAll(async () => {
    setAuthToken(firstToken);
    await resetDatabase(app);
    await app.close();
  });

  async function createFixture(title = 'Stay fixture'): Promise<Fixture> {
    const tripRes = await api(app)
      .post('/api/travel/trips')
      .send({ title, startDate: '2026-12-01', endDate: '2026-12-03' });
    expect(tripRes.status).toBe(201);
    const trip = tripRes.body as TripDto;
    const country = (
      await api(app)
        .post(`/api/travel/trips/${trip.id}/places`)
        .send({ level: 'COUNTRY', name: 'Germany', timezone: 'Europe/Berlin' })
    ).body as TripPlaceDto;
    const city = (
      await api(app)
        .post(`/api/travel/trips/${trip.id}/places`)
        .send({ level: 'CITY', parentId: country.id, name: 'Berlin', timezone: 'Europe/Berlin' })
    ).body as TripPlaceDto;
    const place = (
      await api(app)
        .post(`/api/travel/trips/${trip.id}/places`)
        .send({ level: 'LOCATION', parentId: city.id, name: 'Berlin Hbf' })
    ).body as TripPlaceDto;
    return { trip, place };
  }

  it('creates, updates, lists and deletes a stay', async () => {
    const { trip, place } = await createFixture();
    const stayRes = await api(app)
      .post(`/api/travel/trips/${trip.id}/stays`)
      .send({
        name: 'Hotel Central',
        locationPlaceId: place.id,
        address: 'Berlin',
        checkInDate: '2026-12-01',
        checkOutDate: '2026-12-03',
        roomType: 'Double',
        bookingPlatform: 'Booking',
        confirmationCode: 'ABC123',
        priceMinor: 32000,
        priceCurrency: 'EUR',
        cancellationPolicy: 'Free cancellation',
        actualCheckInDate: '2026-12-01',
        actualCheckOutDate: '2026-12-02',
        rating: 4.5,
        notes: 'Late check-in',
        actualNotes: 'Friendly staff',
      });
    expect(stayRes.status, JSON.stringify(stayRes.body)).toBe(201);
    const stay = stayRes.body as StayDto;
    expect(stay).toMatchObject({
      name: 'Hotel Central',
      checkInDate: '2026-12-01',
      checkOutDate: '2026-12-03',
      roomType: 'Double',
      priceMinor: 32000,
      actualCheckOutDate: '2026-12-02',
      rating: 4.5,
      locationPlaceId: place.id,
    });

    const updated = await api(app)
      .patch(`/api/travel/stays/${stay.id}`)
      .send({ name: 'Hotel Central Updated', actualCheckOutDate: '2026-12-03', rating: 5 });
    expect(updated.status).toBe(200);
    expect(updated.body).toMatchObject({
      name: 'Hotel Central Updated',
      actualCheckOutDate: '2026-12-03',
      rating: 5,
    });

    const tripRead = (await api(app).get(`/api/travel/trips/${trip.id}`)).body as TripDto;
    expect(tripRead.stays).toHaveLength(1);
    expect(tripRead.stays[0]?.id).toBe(stay.id);

    await api(app).delete(`/api/travel/stays/${stay.id}`).expect(204);
    expect(((await api(app).get(`/api/travel/trips/${trip.id}`)).body as TripDto).stays).toHaveLength(0);
  });

  it('rejects date order, out-of-trip dates and foreign places', async () => {
    const { trip } = await createFixture('Stay validation');
    const { place: foreignPlace } = await createFixture('Other stay validation');

    const reversed = await api(app)
      .post(`/api/travel/trips/${trip.id}/stays`)
      .send({ name: 'Bad stay', checkInDate: '2026-12-03', checkOutDate: '2026-12-02' });
    expect(reversed.status).toBe(400);
    expect(reversed.body).toMatchObject({ errorCode: 'VALIDATION_ERROR' });

    const sameDay = await api(app)
      .post(`/api/travel/trips/${trip.id}/stays`)
      .send({ name: 'Same day', checkInDate: '2026-12-02', checkOutDate: '2026-12-02' });
    expect(sameDay.status).toBe(400);

    const reversedActual = await api(app)
      .post(`/api/travel/trips/${trip.id}/stays`)
      .send({
        name: 'Bad actual',
        checkInDate: '2026-12-01',
        checkOutDate: '2026-12-03',
        actualCheckInDate: '2026-12-03',
        actualCheckOutDate: '2026-12-02',
      });
    expect(reversedActual.status).toBe(400);

    const outside = await api(app)
      .post(`/api/travel/trips/${trip.id}/stays`)
      .send({ name: 'Outside', checkInDate: '2026-12-01', checkOutDate: '2026-12-05' });
    expect(outside.status).toBe(400);

    const wrongPlace = await api(app)
      .post(`/api/travel/trips/${trip.id}/stays`)
      .send({
        name: 'Foreign place',
        checkInDate: '2026-12-01',
        checkOutDate: '2026-12-02',
        locationPlaceId: foreignPlace.id,
      });
    expect(wrongPlace.status).toBe(400);
  });

  it('guards trip date shrinking and keeps stays private', async () => {
    const { trip } = await createFixture('Stay guard');
    const stay = (
      await api(app)
        .post(`/api/travel/trips/${trip.id}/stays`)
        .send({ name: 'Last night', checkInDate: '2026-12-02', checkOutDate: '2026-12-03' })
    ).body as StayDto;

    const shrink = await api(app)
      .patch(`/api/travel/trips/${trip.id}`)
      .send({ endDate: '2026-12-02' });
    expect(shrink.status).toBe(400);
    expect(shrink.body).toMatchObject({ errorCode: 'VALIDATION_ERROR' });

    await registerTestUser(app, 'travel-stay-other');
    expect((await api(app).patch(`/api/travel/stays/${stay.id}`).send({ name: 'Hijack' })).status)
      .toBe(404);
    expect((await api(app).delete(`/api/travel/stays/${stay.id}`)).status).toBe(404);

    setAuthToken(firstToken);
    const missing = await api(app).patch('/api/travel/stays/missing').send({ name: 'x' });
    expect(missing.status).toBe(404);
    expect(missing.body).toMatchObject({ errorCode: 'STAY_NOT_FOUND' });
  });
});
