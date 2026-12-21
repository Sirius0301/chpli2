import { useTranslation } from 'react-i18next';
import { Tabs } from '@chpli2/ui';
import type { TravelViewMode } from '../utils/schedule';

interface ViewModeTabsProps {
  mode: TravelViewMode;
  onChange: (mode: TravelViewMode) => void;
}

/** Shared Plan/Recall pill toggle used by the editor and display headers. */
export default function ViewModeTabs({ mode, onChange }: ViewModeTabsProps) {
  const { t } = useTranslation();
  return (
    <Tabs<TravelViewMode>
      variant="pill"
      size="sm"
      items={[
        { value: 'plan', label: t('travel.view.plan') },
        { value: 'recall', label: t('travel.view.recall') },
      ]}
      value={mode}
      onChange={onChange}
      ariaLabel={t('travel.view.label')}
    />
  );
}
