import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18n from '../i18n';
import ActivityModal from '../components/ActivityModal';
import MealModal from '../components/MealModal';
import TripNoteModal from '../components/TripNoteModal';
import { jsonResponse, makeTrip, stubFetch } from './fixtures';

beforeEach(async () => {
  localStorage.clear();
  await i18n.changeLanguage('zh-CN');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('I1 itinerary modals', () => {
  it('creates an activity with separate plan and actual fields', async () => {
    const onSaved = vi.fn();
    const fetchMock = stubFetch((url, init) => {
      if (url === '/api/travel/trips/t1/activities' && init?.method === 'POST') {
        return jsonResponse({ id: 'a2' }, 201);
      }
      return jsonResponse({}, 404);
    });
    render(
      <ActivityModal
        trip={makeTrip()}
        defaultDate="2099-06-02"
        onClose={() => {}}
        onSaved={onSaved}
      />,
    );
    fireEvent.change(screen.getByLabelText(/^名称/), { target: { value: 'Basel walk' } });
    fireEvent.change(screen.getByLabelText(/^类别/), { target: { value: 'Walk' } });
    fireEvent.change(screen.getByRole('combobox', { name: '时段' }), {
      target: { value: 'AFTERNOON' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: '地点' }), {
      target: { value: 'loc1' },
    });
    fireEvent.change(screen.getByLabelText(/^参与人/), { target: { value: 'CiCi, Shimin' } });
    fireEvent.change(screen.getByLabelText(/^实际日期/), {
      target: { value: '2099-06-03' },
    });
    fireEvent.click(screen.getByRole('button', { name: '保存' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    const call = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url) === '/api/travel/trips/t1/activities' &&
        (init as RequestInit | undefined)?.method === 'POST',
    );
    expect(call).toBeDefined();
    expect(JSON.parse((call![1] as RequestInit).body as string)).toMatchObject({
      title: 'Basel walk',
      category: 'Walk',
      date: '2099-06-02',
      timeSlot: 'AFTERNOON',
      locationPlaceId: 'loc1',
      participants: ['CiCi', 'Shimin'],
      actualDate: '2099-06-03',
    });
  });

  it('creates a meal with meal type and actual arrival', async () => {
    const onSaved = vi.fn();
    const fetchMock = stubFetch((url, init) => {
      if (url === '/api/travel/trips/t1/meals' && init?.method === 'POST') {
        return jsonResponse({ id: 'm2' }, 201);
      }
      return jsonResponse({}, 404);
    });
    render(
      <MealModal
        trip={makeTrip()}
        defaultDate="2099-06-02"
        onClose={() => {}}
        onSaved={onSaved}
      />,
    );
    fireEvent.change(screen.getByLabelText(/^餐厅/), { target: { value: 'Noodle bar' } });
    fireEvent.change(screen.getByRole('combobox', { name: '餐次' }), {
      target: { value: 'LUNCH' },
    });
    fireEvent.change(screen.getByLabelText(/^菜品/), { target: { value: 'Noodles, Tea' } });
    fireEvent.change(screen.getByLabelText(/^人数/), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText(/^实际日期/), {
      target: { value: '2099-06-02' },
    });
    fireEvent.change(screen.getByLabelText(/^实际时段/), { target: { value: '12:40' } });
    fireEvent.click(screen.getByRole('button', { name: '保存' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    const call = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url) === '/api/travel/trips/t1/meals' &&
        (init as RequestInit | undefined)?.method === 'POST',
    );
    expect(JSON.parse((call![1] as RequestInit).body as string)).toMatchObject({
      restaurant: 'Noodle bar',
      mealType: 'LUNCH',
      date: '2099-06-02',
      dishes: ['Noodles', 'Tea'],
      peopleCount: 2,
      actualDate: '2099-06-02',
      actualTimeSlot: '12:40',
    });
  });

  it('creates a local Markdown trip note', async () => {
    const onSaved = vi.fn();
    const fetchMock = stubFetch((url, init) => {
      if (url === '/api/travel/trips/t1/notes' && init?.method === 'POST') {
        return jsonResponse({ id: 'n2' }, 201);
      }
      return jsonResponse({}, 404);
    });
    render(
      <TripNoteModal
        trip={makeTrip()}
        defaultDate="2099-06-02"
        onClose={() => {}}
        onSaved={onSaved}
      />,
    );
    fireEvent.change(screen.getByLabelText(/^标题/), { target: { value: 'Rainy day' } });
    fireEvent.change(screen.getByLabelText(/^标签/), { target: { value: 'trip, rain' } });
    fireEvent.change(screen.getByLabelText(/^正文/), { target: { value: '## Stay in' } });
    fireEvent.click(screen.getByRole('button', { name: '保存' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    const call = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url) === '/api/travel/trips/t1/notes' &&
        (init as RequestInit | undefined)?.method === 'POST',
    );
    expect(JSON.parse((call![1] as RequestInit).body as string)).toMatchObject({
      title: 'Rainy day',
      date: '2099-06-02',
      tags: ['trip', 'rain'],
      body: '## Stay in',
    });
  });
});
