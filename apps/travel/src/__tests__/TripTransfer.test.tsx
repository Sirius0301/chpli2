import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18n from '../i18n';
import TripTransfer from '../components/TripTransfer';
import { jsonResponse, makeImportBatch, makeTrip, stubFetch } from './fixtures';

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

describe('TripTransfer', () => {
  it('uploads a preview, confirms the import and requests an export', async () => {
    const onChanged = vi.fn();
    let confirmCalled = false;
    let exportUrl = '';
    const fetchMock = stubFetch((url, init) => {
      if (url === '/api/travel/trips/t1/imports' && !init?.method) {
        return jsonResponse([]);
      }
      if (url === '/api/travel/trips/t1/imports' && init?.method === 'POST') {
        return jsonResponse(makeImportBatch(), 201);
      }
      if (url === '/api/travel/imports/import1/confirm' && init?.method === 'POST') {
        confirmCalled = true;
        return jsonResponse(makeImportBatch({ status: 'IMPORTED', importedCount: 1 }));
      }
      if (url.startsWith('/api/travel/trips/t1/export?')) {
        exportUrl = url;
        return new Response('{}', {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'Content-Disposition': "attachment; filename*=UTF-8''notes.json",
          },
        });
      }
      return jsonResponse({}, 404);
    });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<TripTransfer trip={makeTrip()} onChanged={onChanged} />);
    fireEvent.change(screen.getByLabelText('导入文件'), {
      target: { files: [new File(['Day 1: Museum'], 'notes.md', { type: 'text/markdown' })] },
    });
    expect(await screen.findByText('Day / 日期分段 → 行程笔记')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '确认导入' }));
    await waitFor(() => expect(confirmCalled).toBe(true));
    expect(onChanged).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('checkbox', { name: '隐藏价格' }));
    fireEvent.click(screen.getByRole('button', { name: '导出' }));
    await waitFor(() => expect(exportUrl).toContain('format=JSON'));
    expect(exportUrl).toContain('hidePrices=true');
    expect(exportUrl).toContain('includePhotos=true');
    expect(fetchMock).toBeDefined();
    expect(click).toHaveBeenCalled();
  });
});
