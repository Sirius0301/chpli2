import { useId, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Field, Input, Modal, Select, Textarea } from '@chpli2/ui';
import {
  ROUTE_LEVELS,
  type RouteLevel,
  type TripDto,
  type TripPlaceDto,
} from '@chpli2/shared';
import { api } from '../api';
import { translatedError } from '../utils/errors';

interface PlaceModalProps {
  trip: TripDto;
  place?: TripPlaceDto;
  onClose: () => void;
  onSaved: () => void;
}

function optionalNumber(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Create/edit a country, city or location inside one trip. */
export default function PlaceModal({ trip, place, onClose, onSaved }: PlaceModalProps) {
  const { t } = useTranslation();
  const formId = useId();
  const [level, setLevel] = useState<RouteLevel>(place?.level ?? 'COUNTRY');
  const [parentId, setParentId] = useState(place?.parentId ?? '');
  const [name, setName] = useState(place?.name ?? '');
  const [timezone, setTimezone] = useState(place?.timezone ?? '');
  const [latitude, setLatitude] = useState(place?.latitude?.toString() ?? '');
  const [longitude, setLongitude] = useState(place?.longitude?.toString() ?? '');
  const [address, setAddress] = useState(place?.address ?? '');
  const [category, setCategory] = useState(place?.category ?? '');
  const [notes, setNotes] = useState(place?.notes ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parentOptions = useMemo(() => {
    const parentLevel = level === 'CITY' ? 'COUNTRY' : level === 'LOCATION' ? 'CITY' : null;
    return parentLevel ? trip.places.filter((item) => item.level === parentLevel) : [];
  }, [level, trip.places]);

  const needsParent = level !== 'COUNTRY';
  const parentMissing = needsParent && !parentId;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setError(t('travel.place.nameRequired'));
      return;
    }
    if (needsParent && !parentId) {
      setError(t('travel.place.parentRequired'));
      return;
    }
    setSubmitting(true);
    setError(null);
    const body = {
      parentId: level === 'COUNTRY' ? null : parentId || null,
      name: name.trim(),
      timezone: timezone.trim() || null,
      latitude: optionalNumber(latitude),
      longitude: optionalNumber(longitude),
      address: address.trim() || null,
      category: category.trim() || null,
      notes: notes.trim() || null,
    };
    try {
      if (place) {
        await api.updatePlace(place.id, body);
      } else {
        await api.createPlace(trip.id, { ...body, level });
      }
      onSaved();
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
      title={t(place ? 'travel.place.editTitle' : 'travel.place.addTitle')}
      closeLabel={t('travel.close')}
      width={560}
      footer={
        <>
          <Button onClick={onClose} disabled={submitting}>
            {t('travel.cancel')}
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="primary"
            disabled={submitting || (needsParent && parentOptions.length === 0)}
          >
            {t(submitting ? 'travel.saving' : 'travel.save')}
          </Button>
        </>
      }
    >
      <form id={formId} className="travel-form" onSubmit={handleSubmit}>
        {error && <Alert tone="danger">{error}</Alert>}
        <div className="travel-form-grid">
          <Field label={t('travel.place.level')}>
            <Select
              value={level}
              disabled={Boolean(place)}
              onChange={(event) => {
                setLevel(event.target.value as RouteLevel);
                setParentId('');
              }}
            >
              {ROUTE_LEVELS.map((item) => (
                <option key={item} value={item}>
                  {t(`transport.level.${item}`)}
                </option>
              ))}
            </Select>
          </Field>
          {needsParent && (
            <Field label={t('travel.place.parent')} required>
              <Select
                value={parentId}
                onChange={(event) => setParentId(event.target.value)}
                required
              >
                <option value="">{t('travel.place.parentPlaceholder')}</option>
                {parentOptions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </div>
        {needsParent && parentOptions.length === 0 && (
          <Alert tone="warning">{t('travel.place.noParent')}</Alert>
        )}
        <Field label={t('travel.place.name')} required>
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={t('travel.place.namePlaceholder')}
            maxLength={200}
            required
          />
        </Field>
        <div className="travel-form-grid">
          <Field label={t('travel.place.timezone')}>
            <Input
              value={timezone}
              onChange={(event) => setTimezone(event.target.value)}
              placeholder={t('travel.place.timezonePlaceholder')}
            />
          </Field>
          <Field label={t('travel.place.category')}>
            <Input value={category} onChange={(event) => setCategory(event.target.value)} />
          </Field>
          <Field label={t('travel.place.latitude')}>
            <Input
              type="number"
              step="any"
              value={latitude}
              onChange={(event) => setLatitude(event.target.value)}
            />
          </Field>
          <Field label={t('travel.place.longitude')}>
            <Input
              type="number"
              step="any"
              value={longitude}
              onChange={(event) => setLongitude(event.target.value)}
            />
          </Field>
        </div>
        <Field label={t('travel.place.address')}>
          <Input value={address} onChange={(event) => setAddress(event.target.value)} />
        </Field>
        <Field label={t('travel.place.notes')}>
          <Textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={3}
          />
        </Field>
        {parentMissing && needsParent && parentOptions.length > 0 && (
          <p className="travel-form-hint">{t('travel.place.parentRequired')}</p>
        )}
      </form>
    </Modal>
  );
}
