import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@chpli2/ui';
import type { TripDto } from '@chpli2/shared';
import { formatDateKey } from '../utils/datetime';
import {
  primaryExpenseSummary,
  summarizeBaseExpenses,
  summarizeExpenses,
} from '../utils/expenses';
import ExchangeRatesModal from './ExchangeRatesModal';
import { formatMoney } from '../utils/money';

interface DisplayNotesExpensesProps {
  trip: TripDto;
}

/** Read-only Notes + Expenses tab with budget and category summaries. */
export default function DisplayNotesExpenses({ trip }: DisplayNotesExpensesProps) {
  const { t, i18n } = useTranslation();
  const [ratesOpen, setRatesOpen] = useState(false);
  const notes = useMemo(
    () =>
      [...trip.notes].sort((left, right) =>
        (right.date ?? '9999-12-31').localeCompare(left.date ?? '9999-12-31'),
      ),
    [trip.notes],
  );
  const summaries = useMemo(() => summarizeExpenses(trip.expenses), [trip.expenses]);
  const baseSummary = useMemo(
    () =>
      trip.budgetCurrency
        ? summarizeBaseExpenses(trip.expenses, trip.budgetCurrency)
        : null,
    [trip.budgetCurrency, trip.expenses],
  );
  const primary =
    baseSummary && baseSummary.count > 0
      ? baseSummary
      : primaryExpenseSummary(trip, summaries);
  const budgetMatches =
    primary !== null &&
    trip.budgetMinor !== null &&
    trip.budgetCurrency !== null &&
    trip.budgetCurrency === primary.currency;
  const percent = budgetMatches && trip.budgetMinor && trip.budgetMinor > 0
    ? Math.round((primary.totalMinor / trip.budgetMinor) * 100)
    : null;
  const expenses = useMemo(
    () => [...trip.expenses].sort((left, right) => right.date.localeCompare(left.date)),
    [trip.expenses],
  );
  const categories = primary
    ? Object.entries(primary.categories)
        .filter(([, amount]) => amount > 0)
        .sort(([, left], [, right]) => right - left)
    : [];

  return (
    <div className="travel-notes-expenses">
      <section className="travel-card" aria-label={t('travel.notesExpenses.notes')}>
        <div className="travel-card__head">
          <h2 className="travel-card__title">{t('travel.notesExpenses.notes')}</h2>
          <span className="travel-photo-count">
            {t('travel.notesExpenses.notesCount', { count: notes.length })}
          </span>
        </div>
        {notes.length === 0 ? (
          <p className="travel-empty travel-empty--compact">{t('travel.notesExpenses.noNotes')}</p>
        ) : (
          <div className="travel-note-list">
            {notes.map((note) => (
              <article key={note.id} className="travel-note-card">
                <div className="travel-note-card__head">
                  <h3>{note.title}</h3>
                  {note.date && (
                    <span>{formatDateKey(note.date, i18n.language)}</span>
                  )}
                </div>
                {note.body && <p>{note.body}</p>}
                {note.tags.length > 0 && (
                  <div className="travel-note-card__tags">
                    {note.tags.map((tag) => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="travel-card" aria-label={t('travel.notesExpenses.expenses')}>
        <div className="travel-card__head">
          <h2 className="travel-card__title">{t('travel.notesExpenses.expenses')}</h2>
          <div className="travel-expense-head-actions">
            <span className="travel-photo-count">
              {t('travel.notesExpenses.expenseCount', { count: trip.expenses.length })}
            </span>
            <Button size="sm" onClick={() => setRatesOpen(true)}>
              {t('travel.rates.open')}
            </Button>
          </div>
        </div>
        {!primary ? (
          <p className="travel-empty travel-empty--compact">{t('travel.notesExpenses.noExpenses')}</p>
        ) : (
          <>
            <div className="travel-expense-total">
              <div>
                <span>{t('travel.notesExpenses.total')}</span>
                <strong>{formatMoney(primary.totalMinor, primary.currency, i18n.language)}</strong>
              </div>
              {budgetMatches && trip.budgetMinor !== null && (
                <div className="travel-expense-total__budget">
                  <span>
                    {t('travel.notesExpenses.budget')}{' '}
                    {formatMoney(trip.budgetMinor, trip.budgetCurrency!, i18n.language)}
                  </span>
                  {percent !== null && (
                    <strong>{t('travel.notesExpenses.used', { percent })}</strong>
                  )}
                </div>
              )}
            </div>
            {budgetMatches && trip.budgetMinor && trip.budgetMinor > 0 && (
              <div className="travel-expense-progress" aria-hidden>
                <span style={{ width: `${Math.min(percent ?? 0, 100)}%` }} />
              </div>
            )}
            {budgetMatches && percent !== null && percent > 100 && (
              <p className="travel-expense-over">{t('travel.notesExpenses.overBudget')}</p>
            )}
            {baseSummary && baseSummary.missing > 0 && (
              <p className="travel-expense-missing">
                {t('travel.notesExpenses.missingRates', { count: baseSummary.missing })}
              </p>
            )}
            {categories.length > 0 && (
              <div className="travel-expense-categories">
                {categories.map(([category, amount]) => (
                  <div key={category} className={`travel-expense-category travel-expense-category--${category}`}>
                    <div>
                      <span>{t(`travel.expense.category.${category}`)}</span>
                      <strong>{formatMoney(amount, primary.currency, i18n.language)}</strong>
                    </div>
                    <span className="travel-expense-category__bar">
                      <i style={{ width: `${Math.round((amount / primary.totalMinor) * 100)}%` }} />
                    </span>
                  </div>
                ))}
              </div>
            )}
            {summaries.length > 1 && (
              <p className="travel-note-card__meta">
                {t('travel.notesExpenses.otherCurrencies')}:{' '}
                {summaries
                  .filter((summary) => summary.currency !== primary.currency)
                  .map((summary) =>
                    formatMoney(summary.totalMinor, summary.currency, i18n.language),
                  )
                  .join(' · ')}
              </p>
            )}
            <ul className="travel-expense-list">
              {expenses.map((expense) => (
                <li key={expense.id}>
                  <span>
                    <strong>{expense.title}</strong>
                    <small>
                      {expense.date} · {t(`travel.expense.category.${expense.category}`)}
                    </small>
                  </span>
                  <span className="travel-expense-list__amount">
                    <b>{formatMoney(expense.amountMinor, expense.currency, i18n.language)}</b>
                    {expense.baseCurrency !== null &&
                      expense.baseCurrency === trip.budgetCurrency &&
                      expense.baseAmountMinor !== null &&
                      expense.currency !== trip.budgetCurrency && (
                        <small>
                          ≈ {formatMoney(expense.baseAmountMinor, expense.baseCurrency, i18n.language)}
                        </small>
                      )}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      {ratesOpen && (
        <ExchangeRatesModal trip={trip} onClose={() => setRatesOpen(false)} />
      )}
    </div>
  );
}
