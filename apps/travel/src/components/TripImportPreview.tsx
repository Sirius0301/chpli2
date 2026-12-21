import { useTranslation } from 'react-i18next';
import type { ImportBatchDto } from '@chpli2/shared';

interface TripImportPreviewProps {
  batch: ImportBatchDto;
}

/** Proposed import items, field mapping and source excerpt. */
export default function TripImportPreview({ batch }: TripImportPreviewProps) {
  const { t } = useTranslation();
  const counts = batch.preview.counts;
  const itemTypes = ['PLACE', 'TRANSPORT', 'ACTIVITY', 'MEAL', 'NOTE', 'STAY', 'PHOTO', 'EXPENSE'] as const;
  return (
    <div className="travel-transfer__details">
      <div className="travel-transfer__counts">
        {itemTypes.map((type) => (
          <span key={type}>
            {t(`travel.transfer.itemType.${type}`)}{' '}
            <strong>{counts[type.toLowerCase() as keyof typeof counts]}</strong>
          </span>
        ))}
      </div>
      {batch.preview.mapping.length > 0 && (
        <ul className="travel-transfer__mapping">
          {batch.preview.mapping.map((rule) => (
            <li key={rule}>{t(`travel.transfer.mapping.${rule}`)}</li>
          ))}
        </ul>
      )}
      {batch.preview.items.length > 0 && (
        <ul className="travel-transfer__items">
          {batch.preview.items.slice(0, 20).map((item, index) => (
            <li key={`${item.type}-${item.title}-${index}`}>
              <span>{t(`travel.transfer.itemType.${item.type}`)}</span>
              <strong>{item.title}</strong>
              {item.date && <small>{item.date}</small>}
            </li>
          ))}
        </ul>
      )}
      {batch.preview.sourceTextPreview && (
        <pre className="travel-transfer__source">{batch.preview.sourceTextPreview}</pre>
      )}
    </div>
  );
}
