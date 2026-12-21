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

export interface MapGraph {
  layer: TravelMapLayer;
  nodes: MapNode[];
  routes: MapRoute[];
  cities: TripPlaceDto[];
  selectedCityId: string | null;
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

function positionNodes(nodes: Omit<MapNode, 'x' | 'y' | 'index'>[]): MapNode[] {
  const located = nodes.filter(
    (node) => node.latitude !== null && node.longitude !== null,
  );
  const latitudes = located.map((node) => node.latitude as number);
  const longitudes = located.map((node) => node.longitude as number);
  const minLat = Math.min(...latitudes);
  const maxLat = Math.max(...latitudes);
  const minLng = Math.min(...longitudes);
  const maxLng = Math.max(...longitudes);
  const canProject =
    nodes.length > 1 &&
    located.length === nodes.length &&
    maxLat !== minLat &&
    maxLng !== minLng;

  if (!canProject) {
    const fallback = fallbackPositions(nodes.length);
    return nodes.map((node, index) => ({
      ...node,
      x: fallback[index]!.x,
      y: fallback[index]!.y,
      index,
    }));
  }
  return nodes.map((node, index) => ({
    ...node,
    x:
      PADDING_X +
      ((node.longitude as number - minLng) / (maxLng - minLng)) *
        (VIEW_WIDTH - PADDING_X * 2),
    y:
      PADDING_Y +
      ((maxLat - (node.latitude as number)) / (maxLat - minLat)) *
        (VIEW_HEIGHT - PADDING_Y * 2),
    index,
  }));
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
    const nodes = positionNodes(places.map((place) => baseNode(place, trip)));
    return {
      layer,
      nodes,
      routes: routesFor(trip, 'LOCATION', new Set(nodes.map((node) => node.id))),
      cities: cityOptions,
      selectedCityId: selectedId,
    };
  }
  const places = nodesFor(trip, layer);
  const nodes = positionNodes(places.map((place) => baseNode(place, trip)));
  return {
    layer,
    nodes,
    routes: routesFor(trip, layer, new Set(nodes.map((node) => node.id))),
    cities: [],
    selectedCityId: null,
  };
}

export { VIEW_WIDTH, VIEW_HEIGHT };
