import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { TripDto, TripPlaceDto, TripSummaryDto } from '@chpli2/shared';
import {
  api,
  createTestApp,
  migrateDeploy,
  registerTestUser,
  resetDatabase,
} from '../helpers';

/** New Travel v2 API: trip meta, TripPlace hierarchy, route validation and persistence. */
describe('Travel v2 trips, places and transports (integration)', () => {
  let app: INestApplication;
  let baseTrip: TripDto;
  let germany: TripPlaceDto;
  let berlin: TripPlaceDto;
  let munich: TripPlaceDto;
  let berlinA: TripPlaceDto;
  let berlinB: TripPlaceDto;
  let munichA: TripPlaceDto;
  let munichB: TripPlaceDto;

  const dateRange = { startDate: '2026-12-01', endDate: '2026-12-03' };

  beforeAll(async () => {
    migrateDeploy();
    app = await createTestApp();
    await resetDatabase(app);
    await registerTestUser(app, 'travel-v2-tester');

    baseTrip = await createTrip('Base fixture trip');
    germany = await createPlace(baseTrip.id, {
      level: 'COUNTRY',
      name: 'Germany',
      timezone: 'Europe/Berlin',
      latitude: 51.1,
      longitude: 10.4,
    });
    berlin = await createPlace(baseTrip.id, {
      level: 'CITY',
      parentId: germany.id,
      name: 'Berlin',
      timezone: 'Europe/Berlin',
    });
    munich = await createPlace(baseTrip.id, {
      level: 'CITY',
      parentId: germany.id,
      name: 'Munich',
      timezone: 'Europe/Berlin',
    });
    berlinA = await createPlace(baseTrip.id, {
      level: 'LOCATION',
      parentId: berlin.id,
      name: 'Berlin A',
      timezone: 'Europe/Berlin',
    });
    berlinB = await createPlace(baseTrip.id, {
      level: 'LOCATION',
      parentId: berlin.id,
      name: 'Berlin B',
    });
    munichA = await createPlace(baseTrip.id, {
      level: 'LOCATION',
      parentId: munich.id,
      name: 'Munich A',
    });
    munichB = await createPlace(baseTrip.id, {
      level: 'LOCATION',
      parentId: munich.id,
      name: 'Munich B',
    });
  });

  afterAll(async () => {
    await resetDatabase(app);
    await app.close();
  });

  async function createTrip(title: string, extra: Record<string, unknown> = {}): Promise<TripDto> {
    const res = await api(app)
      .post('/api/travel/trips')
      .send({ title, ...dateRange, ...extra });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body as TripDto;
  }

  async function createPlace(
    tripId: string,
    body: Record<string, unknown>,
  ): Promise<TripPlaceDto> {
    const res = await api(app).post(`/api/travel/trips/${tripId}/places`).send(body);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body as TripPlaceDto;
  }

  it('creates trips with day rows and exposes them through the server list', async () => {
    expect(baseTrip.status).toBe('PLANNED');
    expect(baseTrip.startDate).toBe('2026-12-01');
    expect(baseTrip.endDate).toBe('2026-12-03');
    expect(baseTrip.days.map((d) => d.date)).toEqual([
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
    ]);
    const refreshed = (await api(app).get(`/api/travel/trips/${baseTrip.id}`)).body as TripDto;
    expect(refreshed.placeCount).toBe(7);
    expect(refreshed.places).toHaveLength(7);

    const list = (await api(app).get('/api/travel/trips')).body as TripSummaryDto[];
    expect(list.some((trip) => trip.id === baseTrip.id)).toBe(true);
    expect(list.find((trip) => trip.id === baseTrip.id)?.transportCount).toBe(0);
    expect(list.find((trip) => trip.id === baseTrip.id)?.placeCount).toBe(7);
  });

  it('creates the TripPlace hierarchy and rejects invalid parents', async () => {
    expect(germany.level).toBe('COUNTRY');
    expect(berlin.parentId).toBe(germany.id);
    expect(berlinA.parentId).toBe(berlin.id);

    const cityWithoutCountry = await api(app)
      .post(`/api/travel/trips/${baseTrip.id}/places`)
      .send({ level: 'CITY', name: 'Orphan city' });
    expect(cityWithoutCountry.status).toBe(400);
    expect(cityWithoutCountry.body).toMatchObject({ errorCode: 'VALIDATION_ERROR' });

    const countryWithParent = await api(app)
      .post(`/api/travel/trips/${baseTrip.id}/places`)
      .send({ level: 'COUNTRY', name: 'Nested country', parentId: germany.id });
    expect(countryWithParent.status).toBe(400);
    expect(countryWithParent.body).toMatchObject({ errorCode: 'VALIDATION_ERROR' });

    const locationWithCountryParent = await api(app)
      .post(`/api/travel/trips/${baseTrip.id}/places`)
      .send({ level: 'LOCATION', name: 'Bad parent', parentId: germany.id });
    expect(locationWithCountryParent.status).toBe(400);
    expect(locationWithCountryParent.body).toMatchObject({ errorCode: 'VALIDATION_ERROR' });
  });

  it('rejects an invalid timezone', async () => {
    const res = await api(app)
      .post(`/api/travel/trips/${baseTrip.id}/places`)
      .send({ level: 'CITY', name: 'Bad TZ', parentId: germany.id, timezone: 'Mars/Olympus' });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ errorCode: 'VALIDATION_ERROR' });
  });

  it('lists, searches and filters trips', async () => {
    const filtered = await createTrip('Filtered plan trip');
    const ended = await createTrip('Ended filter trip', { status: 'ENDED' });

    const byTitle = (
      await api(app).get('/api/travel/trips').query({ q: 'Filtered plan' })
    ).body as TripSummaryDto[];
    expect(byTitle.map((trip) => trip.id)).toEqual([filtered.id]);

    const byStatus = (
      await api(app).get('/api/travel/trips').query({ status: 'ENDED' })
    ).body as TripSummaryDto[];
    expect(byStatus.every((trip) => trip.status === 'ENDED')).toBe(true);
    expect(byStatus.some((trip) => trip.id === ended.id)).toBe(true);
  });

  it('updates trip metadata and reconciles day rows when dates change', async () => {
    const trip = await createTrip('Dates to change');
    const res = await api(app)
      .patch(`/api/travel/trips/${trip.id}`)
      .send({ title: 'Dates changed', startDate: '2026-12-02', endDate: '2026-12-04', status: 'ONGOING' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      title: 'Dates changed',
      status: 'ONGOING',
      startDate: '2026-12-02',
      endDate: '2026-12-04',
    });
    expect((res.body as TripDto).days.map((d) => d.date)).toEqual([
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
    ]);
  });

  it('rejects a reversed date range and an invalid status', async () => {
    const reversed = await api(app)
      .post('/api/travel/trips')
      .send({ title: 'Bad dates', startDate: '2026-12-05', endDate: '2026-12-01' });
    expect(reversed.status).toBe(400);
    expect(reversed.body).toMatchObject({ errorCode: 'VALIDATION_ERROR' });

    const badStatus = await api(app)
      .post('/api/travel/trips')
      .send({ title: 'Bad status', ...dateRange, status: 'MEMORY' });
    expect(badStatus.status).toBe(400);
    expect(badStatus.body).toMatchObject({ errorCode: 'VALIDATION_ERROR' });
  });

  it('rejects country->city routes with ROUTE_LEVEL_MISMATCH', async () => {
    const res = await api(app)
      .post(`/api/travel/trips/${baseTrip.id}/transports`)
      .send({
        mode: 'FLIGHT',
        origin: { level: 'COUNTRY', id: germany.id },
        destination: { level: 'CITY', id: berlin.id },
      });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ errorCode: 'ROUTE_LEVEL_MISMATCH' });
  });

  it('rejects cross-city location routes with ROUTE_CITY_MISMATCH', async () => {
    const res = await api(app)
      .post(`/api/travel/trips/${baseTrip.id}/transports`)
      .send({
        mode: 'CAR',
        origin: { level: 'LOCATION', id: berlinA.id },
        destination: { level: 'LOCATION', id: munichA.id },
      });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ errorCode: 'ROUTE_CITY_MISMATCH' });
  });

  it('rejects identical endpoints with ROUTE_SAME_ENDPOINT', async () => {
    const res = await api(app)
      .post(`/api/travel/trips/${baseTrip.id}/transports`)
      .send({
        mode: 'WALK',
        origin: { level: 'CITY', id: berlin.id },
        destination: { level: 'CITY', id: berlin.id },
      });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ errorCode: 'ROUTE_SAME_ENDPOINT' });
  });

  it('rejects invalid planned and actual time order', async () => {
    const planned = await api(app)
      .post(`/api/travel/trips/${baseTrip.id}/transports`)
      .send({
        mode: 'TRAIN',
        origin: { level: 'CITY', id: berlin.id },
        destination: { level: 'CITY', id: munich.id },
        plannedDepartureAt: '2026-12-01T11:00:00Z',
        plannedArrivalAt: '2026-12-01T09:00:00Z',
      });
    expect(planned.status).toBe(400);
    expect(planned.body).toMatchObject({ errorCode: 'TIME_ORDER_INVALID' });

    const actual = await api(app)
      .post(`/api/travel/trips/${baseTrip.id}/transports`)
      .send({
        mode: 'BUS',
        origin: { level: 'CITY', id: berlin.id },
        destination: { level: 'CITY', id: munich.id },
        actualDepartureAt: '2026-11-01T10:00:00Z',
        actualArrivalAt: '2026-11-01T09:00:00Z',
      });
    expect(actual.status).toBe(400);
    expect(actual.body).toMatchObject({ errorCode: 'TIME_ORDER_INVALID' });
  });

  it('accepts a same-city location route and resolves endpoint data', async () => {
    const res = await api(app)
      .post(`/api/travel/trips/${baseTrip.id}/transports`)
      .send({
        mode: 'SUBWAY',
        origin: { level: 'LOCATION', id: berlinA.id },
        destination: { level: 'LOCATION', id: berlinB.id },
        plannedDepartureAt: '2026-12-02T16:10:00+01:00',
        plannedArrivalAt: '2026-12-02T16:40:00+01:00',
        originTimezone: 'Europe/Berlin',
        destinationTimezone: 'Europe/Berlin',
        priceMinor: 290,
        priceCurrency: 'EUR',
      });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    expect(res.body.origin).toMatchObject({
      id: berlinA.id,
      name: 'Berlin A',
      cityId: berlin.id,
    });
    expect(res.body.destination).toMatchObject({ id: berlinB.id, name: 'Berlin B' });
    expect(res.body.plannedDepartureAt).toBe('2026-12-02T15:10:00.000Z');
    expect(res.body.originTimezone).toBe('Europe/Berlin');
    expect(res.body.priceMinor).toBe(290);
  });

  it('rejects unknown endpoints and invalid transport timezones', async () => {
    const unknown = await api(app)
      .post(`/api/travel/trips/${baseTrip.id}/transports`)
      .send({
        mode: 'TRAIN',
        origin: { level: 'CITY', id: 'does-not-exist' },
        destination: { level: 'CITY', id: munich.id },
      });
    expect(unknown.status).toBe(400);

    const badTimezone = await api(app)
      .post(`/api/travel/trips/${baseTrip.id}/transports`)
      .send({
        mode: 'TRAIN',
        origin: { level: 'CITY', id: berlin.id },
        destination: { level: 'CITY', id: munich.id },
        originTimezone: 'Not/AZone',
      });
    expect(badTimezone.status).toBe(400);
    expect(badTimezone.body).toMatchObject({ errorCode: 'VALIDATION_ERROR' });
  });

  it('prevents deleting places that have children or are used by transports', async () => {
    const customTrip = await createTrip('Place deletion fixture');
    const country = await createPlace(customTrip.id, { level: 'COUNTRY', name: 'Japan' });
    const city = await createPlace(customTrip.id, {
      level: 'CITY',
      parentId: country.id,
      name: 'Fukuoka',
    });
    const place = await createPlace(customTrip.id, {
      level: 'LOCATION',
      parentId: city.id,
      name: 'Hakata',
    });
    const dest = await createPlace(customTrip.id, {
      level: 'LOCATION',
      parentId: city.id,
      name: 'Tenjin',
    });
    await api(app)
      .post(`/api/travel/trips/${customTrip.id}/transports`)
      .send({
        mode: 'SUBWAY',
        origin: { level: 'LOCATION', id: place.id },
        destination: { level: 'LOCATION', id: dest.id },
      })
      .expect(201);

    const countryDelete = await api(app).delete(`/api/travel/places/${country.id}`);
    expect(countryDelete.status).toBe(409);
    expect(countryDelete.body).toMatchObject({ errorCode: 'TRIP_PLACE_IN_USE' });

    const placeDelete = await api(app).delete(`/api/travel/places/${place.id}`);
    expect(placeDelete.status).toBe(409);
    expect(placeDelete.body).toMatchObject({ errorCode: 'TRIP_PLACE_IN_USE' });
  });

  it('returns 404 with stable error codes for unknown entities', async () => {
    const tripRes = await api(app).get('/api/travel/trips/does-not-exist');
    expect(tripRes.status).toBe(404);
    expect(tripRes.body).toMatchObject({ errorCode: 'TRIP_NOT_FOUND' });

    const placeRes = await api(app).patch('/api/travel/places/does-not-exist').send({ name: 'x' });
    expect(placeRes.status).toBe(404);
    expect(placeRes.body).toMatchObject({ errorCode: 'TRIP_PLACE_NOT_FOUND' });

    const transportPatch = await api(app)
      .patch('/api/travel/transports/does-not-exist')
      .send({ mode: 'BUS' });
    expect(transportPatch.status).toBe(404);
    expect(transportPatch.body).toMatchObject({ errorCode: 'TRANSPORT_NOT_FOUND' });

    const transportDelete = await api(app).delete('/api/travel/transports/does-not-exist');
    expect(transportDelete.status).toBe(404);
    expect(transportDelete.body).toMatchObject({ errorCode: 'TRANSPORT_NOT_FOUND' });
  });

  it('persists a created transport and returns it on the trip', async () => {
    const trip = await createTrip('Persistence trip');
    const country = await createPlace(trip.id, { level: 'COUNTRY', name: 'France' });
    const paris = await createPlace(trip.id, {
      level: 'CITY',
      parentId: country.id,
      name: 'Paris',
    });
    const lyon = await createPlace(trip.id, {
      level: 'CITY',
      parentId: country.id,
      name: 'Lyon',
    });
    await api(app)
      .post(`/api/travel/trips/${trip.id}/transports`)
      .send({
        mode: 'TRAIN',
        origin: { level: 'CITY', id: paris.id },
        destination: { level: 'CITY', id: lyon.id },
        code: 'TGV 100',
        plannedDepartureAt: '2026-12-01T09:30:00+01:00',
        plannedArrivalAt: '2026-12-01T11:45:00+01:00',
      })
      .expect(201);
    const read = (await api(app).get(`/api/travel/trips/${trip.id}`)).body as TripDto;
    expect(read.transports).toHaveLength(1);
    expect(read.transports[0]).toMatchObject({
      mode: 'TRAIN',
      code: 'TGV 100',
      origin: { name: 'Paris' },
      destination: { name: 'Lyon' },
    });
  });

  it('rejects malformed bodies with VALIDATION_ERROR', async () => {
    const res = await api(app)
      .post('/api/travel/trips')
      .send({ title: 'x', startDate: 'not-a-date', endDate: '2026-12-01' });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ errorCode: 'VALIDATION_ERROR' });
  });
});
