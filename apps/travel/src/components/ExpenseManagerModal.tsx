import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Modal } from '@chpli2/ui';
import type { ExpenseDto, TripDto } from '@chpli2/shared';
import { api } from '../api';
import { translatedError } from '../utils/errors';
import { formatMoney } from '../utils/money';
import ConfirmDialog from './ConfirmDialog';
import ExpenseForm from './ExpenseForm';

interface ExpenseManagerModalProps {
  trip: TripDto;
  defaultDate: string;
  onClose: () => void;
}

/** Expense records manager opened from the editor type picker. */
export default function ExpenseManagerModal({
  trip,
  defaultDate,
  onClose,
}: ExpenseManagerModalProps) {
  const { t, i18n } = useTranslation();
  const [expenses, setExpenses] = useState<ExpenseDto[]>(trip.expenses);
  const [selectedId, setSelectedId] = useState<string | null>(trip.expenses[0]?.id ?? null);
  const [creating, setCreating] = useState(trip.expenses.length === 0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selected = expenses.find((expense) => expense.id === selectedId);

  const handleSaved = (saved: ExpenseDto) => {
    setExpenses((current) => {
      const exists = current.some((expense) => expense.id === saved.id);
      return exists
        ? current.map((expense) => (expense.id === saved.id ? saved : expense))
        : [saved, ...current];
    });
    setSelectedId(saved.id);
    setCreating(false);
  };

  const handleDelete = async () => {
    if (!selectedId) return;
    setBusy(true);
    setError(null);
    try {
      await api.deleteExpense(selectedId);
      const next = expenses.filter((expense) => expense.id !== selectedId);
      setExpenses(next);
      setSelectedId(next[0]?.id ?? null);
      setCreating(next.length === 0);
      setConfirmDelete(false);
    } catch (caught) {
      setError(translatedError(caught, t));
    } finally {
      setBusy(false);
    }
  };

  const showForm = creating || Boolean(selected);
  return (
    <Modal
      open
      onClose={onClose}
      title={t('travel.expense.managerTitle')}
      closeLabel={t('travel.close')}
      width={760}
      footer={
        <Button onClick={onClose} disabled={busy}>
          {t('travel.close')}
        </Button>
      }
    >
      <div className="travel-expense-manager">
        {error && <Alert tone="danger">{error}</Alert>}
        <div className="travel-expense-manager__head">
          <span>{t('travel.expense.count', { count: expenses.length })}</span>
          <Button
            size="sm"
            onClick={() => {
              setSelectedId(null);
              setCreating(true);
            }}
          >
            {t('travel.expense.new')}
          </Button>
        </div>
        {expenses.length > 0 && (
          <div className="travel-expense-manager__list">
            {expenses.map((expense) => (
              <button
                key={expense.id}
                type="button"
                className={`travel-expense-manager__item${
                  !creating && expense.id === selectedId
                    ? ' travel-expense-manager__item--active'
                    : ''
                }`}
                aria-pressed={!creating && expense.id === selectedId}
                onClick={() => {
                  setSelectedId(expense.id);
                  setCreating(false);
                }}
              >
                <span>
                  <strong>{expense.title}</strong>
                  <small>
                    {expense.date} · {t(`travel.expense.category.${expense.category}`)}
                  </small>
                </span>
                <span>{formatMoney(expense.amountMinor, expense.currency, i18n.language)}</span>
              </button>
            ))}
          </div>
        )}
        {showForm && (
          <div className="travel-expense-manager__form">
            <h3>{t(selected && !creating ? 'travel.expense.editTitle' : 'travel.expense.addTitle')}</h3>
            <ExpenseForm
              key={creating ? 'new' : selected?.id}
              trip={trip}
              expense={creating ? undefined : selected}
              defaultDate={defaultDate}
              onSaved={handleSaved}
            />
          </div>
        )}
        {selected && !creating && (
          <div className="travel-expense-manager__delete">
            <Button variant="danger" size="sm" onClick={() => setConfirmDelete(true)} disabled={busy}>
              {t('travel.delete')}
            </Button>
          </div>
        )}
      </div>
      {confirmDelete && selected && (
        <ConfirmDialog
          title={t('travel.expense.deleteTitle')}
          message={t('travel.expense.deleteMessage')}
          confirmLabel={t('travel.delete')}
          cancelLabel={t('travel.cancel')}
          closeLabel={t('travel.close')}
          busy={busy}
          onConfirm={() => void handleDelete()}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </Modal>
  );
}
