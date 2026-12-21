import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { ActivityDto, MealDto, TripDto, TripNoteDto, TripPlaceDto } from '@chpli2/shared';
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

const DATE_RANGE = { startDate: '2026-12-01', endDate: '2026-12-03' };

/** Activity, Meal and TripNote CRUD, validation and data ownership. */
describe('Travel itinerary entries (integration)', () => {
  let app: INestApplication;
  let firstToken = '';

  beforeAll(async () => {
    migrateDeploy();
    app = await createTestApp();
    await resetDatabase(app);
    firstToken = (await registerTestUser(app, 'travel-itinerary-tester')).token;
  });

  afterAll(async () => {
    setAuthToken(firstToken);
    await resetDatabase(app);
    await app.close();
  });

  async function createFixture(title = 'Itinerary fixture'): Promise<Fixture> {
    const tripRes = await api(app).post('/api/travel/trips').send({ title, ...DATE_RANGE });
    expect(tripRes.status).toBe(201);
    const trip = tripRes.body as TripDto;
    const countryRes = await api(app)
      .post(`/api/travel/trips/${trip.id}/places`)
      .send({ level: 'COUNTRY', name: 'Germany', timezone: 'Europe/Berlin' });
    const country = countryRes.body as TripPlaceDto;
    const cityRes = await api(app)
      .post(`/api/travel/trips/${trip.id}/places`)
      .send({ level: 'CITY', parentId: country.id, name: 'Berlin', timezone: 'Europe/Berlin' });
    const city = cityRes.body as TripPlaceDto;
    const placeRes = await api(app)
      .post(`/api/travel/trips/${trip.id}/places`)
      .send({ level: 'LOCATION', parentId: city.id, name: 'Berlin Hbf' });
    return { trip, place: placeRes.body as TripPlaceDto };
  }

  it('creates, updates and lists activities, meals and trip notes', async () => {
    const { trip, place } = await createFixture();
    const activityRes = await api(app)
      .post(`/api/travel/trips/${trip.id}/activities`)
      .send({
        title: 'Jodlerfest',
        category: 'Festival',
        date: '2026-12-02',
        timeSlot: 'AFTERNOON',
        durationMinutes: 180,
        locationPlaceId: place.id,
        bookingUrl: 'jodlerfest.ch',
        participants: ['CiCi', 'Shimin'],
        notes: 'Meet Daniel',
        actualDate: '2026-12-02',
        actualTimeSlot: 'EVENING',
        rating: 4.5,
        actualNotes: 'Great weather',
      });
    expect(activityRes.status, JSON.stringify(activityRes.body)).toBe(201);
    const activity = activityRes.body as ActivityDto;
    expect(activity).toMatchObject({
      title: 'Jodlerfest',
      timeSlot: 'AFTERNOON',
      actualDate: '2026-12-02',
      actualTimeSlot: 'EVENING',
      rating: 4.5,
      participants: ['CiCi', 'Shimin'],
      locationPlaceId: place.id,
    });

    const activityUpdate = await api(app)
      .patch(`/api/travel/activities/${activity.id}`)
      .send({ date: '2026-12-03', rating: 5, actualNotes: 'Even better' });
    expect(activityUpdate.status).toBe(200);
    expect(activityUpdate.body).toMatchObject({
      date: '2026-12-03',
      rating: 5,
      actualNotes: 'Even better',
    });

    const mealRes = await api(app)
      .post(`/api/travel/trips/${trip.id}/meals`)
      .send({
        restaurant: 'Römer Pils',
        mealType: 'DINNER',
        date: '2026-12-02',
        timeSlot: '19:30',
        dishes: ['Pork', 'Beer'],
        peopleCount: 4,
        actualDate: '2026-12-02',
        actualTimeSlot: '19:40',
        rating: 4.5,
        notes: 'First German dinner',
      });
    expect(mealRes.status, JSON.stringify(mealRes.body)).toBe(201);
    const meal = mealRes.body as MealDto;
    expect(meal).toMatchObject({
      restaurant: 'Römer Pils',
      mealType: 'DINNER',
      dishes: ['Pork', 'Beer'],
      peopleCount: 4,
      actualTimeSlot: '19:40',
    });

    const noteRes = await api(app)
      .post(`/api/travel/trips/${trip.id}/notes`)
      .send({
        title: 'Day 2',
        body: '## Basel\n- Jodlerfest',
        date: '2026-12-02',
        tags: ['trip', 'food'],
        locationPlaceId: place.id,
      });
    expect(noteRes.status, JSON.stringify(noteRes.body)).toBe(201);
    const note = noteRes.body as TripNoteDto;
    expect(note).toMatchObject({
      title: 'Day 2',
      date: '2026-12-02',
      tags: ['trip', 'food'],
      locationPlaceId: place.id,
    });

    const noteUpdate = await api(app)
      .patch(`/api/travel/notes/${note.id}`)
      .send({ date: null, tags: ['food'] });
    expect(noteUpdate.status).toBe(200);
    expect(noteUpdate.body).toMatchObject({ date: null, tags: ['food'] });

    const read = (await api(app).get(`/api/travel/trips/${trip.id}`)).body as TripDto;
    expect(read.activities).toHaveLength(1);
    expect(read.meals).toHaveLength(1);
    expect(read.notes).toHaveLength(1);
    expect(read.activities[0]).toMatchObject({ rating: 5, date: '2026-12-03' });
    expect(read.notes[0]?.date).toBeNull();

    await api(app).delete(`/api/travel/activities/${activity.id}`).expect(204);
    await api(app).delete(`/api/travel/meals/${meal.id}`).expect(204);
    await api(app).delete(`/api/travel/notes/${note.id}`).expect(204);
    const empty = (await api(app).get(`/api/travel/trips/${trip.id}`)).body as TripDto;
    expect(empty.activities).toHaveLength(0);
    expect(empty.meals).toHaveLength(0);
    expect(empty.notes).toHaveLength(0);
  });

  it('keeps entry dates inside the trip and guards date shrinking', async () => {
    const { trip, place } = await createFixture('Guard fixture');
    await api(app)
      .post(`/api/travel/trips/${trip.id}/activities`)
      .send({
        title: 'Last day activity',
        date: '2026-12-03',
        locationPlaceId: place.id,
        actualDate: '2026-12-03',
      })
      .expect(201);

    const shrinkEnd = await api(app)
      .patch(`/api/travel/trips/${trip.id}`)
      .send({ endDate: '2026-12-02' });
    expect(shrinkEnd.status).toBe(400);
    expect(shrinkEnd.body).toMatchObject({ errorCode: 'VALIDATION_ERROR' });

    const outsideDate = await api(app)
      .post(`/api/travel/trips/${trip.id}/activities`)
      .send({ title: 'Outside', date: '2026-12-05' });
    expect(outsideDate.status).toBe(400);

    const expand = await api(app)
      .patch(`/api/travel/trips/${trip.id}`)
      .send({ endDate: '2026-12-04' });
    expect(expand.status).toBe(200);

    const shrinkStart = await api(app)
      .patch(`/api/travel/trips/${trip.id}`)
      .send({ startDate: '2026-12-04' });
    expect(shrinkStart.status).toBe(400);
  });

  it('validates dates, places, enums and ranges', async () => {
    const { trip } = await createFixture('Validation fixture');
    const { place: otherPlace } = await createFixture('Other validation fixture');

    const outsideActual = await api(app)
      .post(`/api/travel/trips/${trip.id}/activities`)
      .send({ title: 'Bad actual', date: '2026-12-02', actualDate: '2026-12-09' });
    expect(outsideActual.status).toBe(400);
    expect(outsideActual.body).toMatchObject({ errorCode: 'VALIDATION_ERROR' });

    const wrongPlace = await api(app)
      .post(`/api/travel/trips/${trip.id}/activities`)
      .send({ title: 'Wrong place', date: '2026-12-02', locationPlaceId: otherPlace.id });
    expect(wrongPlace.status).toBe(400);
    expect(wrongPlace.body).toMatchObject({ errorCode: 'VALIDATION_ERROR' });

    const badRating = await api(app)
      .post(`/api/travel/trips/${trip.id}/activities`)
      .send({ title: 'Bad rating', date: '2026-12-02', rating: 6 });
    expect(badRating.status).toBe(400);

    const badSlot = await api(app)
      .post(`/api/travel/trips/${trip.id}/activities`)
      .send({ title: 'Bad slot', date: '2026-12-02', timeSlot: 'NOON' });
    expect(badSlot.status).toBe(400);

    const badMealDate = await api(app)
      .post(`/api/travel/trips/${trip.id}/meals`)
      .send({ restaurant: 'Outside', mealType: 'LUNCH', date: '2026-12-09' });
    expect(badMealDate.status).toBe(400);

    const badMealType = await api(app)
      .post(`/api/travel/trips/${trip.id}/meals`)
      .send({ restaurant: 'Brunch', mealType: 'BRUNCH', date: '2026-12-02' });
    expect(badMealType.status).toBe(400);

    const badNoteDate = await api(app)
      .post(`/api/travel/trips/${trip.id}/notes`)
      .send({ title: 'Outside note', date: '2026-12-09' });
    expect(badNoteDate.status).toBe(400);

    const emptyTitle = await api(app)
      .post(`/api/travel/trips/${trip.id}/activities`)
      .send({ title: '   ', date: '2026-12-02' });
    expect(emptyTitle.status).toBe(400);
  });

  it('enforces user isolation and stable not-found codes', async () => {
    const { trip } = await createFixture('Isolation fixture');
    const activity = (
      await api(app)
        .post(`/api/travel/trips/${trip.id}/activities`)
        .send({ title: 'Private activity', date: '2026-12-02' })
    ).body as ActivityDto;
    const meal = (
      await api(app)
        .post(`/api/travel/trips/${trip.id}/meals`)
        .send({ restaurant: 'Private meal', mealType: 'DINNER', date: '2026-12-02' })
    ).body as MealDto;
    const note = (
      await api(app)
        .post(`/api/travel/trips/${trip.id}/notes`)
        .send({ title: 'Private note' })
    ).body as TripNoteDto;

    await registerTestUser(app, 'travel-itinerary-other');
    for (const [path, body] of [
      [`/api/travel/activities/${activity.id}`, { title: 'Hijack' }],
      [`/api/travel/meals/${meal.id}`, { restaurant: 'Hijack' }],
      [`/api/travel/notes/${note.id}`, { title: 'Hijack' }],
    ] as const) {
      const res = await api(app).patch(path).send(body);
      expect(res.status).toBe(404);
    }
    for (const path of [
      `/api/travel/activities/${activity.id}`,
      `/api/travel/meals/${meal.id}`,
      `/api/travel/notes/${note.id}`,
    ]) {
      expect((await api(app).delete(path)).status).toBe(404);
    }
    const otherCreate = await api(app)
      .post(`/api/travel/trips/${trip.id}/activities`)
      .send({ title: 'Cross user', date: '2026-12-02' });
    expect(otherCreate.status).toBe(404);

    setAuthToken(firstToken);
    expect((await api(app).patch('/api/travel/activities/missing').send({ title: 'x' })).body)
      .toMatchObject({ errorCode: 'ACTIVITY_NOT_FOUND' });
    expect((await api(app).patch('/api/travel/meals/missing').send({ restaurant: 'x' })).body)
      .toMatchObject({ errorCode: 'MEAL_NOT_FOUND' });
    expect((await api(app).patch('/api/travel/notes/missing').send({ title: 'x' })).body)
      .toMatchObject({ errorCode: 'TRIP_NOTE_NOT_FOUND' });
  });
});
