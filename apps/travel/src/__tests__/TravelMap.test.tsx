import { fireEvent, render, screen } from '@testing-library/react';
import i18n from '../i18n';
import TravelMap from '../components/TravelMap';
import { makeTrip } from './fixtures';

beforeEach(async () => {
  localStorage.clear();
  await i18n.changeLanguage('zh-CN');
});

describe('TravelMap', () => {
  it('switches country, city and in-city layers from TripPlace data', () => {
    render(<TravelMap trip={makeTrip()} />);
    expect(screen.getAllByText('Berlin').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Munich').length).toBeGreaterThan(0);
    expect(screen.getByText('Berlin → Munich')).toBeTruthy();
    expect(screen.getByTestId('travel-map-basemap')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: '国家' }));
    expect(screen.getAllByText('Germany').length).toBeGreaterThan(0);
    expect(screen.getByText('当前图层没有同级路线')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: '市内' }));
    expect(screen.getAllByText('Hauptbahnhof').length).toBeGreaterThan(0);
    expect(screen.getByRole('combobox', { name: '城市' })).toBeTruthy();
    expect(screen.getByText('当前图层没有同级路线')).toBeTruthy();
  });

  it('switches to the online basemap and exposes its attribution', () => {
    render(<TravelMap trip={makeTrip()} />);
    fireEvent.click(screen.getByRole('tab', { name: '在线' }));
    expect(screen.getByTestId('travel-map-online-basemap')).toBeTruthy();
    expect(screen.getByRole('link', { name: '© OpenStreetMap contributors' })).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: '离线' }));
    expect(screen.getByTestId('travel-map-basemap')).toBeTruthy();
  });
});
