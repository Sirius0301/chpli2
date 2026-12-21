import { useTranslation } from 'react-i18next';
import type { MealDto, StayDto } from '@chpli2/shared';
import { formatDateKey, nightsBetween } from '../utils/datetime';
import { effectiveStayRange, type ScheduleEntry, type TravelViewMode } from '../utils/schedule';
import {
  scheduleActualTime,
  scheduleNotes,
  schedulePlannedTime,
  scheduleRating,
  scheduleSubtitle,
  scheduleTimeLabel,
  scheduleTitle,
  scheduleTypeLabel,
} from '../utils/schedule-labels';

interface DisplayScheduleLineProps {
  entry: ScheduleEntry;
  mode: TravelViewMode;
}

/** Read-only timeline card for the trip display. */
export default function DisplayScheduleLine({ entry, mode }: DisplayScheduleLineProps) {
  const { t, i18n } = useTranslation();
  const time = scheduleTimeLabel(entry, mode, i18n.language, t);
  const subtitle = scheduleSubtitle(entry, t);
  const notes = scheduleNotes(entry);
  const rating = scheduleRating(entry);
  const planned = schedulePlannedTime(entry, t, i18n.language);
  const actual = scheduleActualTime(entry, t, i18n.language);
  const detail =
    entry.kind === 'STAY'
      ? (() => {
          const stay = entry.item as StayDto;
          const range = effectiveStayRange(stay, mode);
          return `${formatDateKey(range.start, i18n.language)} → ${formatDateKey(
            range.end,
            i18n.language,
          )} · ${t('travel.display.nights', { count: nightsBetween(range.start, range.end) })}`;
        })()
      : entry.kind === 'TRANSPORT' || entry.kind === 'MEAL'
        ? mode === 'recall'
          ? actual ?? planned
          : planned
        : null;
  const noteExcerpt = notes ? notes.slice(0, 140) : null;
  return (
    <article className="travel-timeline-line">
      <span className="travel-timeline-line__time">{time}</span>
      <span className="travel-timeline-line__dot" aria-hidden />
      <div className="travel-timeline-card">
        <div className="travel-timeline-card__head">
          <div className="travel-timeline-card__badges">
            <span className={`travel-kind travel-kind--${entry.kind}`} aria-hidden>
              {t(`travel.item.symbol.${entry.kind}`)}
            </span>
            <span className="travel-timeline-card__type">{scheduleTypeLabel(entry, t)}</span>
          </div>
          {mode === 'recall' && entry.fallback && (
            <span className="travel-sync-badge travel-sync-badge--off">
              {t('travel.schedule.fallback')}
            </span>
          )}
        </div>
        <h3>{scheduleTitle(entry)}</h3>
        {subtitle && <p className="travel-timeline-card__sub">{subtitle}</p>}
        {detail && <p className="travel-timeline-card__detail">{detail}</p>}
        {entry.kind === 'MEAL' && (entry.item as MealDto).dishes.length > 0 && (
          <p className="travel-timeline-card__detail">
            {(entry.item as MealDto).dishes.join(' · ')}
          </p>
        )}
        {rating !== null && (
          <p className="travel-timeline-card__rating">
            {rating} / 5 · {t('travel.entry.rating')}
          </p>
        )}
        {noteExcerpt && <p className="travel-timeline-card__notes">{noteExcerpt}</p>}
      </div>
    </article>
  );
}
