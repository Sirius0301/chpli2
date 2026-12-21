import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
    if (url === '/api/travel/activities/act1' && init?.method === 'DELETE') {
      tripData = { ...tripData, activities: [] };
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
  it('renders a day schedule and switches Plan/Recall actual fallback', async () => {
    stubTripFetch();
    render(<TripEditor tripId="t1" onBack={() => {}} />);

    expect(await screen.findByRole('heading', { name: '2026 欧洲之旅' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /D1/ })).toBeTruthy();
    expect(screen.getByText('Berlin → Munich')).toBeTruthy();
    expect(screen.getByRole('button', { name: /D2/ })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /D2/ }));
    expect(screen.getByText('Jodlerfest Basel')).toBeTruthy();
    expect(screen.getByText('Römer Pils Brunnen')).toBeTruthy();
    expect(screen.getByText('Day 2 · Basel')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: '回忆' }));
    expect(screen.getAllByText(/沿用计划/)).toHaveLength(2);
    fireEvent.click(screen.getByRole('tab', { name: '计划' }));
    expect(screen.queryByText(/沿用计划/)).toBeNull();
  });

  it('selects an entry and edits it from the inspector', async () => {
    stubTripFetch();
    render(<TripEditor tripId="t1" onBack={() => {}} />);
    await screen.findByRole('heading', { name: '2026 欧洲之旅' });
    fireEvent.click(screen.getByRole('button', { name: /D2/ }));
    fireEvent.click(screen.getByRole('button', { name: /Jodlerfest Basel/ }));
    fireEvent.click(screen.getByRole('button', { name: '编辑' }));
    expect(await screen.findByRole('dialog', { name: '编辑活动' })).toBeTruthy();
  });

  it('opens the type picker from the schedule', async () => {
    stubTripFetch();
    render(<TripEditor tripId="t1" onBack={() => {}} />);
    await screen.findByRole('heading', { name: '2026 欧洲之旅' });
    fireEvent.click(screen.getByRole('button', { name: '添加条目' }));
    expect(await screen.findByRole('dialog', { name: '添加条目' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /活动/ }));
    expect(await screen.findByRole('dialog', { name: '添加活动' })).toBeTruthy();
  });

  it('renders places and routes in the route tab and switches language', async () => {
    stubTripFetch();
    render(<TripEditor tripId="t1" onBack={() => {}} />);
    await screen.findByRole('heading', { name: '2026 欧洲之旅' });
    fireEvent.click(screen.getByRole('tab', { name: '路线' }));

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
    await screen.findByRole('heading', { name: '2026 欧洲之旅' });
    fireEvent.click(screen.getByRole('tab', { name: '路线' }));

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

  it('confirms before deleting an activity from the inspector', async () => {
    const fetchMock = stubTripFetch();
    render(<TripEditor tripId="t1" onBack={() => {}} />);
    await screen.findByRole('heading', { name: '2026 欧洲之旅' });
    fireEvent.click(screen.getByRole('button', { name: /D2/ }));
    fireEvent.click(screen.getByRole('button', { name: /Jodlerfest Basel/ }));
    const inspector = screen.getByRole('complementary', { name: '条目属性' });
    fireEvent.click(within(inspector).getByRole('button', { name: '删除' }));
    const deleteDialog = await screen.findByRole('dialog', { name: '删除活动' });
    expect(within(deleteDialog).getByText('确定要删除这个活动吗？此操作不可撤销。')).toBeTruthy();
    fireEvent.click(within(deleteDialog).getByRole('button', { name: '取消' }));
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) =>
          String(url) === '/api/travel/activities/act1' &&
          (init as RequestInit | undefined)?.method === 'DELETE',
      ),
    ).toBe(false);

    fireEvent.click(within(inspector).getByRole('button', { name: '删除' }));
    const reopened = await screen.findByRole('dialog', { name: '删除活动' });
    fireEvent.click(within(reopened).getByRole('button', { name: '删除' }));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([url, init]) =>
            String(url) === '/api/travel/activities/act1' &&
            (init as RequestInit | undefined)?.method === 'DELETE',
        ),
      ).toBe(true),
    );
    expect(await screen.findByText('Day 2 · Basel')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Jodlerfest Basel/ })).toBeNull();
  });

  it('opens the trip metadata editor', async () => {
    stubTripFetch();
    render(<TripEditor tripId="t1" onBack={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: '编辑行程' }));
    expect(await screen.findByRole('dialog', { name: '编辑行程' })).toBeTruthy();
    expect(screen.getByLabelText(/^标题/)).toBeTruthy();
  });
});
