import { useMemo } from 'react';
import { projectMapPoint, type MapBounds } from '../utils/map';
import { onlineTileUrl } from '../utils/onlineTiles';

interface OnlineTileBasemapProps {
  bounds: MapBounds | null;
  onError: () => void;
}

const MAX_ONLINE_ZOOM = 17;

function clampLatitude(latitude: number): number {
  return Math.max(-85.05112878, Math.min(85.05112878, latitude));
}

function tileX(longitude: number, count: number): number {
  return Math.floor(((longitude + 180) / 360) * count);
}

function tileY(latitude: number, count: number): number {
  const radians = (clampLatitude(latitude) * Math.PI) / 180;
  const value =
    (1 - Math.log(Math.tan(radians) + 1 / Math.cos(radians)) / Math.PI) / 2;
  return Math.floor(value * count);
}

function tileLatitude(y: number, count: number): number {
  return (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / count))) * 180) / Math.PI;
}

function tileLongitude(x: number, count: number): number {
  return (x / count) * 360 - 180;
}

function zoomForBounds(bounds: MapBounds): number {
  const span = Math.max(
    Math.abs(bounds.maxLng - bounds.minLng),
    Math.abs(bounds.maxLat - bounds.minLat),
    0.0001,
  );
  return Math.min(MAX_ONLINE_ZOOM, Math.max(0, Math.ceil(Math.log2(360 / span)) + 1));
}

/** Web Mercator online raster tiles; failures should trigger offline fallback. */
export default function OnlineTileBasemap({ bounds, onError }: OnlineTileBasemapProps) {
  const tiles = useMemo(() => {
    if (!bounds) return [];
    const zoom = zoomForBounds(bounds);
    const count = 2 ** zoom;
    const minX = Math.max(
      0,
      Math.min(count - 1, tileX(Math.max(-180, Math.min(180, bounds.minLng)), count)),
    );
    const maxX = Math.max(
      0,
      Math.min(count - 1, tileX(Math.max(-180, Math.min(180, bounds.maxLng)), count)),
    );
    const minY = Math.max(0, Math.min(count - 1, tileY(bounds.maxLat, count)));
    const maxY = Math.max(0, Math.min(count - 1, tileY(bounds.minLat, count)));
    const result: Array<{
      key: string;
      url: string;
      x: number;
      y: number;
      width: number;
      height: number;
    }> = [];
    for (let x = minX; x <= maxX; x += 1) {
      for (let y = minY; y <= maxY; y += 1) {
        const left = tileLongitude(x, count);
        const right = tileLongitude(x + 1, count);
        const top = tileLatitude(y, count);
        const bottom = tileLatitude(y + 1, count);
        const topLeft = projectMapPoint(top, left, bounds, 'MERCATOR');
        const bottomRight = projectMapPoint(bottom, right, bounds, 'MERCATOR');
        result.push({
          key: `${zoom}/${x}/${y}`,
          url: onlineTileUrl(zoom, x, y),
          x: topLeft.x,
          y: topLeft.y,
          width: bottomRight.x - topLeft.x,
          height: bottomRight.y - topLeft.y,
        });
      }
    }
    return result;
  }, [bounds]);

  if (!bounds) return null;
  return (
    <g data-testid="travel-map-online-basemap">
      {tiles.map((tile) => (
        <image
          key={tile.key}
          href={tile.url}
          x={tile.x}
          y={tile.y}
          width={tile.width}
          height={tile.height}
          preserveAspectRatio="none"
          onError={onError}
        />
      ))}
    </g>
  );
}
