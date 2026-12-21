import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18n from '../i18n';
import PhotoUploadQueue from '../components/PhotoUploadQueue';
import { jsonResponse, makePhoto, stubFetch } from './fixtures';

beforeEach(async () => {
  localStorage.clear();
  await i18n.changeLanguage('zh-CN');
  vi.stubGlobal(
    'URL',
    Object.assign(URL, {
      createObjectURL: () => 'blob:mock',
      revokeObjectURL: () => {},
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PhotoUploadQueue', () => {
  it('uploads a multi-file selection and selects the latest uploaded photo', async () => {
    const onUploaded = vi.fn();
    const onSelect = vi.fn();
    let count = 0;
    const fetchMock = stubFetch((url, init) => {
      if (url === '/api/travel/trips/t1/photos' && init?.method === 'POST') {
        count += 1;
        return jsonResponse(
          makePhoto({
            id: `uploaded-${count}`,
            fileName: `photo-${count}.png`,
            caption: null,
            isCover: false,
          }),
          201,
        );
      }
      return jsonResponse({}, 404);
    });
    render(
      <PhotoUploadQueue tripId="t1" onUploaded={onUploaded} onSelect={onSelect} />,
    );
    const files = [
      new File(['one'], 'one.png', { type: 'image/png' }),
      new File(['two'], 'two.png', { type: 'image/png' }),
    ];
    fireEvent.change(screen.getByLabelText('添加图片'), { target: { files } });

    await waitFor(() => expect(onUploaded).toHaveBeenCalledTimes(2));
    expect(onSelect).toHaveBeenLastCalledWith('uploaded-2');
    const batchIds = fetchMock.mock.calls
      .filter(([url, init]) => url === '/api/travel/trips/t1/photos' && init?.method === 'POST')
      .map(([, init]) => (init?.body as FormData).get('uploadBatchId'));
    expect(new Set(batchIds).size).toBe(1);
    expect((fetchMock.mock.calls as unknown as [string, RequestInit?][]).length).toBe(2);
    expect(screen.getByRole('button', { name: '添加图片' })).toBeTruthy();
  });

  it('cancels a pending selection without deleting uploaded photos', async () => {
    const onUploaded = vi.fn();
    const onSelect = vi.fn();
    let aborted = false;
    stubFetch((url, init) => {
      if (url === '/api/travel/trips/t1/photos' && init?.method === 'POST') {
        const signal = init.signal;
        return new Promise((_, reject) => {
          signal?.addEventListener('abort', () => {
            aborted = true;
            reject(new DOMException('Aborted', 'AbortError'));
          });
        });
      }
      return jsonResponse({}, 404);
    });
    render(
      <PhotoUploadQueue tripId="t1" onUploaded={onUploaded} onSelect={onSelect} />,
    );
    fireEvent.change(screen.getByLabelText('添加图片'), {
      target: { files: [new File(['one'], 'one.png', { type: 'image/png' })] },
    });
    expect(await screen.findByRole('button', { name: '取消当前选择' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '取消当前选择' }));
    await waitFor(() => expect(aborted).toBe(true));
    expect(onUploaded).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: '添加图片' })).toBeTruthy();
  });
});
