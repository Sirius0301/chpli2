import type { TFunction } from 'i18next';
import { weekOfYear } from './dates';

/**
 * Toolbar title for the week view, e.g. "2026年：11月22日 – 11月28日, 第47周".
 * The week number is Sunday-first (see `weekOfYear`); a week spanning two
 * calendar years widens the year label to "2026–2027".
 */
export function formatWeekTitle(days: Date[], language: string, t: TFunction): string {
  const first = days[0]!;
  const last = days[days.length - 1]!;
  const { year, week } = weekOfYear(first);
  const lastYear = last.getFullYear();
  const formatDay = (date: Date) =>
    date.toLocaleString(language, { month: 'short', day: 'numeric' });
  return t('memo.weekTitle', {
    year: year === lastYear ? `${year}` : `${year}–${lastYear}`,
    start: formatDay(first),
    end: formatDay(last),
    week,
  });
}
