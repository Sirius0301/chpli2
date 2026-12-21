import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Select, Tabs } from '@chpli2/ui';
import type { TripDto } from '@chpli2/shared';
import {
  buildMapGraph,
  VIEW_HEIGHT,
  VIEW_WIDTH,
  type MapGraph,
  type TravelMapLayer,
} from '../utils/map';
import OfflineTileBasemap from './OfflineTileBasemap';
import OnlineTileBasemap from './OnlineTileBasemap';
import { ONLINE_TILE_CONFIG } from '../utils/onlineTiles';

interface TravelMapProps {
  trip: TripDto;
}

const LAYERS: TravelMapLayer[] = ['COUNTRY', 'CITY', 'LOCAL'];
type BasemapSource = 'OFFLINE' | 'ONLINE';

/** Read-only schematic route map with country/city/in-city layers. */
export default function TravelMap({ trip }: TravelMapProps) {
  const { t } = useTranslation();
  const [layer, setLayer] = useState<TravelMapLayer>('CITY');
  const [cityId, setCityId] = useState<string | null>(null);
  const [basemap, setBasemap] = useState<BasemapSource>('OFFLINE');
  const [onlineUnavailable, setOnlineUnavailable] = useState(false);
  const graph = useMemo(
    () =>
      buildMapGraph(
        trip,
        layer,
        cityId,
        basemap === 'ONLINE' ? 'MERCATOR' : 'EQUIRECTANGULAR',
      ),
    [trip, layer, cityId, basemap],
  );
  const handleOnlineError = useCallback(() => {
    setOnlineUnavailable(true);
    setBasemap('OFFLINE');
  }, []);

  return (
    <div className="travel-map">
      <section className="travel-card travel-map__canvas-card" aria-label={t('travel.map.title')}>
        <div className="travel-card__head">
          <div>
            <p className="travel-eyebrow">{t('travel.map.title')}</p>
            <h2 className="travel-card__title">{t('travel.map.title')}</h2>
            <p className="travel-page-sub">
              {t('travel.map.summary', { days: trip.dayCount, nodes: graph.nodes.length })}
            </p>
          </div>
          <Tabs<TravelMapLayer>
            variant="pill"
            size="sm"
            items={LAYERS.map((value) => ({
              value,
              label: t(`travel.map.layer.${value}`),
            }))}
            value={layer}
            onChange={setLayer}
            ariaLabel={t('travel.map.layerLabel')}
          />
        </div>
        {layer === 'LOCAL' && graph.cities.length > 0 && (
          <div className="travel-map__city-select">
            <Select
              value={graph.selectedCityId ?? ''}
              onChange={(event) => setCityId(event.target.value)}
              aria-label={t('travel.map.city')}
            >
              {graph.cities.map((city) => (
                <option key={city.id} value={city.id}>
                  {city.name}
                </option>
              ))}
            </Select>
          </div>
        )}
        <div className="travel-map__basemap-switch">
          <Tabs<BasemapSource>
            variant="pill"
            size="sm"
            items={[
              { value: 'OFFLINE', label: t('travel.map.basemapOffline') },
              { value: 'ONLINE', label: t('travel.map.basemapOnline') },
            ]}
            value={basemap}
            onChange={(value) => {
              setOnlineUnavailable(false);
              setBasemap(value);
            }}
            ariaLabel={t('travel.map.basemapLabel')}
          />
        </div>
        <MapCanvas graph={graph} basemap={basemap} onOnlineError={handleOnlineError} />
        {onlineUnavailable && (
          <p className="travel-map__fallback" role="status">
            {t('travel.map.onlineFallback')}
          </p>
        )}
        <div className="travel-map__legend">
          <span>
            <i className="travel-map__legend-node" aria-hidden />
            {t('travel.map.legendNode')}
          </span>
          <span>
            <i className="travel-map__legend-route" aria-hidden />
            {t('travel.map.legendRoute')}
          </span>
          <span>
            {basemap === 'ONLINE' ? (
              ONLINE_TILE_CONFIG.attributionUrl ? (
                <a
                  href={ONLINE_TILE_CONFIG.attributionUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {ONLINE_TILE_CONFIG.attribution}
                </a>
              ) : (
                ONLINE_TILE_CONFIG.attribution
              )
            ) : (
              t('travel.map.schematic')
            )}
          </span>
        </div>
      </section>
      <aside className="travel-map__aside">
        <MapLayerInfo graph={graph} />
        <MapNodes graph={graph} />
        <MapRoutes graph={graph} />
        <section className="travel-card" aria-label={t('travel.map.rules')}>
          <h2 className="travel-card__title">{t('travel.map.rules')}</h2>
          <p className="travel-map__rule">{t('travel.map.rule1')}</p>
          <p className="travel-map__rule">{t('travel.map.rule2')}</p>
        </section>
      </aside>
    </div>
  );
}

function MapCanvas({
  graph,
  basemap,
  onOnlineError,
}: {
  graph: MapGraph;
  basemap: BasemapSource;
  onOnlineError: () => void;
}) {
  const { t } = useTranslation();
  if (graph.nodes.length === 0) {
    return <p className="travel-empty travel-empty--compact">{t('travel.map.noNodes')}</p>;
  }
  const positions = new Map(graph.nodes.map((node) => [node.id, node]));
  return (
    <div
      className="travel-map__canvas"
      role="img"
      aria-label={t('travel.map.canvasLabel')}
    >
      <svg
        className="travel-map__lines"
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden
      >
        {basemap === 'ONLINE' ? (
          <OnlineTileBasemap bounds={graph.bounds} onError={onOnlineError} />
        ) : (
          <OfflineTileBasemap bounds={graph.bounds} />
        )}
        {graph.routes.map((route) => {
          const from = positions.get(route.fromId);
          const to = positions.get(route.toId);
          if (!from || !to) return null;
          return (
            <line
              key={route.id}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              className="travel-map__route"
            />
          );
        })}
      </svg>
      {graph.nodes.map((node) => (
        <div
          key={node.id}
          className="travel-map__node"
          style={{
            left: `${(node.x / VIEW_WIDTH) * 100}%`,
            top: `${(node.y / VIEW_HEIGHT) * 100}%`,
          }}
        >
          <span className="travel-map__pin">{node.index + 1}</span>
          <span className="travel-map__label">
            <strong>{node.name}</strong>
            {node.subtitle && <small>{node.subtitle}</small>}
          </span>
        </div>
      ))}
    </div>
  );
}

function MapLayerInfo({ graph }: { graph: MapGraph }) {
  const { t } = useTranslation();
  return (
    <section className="travel-card" aria-label={t('travel.map.currentLayer')}>
      <h2 className="travel-card__title">{t('travel.map.currentLayer')}</h2>
      <p className="travel-map__layer-name">{t(`travel.map.layer.${graph.layer}`)}</p>
      <dl className="travel-map__layer-counts">
        <div>
          <dt>{t('travel.map.nodes')}</dt>
          <dd>{graph.nodes.length}</dd>
        </div>
        <div>
          <dt>{t('travel.map.routes')}</dt>
          <dd>{graph.routes.length}</dd>
        </div>
      </dl>
    </section>
  );
}

function MapNodes({ graph }: { graph: MapGraph }) {
  const { t } = useTranslation();
  return (
    <section className="travel-card" aria-label={t('travel.map.nodeList')}>
      <h2 className="travel-card__title">{t('travel.map.nodeList')}</h2>
      {graph.nodes.length === 0 ? (
        <p className="travel-empty travel-empty--compact">{t('travel.map.noNodes')}</p>
      ) : (
        <ul className="travel-map__node-list">
          {graph.nodes.map((node) => (
            <li key={node.id}>
              <span className="travel-map__list-index">{node.index + 1}</span>
              <span>
                <strong>{node.name}</strong>
                {node.subtitle && <small>{node.subtitle}</small>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function MapRoutes({ graph }: { graph: MapGraph }) {
  const { t } = useTranslation();
  return (
    <section className="travel-card" aria-label={t('travel.map.routeList')}>
      <h2 className="travel-card__title">{t('travel.map.routeList')}</h2>
      {graph.routes.length === 0 ? (
        <p className="travel-empty travel-empty--compact">{t('travel.map.noRoutes')}</p>
      ) : (
        <ul className="travel-map__route-list">
          {graph.routes.map((route) => (
            <li key={route.id}>
              <span>
                {route.fromName} → {route.toName}
              </span>
              <small>
                {[t(`transport.mode.${route.mode}`), route.code].filter(Boolean).join(' · ')}
              </small>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
