import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Tabs } from '@chpli2/ui';
import type { ImportBatchDto, TravelExportFormat, TripDto } from '@chpli2/shared';
import { api } from '../api';
import { translatedError } from '../utils/errors';
import { formatBytes } from '../utils/form';
import ConfirmDialog from './ConfirmDialog';
import TripImportPreview from './TripImportPreview';

interface TripTransferProps {
  trip: TripDto;
  onChanged: () => void;
}

/** Import previews and export downloads for one trip. */
export default function TripTransfer({ trip, onChanged }: TripTransferProps) {
  const { t, i18n } = useTranslation();
  const [batches, setBatches] = useState<ImportBatchDto[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [undoOpen, setUndoOpen] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exportedFile, setExportedFile] = useState<string | null>(null);
  const [format, setFormat] = useState<TravelExportFormat>('JSON');
  const [includePhotos, setIncludePhotos] = useState(true);
  const [hideConfirmations, setHideConfirmations] = useState(false);
  const [hidePrices, setHidePrices] = useState(false);
  const [includeExpenses, setIncludeExpenses] = useState(true);
  const fileInput = useRef<HTMLInputElement>(null);
  const selected = batches.find((batch) => batch.id === selectedId) ?? batches[0] ?? null;

  useEffect(() => {
    let cancelled = false;
    void api
      .listImports(trip.id)
      .then((rows) => {
        if (cancelled) return;
        setBatches(rows);
        setSelectedId((current) => current ?? rows[0]?.id ?? null);
      })
      .catch((caught) => {
        if (!cancelled) setError(translatedError(caught, t));
      });
    return () => {
      cancelled = true;
    };
  }, [t, trip.id]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const batch = await api.createImport(trip.id, file);
      setBatches((current) => [batch, ...current.filter((item) => item.id !== batch.id)]);
      setSelectedId(batch.id);
    } catch (caught) {
      setError(translatedError(caught, t));
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const handleConfirm = async () => {
    if (!selected) return;
    setConfirming(true);
    setError(null);
    try {
      const updated = await api.confirmImport(selected.id);
      setBatches((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      onChanged();
    } catch (caught) {
      setError(translatedError(caught, t));
    } finally {
      setConfirming(false);
    }
  };

  const handleUndo = async () => {
    if (!selected) return;
    setUndoing(true);
    setError(null);
    try {
      const updated = await api.undoImport(selected.id);
      setBatches((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      setUndoOpen(false);
      onChanged();
    } catch (caught) {
      setError(translatedError(caught, t));
      setUndoOpen(false);
    } finally {
      setUndoing(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    setError(null);
    setExportedFile(null);
    try {
      const result = await api.exportTrip(trip.id, {
        format,
        includePhotos,
        hideConfirmations,
        hidePrices,
        includeExpenses,
        language: i18n.language,
      });
      const url = URL.createObjectURL(result.blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = result.fileName;
      link.click();
      URL.revokeObjectURL(url);
      setExportedFile(result.fileName);
    } catch (caught) {
      setError(translatedError(caught, t));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="travel-transfer">
      {error && <Alert tone="danger">{error}</Alert>}
      <section className="travel-card" aria-label={t('travel.transfer.importTitle')}>
        <div className="travel-card__head">
          <div>
            <h2 className="travel-card__title">{t('travel.transfer.importTitle')}</h2>
            <p className="travel-page-sub">{t('travel.transfer.importHint')}</p>
          </div>
          <span className="travel-photo-count">
            {t('travel.transfer.batchCount', { count: batches.length })}
          </span>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept=".pdf,.json,.md,.markdown,.txt,.csv,.xlsx,.xls,.png,.jpg,.jpeg,.webp,.gif"
          className="travel-transfer__input"
          aria-label={t('travel.transfer.fileLabel')}
          onChange={(event) => void handleFile(event.target.files?.[0])}
        />
        <div className="travel-transfer__dropzone">
          <p>{t('travel.transfer.acceptHint')}</p>
          <Button
            size="sm"
            disabled={uploading}
            onClick={() => fileInput.current?.click()}
          >
            {t(uploading ? 'travel.transfer.uploading' : 'travel.transfer.chooseFile')}
          </Button>
        </div>
        {batches.length > 0 && (
          <div className="travel-transfer__batches">
            {batches.map((batch) => (
              <button
                key={batch.id}
                type="button"
                className={`travel-transfer__batch${
                  batch.id === selected?.id ? ' travel-transfer__batch--active' : ''
                }`}
                aria-pressed={batch.id === selected?.id}
                onClick={() => setSelectedId(batch.id)}
              >
                <span>
                  <strong>{batch.fileName}</strong>
                  <small>
                    {batch.sourceType} · {formatBytes(batch.sizeBytes)} ·{' '}
                    {t(`travel.transfer.status.${batch.status}`)}
                  </small>
                </span>
                <span className="travel-transfer__count">
                  {t('travel.transfer.importedItems', {
                    count: batch.status === 'IMPORTED' ? batch.importedCount : batch.preview.items.length,
                  })}
                </span>
              </button>
            ))}
          </div>
        )}
        {selected && (
          <div className="travel-transfer__preview">
            <div className="travel-transfer__preview-head">
              <div>
                <h3>{selected.fileName}</h3>
                <p>{t(`travel.transfer.status.${selected.status}`)}</p>
              </div>
              {selected.status === 'PREVIEW' && (
                <Button
                  size="sm"
                  variant="primary"
                  disabled={confirming}
                  onClick={() => void handleConfirm()}
                >
                  {t(confirming ? 'travel.transfer.confirming' : 'travel.transfer.confirm')}
                </Button>
              )}
              {selected.status === 'IMPORTED' && selected.canUndo && (
                <Button
                  size="sm"
                  variant="danger"
                  disabled={undoing}
                  onClick={() => setUndoOpen(true)}
                >
                  {t('travel.transfer.undo')}
                </Button>
              )}
            </div>
            {selected.error && <Alert tone="danger">{selected.error}</Alert>}
            <TripImportPreview batch={selected} />
          </div>
        )}
      </section>

      <section className="travel-card" aria-label={t('travel.transfer.exportTitle')}>
        <div className="travel-card__head">
          <div>
            <h2 className="travel-card__title">{t('travel.transfer.exportTitle')}</h2>
            <p className="travel-page-sub">{t('travel.transfer.exportHint')}</p>
          </div>
        </div>
        <Tabs<TravelExportFormat>
          variant="pill"
          size="sm"
          className="travel-transfer__formats"
          items={[
            { value: 'JSON', label: t('travel.transfer.format.JSON') },
            { value: 'ITINERARY', label: t('travel.transfer.format.ITINERARY') },
            { value: 'MEMORY', label: t('travel.transfer.format.MEMORY') },
            { value: 'PDF', label: t('travel.transfer.format.PDF') },
            { value: 'PNG', label: t('travel.transfer.format.PNG') },
          ]}
          value={format}
          onChange={setFormat}
          ariaLabel={t('travel.transfer.formatLabel')}
        />
        <div className="travel-transfer__options">
          <label className="travel-checkbox">
            <input
              type="checkbox"
              checked={includePhotos}
              onChange={(event) => setIncludePhotos(event.target.checked)}
            />
            {t('travel.transfer.includePhotos')}
          </label>
          <label className="travel-checkbox">
            <input
              type="checkbox"
              checked={hideConfirmations}
              onChange={(event) => setHideConfirmations(event.target.checked)}
            />
            {t('travel.transfer.hideConfirmations')}
          </label>
          <label className="travel-checkbox">
            <input
              type="checkbox"
              checked={hidePrices}
              onChange={(event) => setHidePrices(event.target.checked)}
            />
            {t('travel.transfer.hidePrices')}
          </label>
          <label className="travel-checkbox">
            <input
              type="checkbox"
              checked={includeExpenses}
              onChange={(event) => setIncludeExpenses(event.target.checked)}
            />
            {t('travel.transfer.includeExpenses')}
          </label>
        </div>
        <p className="travel-transfer__note">{t('travel.transfer.privacyNote')}</p>
        <Button
          variant="primary"
          disabled={exporting}
          onClick={() => void handleExport()}
        >
          {t(exporting ? 'travel.transfer.exporting' : 'travel.transfer.exportButton')}
        </Button>
        {exportedFile && (
          <p className="travel-transfer__note" role="status">
            {t('travel.transfer.exported', { fileName: exportedFile })}
          </p>
        )}
      </section>
      {undoOpen && (
        <ConfirmDialog
          title={t('travel.transfer.undoConfirmTitle')}
          message={t('travel.transfer.undoConfirmMessage')}
          confirmLabel={t(undoing ? 'travel.transfer.undoing' : 'travel.transfer.undoConfirm')}
          cancelLabel={t('travel.cancel')}
          closeLabel={t('travel.close')}
          busy={undoing}
          onConfirm={() => void handleUndo()}
          onCancel={() => setUndoOpen(false)}
        />
      )}
    </div>
  );
}
