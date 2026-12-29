import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Loading, Tabs } from '@chpli2/ui';
import type {
  ActivityDto,
  MealDto,
  StayDto,
  TransportDto,
  TripDto,
  TripNoteDto,
  TripPlaceDto,
} from '@chpli2/shared';
import { api } from '../api';
import { localDateKey } from '../utils/datetime';
import { translatedError } from '../utils/errors';
import { buildScheduleEntries, type ScheduleEntry, type TravelViewMode } from '../utils/schedule';
import ActivityModal from './ActivityModal';
import ConfirmDialog from './ConfirmDialog';
import DayRail from './DayRail';
import ItemInspector from './ItemInspector';
import ItemTypePickerModal, { type PickerItemType } from './ItemTypePickerModal';
import MealModal from './MealModal';
import PlaceModal from './PlaceModal';
import PlacesPanel from './PlacesPanel';
import RoutesPanel from './RoutesPanel';
import SchedulePanel from './SchedulePanel';
import StayModal from './StayModal';
import PhotoModal from './PhotoModal';
import ExpenseManagerModal from './ExpenseManagerModal';
import TransportModal from './TransportModal';
import TripFormModal from './TripFormModal';
import TripHeader from './TripHeader';
import TripNoteModal from './TripNoteModal';

type PlaceModalState = { mode: 'create' } | { mode: 'edit'; place: TripPlaceDto } | null;
type TransportModalState =
  | { mode: 'create' }
  | { mode: 'edit'; transport: TransportDto }
  | null;
type ActivityModalState =
  | { mode: 'create' }
  | { mode: 'edit'; activity: ActivityDto }
  | null;
type MealModalState = { mode: 'create' } | { mode: 'edit'; meal: MealDto } | null;
type TripNoteModalState =
  | { mode: 'create' }
  | { mode: 'edit'; note: TripNoteDto }
  | null;
type StayModalState = { mode: 'create' } | { mode: 'edit'; stay: StayDto } | null;
type DeleteTarget =
  | { kind: 'trip' }
  | { kind: 'place'; place: TripPlaceDto }
  | { kind: 'transport'; transport: TransportDto }
  | { kind: 'activity'; activity: ActivityDto }
  | { kind: 'meal'; meal: MealDto }
  | { kind: 'tripNote'; note: TripNoteDto }
  | { kind: 'stay'; stay: StayDto }
  | null;
type EditorTab = 'schedule' | 'routes';

interface TripEditorProps {
  tripId: string;
  onBack: () => void;
}

function initialDay(trip: TripDto): string {
  const today = localDateKey();
  if (trip.days.some((day) => day.date === today)) return today;
  return trip.days[0]?.date ?? trip.startDate;
}

/** B-style editor: day schedule, place/route management and typed entry editors. */
export default function TripEditor({ tripId, onBack }: TripEditorProps) {
  const { t } = useTranslation();
  const [trip, setTrip] = useState<TripDto | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [activeTab, setActiveTab] = useState<EditorTab>('schedule');
  const [viewMode, setViewMode] = useState<TravelViewMode>('plan');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState(false);
  const [placeModal, setPlaceModal] = useState<PlaceModalState>(null);
  const [transportModal, setTransportModal] = useState<TransportModalState>(null);
  const [activityModal, setActivityModal] = useState<ActivityModalState>(null);
  const [mealModal, setMealModal] = useState<MealModalState>(null);
  const [tripNoteModal, setTripNoteModal] = useState<TripNoteModalState>(null);
  const [stayModal, setStayModal] = useState<StayModalState>(null);
  const [photoModal, setPhotoModal] = useState(false);
  const [expenseModal, setExpenseModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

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
  }, [reloadKey, t, tripId]);

  useEffect(() => {
    if (!trip) return;
    setViewMode(trip.status === 'ENDED' ? 'recall' : 'plan');
  }, [trip?.id]);

  useEffect(() => {
    if (!trip) return;
    setSelectedDate((current) =>
      current && trip.days.some((day) => day.date === current) ? current : initialDay(trip),
    );
  }, [trip]);

  // Derive the visible day during render: the first frame after the trip
  // loads must already show that day's entries instead of flashing empty.
  const activeDate = useMemo(() => {
    if (!trip) return '';
    if (selectedDate && trip.days.some((day) => day.date === selectedDate)) return selectedDate;
    return initialDay(trip);
  }, [selectedDate, trip]);

  const entries = useMemo(
    () => (trip ? buildScheduleEntries(trip, viewMode) : []),
    [trip, viewMode],
  );
  const selectedEntry = selectedKey
    ? entries.find((entry) => entry.key === selectedKey) ?? null
    : null;
  const dayCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const entry of entries) {
      if (entry.effectiveDate) counts[entry.effectiveDate] = (counts[entry.effectiveDate] ?? 0) + 1;
    }
    return counts;
  }, [entries]);

  useEffect(() => {
    if (selectedKey && !entries.some((entry) => entry.key === selectedKey)) {
      setSelectedKey(null);
    }
  }, [entries, selectedKey]);

  const reload = () => {
    setActionError(null);
    setReloadKey((value) => value + 1);
  };

  const clearSelection = () => setSelectedKey(null);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setActionError(null);
    try {
      if (deleteTarget.kind === 'trip') {
        await api.deleteTrip(tripId);
        setDeleteTarget(null);
        onBack();
        return;
      }
      if (deleteTarget.kind === 'place') await api.deletePlace(deleteTarget.place.id);
      else if (deleteTarget.kind === 'transport') {
        await api.deleteTransport(deleteTarget.transport.id);
      } else if (deleteTarget.kind === 'activity') {
        await api.deleteActivity(deleteTarget.activity.id);
      } else if (deleteTarget.kind === 'meal') {
        await api.deleteMeal(deleteTarget.meal.id);
      } else if (deleteTarget.kind === 'tripNote') {
        await api.deleteTripNote(deleteTarget.note.id);
      } else {
        await api.deleteStay(deleteTarget.stay.id);
      }
      setDeleteTarget(null);
      clearSelection();
      reload();
    } catch (caught) {
      setDeleteTarget(null);
      setActionError(translatedError(caught, t));
    } finally {
      setDeleting(false);
    }
  };

  const openEditorFor = (entry: ScheduleEntry) => {
    if (entry.kind === 'TRANSPORT') {
      setTransportModal({ mode: 'edit', transport: entry.item as TransportDto });
    } else if (entry.kind === 'ACTIVITY') {
      setActivityModal({ mode: 'edit', activity: entry.item as ActivityDto });
    } else if (entry.kind === 'MEAL') {
      setMealModal({ mode: 'edit', meal: entry.item as MealDto });
    } else if (entry.kind === 'NOTE') {
      setTripNoteModal({ mode: 'edit', note: entry.item as TripNoteDto });
    } else {
      setStayModal({ mode: 'edit', stay: entry.item as StayDto });
    }
  };

  const requestDeleteFor = (entry: ScheduleEntry) => {
    if (entry.kind === 'TRANSPORT') {
      setDeleteTarget({ kind: 'transport', transport: entry.item as TransportDto });
    } else if (entry.kind === 'ACTIVITY') {
      setDeleteTarget({ kind: 'activity', activity: entry.item as ActivityDto });
    } else if (entry.kind === 'MEAL') {
      setDeleteTarget({ kind: 'meal', meal: entry.item as MealDto });
    } else if (entry.kind === 'NOTE') {
      setDeleteTarget({ kind: 'tripNote', note: entry.item as TripNoteDto });
    } else {
      setDeleteTarget({ kind: 'stay', stay: entry.item as StayDto });
    }
  };

  const handleTypeSelect = (type: PickerItemType) => {
    setPickerOpen(false);
    if (type === 'TRANSPORT') setTransportModal({ mode: 'create' });
    else if (type === 'ACTIVITY') setActivityModal({ mode: 'create' });
    else if (type === 'MEAL') setMealModal({ mode: 'create' });
    else if (type === 'NOTE') setTripNoteModal({ mode: 'create' });
    else if (type === 'STAY') setStayModal({ mode: 'create' });
    else if (type === 'PHOTO') setPhotoModal(true);
    else if (type === 'EXPENSE') setExpenseModal(true);
    else setPlaceModal({ mode: 'create' });
  };

  if (loadError) {
    return (
      <section className="travel-page travel-trip-editor">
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

  const deleteCopy = (() => {
    if (!deleteTarget) return null;
    if (deleteTarget.kind === 'trip') {
      return { title: t('travel.deleteTripTitle'), message: t('travel.deleteTripMessage') };
    }
    if (deleteTarget.kind === 'place') {
      return { title: t('travel.deletePlaceTitle'), message: t('travel.deletePlaceMessage') };
    }
    if (deleteTarget.kind === 'transport') {
      return { title: t('transport.deleteTitle'), message: t('transport.deleteMessage') };
    }
    if (deleteTarget.kind === 'activity') {
      return { title: t('travel.activity.deleteTitle'), message: t('travel.activity.deleteMessage') };
    }
    if (deleteTarget.kind === 'meal') {
      return { title: t('travel.meal.deleteTitle'), message: t('travel.meal.deleteMessage') };
    }
    if (deleteTarget.kind === 'tripNote') {
      return { title: t('travel.note.deleteTitle'), message: t('travel.note.deleteMessage') };
    }
    return { title: t('travel.stay.deleteTitle'), message: t('travel.stay.deleteMessage') };
  })();

  return (
    <section className="travel-page travel-trip-editor">
      <TripHeader
        trip={trip}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onBack={onBack}
        onEdit={() => setEditingTrip(true)}
        onDelete={() => setDeleteTarget({ kind: 'trip' })}
      />
      {actionError && (
        <Alert tone="danger" className="travel-action-error">
          {actionError}
        </Alert>
      )}
      <Tabs<EditorTab>
        variant="underline"
        items={[
          { value: 'schedule', label: t('travel.schedule.tab') },
          { value: 'routes', label: t('travel.trip.routes') },
        ]}
        value={activeTab}
        onChange={setActiveTab}
        ariaLabel={t('travel.trip.tabsLabel')}
        className="travel-editor-tabs"
      />

      {activeTab === 'schedule' ? (
        <div className="travel-editor-grid travel-editor-grid--schedule">
          <DayRail
            days={trip.days}
            selectedDate={activeDate}
            counts={dayCounts}
            onSelect={(date) => {
              setSelectedDate(date);
              clearSelection();
            }}
          />
          <SchedulePanel
            trip={trip}
            entries={entries}
            selectedDate={activeDate}
            selectedKey={selectedKey}
            mode={viewMode}
            onSelect={(entry) => setSelectedKey(entry.key)}
            onAdd={() => setPickerOpen(true)}
          />
          <ItemInspector
            trip={trip}
            entry={selectedEntry}
            mode={viewMode}
            onEdit={openEditorFor}
            onDelete={requestDeleteFor}
          />
        </div>
      ) : (
        <div className="travel-editor-grid">
          <PlacesPanel
            places={trip.places}
            onAdd={() => setPlaceModal({ mode: 'create' })}
            onEdit={(place) => setPlaceModal({ mode: 'edit', place })}
            onDelete={(place) => setDeleteTarget({ kind: 'place', place })}
          />
          <RoutesPanel
            transports={trip.transports}
            onAdd={() => setTransportModal({ mode: 'create' })}
            onEdit={(transport) => setTransportModal({ mode: 'edit', transport })}
            onDelete={(transport) => setDeleteTarget({ kind: 'transport', transport })}
          />
        </div>
      )}

      {pickerOpen && (
        <ItemTypePickerModal onClose={() => setPickerOpen(false)} onSelect={handleTypeSelect} />
      )}
      {editingTrip && (
        <TripFormModal
          mode="edit"
          trip={trip}
          onClose={() => setEditingTrip(false)}
          onSaved={(saved) => {
            setTrip(saved);
            setEditingTrip(false);
          }}
        />
      )}
      {placeModal && (
        <PlaceModal
          trip={trip}
          place={placeModal.mode === 'edit' ? placeModal.place : undefined}
          onClose={() => setPlaceModal(null)}
          onSaved={() => {
            setPlaceModal(null);
            reload();
          }}
        />
      )}
      {transportModal && (
        <TransportModal
          trip={trip}
          transport={transportModal.mode === 'edit' ? transportModal.transport : undefined}
          onClose={() => setTransportModal(null)}
          onSaved={() => {
            setTransportModal(null);
            reload();
          }}
        />
      )}
      {activityModal && (
        <ActivityModal
          trip={trip}
          activity={activityModal.mode === 'edit' ? activityModal.activity : undefined}
          defaultDate={activeDate}
          onClose={() => setActivityModal(null)}
          onSaved={() => {
            setActivityModal(null);
            reload();
          }}
        />
      )}
      {mealModal && (
        <MealModal
          trip={trip}
          meal={mealModal.mode === 'edit' ? mealModal.meal : undefined}
          defaultDate={activeDate}
          onClose={() => setMealModal(null)}
          onSaved={() => {
            setMealModal(null);
            reload();
          }}
        />
      )}
      {expenseModal && (
        <ExpenseManagerModal
          trip={trip}
          defaultDate={activeDate}
          onClose={() => {
            setExpenseModal(false);
            reload();
          }}
        />
      )}
      {photoModal && (
        <PhotoModal
          trip={trip}
          onClose={() => {
            setPhotoModal(false);
            reload();
          }}
        />
      )}
      {stayModal && (
        <StayModal
          trip={trip}
          stay={stayModal.mode === 'edit' ? stayModal.stay : undefined}
          defaultDate={activeDate}
          onClose={() => setStayModal(null)}
          onSaved={() => {
            setStayModal(null);
            reload();
          }}
        />
      )}
      {tripNoteModal && (
        <TripNoteModal
          trip={trip}
          note={tripNoteModal.mode === 'edit' ? tripNoteModal.note : undefined}
          defaultDate={activeDate}
          onClose={() => setTripNoteModal(null)}
          onSaved={() => {
            setTripNoteModal(null);
            reload();
          }}
        />
      )}
      {deleteTarget && deleteCopy && (
        <ConfirmDialog
          title={deleteCopy.title}
          message={deleteCopy.message}
          confirmLabel={t('travel.delete')}
          cancelLabel={t('travel.cancel')}
          closeLabel={t('travel.close')}
          busy={deleting}
          onConfirm={() => void handleDelete()}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </section>
  );
}
