import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Field, Input, Modal, Select, Textarea } from '@chpli2/ui';
import { MEAL_TYPES, type MealDto, type MealType, type TripDto } from '@chpli2/shared';
import { api } from '../api';
import { translatedError } from '../utils/errors';
import { joinList, optionalInt, optionalNumber, splitList } from '../utils/form';

interface MealModalProps {
  trip: TripDto;
  meal?: MealDto;
  defaultDate?: string;
  onClose: () => void;
  onSaved: () => void;
}

/** Add/edit a meal; actual arrival and notes are optional recall fields. */
export default function MealModal({ trip, meal, defaultDate, onClose, onSaved }: MealModalProps) {
  const { t } = useTranslation();
  const formId = useId();
  const [restaurant, setRestaurant] = useState(meal?.restaurant ?? '');
  const [mealType, setMealType] = useState<MealType>(meal?.mealType ?? 'OTHER');
  const [date, setDate] = useState(meal?.date ?? defaultDate ?? trip.startDate);
  const [timeSlot, setTimeSlot] = useState(meal?.timeSlot ?? '');
  const [locationPlaceId, setLocationPlaceId] = useState(meal?.locationPlaceId ?? '');
  const [address, setAddress] = useState(meal?.address ?? '');
  const [bookingUrl, setBookingUrl] = useState(meal?.bookingUrl ?? '');
  const [dishes, setDishes] = useState(joinList(meal?.dishes));
  const [peopleCount, setPeopleCount] = useState(meal?.peopleCount?.toString() ?? '');
  const [notes, setNotes] = useState(meal?.notes ?? '');
  const [actualDate, setActualDate] = useState(meal?.actualDate ?? '');
  const [actualTimeSlot, setActualTimeSlot] = useState(meal?.actualTimeSlot ?? '');
  const [rating, setRating] = useState(meal?.rating?.toString() ?? '');
  const [actualNotes, setActualNotes] = useState(meal?.actualNotes ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!restaurant.trim()) {
      setError(t('travel.entry.titleRequired'));
      return;
    }
    setSubmitting(true);
    setError(null);
    const body = {
      restaurant: restaurant.trim(),
      mealType,
      date,
      timeSlot: timeSlot.trim() || null,
      locationPlaceId: locationPlaceId || null,
      address: address.trim() || null,
      bookingUrl: bookingUrl.trim() || null,
      dishes: splitList(dishes),
      peopleCount: optionalInt(peopleCount),
      notes: notes.trim() || null,
      actualDate: actualDate || null,
      actualTimeSlot: actualTimeSlot.trim() || null,
      rating: optionalNumber(rating),
      actualNotes: actualNotes.trim() || null,
    };
    try {
      if (meal) await api.updateMeal(meal.id, body);
      else await api.createMeal(trip.id, body);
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
      title={t(meal ? 'travel.meal.editTitle' : 'travel.meal.addTitle')}
      closeLabel={t('travel.close')}
      width={760}
      footer={
        <>
          <Button onClick={onClose} disabled={submitting}>
            {t('travel.cancel')}
          </Button>
          <Button type="submit" form={formId} variant="primary" disabled={submitting}>
            {t(submitting ? 'travel.saving' : 'travel.save')}
          </Button>
        </>
      }
    >
      <form id={formId} className="travel-form" onSubmit={handleSubmit}>
        {error && <Alert tone="danger">{error}</Alert>}
        <div className="travel-form-grid">
          <Field label={t('travel.meal.restaurant')} required>
            <Input
              value={restaurant}
              onChange={(event) => setRestaurant(event.target.value)}
              maxLength={200}
              required
            />
          </Field>
          <Field label={t('travel.meal.mealType')}>
            <Select
              value={mealType}
              onChange={(event) => setMealType(event.target.value as MealType)}
            >
              {MEAL_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t(`travel.mealType.${type}`)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="travel-form-grid">
          <Field label={t('travel.entry.date')} required>
            <Input
              type="date"
              value={date}
              min={trip.startDate}
              max={trip.endDate}
              onChange={(event) => setDate(event.target.value)}
              required
            />
          </Field>
          <Field label={t('travel.meal.timeSlot')}>
            <Input
              value={timeSlot}
              onChange={(event) => setTimeSlot(event.target.value)}
              placeholder="19:30"
            />
          </Field>
          <Field label={t('travel.entry.location')}>
            <Select
              value={locationPlaceId}
              onChange={(event) => setLocationPlaceId(event.target.value)}
            >
              <option value="">{t('travel.entry.noLocation')}</option>
              {trip.places.map((place) => (
                <option key={place.id} value={place.id}>
                  {place.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('travel.meal.address')}>
            <Input value={address} onChange={(event) => setAddress(event.target.value)} />
          </Field>
        </div>
        <div className="travel-form-grid">
          <Field label={t('travel.entry.bookingUrl')}>
            <Input value={bookingUrl} onChange={(event) => setBookingUrl(event.target.value)} />
          </Field>
          <Field label={t('travel.meal.dishes')}>
            <Input value={dishes} onChange={(event) => setDishes(event.target.value)} />
          </Field>
          <Field label={t('travel.meal.peopleCount')}>
            <Input
              type="number"
              min={1}
              max={100}
              value={peopleCount}
              onChange={(event) => setPeopleCount(event.target.value)}
            />
          </Field>
        </div>
        <Field label={t('travel.entry.notes')}>
          <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} />
        </Field>

        <div className="travel-form-section">
          <h3>{t('travel.entry.actualSection')}</h3>
          <p>{t('travel.entry.actualHint')}</p>
        </div>
        <div className="travel-form-grid">
          <Field label={t('travel.entry.actualDate')}>
            <Input
              type="date"
              value={actualDate}
              min={trip.startDate}
              max={trip.endDate}
              onChange={(event) => setActualDate(event.target.value)}
            />
          </Field>
          <Field label={t('travel.entry.actualTimeSlot')}>
            <Input
              value={actualTimeSlot}
              onChange={(event) => setActualTimeSlot(event.target.value)}
              placeholder="19:40"
            />
          </Field>
          <Field label={t('travel.entry.rating')}>
            <Input
              type="number"
              min={0}
              max={5}
              step={0.5}
              value={rating}
              onChange={(event) => setRating(event.target.value)}
            />
          </Field>
        </div>
        <Field label={t('travel.entry.actualNotes')}>
          <Textarea
            value={actualNotes}
            onChange={(event) => setActualNotes(event.target.value)}
            rows={2}
          />
        </Field>
      </form>
    </Modal>
  );
}
