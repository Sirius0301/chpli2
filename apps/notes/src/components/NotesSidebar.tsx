import { useTranslation } from 'react-i18next';
import { Button, Input } from '@chpli2/ui';
import type { TagCountDto } from '@chpli2/shared';
import NoteFilters, { type NoteFiltersState, type TaxonomyKind } from './NoteFilters';
import NotesDrawerButton from './NotesDrawerButton';

export interface NotesSidebarProps {
  search: string;
  onSearchChange: (value: string) => void;
  tags: TagCountDto[];
  categories: TagCountDto[];
  filters: NoteFiltersState;
  onFiltersChange: (filters: NoteFiltersState) => void;
  onEditTaxonomy: (kind: TaxonomyKind, value: string) => void;
  onCreate: () => void;
  onCollapseSidebar: () => void;
  trashCount: number;
  trashActive: boolean;
  onOpenTrash: () => void;
}

/**
 * Notes left rail: title/new action, search and the four filter dimensions.
 * Kept as a presentational component so NotesApp stays focused on data flow.
 */
export default function NotesSidebar({
  search,
  onSearchChange,
  tags,
  categories,
  filters,
  onFiltersChange,
  onEditTaxonomy,
  onCreate,
  onCollapseSidebar,
  trashCount,
  trashActive,
  onOpenTrash,
}: NotesSidebarProps) {
  const { t } = useTranslation();

  return (
    <aside className="notes-side" data-testid="notes-sidebar">
      <div className="notes-side__head">
        <h2>{t('notes.title')}</h2>
        <div className="notes-side__actions">
          <NotesDrawerButton sidebarOpen onToggle={onCollapseSidebar} />
          <Button size="sm" variant="primary" onClick={onCreate}>
            {t('notes.new')}
          </Button>
        </div>
      </div>
      <Input
        type="search"
        className="notes-search"
        placeholder={t('notes.searchPlaceholder')}
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
        aria-label={t('notes.searchPlaceholder')}
      />
      <NoteFilters
        tags={tags}
        categories={categories}
        filters={filters}
        onChange={onFiltersChange}
        onEditTaxonomy={onEditTaxonomy}
      />
      <Button
        block
        variant="text"
        className={trashActive ? 'notes-side__trash notes-side__trash--active' : 'notes-side__trash'}
        aria-current={trashActive ? 'page' : undefined}
        onClick={onOpenTrash}
      >
        <span>{t('notes.trash.title')}</span>
        <span className="notes-side__trash-count" data-testid="notes-trash-count">
          {trashCount}
        </span>
      </Button>
    </aside>
  );
}
