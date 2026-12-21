import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Loading, Tabs } from '@chpli2/ui';
import type { TripDto } from '@chpli2/shared';
import { api } from '../api';
import { localDateKey } from '../utils/datetime';
import { translatedError } from '../utils/errors';
import { buildScheduleEntries, type TravelViewMode } from '../utils/schedule';
import DisplayOverview from './DisplayOverview';
import DisplaySchedule from './DisplaySchedule';
import DisplayPhotos from './DisplayPhotos';
import DisplayStayTransport from './DisplayStayTransport';
import TravelMap from './TravelMap';
import DisplayNotesExpenses from './DisplayNotesExpenses';
import TripTransfer from './TripTransfer';
import TripDisplayHeader from './TripDisplayHeader';

type DisplayTab = 'overview' | 'schedule' | 'map' | 'photos' | 'stays' | 'notesExpenses' | 'transfer';

interface TripDisplayProps {
  tripId: string;
  onBack: () => void;
  onEdit: () => void;
}

function initialDay(trip: TripDto): string {
  const today = localDateKey();
  if (trip.days.some((day) => day.date === today)) return today;
  return trip.days[0]?.date ?? trip.startDate;
}

/** Read-only B-style display page for a trip. */
export default function TripDisplay({ tripId, onBack, onEdit }: TripDisplayProps) {
  const { t } = useTranslation();
  const [trip, setTrip] = useState<TripDto | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mode, setMode] = useState<TravelViewMode>('plan');
  const [selectedDate, setSelectedDate] = useState('');
  const [tab, setTab] = useState<DisplayTab>('overview');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    void api
      .getTrip(tripId)
      .then((result) => {
        if (!cancelled) setTrip(result);
      })
      .catch((caught) => {
        if (!cancelled) setLoadError(translatedError(caught, t));
      });
    return () => {
      cancelled = true;
    };
  }, [t, tripId, reloadKey]);

  useEffect(() => {
    if (!trip) return;
    setMode(trip.status === 'ENDED' ? 'recall' : 'plan');
  }, [trip?.id]);

  useEffect(() => {
    if (!trip) return;
    setSelectedDate((current) =>
      current && trip.days.some((day) => day.date === current) ? current : initialDay(trip),
    );
  }, [trip]);

  const entries = useMemo(
    () => (trip ? buildScheduleEntries(trip, mode) : []),
    [trip, mode],
  );

  if (loadError) {
    return (
      <section className="travel-page travel-display">
        <div className="travel-page-back">
          <Button variant="text" aria-label={t('trip.back')} onClick={onBack}>
            ←
          </Button>
        </div>
        <Alert tone="danger">{loadError}</Alert>
      </section>
    );
  }
  if (!trip) return <Loading label={t('common.loading')} />;

  return (
    <section className="travel-page travel-display">
      <TripDisplayHeader
        trip={trip}
        mode={mode}
        onModeChange={setMode}
        onBack={onBack}
        onEdit={onEdit}
      />
      <Tabs<DisplayTab>
        variant="underline"
        items={[
          { value: 'overview', label: t('travel.display.overview') },
          { value: 'schedule', label: t('travel.schedule.tab') },
          { value: 'map', label: t('travel.map.tab') },
          { value: 'stays', label: t('travel.display.staysTransports') },
          { value: 'photos', label: t('travel.photo.tab') },
          { value: 'notesExpenses', label: t('travel.notesExpenses.tab') },
          { value: 'transfer', label: t('travel.transfer.tab') },
        ]}
        value={tab}
        onChange={setTab}
        ariaLabel={t('travel.display.tabsLabel')}
        className="travel-display-tabs"
      />
      {tab === 'overview' && (
        <DisplayOverview
          trip={trip}
          entries={entries}
          mode={mode}
          onOpenDay={(date) => {
            setSelectedDate(date);
            setTab('schedule');
          }}
          onOpenStayTransport={() => setTab('stays')}
        />
      )}
      {tab === 'schedule' && (
        <DisplaySchedule
          trip={trip}
          entries={entries}
          selectedDate={selectedDate}
          mode={mode}
          onSelectDay={setSelectedDate}
        />
      )}
      {tab === 'map' && <TravelMap trip={trip} />}
      {tab === 'photos' && <DisplayPhotos trip={trip} />}
      {tab === 'notesExpenses' && <DisplayNotesExpenses trip={trip} />}
      {tab === 'stays' && <DisplayStayTransport trip={trip} mode={mode} />}
      {tab === 'transfer' && (
        <TripTransfer trip={trip} onChanged={() => setReloadKey((value) => value + 1)} />
      )}
    </section>
  );
}
