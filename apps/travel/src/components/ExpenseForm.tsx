import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Field, Input, Select, Textarea } from '@chpli2/ui';
import { EXPENSE_CATEGORIES, type ExpenseDto, type TripDto } from '@chpli2/shared';
import { api } from '../api';
import { translatedError } from '../utils/errors';

interface ExpenseFormProps {
  trip: TripDto;
  expense?: ExpenseDto;
  defaultDate: string;
  onSaved: (expense: ExpenseDto) => void;
}

/** Create/edit form for one expense. */
export default function ExpenseForm({
  trip,
  expense,
  defaultDate,
  onSaved,
}: ExpenseFormProps) {
  const { t } = useTranslation();
  const [title, setTitle] = useState(expense?.title ?? '');
  const [category, setCategory] = useState<ExpenseDto['category']>(expense?.category ?? 'FOOD');
  const [amount, setAmount] = useState(
    expense ? (expense.amountMinor / 100).toFixed(2) : '',
  );
  const [currency, setCurrency] = useState(expense?.currency ?? trip.budgetCurrency ?? 'CNY');
  const [date, setDate] = useState(expense?.date ?? defaultDate);
  const [notes, setNotes] = useState(expense?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const numeric = Number(amount);
    if (!title.trim()) {
      setError(t('travel.entry.titleRequired'));
      return;
    }
    if (!Number.isFinite(numeric) || numeric < 0) {
      setError(t('travel.expense.amountInvalid'));
      return;
    }
    setSaving(true);
    setError(null);
    const payload = {
      title: title.trim(),
      category,
      amountMinor: Math.round(numeric * 100),
      currency: currency.trim().toUpperCase(),
      date,
      notes: notes.trim() || null,
    };
    try {
      const saved = expense
        ? await api.updateExpense(expense.id, payload)
        : await api.createExpense(trip.id, payload);
      onSaved(saved);
    } catch (caught) {
      setError(translatedError(caught, t));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="travel-form" onSubmit={handleSubmit}>
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="travel-form-grid">
        <Field label={t('travel.expense.fieldTitle')} required>
          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={200}
            required
          />
        </Field>
        <Field label={t('travel.expense.category')}>
          <Select
            value={category}
            onChange={(event) => setCategory(event.target.value as ExpenseDto['category'])}
          >
            {EXPENSE_CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {t(`travel.expense.category.${item}`)}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <div className="travel-form-grid">
        <Field label={t('travel.expense.amount')} required>
          <Input
            type="number"
            min={0}
            step="0.01"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            required
          />
        </Field>
        <Field label={t('travel.expense.currency')} required>
          <Input
            value={currency}
            onChange={(event) => setCurrency(event.target.value.toUpperCase())}
            maxLength={3}
            required
          />
        </Field>
        <Field label={t('travel.expense.date')} required>
          <Input
            type="date"
            value={date}
            min={trip.startDate}
            max={trip.endDate}
            onChange={(event) => setDate(event.target.value)}
            required
          />
        </Field>
      </div>
      <Field label={t('travel.expense.notes')}>
        <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} />
      </Field>
      {trip.budgetCurrency && currency.trim().toUpperCase() !== trip.budgetCurrency && (
        <p className="travel-expense__rate-hint">
          {t('travel.expense.rateHint', { currency: trip.budgetCurrency })}
        </p>
      )}
      <div className="travel-expense__actions">
        <Button type="submit" variant="primary" disabled={saving}>
          {t(saving ? 'travel.saving' : 'travel.save')}
        </Button>
      </div>
    </form>
  );
}
