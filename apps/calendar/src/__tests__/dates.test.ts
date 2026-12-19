import { weekOfYear } from '../dates';

function localDate(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
}

describe('weekOfYear', () => {
  it.each([
    // Sunday-first: the Nth Sunday of the year is week N.
    ['2026-01-04', { year: 2026, week: 1 }],
    ['2026-11-22', { year: 2026, week: 47 }],
    ['2026-12-27', { year: 2026, week: 52 }],
    ['2027-01-03', { year: 2027, week: 1 }],
  ])('labels the week containing %s', (key, expected) => {
    expect(weekOfYear(localDate(key as string))).toEqual(expected);
  });

  it('normalizes a mid-week date to its Sunday-first week', () => {
    // Thursday 2026-01-01 belongs to the week starting Sunday 2025-12-28.
    expect(weekOfYear(localDate('2026-01-01'))).toEqual({ year: 2025, week: 52 });
  });
});
