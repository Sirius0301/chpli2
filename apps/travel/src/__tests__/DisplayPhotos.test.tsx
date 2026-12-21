import { fireEvent, render, screen } from '@testing-library/react';
import i18n from '../i18n';
import DisplayPhotos from '../components/DisplayPhotos';
import { makePhoto, makeTrip } from './fixtures';

beforeEach(async () => {
  localStorage.clear();
  await i18n.changeLanguage('zh-CN');
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(new Uint8Array([1]), { status: 200 }))));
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

describe('DisplayPhotos', () => {
  it('renders a carousel and moves between thumbnails', () => {
    const trip = makeTrip({
      photos: [
        makePhoto({ id: 'p1', caption: 'First photo' }),
        makePhoto({ id: 'p2', caption: 'Second photo' }),
      ],
    });
    render(<DisplayPhotos trip={trip} />);
    expect(screen.getByRole('button', { name: '下一张' })).toBeTruthy();
    expect(screen.getByText('First photo')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '下一张' }));
    expect(screen.getByText('Second photo')).toBeTruthy();
  });
});
