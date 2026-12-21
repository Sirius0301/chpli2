import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@chpli2/ui';
import { ROUTE_LEVELS, type TripPlaceDto } from '@chpli2/shared';

interface PlacesPanelProps {
  places: TripPlaceDto[];
  onAdd: () => void;
  onEdit: (place: TripPlaceDto) => void;
  onDelete: (place: TripPlaceDto) => void;
}

interface PlaceRowProps {
  place: TripPlaceDto;
  parentName: string | undefined;
  onEdit: (place: TripPlaceDto) => void;
  onDelete: (place: TripPlaceDto) => void;
}

function PlaceRow({ place, parentName, onEdit, onDelete }: PlaceRowProps) {
  const { t } = useTranslation();
  const subtitle = parentName
    ? `${t(`transport.level.${place.level}`)} · ${parentName}`
    : t(`transport.level.${place.level}`);
  return (
    <li className="travel-place-row">
      <div className="travel-place-row__text">
        <span className="travel-place-row__name">{place.name}</span>
        <span className="travel-place-row__meta">{subtitle}</span>
      </div>
      <div className="travel-place-row__actions">
        <Button
          size="sm"
          variant="text"
          aria-label={`${t('travel.edit')} ${place.name}`}
          onClick={() => onEdit(place)}
        >
          {t('travel.edit')}
        </Button>
        <Button
          size="sm"
          variant="text"
          className="travel-text-danger"
          aria-label={`${t('travel.delete')} ${place.name}`}
          onClick={() => onDelete(place)}
        >
          {t('travel.delete')}
        </Button>
      </div>
    </li>
  );
}

/** Left-side country/city/location list for the route editor. */
export default function PlacesPanel({
  places,
  onAdd,
  onEdit,
  onDelete,
}: PlacesPanelProps) {
  const { t } = useTranslation();
  const names = useMemo(() => new Map(places.map((place) => [place.id, place.name])), [places]);

  return (
    <section className="travel-card travel-places" aria-label={t('travel.trip.places')}>
      <div className="travel-card__head">
        <div>
          <h2 className="travel-card__title">{t('travel.trip.places')}</h2>
          <p className="travel-card__sub">{t('travel.trip.placesHint')}</p>
        </div>
        <Button size="sm" onClick={onAdd}>
          {t('travel.trip.addPlace')}
        </Button>
      </div>
      {places.length === 0 ? (
        <p className="travel-empty travel-empty--compact">{t('travel.trip.noPlaces')}</p>
      ) : (
        ROUTE_LEVELS.map((level) => {
          const items = places.filter((place) => place.level === level);
          if (items.length === 0) return null;
          return (
            <div className="travel-place-group" key={level}>
              <h3 className="travel-place-group__title">{t(`transport.level.${level}`)}</h3>
              <ul className="travel-place-list">
                {items.map((place) => (
                  <PlaceRow
                    key={place.id}
                    place={place}
                    parentName={place.parentId ? names.get(place.parentId) : undefined}
                    onEdit={onEdit}
                    onDelete={onDelete}
                  />
                ))}
              </ul>
            </div>
          );
        })
      )}
    </section>
  );
}
