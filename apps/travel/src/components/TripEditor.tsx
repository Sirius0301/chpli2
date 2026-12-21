import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Loading } from '@chpli2/ui';
import type { TransportDto, TripDto, TripPlaceDto } from '@chpli2/shared';
import { api } from '../api';
import { translatedError } from '../utils/errors';
import ConfirmDialog from './ConfirmDialog';
import PlaceModal from './PlaceModal';
import PlacesPanel from './PlacesPanel';
import RoutesPanel from './RoutesPanel';
import TransportModal from './TransportModal';
import TripFormModal from './TripFormModal';
import TripHeader from './TripHeader';

type PlaceModalState = { mode: 'create' } | { mode: 'edit'; place: TripPlaceDto } | null;
type TransportModalState =
  | { mode: 'create' }
  | { mode: 'edit'; transport: TransportDto }
  | null;
type DeleteTarget =
  | { kind: 'trip' }
  | { kind: 'place'; place: TripPlaceDto }
  | { kind: 'transport'; transport: TransportDto }
  | null;

interface TripEditorProps {
  tripId: string;
  onBack: () => void;
}

/** I0 route editor shell: places on the left, transport list on the right. */
export default function TripEditor({ tripId, onBack }: TripEditorProps) {
  const { t } = useTranslation();
  const [trip, setTrip] = useState<TripDto | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [editingTrip, setEditingTrip] = useState(false);
  const [placeModal, setPlaceModal] = useState<PlaceModalState>(null);
  const [transportModal, setTransportModal] = useState<TransportModalState>(null);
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

  const reload = () => {
    setActionError(null);
    setReloadKey((value) => value + 1);
  };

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
      else await api.deleteTransport(deleteTarget.transport.id);
      setDeleteTarget(null);
      reload();
    } catch (caught) {
      setDeleteTarget(null);
      setActionError(translatedError(caught, t));
    } finally {
      setDeleting(false);
    }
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
      return {
        title: t('travel.deleteTripTitle'),
        message: t('travel.deleteTripMessage'),
      };
    }
    if (deleteTarget.kind === 'place') {
      return {
        title: t('travel.deletePlaceTitle'),
        message: t('travel.deletePlaceMessage'),
      };
    }
    return {
      title: t('transport.deleteTitle'),
      message: t('transport.deleteMessage'),
    };
  })();

  return (
    <section className="travel-page travel-trip-editor">
      <TripHeader
        trip={trip}
        onBack={onBack}
        onEdit={() => setEditingTrip(true)}
        onDelete={() => setDeleteTarget({ kind: 'trip' })}
      />
      {actionError && (
        <Alert tone="danger" className="travel-action-error">
          {actionError}
        </Alert>
      )}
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
