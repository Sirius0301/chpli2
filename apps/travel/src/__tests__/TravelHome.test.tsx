import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import i18n from '../i18n';
import TravelHome from '../components/TravelHome';
import { jsonResponse, makeRecentPhoto, makeTrip, stubFetch } from './fixtures';

const europe = makeTrip();
const fukuoka = makeTrip({
  id: 't2',
  title: '2025 福冈',
  startDate: '2025-05-01',
  endDate: '2025-05-03',
  status: 'ENDED',
  travelers: [],
});

beforeEach(async () => {
  localStorage.clear();
  await i18n.changeLanguage('zh-CN');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('TravelHome', () => {
  it('renders server trips, stats and status/search filters', async () => {
    const onOpen = vi.fn();
    const onNewTrip = vi.fn();
    stubFetch((url) =>
      url === '/api/travel/trips' ? jsonResponse([europe, fukuoka]) : jsonResponse({}, 404),
    );

    render(<TravelHome onOpen={onOpen} onNewTrip={onNewTrip} />);
    expect(await screen.findByRole('heading', { name: '行程' })).toBeTruthy();
    expect(await screen.findByRole('button', { name: '查看 2026 欧洲之旅' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '查看 2025 福冈' })).toBeTruthy();
    expect(screen.getByText('1 个计划 · 1 个回忆')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: '已结束' }));
    expect(screen.queryByRole('button', { name: '查看 2026 欧洲之旅' })).toBeNull();
    expect(screen.getByRole('button', { name: '查看 2025 福冈' })).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: '全部' }));
    fireEvent.change(screen.getByLabelText('搜索行程'), { target: { value: '福冈' } });
    expect(screen.queryByRole('button', { name: '查看 2026 欧洲之旅' })).toBeNull();
    expect(screen.getByRole('button', { name: '查看 2025 福冈' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '查看 2025 福冈' }));
    expect(onOpen).toHaveBeenCalledWith('t2');
  });

  it('renders the recent-memories carousel and opens its trip', async () => {
    const onOpen = vi.fn();
    const onNewTrip = vi.fn();
    stubFetch((url) => {
      if (url === '/api/travel/trips') return jsonResponse([europe]);
      if (url.startsWith('/api/travel/photos/recent')) return jsonResponse([makeRecentPhoto()]);
      return jsonResponse({}, 404);
    });
    render(<TravelHome onOpen={onOpen} onNewTrip={onNewTrip} />);
    expect(await screen.findByText('最近回忆')).toBeTruthy();
    const recent = screen.getByRole('region', { name: '最近回忆' });
    fireEvent.click(within(recent).getByRole('button', { name: '打开行程' }));
    expect(onOpen).toHaveBeenCalledWith('t1');
  });

  it('creates a trip through the modal and opens the editor', async () => {
    const onOpen = vi.fn();
    const onNewTrip = vi.fn();
    const fetchMock = stubFetch((url, init) => {
      if (url === '/api/travel/trips' && init?.method === 'POST') {
        return jsonResponse(
          makeTrip({ id: 'new1', title: 'Mochi trip', places: [], transports: [] }),
          201,
        );
      }
      if (url === '/api/travel/trips') return jsonResponse([europe]);
      return jsonResponse({}, 404);
    });

    render(<TravelHome onOpen={onOpen} onNewTrip={onNewTrip} />);
    await screen.findByRole('button', { name: '查看 2026 欧洲之旅' });
    fireEvent.click(screen.getByRole('button', { name: '新建行程' }));

    expect(await screen.findByRole('dialog')).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/^标题/), { target: { value: 'Mochi trip' } });
    fireEvent.click(screen.getByRole('button', { name: '创建行程' }));

    await waitFor(() => expect(onNewTrip).toHaveBeenCalledWith('new1'));
    expect(onOpen).not.toHaveBeenCalled();
    const call = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url) === '/api/travel/trips' &&
        (init as RequestInit | undefined)?.method === 'POST',
    );
    expect(call).toBeDefined();
    expect(JSON.parse((call![1] as RequestInit).body as string)).toMatchObject({
      title: 'Mochi trip',
      status: 'PLANNED',
      travelers: [],
    });
  });

  it('re-renders after a language change', async () => {
    stubFetch((url) =>
      url === '/api/travel/trips' ? jsonResponse([europe]) : jsonResponse({}, 404),
    );
    render(<TravelHome onOpen={() => {}} onNewTrip={() => {}} />);
    expect(await screen.findByRole('button', { name: '新建行程' })).toBeTruthy();

    await i18n.changeLanguage('en');
    expect(await screen.findByRole('button', { name: 'New trip' })).toBeTruthy();
  });
});
