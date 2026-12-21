import { render, screen } from '@testing-library/react';
import i18n from '../i18n';
import DisplayNotesExpenses from '../components/DisplayNotesExpenses';
import { makeExpense, makeTrip } from './fixtures';

beforeEach(async () => {
  localStorage.clear();
  await i18n.changeLanguage('zh-CN');
});

describe('DisplayNotesExpenses', () => {
  it('renders notes, budget usage, categories and expense rows', () => {
    render(
      <DisplayNotesExpenses
        trip={makeTrip({
          budgetMinor: 5000,
          budgetCurrency: 'EUR',
          expenses: [makeExpense({ title: 'Lunch', amountMinor: 1250 })],
        })}
      />,
    );
    expect(screen.getByText('Day 2 · Basel')).toBeTruthy();
    expect(screen.getByText('已使用 25%')).toBeTruthy();
    expect(screen.getByText('餐饮')).toBeTruthy();
    expect(screen.getAllByText('Lunch').length).toBeGreaterThan(0);
    expect(screen.getAllByText('€12.50').length).toBeGreaterThan(0);
  });
});
