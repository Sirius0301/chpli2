import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import i18n from '../i18n';
import PhotoModal from '../components/PhotoModal';
import { jsonResponse, makeTrip, stubFetch } from './fixtures';

const PNG_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

beforeEach(async () => {
  localStorage.clear();
  await i18n.changeLanguage('zh-CN');
  let next = 0;
  vi.stubGlobal(
    'URL',
    Object.assign(URL, {
      createObjectURL: () => `blob:mock-${(next += 1)}`,
      revokeObjectURL: () => {},
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubPhotoFetch() {
  const trip = makeTrip();
  return stubFetch((url, init) => {
    if (url === '/api/travel/photos/photo1/file') {
      return new Response(new Uint8Array(PNG_BYTES), { status: 200 });
    }
    if (url === '/api/travel/photos/photo1' && init?.method === 'PATCH') {
      return jsonResponse({
        ...trip.photos[0],
        caption: (JSON.parse(String(init.body)) as { caption: string }).caption,
      });
    }
    if (url === '/api/travel/photos/photo1' && init?.method === 'DELETE') {
      return new Response(null, { status: 204 });
    }
    return jsonResponse({}, 404);
  });
}

describe('PhotoModal', () => {
  it('edits metadata and deletes a photo after confirmation', async () => {
    const fetchMock = stubPhotoFetch();
    render(<PhotoModal trip={makeTrip()} onClose={() => {}} />);
    expect(await screen.findByRole('dialog', { name: '照片' })).toBeTruthy();
    expect(screen.getByText('当前 1 / 1 张')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('说明'), { target: { value: 'New caption' } });
    fireEvent.click(screen.getByRole('button', { name: '保存' }));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([url, init]) =>
            url === '/api/travel/photos/photo1' && init?.method === 'PATCH',
        ),
      ).toBe(true),
    );

    fireEvent.click(screen.getByRole('button', { name: '删除' }));
    const confirm = await screen.findByRole('dialog', { name: '删除照片' });
    fireEvent.click(within(confirm).getByRole('button', { name: '删除' }));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([url, init]) =>
            url === '/api/travel/photos/photo1' && init?.method === 'DELETE',
        ),
      ).toBe(true),
    );
    expect(await screen.findByText('还没有照片')).toBeTruthy();
  });
});
