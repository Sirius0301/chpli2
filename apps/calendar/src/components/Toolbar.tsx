import { useTranslation } from 'react-i18next';
import { Button, Input, Tabs } from '@chpli2/ui';

export type ViewMode = 'month' | 'week' | 'day';

interface ToolbarProps {
  title: string;
  view: ViewMode;
  /** Anchor date key for the date picker (YYYY-MM-DD). */
  anchorKey: string;
  onViewChange: (view: ViewMode) => void;
  onJumpDate: (dateKey: string) => void;
  onNavigate: (direction: -1 | 1) => void;
  onToday: () => void;
  filtersOpen: boolean;
  onToggleFilters: () => void;
}

export default function Toolbar({
  title,
  view,
  anchorKey,
  onViewChange,
  onJumpDate,
  onNavigate,
  onToday,
  filtersOpen,
  onToggleFilters,
}: ToolbarProps) {
  const { t } = useTranslation();
  return (
    <div className="cal-toolbar" data-testid="calendar-toolbar">
      <div className="cal-toolbar__nav">
        <Button
          size="sm"
          className="cal-toolbar__filters"
          aria-label={t('memo.filters')}
          aria-expanded={filtersOpen}
          onClick={onToggleFilters}
        >
          ☰
        </Button>
        <Button size="sm" onClick={() => onNavigate(-1)} aria-label="‹">
          ‹
        </Button>
        <Button size="sm" onClick={onToday}>
          {t('common.today')}
        </Button>
        <Button size="sm" onClick={() => onNavigate(1)} aria-label="›">
          ›
        </Button>
      </div>
      <div className="cal-toolbar__period">
        <h2 className="cal-toolbar__title" data-testid="calendar-toolbar-title">{title}</h2>
        <Input
          type="date"
          className="cal-toolbar__date"
          value={anchorKey}
          aria-label={t('memo.jumpDate')}
          onChange={(event) => {
            if (event.target.value) onJumpDate(event.target.value);
          }}
        />
      </div>
      <Tabs
        className="cal-toolbar__views"
        items={(['month', 'week', 'day'] as const).map((mode) => ({
          value: mode,
          label: t(`memo.view.${mode}`),
        }))}
        value={view}
        onChange={onViewChange}
        variant="pill"
        size="sm"
      />
    </div>
  );
}
