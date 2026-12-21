import { useMemo } from 'react';
import { OFFLINE_TILE_URLS } from '../utils/offlineTiles';
import { projectMapPoint, type MapBounds } from '../utils/map';

interface OfflineTileBasemapProps {
  bounds: MapBounds | null;
}

const MAX_ZOOM = 4;

function zoomForBounds(bounds: MapBounds): number {
  const span = Math.max(
    Math.abs(bounds.maxLng - bounds.minLng),
    Math.abs(bounds.maxLat - bounds.minLat),
    0.0001,
  );
  const zoom = Math.ceil(Math.log2(360 / span)) + 1;
  return Math.min(MAX_ZOOM, Math.max(0, zoom));
}

/** Low-resolution offline raster tiles in the same equirectangular frame as nodes. */
export default function OfflineTileBasemap({ bounds }: OfflineTileBasemapProps) {
  const tiles = useMemo(() => {
    if (!bounds) return [];
    const zoom = zoomForBounds(bounds);
    const cols = 2 ** zoom;
    const rows = zoom === 0 ? 1 : 2 ** (zoom - 1);
    const clampLng = (value: number) => Math.max(-180, Math.min(180, value));
    const clampLat = (value: number) => Math.max(-90, Math.min(90, value));
    const minX = Math.max(0, Math.floor(((clampLng(bounds.minLng) + 180) / 360) * cols));
    const maxX = Math.min(cols - 1, Math.floor(((clampLng(bounds.maxLng) + 180) / 360) * cols));
    const minY = Math.max(0, Math.floor(((90 - clampLat(bounds.maxLat)) / 180) * rows));
    const maxY = Math.min(rows - 1, Math.floor(((90 - clampLat(bounds.minLat)) / 180) * rows));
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
        const url = OFFLINE_TILE_URLS[`${zoom}/${x}/${y}`];
        if (!url) continue;
        const left = (x / cols) * 360 - 180;
        const right = ((x + 1) / cols) * 360 - 180;
        const top = 90 - (y / rows) * 180;
        const bottom = 90 - ((y + 1) / rows) * 180;
        const topLeft = projectMapPoint(top, left, bounds);
        const bottomRight = projectMapPoint(bottom, right, bounds);
        result.push({
          key: `${zoom}/${x}/${y}`,
          url,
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
    <g data-testid="travel-map-basemap">
      {tiles.map((tile) => (
        <image
          key={tile.key}
          href={tile.url}
          x={tile.x}
          y={tile.y}
          width={tile.width}
          height={tile.height}
          preserveAspectRatio="none"
        />
      ))}
    </g>
  );
}
