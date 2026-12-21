const DEFAULT_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const DEFAULT_ATTRIBUTION = '© OpenStreetMap contributors';
const DEFAULT_ATTRIBUTION_URL = 'https://www.openstreetmap.org/copyright';

function envValue(value: string | undefined, fallback: string): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed : fallback;
}

export const ONLINE_TILE_CONFIG = {
  urlTemplate: envValue(
    import.meta.env.PUBLIC_TRAVEL_ONLINE_TILE_URL,
    DEFAULT_TILE_URL,
  ),
  attribution: envValue(
    import.meta.env.PUBLIC_TRAVEL_ONLINE_TILE_ATTRIBUTION,
    DEFAULT_ATTRIBUTION,
  ),
  attributionUrl: envValue(
    import.meta.env.PUBLIC_TRAVEL_ONLINE_TILE_ATTRIBUTION_URL,
    DEFAULT_ATTRIBUTION_URL,
  ),
};

export function onlineTileUrl(zoom: number, x: number, y: number): string {
  return ONLINE_TILE_CONFIG.urlTemplate
    .replaceAll('{z}', String(zoom))
    .replaceAll('{x}', String(x))
    .replaceAll('{y}', String(y))
    .replaceAll('{s}', 'a');
}
