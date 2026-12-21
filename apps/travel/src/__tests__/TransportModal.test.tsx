import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18n from '../i18n';
import TransportModal from '../components/TransportModal';
import { jsonResponse, makeTransport, makeTrip, stubFetch } from './fixtures';

beforeEach(async () => {
  localStorage.clear();
  await i18n.changeLanguage('zh-CN');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('TransportModal', () => {
  it('blocks the same endpoint and time-order violations', async () => {
    render(<TransportModal trip={makeTrip()} onClose={() => {}} onSaved={() => {}} />);
    fireEvent.change(screen.getByLabelText(/^起点/), { target: { value: 'city1' } });
    fireEvent.change(screen.getByLabelText(/^终点/), { target: { value: 'city1' } });
    expect(await screen.findByText('起点和终点不能相同')).toBeTruthy();
    expect((screen.getByRole('button', { name: '添加' }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(screen.getByLabelText(/^终点/), { target: { value: 'city2' } });
    fireEvent.change(screen.getByLabelText('计划出发'), {
      target: { value: '2099-06-01T10:00' },
    });
    fireEvent.change(screen.getByLabelText('计划到达'), {
      target: { value: '2099-06-01T09:00' },
    });
    expect(await screen.findByText('到达时间不能早于出发时间')).toBeTruthy();
    expect((screen.getByRole('button', { name: '添加' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('submits wall-clock inputs converted with the endpoint timezones', async () => {
    const onSaved = vi.fn();
    const fetchMock = stubFetch((url, init) => {
      if (url === '/api/travel/trips/t1/transports' && init?.method === 'POST') {
        return jsonResponse(makeTransport(), 201);
      }
      return jsonResponse({}, 404);
    });
    render(<TransportModal trip={makeTrip()} onClose={() => {}} onSaved={onSaved} />);

    fireEvent.change(screen.getByLabelText(/^起点/), { target: { value: 'city1' } });
    fireEvent.change(screen.getByLabelText(/^终点/), { target: { value: 'city2' } });
    expect((screen.getByLabelText('出发地时区') as HTMLInputElement).value).toBe('Europe/Berlin');
    expect((screen.getByLabelText('到达地时区') as HTMLInputElement).value).toBe('Europe/Berlin');
    fireEvent.change(screen.getByLabelText('计划出发'), {
      target: { value: '2099-06-01T09:30' },
    });
    fireEvent.change(screen.getByLabelText('计划到达'), {
      target: { value: '2099-06-01T11:45' },
    });
    fireEvent.click(screen.getByRole('button', { name: '添加' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    const call = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url) === '/api/travel/trips/t1/transports' &&
        (init as RequestInit | undefined)?.method === 'POST',
    );
    expect(call).toBeDefined();
    const body = JSON.parse((call![1] as RequestInit).body as string);
    expect(body).toMatchObject({
      mode: 'TRAIN',
      origin: { level: 'CITY', id: 'city1' },
      destination: { level: 'CITY', id: 'city2' },
      originTimezone: 'Europe/Berlin',
      destinationTimezone: 'Europe/Berlin',
      plannedDepartureAt: '2099-06-01T07:30:00.000Z',
      plannedArrivalAt: '2099-06-01T09:45:00.000Z',
      syncToCalendar: true,
    });
  });
});
