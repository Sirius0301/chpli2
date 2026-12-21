import { fireEvent, render, screen } from '@testing-library/react';
import i18n from '../i18n';
import TripDisplay from '../components/TripDisplay';
import { jsonResponse, makeTrip, stubFetch } from './fixtures';

beforeEach(async () => {
  localStorage.clear();
  await i18n.changeLanguage('zh-CN');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('TripDisplay', () => {
  it('shows overview, schedule and stay/transport views', async () => {
    stubFetch((url) =>
      url === '/api/travel/trips/t1' ? jsonResponse(makeTrip()) : jsonResponse({}, 404),
    );
    const onEdit = vi.fn();
    render(<TripDisplay tripId="t1" onBack={() => {}} onEdit={onEdit} />);

    expect(await screen.findByRole('heading', { name: '2026 欧洲之旅' })).toBeTruthy();
    expect(screen.getByText('日程概览')).toBeTruthy();
    expect(screen.getAllByText('Hotel Central').length).toBeGreaterThan(0);
    expect(screen.getByText('火车 · Berlin → Munich')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: '日程' }));
    expect(screen.getByRole('button', { name: /D1/ })).toBeTruthy();
    expect(screen.getByText('当天住宿')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: '照片' }));
    expect(screen.getByText('回忆相册')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: '住宿交通' }));
    expect(screen.getByText('Hotel Central')).toBeTruthy();
    expect(screen.getByText('Berlin → Munich')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '编辑' }));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it('uses recall fallback and switches back to plan', async () => {
    stubFetch((url) =>
      url === '/api/travel/trips/t1' ? jsonResponse(makeTrip()) : jsonResponse({}, 404),
    );
    render(<TripDisplay tripId="t1" onBack={() => {}} onEdit={() => {}} />);
    await screen.findByRole('heading', { name: '2026 欧洲之旅' });
    fireEvent.click(screen.getByRole('tab', { name: '日程' }));
    fireEvent.click(screen.getByRole('tab', { name: '回忆' }));
    expect(screen.getAllByText(/沿用计划/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('tab', { name: '计划' }));
    expect(screen.queryAllByText(/沿用计划/)).toHaveLength(0);
  });
});
