import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18n from '../i18n';
import PlaceModal from '../components/PlaceModal';
import { jsonResponse, makeTrip, stubFetch } from './fixtures';

beforeEach(async () => {
  localStorage.clear();
  await i18n.changeLanguage('zh-CN');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PlaceModal', () => {
  it('creates a country without a parent', async () => {
    const onSaved = vi.fn();
    const fetchMock = stubFetch((url, init) => {
      if (url === '/api/travel/trips/t1/places' && init?.method === 'POST') {
        return jsonResponse({ id: 'new-place' }, 201);
      }
      return jsonResponse({}, 404);
    });
    render(<PlaceModal trip={makeTrip()} onClose={() => {}} onSaved={onSaved} />);

    fireEvent.change(screen.getByLabelText(/^名称/), { target: { value: 'Japan' } });
    fireEvent.click(screen.getByRole('button', { name: '保存' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));

    const call = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url) === '/api/travel/trips/t1/places' &&
        (init as RequestInit | undefined)?.method === 'POST',
    );
    expect(call).toBeDefined();
    expect(JSON.parse((call![1] as RequestInit).body as string)).toMatchObject({
      level: 'COUNTRY',
      parentId: null,
      name: 'Japan',
    });
  });

  it('requires a parent for a city and submits the chosen country', async () => {
    const onSaved = vi.fn();
    const fetchMock = stubFetch((url, init) => {
      if (url === '/api/travel/trips/t1/places' && init?.method === 'POST') {
        return jsonResponse({ id: 'new-city' }, 201);
      }
      return jsonResponse({}, 404);
    });
    render(<PlaceModal trip={makeTrip()} onClose={() => {}} onSaved={onSaved} />);

    fireEvent.change(screen.getByLabelText('层级'), { target: { value: 'CITY' } });
    fireEvent.change(screen.getByLabelText(/^名称/), { target: { value: 'Osaka' } });
    const save = screen.getByRole('button', { name: '保存' }) as HTMLButtonElement;
    expect(save.disabled).toBe(false);
    fireEvent.change(screen.getByLabelText(/^上级地点/), { target: { value: 'country1' } });
    fireEvent.click(save);

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    const call = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url) === '/api/travel/trips/t1/places' &&
        (init as RequestInit | undefined)?.method === 'POST',
    );
    expect(JSON.parse((call![1] as RequestInit).body as string)).toMatchObject({
      level: 'CITY',
      parentId: 'country1',
      name: 'Osaka',
    });
  });
});
