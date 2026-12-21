import type { RouteLevel, TransportDto, TripDto, TripPlaceDto } from '@chpli2/shared';

export type TravelMapLayer = 'COUNTRY' | 'CITY' | 'LOCAL';

export interface MapNode {
  id: string;
  name: string;
  level: RouteLevel;
  subtitle: string | null;
  latitude: number | null;
  longitude: number | null;
  x: number;
  y: number;
  index: number;
}

export interface MapRoute {
  id: string;
  fromId: string;
  toId: string;
  mode: TransportDto['mode'];
  code: string | null;
  fromName: string;
  toName: string;
}

export interface MapBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export interface MapGraph {
  layer: TravelMapLayer;
  nodes: MapNode[];
  routes: MapRoute[];
  cities: TripPlaceDto[];
  selectedCityId: string | null;
  bounds: MapBounds | null;
}

const VIEW_WIDTH = 1000;
const VIEW_HEIGHT = 560;
const PADDING_X = 130;
const PADDING_Y = 105;

function fallbackPositions(count: number): Array<{ x: number; y: number }> {
  if (count <= 1) return [{ x: VIEW_WIDTH / 2, y: VIEW_HEIGHT / 2 }];
  const radiusX = 330;
  const radiusY = 170;
  return Array.from({ length: count }, (_, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / count;
    return {
      x: VIEW_WIDTH / 2 + Math.cos(angle) * radiusX,
      y: VIEW_HEIGHT / 2 + Math.sin(angle) * radiusY,
    };
  });
}

export function projectMapPoint(
  latitude: number,
  longitude: number,
  bounds: MapBounds,
): { x: number; y: number } {
  return {
    x:
      PADDING_X +
      ((longitude - bounds.minLng) / (bounds.maxLng - bounds.minLng)) *
        (VIEW_WIDTH - PADDING_X * 2),
    y:
      PADDING_Y +
      ((bounds.maxLat - latitude) / (bounds.maxLat - bounds.minLat)) *
        (VIEW_HEIGHT - PADDING_Y * 2),
  };
}

function positionNodes(
  nodes: Omit<MapNode, 'x' | 'y' | 'index'>[],
): { nodes: MapNode[]; bounds: MapBounds | null } {
  const located = nodes.filter(
    (node) => node.latitude !== null && node.longitude !== null,
  );
  if (nodes.length === 0 || located.length !== nodes.length) {
    const fallback = fallbackPositions(nodes.length);
    return {
      nodes: nodes.map((node, index) => ({
        ...node,
        x: fallback[index]!.x,
        y: fallback[index]!.y,
        index,
      })),
      bounds: null,
    };
  }
  const latitudes = located.map((node) => node.latitude as number);
  const longitudes = located.map((node) => node.longitude as number);
  let minLat = Math.min(...latitudes);
  let maxLat = Math.max(...latitudes);
  let minLng = Math.min(...longitudes);
  let maxLng = Math.max(...longitudes);
  if (nodes.length === 1) {
    minLat -= 1.5;
    maxLat += 1.5;
    minLng -= 1.5;
    maxLng += 1.5;
  } else {
    if (maxLat === minLat) {
      minLat -= 0.5;
      maxLat += 0.5;
    }
    if (maxLng === minLng) {
      minLng -= 0.5;
      maxLng += 0.5;
    }
  }
  const bounds = { minLat, maxLat, minLng, maxLng };
  return {
    nodes: nodes.map((node, index) => {
      const point = projectMapPoint(node.latitude as number, node.longitude as number, bounds);
      return { ...node, x: point.x, y: point.y, index };
    }),
    bounds,
  };
}

function nodesFor(trip: TripDto, layer: TravelMapLayer): TripPlaceDto[] {
  return trip.places.filter((place) => place.level === layer);
}

function subtitleFor(place: TripPlaceDto, trip: TripDto): string | null {
  if (!place.parentId) return null;
  return trip.places.find((candidate) => candidate.id === place.parentId)?.name ?? null;
}

function baseNode(place: TripPlaceDto, trip: TripDto) {
  return {
    id: place.id,
    name: place.name,
    level: place.level,
    subtitle: subtitleFor(place, trip),
    latitude: place.latitude,
    longitude: place.longitude,
  };
}

function routesFor(
  trip: TripDto,
  routeLevel: RouteLevel,
  nodeIds: Set<string>,
): MapRoute[] {
  return trip.transports
    .filter(
      (transport) =>
        transport.origin.level === routeLevel &&
        transport.destination.level === routeLevel &&
        nodeIds.has(transport.origin.id) &&
        nodeIds.has(transport.destination.id),
    )
    .map((transport) => ({
      id: transport.id,
      fromId: transport.origin.id,
      toId: transport.destination.id,
      mode: transport.mode,
      code: transport.code,
      fromName: transport.origin.name,
      toName: transport.destination.name,
    }));
}

/** Builds the same-level place graph and a schematic projection for one layer. */
export function buildMapGraph(
  trip: TripDto,
  layer: TravelMapLayer,
  cityId?: string | null,
): MapGraph {
  const cities = trip.places.filter((place) => place.level === 'CITY');
  if (layer === 'LOCAL') {
    const cityOptions = cities.filter((city) =>
      trip.places.some((place) => place.level === 'LOCATION' && place.parentId === city.id),
    );
    const selectedCity =
      cityOptions.find((city) => city.id === cityId) ?? cityOptions[0] ?? null;
    const selectedId = selectedCity?.id ?? null;
    const places = selectedId
      ? trip.places.filter((place) => place.level === 'LOCATION' && place.parentId === selectedId)
      : [];
    const positioned = positionNodes(places.map((place) => baseNode(place, trip)));
    return {
      layer,
      nodes: positioned.nodes,
      routes: routesFor(
        trip,
        'LOCATION',
        new Set(positioned.nodes.map((node) => node.id)),
      ),
      cities: cityOptions,
      selectedCityId: selectedId,
      bounds: positioned.bounds,
    };
  }
  const places = nodesFor(trip, layer);
  const positioned = positionNodes(places.map((place) => baseNode(place, trip)));
  return {
    layer,
    nodes: positioned.nodes,
    routes: routesFor(trip, layer, new Set(positioned.nodes.map((node) => node.id))),
    cities: [],
    selectedCityId: null,
    bounds: positioned.bounds,
  };
}

export { VIEW_WIDTH, VIEW_HEIGHT };
