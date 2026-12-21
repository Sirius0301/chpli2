import { useMemo } from 'react';
import landData from '../assets/offline-land-50m.json';
import countryData from '../assets/offline-countries-110m.json';
import { projectMapPoint, type MapBounds } from '../utils/map';

interface OfflineBasemapProps {
  bounds: MapBounds | null;
}

type Position = [number, number];
type GeoGeometry =
  | { type: 'Polygon'; coordinates: Position[][] }
  | { type: 'MultiPolygon'; coordinates: Position[][][] };
interface GeoFeature {
  properties?: { name?: string };
  geometry?: GeoGeometry;
}
interface GeoCollection {
  features: GeoFeature[];
}

const LAND = landData as unknown as GeoCollection;
const COUNTRIES = countryData as unknown as GeoCollection;

function featureBounds(feature: GeoFeature): {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
} | null {
  const geometry = feature.geometry;
  if (!geometry) return null;
  const polygons =
    geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  let minLat = Number.POSITIVE_INFINITY;
  let maxLat = Number.NEGATIVE_INFINITY;
  let minLng = Number.POSITIVE_INFINITY;
  let maxLng = Number.NEGATIVE_INFINITY;
  for (const polygon of polygons) {
    for (const ring of polygon) {
      for (const [lng, lat] of ring) {
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
        if (lng < minLng) minLng = lng;
        if (lng > maxLng) maxLng = lng;
      }
    }
  }
  return Number.isFinite(minLat) ? { minLat, maxLat, minLng, maxLng } : null;
}

function featurePath(feature: GeoFeature, bounds: MapBounds): string | null {
  const geometry = feature.geometry;
  if (!geometry) return null;
  const polygons =
    geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  const parts: string[] = [];
  for (const polygon of polygons) {
    for (const ring of polygon) {
      if (ring.length < 3) continue;
      const commands = ring.map(([lng, lat], index) => {
        const point = projectMapPoint(lat, lng, bounds);
        return `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
      });
      parts.push(`${commands.join(' ')} Z`);
    }
  }
  return parts.length > 0 ? parts.join(' ') : null;
}

/** Bundled Natural Earth land polygons for the offline map layer. */
export default function OfflineBasemap({ bounds }: OfflineBasemapProps) {
  const layers = useMemo(() => {
    if (!bounds) return { land: [], borders: [] };
    const intersects = (feature: GeoFeature) => {
      const box = featureBounds(feature);
      return (
        box !== null &&
        box.maxLat >= bounds.minLat &&
        box.minLat <= bounds.maxLat &&
        box.maxLng >= bounds.minLng &&
        box.minLng <= bounds.maxLng
      );
    };
    const toPaths = (source: GeoCollection) =>
      source.features
        .filter(intersects)
        .map((feature, index) => ({
          key: `${feature.properties?.name ?? 'feature'}-${index}`,
          d: featurePath(feature, bounds),
        }))
        .filter((item): item is { key: string; d: string } => item.d !== null);
    return {
      land: toPaths(LAND),
      borders: toPaths(COUNTRIES),
    };
  }, [bounds]);

  if (!bounds) return null;
  return (
    <g data-testid="travel-map-basemap">
      <g className="travel-map__land">
        {layers.land.map((path) => (
          <path key={path.key} d={path.d} fillRule="evenodd" />
        ))}
      </g>
      <g className="travel-map__borders">
        {layers.borders.map((path) => (
          <path key={path.key} d={path.d} fillRule="evenodd" />
        ))}
      </g>
    </g>
  );
}
