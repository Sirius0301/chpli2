import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { TripDto } from '@chpli2/shared';
import i18n from '../i18n';
import TripEditor from '../components/TripEditor';
import { jsonResponse, makeTrip, stubFetch } from './fixtures';

let tripData: TripDto;

function stubTripFetch() {
  return stubFetch((url, init) => {
    if (url === '/api/travel/trips/t1' && !init?.method) return jsonResponse(tripData);
    if (url === '/api/travel/transports/tr1' && init?.method === 'DELETE') {
      tripData = { ...tripData, transports: [], transportCount: 0 };
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    return jsonResponse({}, 404);
  });
}

beforeEach(async () => {
  localStorage.clear();
  tripData = makeTrip();
  await i18n.changeLanguage('zh-CN');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('TripEditor', () => {
  it('renders places, route details and switches language', async () => {
    stubTripFetch();
    render(<TripEditor tripId="t1" onBack={() => {}} />);

    expect(await screen.findByRole('heading', { name: '2026 欧洲之旅' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '添加地点' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '添加交通' })).toBeTruthy();
    expect(screen.getByText('Germany')).toBeTruthy();
    expect(screen.getByText('Hauptbahnhof')).toBeTruthy();
    expect(screen.getByRole('button', { name: '编辑 Berlin → Munich' })).toBeTruthy();
    expect(screen.getByText('ICE 103')).toBeTruthy();

    await i18n.changeLanguage('en');
    expect(await screen.findByRole('button', { name: 'Add place' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Edit Berlin → Munich' })).toBeTruthy();
  });

  it('confirms before deleting a transport and refreshes the trip', async () => {
    const fetchMock = stubTripFetch();
    render(<TripEditor tripId="t1" onBack={() => {}} />);

    fireEvent.click(await screen.findByRole('button', { name: '删除 Berlin → Munich' }));
    expect(await screen.findByRole('dialog')).toBeTruthy();
    expect(screen.getByText('确定要删除这段交通吗？此操作不可撤销。')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '取消' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) =>
          String(url) === '/api/travel/transports/tr1' &&
          (init as RequestInit | undefined)?.method === 'DELETE',
      ),
    ).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: '删除 Berlin → Munich' }));
    fireEvent.click(screen.getByRole('button', { name: '删除' }));

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([url, init]) =>
            String(url) === '/api/travel/transports/tr1' &&
            (init as RequestInit | undefined)?.method === 'DELETE',
        ),
      ).toBe(true),
    );
    expect(await screen.findByText('还没有交通段，添加第一段路线。')).toBeTruthy();
  });

  it('opens the trip metadata editor', async () => {
    stubTripFetch();
    render(<TripEditor tripId="t1" onBack={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: '编辑行程' }));
    expect(await screen.findByRole('dialog', { name: '编辑行程' })).toBeTruthy();
    expect(screen.getByLabelText(/^标题/)).toBeTruthy();
  });
});
