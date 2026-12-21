import type { ExpenseCategory, ExpenseDto, TripDto } from '@chpli2/shared';
import { EXPENSE_CATEGORIES } from '@chpli2/shared';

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
