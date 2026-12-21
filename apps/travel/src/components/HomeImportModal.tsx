import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Field, Input, Modal } from '@chpli2/ui';
import type { ImportBatchDto } from '@chpli2/shared';
import { api } from '../api';
import { addDaysToDateKey, localDateKey } from '../utils/datetime';
import { translatedError } from '../utils/errors';
import { formatBytes } from '../utils/form';
import TripImportPreview from './TripImportPreview';

interface HomeImportModalProps {
  file: File;
  onClose: () => void;
  onImported: (tripId: string) => void;
}

/** New-trip import for PDF/Markdown/text/image files: setup, parse preview, confirm. */
export default function HomeImportModal({ file, onClose, onImported }: HomeImportModalProps) {
  const { t } = useTranslation();
  const formId = useId();
  const today = localDateKey();
  const [phase, setPhase] = useState<'setup' | 'preview'>('setup');
  const [title, setTitle] = useState(file.name.replace(/\.[^.]+$/, '') || t('travel.home.importDefaultTitle'));
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(addDaysToDateKey(today, 4));
  const [tempTripId, setTempTripId] = useState<string | null>(null);
  const [batch, setBatch] = useState<ImportBatchDto | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePreview = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError(t('trip.titleRequired'));
      return;
    }
    if (endDate < startDate) {
      setError(t('travel.tripForm.endBeforeStart'));
      return;
    }
    setBusy(true);
    setError(null);
    let createdId: string | null = null;
    try {
      const trip = await api.createTrip({
        title: title.trim(),
        startDate,
        endDate,
        status: 'PLANNED',
        travelers: [],
        budgetMinor: null,
        budgetCurrency: null,
      });
      createdId = trip.id;
      setTempTripId(trip.id);
      const createdBatch = await api.createImport(trip.id, file);
      setBatch(createdBatch);
      setPhase('preview');
    } catch (caught) {
      if (createdId) {
        await api.deleteTrip(createdId).catch(() => undefined);
        setTempTripId(null);
      }
      setError(translatedError(caught, t));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async () => {
    if (!batch || !tempTripId) return;
    setBusy(true);
    setError(null);
    try {
      await api.confirmImport(batch.id);
      setBusy(false);
      onImported(tempTripId);
    } catch (caught) {
      setBusy(false);
      setError(translatedError(caught, t));
    }
  };

  const handleClose = async () => {
    if (busy) return;
    if (tempTripId) {
      setBusy(true);
      await api.deleteTrip(tempTripId).catch(() => undefined);
    }
    onClose();
  };

  return (
    <Modal
      open
      onClose={() => void handleClose()}
      title={t('travel.home.importTitle')}
      closeLabel={t('travel.close')}
      width={680}
      footer={
        phase === 'setup' ? (
          <>
            <Button onClick={() => void handleClose()} disabled={busy}>
              {t('travel.cancel')}
            </Button>
            <Button type="submit" form={formId} variant="primary" disabled={busy}>
              {busy ? t('travel.home.importParsing') : t('travel.home.importPreview')}
            </Button>
          </>
        ) : (
          <>
            <Button onClick={() => void handleClose()} disabled={busy}>
              {t('travel.cancel')}
            </Button>
            <Button variant="primary" onClick={() => void handleConfirm()} disabled={busy}>
              {busy ? t('travel.home.importing') : t('travel.home.importConfirm')}
            </Button>
          </>
        )
      }
    >
      {error && <Alert tone="danger">{error}</Alert>}
      <p className="travel-home-import__file">
        <strong>{file.name}</strong>
        <span>{formatBytes(file.size)}</span>
      </p>
      {phase === 'setup' ? (
        <form id={formId} className="travel-form" onSubmit={(event) => void handlePreview(event)}>
          <p className="travel-home-import__hint">{t('travel.home.importSetupHint')}</p>
          <Field label={t('trip.titleLabel')} required>
            <Input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={200}
              required
            />
          </Field>
          <div className="travel-form-grid">
            <Field label={t('travel.tripForm.startDate')} required>
              <Input
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                required
              />
            </Field>
            <Field label={t('travel.tripForm.endDate')} required>
              <Input
                type="date"
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
                required
              />
            </Field>
          </div>
        </form>
      ) : (
        batch && <TripImportPreview batch={batch} />
      )}
    </Modal>
  );
}
