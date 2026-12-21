import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import i18n from '../i18n';
import ExpenseManagerModal from '../components/ExpenseManagerModal';
import { jsonResponse, makeExpense, makeTrip, stubFetch } from './fixtures';

beforeEach(async () => {
  localStorage.clear();
  await i18n.changeLanguage('zh-CN');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ExpenseManagerModal', () => {
  it('edits and deletes an expense with confirmation', async () => {
    const fetchMock = stubFetch((url, init) => {
      if (url === '/api/travel/expenses/expense1' && init?.method === 'PATCH') {
        return jsonResponse(makeExpense({ title: 'Dinner' }));
      }
      if (url === '/api/travel/expenses/expense1' && init?.method === 'DELETE') {
        return new Response(null, { status: 204 });
      }
      return jsonResponse({}, 404);
    });
    render(
      <ExpenseManagerModal trip={makeTrip()} defaultDate="2099-06-02" onClose={() => {}} />,
    );
    expect(await screen.findByRole('dialog', { name: '费用' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/^名称/), { target: { value: 'Dinner' } });
    fireEvent.click(screen.getByRole('button', { name: '保存' }));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([url, init]) => url === '/api/travel/expenses/expense1' && init?.method === 'PATCH',
        ),
      ).toBe(true),
    );

    fireEvent.click(screen.getByRole('button', { name: '删除' }));
    const confirm = await screen.findByRole('dialog', { name: '删除费用' });
    fireEvent.click(within(confirm).getByRole('button', { name: '删除' }));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([url, init]) => url === '/api/travel/expenses/expense1' && init?.method === 'DELETE',
        ),
      ).toBe(true),
    );
    expect(await screen.findByText('共 0 笔')).toBeTruthy();
  });
});
