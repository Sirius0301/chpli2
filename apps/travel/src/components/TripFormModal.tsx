import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Field, Input, Modal, Select } from '@chpli2/ui';
import {
  TRIP_STATUSES,
  type TripDto,
  type TripStatus,
  type TripSummaryDto,
} from '@chpli2/shared';
import { api } from '../api';
import {
  addDaysToDateKey,
  localDateKey,
} from '../utils/datetime';
import { translatedError } from '../utils/errors';

interface TripFormModalProps {
  mode: 'create' | 'edit';
  trip?: TripSummaryDto;
  onClose: () => void;
  onSaved: (trip: TripDto) => void;
}

/** Create/edit only the trip metadata that I0 uses: title, dates, status, travelers. */
export default function TripFormModal({ mode, trip, onClose, onSaved }: TripFormModalProps) {
  const { t } = useTranslation();
  const formId = useId();
  const today = localDateKey();
  const [title, setTitle] = useState(trip?.title ?? '');
  const [startDate, setStartDate] = useState(trip?.startDate ?? today);
  const [endDate, setEndDate] = useState(trip?.endDate ?? addDaysToDateKey(today, 4));
  const [status, setStatus] = useState<TripStatus>(trip?.status ?? 'PLANNED');
  const [travelers, setTravelers] = useState(trip?.travelers.join(', ') ?? '');
  const [budget, setBudget] = useState(
    trip?.budgetMinor != null ? (trip.budgetMinor / 100).toFixed(2) : '',
  );
  const [budgetCurrency, setBudgetCurrency] = useState(trip?.budgetCurrency ?? 'CNY');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError(t('trip.titleRequired'));
      return;
    }
    if (endDate < startDate) {
      setError(t('travel.tripForm.endBeforeStart'));
      return;
    }
    setSubmitting(true);
    setError(null);
    const parsedTravelers = travelers
      .split(/[,，]/)
      .map((item) => item.trim())
      .filter(Boolean);
    const body = {
      title: title.trim(),
      startDate,
      endDate,
      status,
      travelers: parsedTravelers,
      budgetMinor: budget.trim() ? Math.round(Number(budget) * 100) : null,
      budgetCurrency: budget.trim() ? budgetCurrency.trim().toUpperCase() : null,
    };
    try {
      const saved =
        mode === 'create'
          ? await api.createTrip(body)
          : await api.updateTrip(trip!.id, body);
      onSaved(saved);
    } catch (caught) {
      setError(translatedError(caught, t));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={t(mode === 'create' ? 'trip.newTitle' : 'travel.editTrip')}
      closeLabel={t('travel.close')}
      width={540}
      footer={
        <>
          <Button onClick={onClose} disabled={submitting}>
            {t('travel.cancel')}
          </Button>
          <Button type="submit" form={formId} variant="primary" disabled={submitting}>
            {t(
              mode === 'create'
                ? submitting
                  ? 'trip.creating'
                  : 'trip.create'
                : submitting
                  ? 'travel.saving'
                  : 'travel.save',
            )}
          </Button>
        </>
      }
    >
      <form id={formId} className="travel-form" onSubmit={handleSubmit}>
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label={t('trip.titleLabel')} required>
          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={t('trip.titlePlaceholder')}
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
        <div className="travel-form-grid">
          <Field label={t('travel.tripForm.budget')}>
            <Input
              type="number"
              min={0}
              step="0.01"
              value={budget}
              onChange={(event) => setBudget(event.target.value)}
            />
          </Field>
          <Field label={t('travel.tripForm.currency')}>
            <Input
              value={budgetCurrency}
              onChange={(event) => setBudgetCurrency(event.target.value.toUpperCase())}
              maxLength={3}
            />
          </Field>
        </div>
        <div className="travel-form-grid">
          <Field label={t('travel.tripForm.status')}>
            <Select
              value={status}
              onChange={(event) => setStatus(event.target.value as TripStatus)}
            >
              {TRIP_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {t(`trip.status.${item}`)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('travel.tripForm.travelers')}>
            <Input
              value={travelers}
              onChange={(event) => setTravelers(event.target.value)}
              placeholder={t('travel.tripForm.travelersPlaceholder')}
            />
          </Field>
        </div>
      </form>
    </Modal>
  );
}
