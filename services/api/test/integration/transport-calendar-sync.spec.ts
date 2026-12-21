import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type {
  CalendarEventDto,
  TransportDto,
  TripDto,
  TripPlaceDto,
} from '@chpli2/shared';
import { transportSyncKey } from '@chpli2/shared';
import {
  api,
  createTestApp,
  migrateDeploy,
  registerTestUser,
  resetDatabase,
  waitFor,
} from '../helpers';

/** Travel v2 transport -> Calendar sync over the outbox, exercised over HTTP. */
describe('Transport -> Calendar sync (integration)', () => {
  let app: INestApplication;

  const plannedDeparture = '2026-12-01T09:30:00+01:00';
  const plannedArrival = '2026-12-01T11:45:00+01:00';

  beforeAll(async () => {
    migrateDeploy();
    app = await createTestApp();
    await resetDatabase(app);
    await registerTestUser(app, 'travel-sync-tester');
  });

  afterAll(async () => {
    await resetDatabase(app);
    await app.close();
  });

  async function createTripWithPlaces(
    title: string,
    extra: Record<string, unknown> = {},
  ): Promise<{ trip: TripDto; berlin: TripPlaceDto; munich: TripPlaceDto }> {
    const tripRes = await api(app)
      .post('/api/travel/trips')
      .send({ title, startDate: '2026-12-01', endDate: '2026-12-03', ...extra });
    expect(tripRes.status, JSON.stringify(tripRes.body)).toBe(201);
    const trip = tripRes.body as TripDto;
    const countryRes = await api(app)
      .post(`/api/travel/trips/${trip.id}/places`)
      .send({ level: 'COUNTRY', name: 'Germany', timezone: 'Europe/Berlin' });
    expect(countryRes.status).toBe(201);
    const country = countryRes.body as TripPlaceDto;
    const berlinRes = await api(app)
      .post(`/api/travel/trips/${trip.id}/places`)
      .send({ level: 'CITY', parentId: country.id, name: 'Berlin', timezone: 'Europe/Berlin' });
    expect(berlinRes.status).toBe(201);
    const munichRes = await api(app)
      .post(`/api/travel/trips/${trip.id}/places`)
      .send({ level: 'CITY', parentId: country.id, name: 'Munich', timezone: 'Europe/Berlin' });
    expect(munichRes.status).toBe(201);
    return {
      trip,
      berlin: berlinRes.body as TripPlaceDto,
      munich: munichRes.body as TripPlaceDto,
    };
  }

  async function createTransport(
    tripId: string,
    placeIds: { origin: TripPlaceDto; destination: TripPlaceDto },
    overrides: Record<string, unknown> = {},
  ): Promise<TransportDto> {
    const res = await api(app)
      .post(`/api/travel/trips/${tripId}/transports`)
      .send({
        mode: 'TRAIN',
        origin: { level: 'CITY', id: placeIds.origin.id },
        destination: { level: 'CITY', id: placeIds.destination.id },
        plannedDepartureAt: plannedDeparture,
        plannedArrivalAt: plannedArrival,
        ...overrides,
      });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body as TransportDto;
  }

  async function listEvents(): Promise<CalendarEventDto[]> {
    const res = await api(app).get('/api/calendar/travel-events');
    expect(res.status).toBe(200);
    return res.body as CalendarEventDto[];
  }

  async function eventsFor(transportId: string): Promise<CalendarEventDto[]> {
    return (await listEvents()).filter((event) => event.source.id === transportId);
  }

  it('creates exactly one calendar event for a synced transport', async () => {
    const { trip, berlin, munich } = await createTripWithPlaces('Synced transport');
    const transport = await createTransport(trip.id, { origin: berlin, destination: munich });
    await waitFor(async () => (await eventsFor(transport.id)).length === 1);

    const events = await eventsFor(transport.id);
    expect(events).toHaveLength(1);
    const event = events[0]!;
    expect(event.source.id).toBe(transport.id);
    expect(event.source.tripId).toBe(trip.id);
    expect(event.startsAt).toBe('2026-12-01T08:30:00.000Z');
    expect(event.endsAt).toBe('2026-12-01T10:45:00.000Z');
    expect(event.timezone).toBe('Europe/Berlin');

    const tripRes = await api(app).get(`/api/travel/trips/${trip.id}`);
    const sync = (tripRes.body as TripDto).transports[0]?.calendarSync;
    expect(sync).toMatchObject({
      status: 'SYNCED',
      syncKey: transportSyncKey(transport.id),
      eventId: event.id,
    });
  });

  it('keeps one event and updates it on repeated patch', async () => {
    const { trip, berlin, munich } = await createTripWithPlaces('Updated transport');
    const transport = await createTransport(trip.id, { origin: berlin, destination: munich });
    await waitFor(async () => (await eventsFor(transport.id)).length === 1);

    for (const day of ['2026-12-02', '2026-12-03']) {
      const res = await api(app)
        .patch(`/api/travel/transports/${transport.id}`)
        .send({
          plannedDepartureAt: `${day}T09:30:00+01:00`,
          plannedArrivalAt: `${day}T11:45:00+01:00`,
        });
      expect(res.status).toBe(200);
    }
    await waitFor(async () => (await eventsFor(transport.id))[0]?.startsAt === '2026-12-03T08:30:00.000Z');
    expect(await eventsFor(transport.id)).toHaveLength(1);
  });

  it('removes the event when the transport is deleted', async () => {
    const { trip, berlin, munich } = await createTripWithPlaces('Deleted transport');
    const transport = await createTransport(trip.id, { origin: berlin, destination: munich });
    await waitFor(async () => (await eventsFor(transport.id)).length === 1);

    await api(app).delete(`/api/travel/transports/${transport.id}`).expect(204);
    await waitFor(async () => (await eventsFor(transport.id)).length === 0);
  });

  it('does not create an event when syncToCalendar is false', async () => {
    const { trip, berlin, munich } = await createTripWithPlaces('No-sync transport');
    const transport = await createTransport(
      trip.id,
      { origin: berlin, destination: munich },
      { syncToCalendar: false },
    );
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(await eventsFor(transport.id)).toHaveLength(0);
  });

  it('defaults sync off for an ended trip and can be turned on explicitly', async () => {
    const { trip, berlin, munich } = await createTripWithPlaces('Ended trip', { status: 'ENDED' });
    const transport = await createTransport(trip.id, { origin: berlin, destination: munich });
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(await eventsFor(transport.id)).toHaveLength(0);

    const res = await api(app)
      .patch(`/api/travel/transports/${transport.id}`)
      .send({ syncToCalendar: true });
    expect(res.status).toBe(200);
    await waitFor(async () => (await eventsFor(transport.id)).length === 1);
  });

  it('removes events when the whole trip is deleted', async () => {
    const { trip, berlin, munich } = await createTripWithPlaces('Trip deletion sync');
    const transport = await createTransport(trip.id, { origin: berlin, destination: munich });
    await waitFor(async () => (await eventsFor(transport.id)).length === 1);

    await api(app).delete(`/api/travel/trips/${trip.id}`).expect(204);
    await waitFor(async () => (await eventsFor(transport.id)).length === 0);
  });
});
