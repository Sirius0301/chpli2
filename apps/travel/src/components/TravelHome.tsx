import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Input, Loading, Tabs } from '@chpli2/ui';
import {
  TRIP_STATUSES,
  type RecentPhotoDto,
  type TripDto,
  type TripStatus,
  type TripSummaryDto,
} from '@chpli2/shared';
import { api } from '../api';
import { importBackupAsNewTrip } from '../utils/homeImport';
import HomeSide from './HomeSide';
import HomeStats from './HomeStats';
import HomeImportModal from './HomeImportModal';
import HomeTripRow from './HomeTripRow';
import TripFormModal from './TripFormModal';

interface TravelHomeProps {
  onOpen: (tripId: string) => void;
  onNewTrip: (tripId: string) => void;
}

type TripFilter = 'ALL' | TripStatus;

/** B-style home: server-list trips, search/status filters and next-trip side cards. */
export default function TravelHome({ onOpen, onNewTrip }: TravelHomeProps) {
  const { t } = useTranslation();
  const [trips, setTrips] = useState<TripSummaryDto[] | null>(null);
  const [recentPhotos, setRecentPhotos] = useState<RecentPhotoDto[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<TripFilter>('ALL');
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState(false);
  const [pendingImportFile, setPendingImportFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    setLoadError(false);
    void api
      .listTrips()
      .then((result) => {
        if (!cancelled) setTrips(result);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  useEffect(() => {
    let cancelled = false;
    void api
      .listRecentPhotos(5)
      .then((result) => {
        if (!cancelled) setRecentPhotos(result);
      })
      .catch(() => {
        if (!cancelled) setRecentPhotos([]);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const filteredTrips = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!trips) return [];
    return trips.filter((trip) => {
      if (filter !== 'ALL' && trip.status !== filter) return false;
      if (!needle) return true;
      return (
        trip.title.toLowerCase().includes(needle) ||
        trip.travelers.some((traveler) => traveler.toLowerCase().includes(needle))
      );
    });
  }, [filter, query, trips]);

  const filterItems: { value: TripFilter; label: string }[] = [
    { value: 'ALL', label: t('travel.filter.all') },
    ...TRIP_STATUSES.map((status) => ({ value: status, label: t(`trip.status.${status}`) })),
  ];

  const handleSaved = (trip: TripDto) => {
    setCreating(false);
    onNewTrip(trip.id);
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    setImporting(true);
    setImportError(false);
    try {
      const tripId = await importBackupAsNewTrip(file);
      setImporting(false);
      onOpen(tripId);
    } catch {
      setImporting(false);
      setImportError(true);
    }
  };

  return (
    <section className="travel-page travel-home">
      <header className="travel-page-head">
        <div>
          <p className="travel-eyebrow">{t('travel.home.eyebrow')}</p>
          <h1>{t('trip.listTitle')}</h1>
          <p className="travel-page-sub">{t('travel.home.subtitle')}</p>
        </div>
        <div className="travel-page-actions">
          <div className="travel-search">
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('travel.home.searchPlaceholder')}
              aria-label={t('travel.home.searchLabel')}
            />
          </div>
          <Button
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
          >
            {importing ? t('travel.home.importing') : t('travel.home.import')}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.pdf,.md,.markdown,.txt,.png,.jpg,.jpeg,.webp,.gif,application/json"
            hidden
            aria-label={t('travel.home.import')}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (!file) return;
              setImportError(false);
              if (file.name.toLowerCase().endsWith('.json')) {
                void handleImportFile(file);
              } else {
                setPendingImportFile(file);
              }
            }}
          />
          <Button variant="primary" onClick={() => setCreating(true)}>
            {t('travel.newTrip')}
          </Button>
        </div>
      </header>

      {importError && <Alert tone="danger">{t('travel.home.importError')}</Alert>}
      {loadError && (
        <Alert
          tone="danger"
          action={
            <Button size="sm" onClick={() => setReloadKey((value) => value + 1)}>
              {t('common.retry')}
            </Button>
          }
        >
          {t('travel.loadError')}
        </Alert>
      )}
      {!loadError && trips === null && <Loading label={t('common.loading')} />}
      {!loadError && trips !== null && (
        <>
          <HomeStats trips={trips} />
          <div className="travel-home-grid">
            <section className="travel-card travel-trip-list" aria-label={t('travel.listTitle')}>
              <div className="travel-card__head">
                <h2 className="travel-card__title">{t('travel.listTitle')}</h2>
                <Tabs<TripFilter>
                  variant="pill"
                  size="sm"
                  items={filterItems}
                  value={filter}
                  onChange={setFilter}
                  ariaLabel={t('travel.filter.label')}
                />
              </div>
              {trips.length === 0 ? (
                <p className="travel-empty">{t('travel.empty')}</p>
              ) : filteredTrips.length === 0 ? (
                <p className="travel-empty">{t('travel.filter.empty')}</p>
              ) : (
                <div className="travel-trip-list__rows">
                  <div className="travel-trip-list__head" aria-hidden>
                    <span />
                    <span>{t('travel.trip.name')}</span>
                    <span>{t('travel.trip.dates')}</span>
                    <span>{t('travel.trip.status')}</span>
                    <span />
                  </div>
                  {filteredTrips.map((trip) => (
                    <HomeTripRow key={trip.id} trip={trip} onOpen={onOpen} />
                  ))}
                </div>
              )}
            </section>
            <HomeSide trips={trips} recentPhotos={recentPhotos} onOpen={onOpen} />
          </div>
        </>
      )}
      {pendingImportFile && (
        <HomeImportModal
          file={pendingImportFile}
          onClose={() => setPendingImportFile(null)}
          onImported={(tripId) => {
            setPendingImportFile(null);
            onOpen(tripId);
          }}
        />
      )}
      {creating && (
        <TripFormModal mode="create" onClose={() => setCreating(false)} onSaved={handleSaved} />
      )}
    </section>
  );
}
