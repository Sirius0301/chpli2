import { useTranslation } from 'react-i18next';
import { Button, Modal } from '@chpli2/ui';
import type { TripItemType } from '@chpli2/shared';

export type PickerItemType = TripItemType | 'PLACE' | 'PHOTO' | 'EXPENSE';

interface ItemTypePickerModalProps {
  onClose: () => void;
  onSelect: (type: PickerItemType) => void;
}

const OPTIONS: PickerItemType[] = ['TRANSPORT', 'STAY', 'ACTIVITY', 'MEAL', 'NOTE', 'PLACE', 'PHOTO', 'EXPENSE'];

/** B-style item type menu; only currently implemented types are shown. */
export default function ItemTypePickerModal({ onClose, onSelect }: ItemTypePickerModalProps) {
  const { t } = useTranslation();
  return (
    <Modal
      open
      onClose={onClose}
      title={t('travel.item.pickerTitle')}
      closeLabel={t('travel.close')}
      width={520}
      footer={
        <Button onClick={onClose}>{t('travel.cancel')}</Button>
      }
    >
      <div className="travel-type-grid">
        {OPTIONS.map((type) => (
          <button
            key={type}
            type="button"
            className="travel-type-option"
            onClick={() => onSelect(type)}
          >
            <span className="travel-type-option__icon" aria-hidden>
              {t(`travel.item.symbol.${type}`)}
            </span>
            <span>
              <strong>{t(`travel.item.type.${type}`)}</strong>
              <small>{t(`travel.item.desc.${type}`)}</small>
            </span>
          </button>
        ))}
      </div>
    </Modal>
  );
}
