import { useTranslation } from 'react-i18next';
import type { TripStatus } from '@chpli2/shared';

interface StatusBadgeProps {
  status: TripStatus;
}

/** Small status pill shared by home cards and the trip editor. */
export default function StatusBadge({ status }: StatusBadgeProps) {
  const { t } = useTranslation();
  return (
    <span className={`travel-status travel-status--${status}`}>
      {t(`trip.status.${status}`)}
    </span>
  );
}
