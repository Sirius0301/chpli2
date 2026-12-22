import type { ExpenseCategory, ExpenseDto, TripDto } from '@chpli2/shared';
import { EXPENSE_CATEGORIES } from '@chpli2/shared';

export interface BaseExpenseSummary extends CurrencyExpenseSummary { missing: number; }

export interface CurrencyExpenseSummary {
  currency: string;
  totalMinor: number;
  count: number;
  categories: Record<ExpenseCategory, number>;
}

/** Groups expenses by currency; no cross-currency conversion is performed. */
export function summarizeExpenses(expenses: ExpenseDto[]): CurrencyExpenseSummary[] {
  const map = new Map<string, CurrencyExpenseSummary>();
  for (const expense of expenses) {
    const summary = map.get(expense.currency) ?? {
      currency: expense.currency,
      totalMinor: 0,
      count: 0,
      categories: Object.fromEntries(EXPENSE_CATEGORIES.map((category) => [category, 0])) as Record<
        ExpenseCategory,
        number
      >,
    };
    summary.totalMinor += expense.amountMinor;
    summary.count += 1;
    summary.categories[expense.category] += expense.amountMinor;
    map.set(expense.currency, summary);
  }
  return [...map.values()].sort((left, right) => right.totalMinor - left.totalMinor);
}

/** Picks the budget currency first, then the largest expense currency. */
export function primaryExpenseSummary(
  trip: TripDto,
  summaries: CurrencyExpenseSummary[],
): CurrencyExpenseSummary | null {
  if (summaries.length === 0) return null;
  if (trip.budgetCurrency) {
    const budget = summaries.find((summary) => summary.currency === trip.budgetCurrency);
    if (budget) return budget;
  }
  return summaries[0] ?? null;
}


/** Converts saved snapshots into the trip base currency; old base-currency rows are included. */
export function summarizeBaseExpenses(
  expenses: ExpenseDto[],
  baseCurrency: string,
): BaseExpenseSummary {
  const summary: BaseExpenseSummary = {
    currency: baseCurrency,
    totalMinor: 0,
    count: 0,
    missing: 0,
    categories: Object.fromEntries(
      EXPENSE_CATEGORIES.map((category) => [category, 0]),
    ) as BaseExpenseSummary['categories'],
  };
  for (const expense of expenses) {
    const converted =
      expense.baseCurrency === baseCurrency && expense.baseAmountMinor !== null
        ? expense.baseAmountMinor
        : expense.currency === baseCurrency
          ? expense.amountMinor
          : null;
    if (converted === null) {
      summary.missing += 1;
      continue;
    }
    summary.totalMinor += converted;
    summary.count += 1;
    summary.categories[expense.category] += converted;
  }
  return summary;
}
