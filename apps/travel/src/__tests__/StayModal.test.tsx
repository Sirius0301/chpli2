import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18n from '../i18n';
import StayModal from '../components/StayModal';
import { jsonResponse, makeTrip, stubFetch } from './fixtures';

beforeEach(async () => {
  localStorage.clear();
  await i18n.changeLanguage('zh-CN');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('StayModal', () => {
  it('creates a stay with planned and actual date ranges', async () => {
    const onSaved = vi.fn();
    const fetchMock = stubFetch((url, init) => {
      if (url === '/api/travel/trips/t1/stays' && init?.method === 'POST') {
        return jsonResponse({ id: 'stay2' }, 201);
      }
      return jsonResponse({}, 404);
    });
    render(
      <StayModal
        trip={makeTrip()}
        defaultDate="2099-06-02"
        onClose={() => {}}
        onSaved={onSaved}
      />,
    );
    fireEvent.change(screen.getByLabelText(/^住宿名称/), { target: { value: 'Ryokan' } });
    fireEvent.change(screen.getByLabelText(/^房型/), { target: { value: 'Tatami' } });
    fireEvent.change(screen.getByLabelText(/^实际入住日期/), {
      target: { value: '2099-06-02' },
    });
    fireEvent.change(screen.getByLabelText(/^实际退房日期/), {
      target: { value: '2099-06-03' },
    });
    fireEvent.click(screen.getByRole('button', { name: '保存' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    const call = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url) === '/api/travel/trips/t1/stays' &&
        (init as RequestInit | undefined)?.method === 'POST',
    );
    expect(call).toBeDefined();
    expect(JSON.parse((call![1] as RequestInit).body as string)).toMatchObject({
      name: 'Ryokan',
      checkInDate: '2099-06-02',
      checkOutDate: '2099-06-03',
      roomType: 'Tatami',
      actualCheckInDate: '2099-06-02',
      actualCheckOutDate: '2099-06-03',
    });
  });

  it('blocks checkout on or before check-in', async () => {
    stubFetch(() => jsonResponse({}, 404));
    render(<StayModal trip={makeTrip()} defaultDate="2099-06-02" onClose={() => {}} onSaved={() => {}} />);
    fireEvent.change(screen.getByLabelText(/^住宿名称/), { target: { value: 'Ryokan' } });
    fireEvent.change(screen.getByLabelText(/^退房日期/), { target: { value: '2099-06-02' } });
    fireEvent.click(screen.getByRole('button', { name: '保存' }));
    expect(await screen.findByText('退房日期必须晚于入住日期')).toBeTruthy();
  });
});
