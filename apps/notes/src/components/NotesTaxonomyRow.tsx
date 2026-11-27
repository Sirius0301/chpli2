import { useTranslation } from 'react-i18next';

interface NotesTaxonomyRowProps {
  kind: 'tag' | 'category';
  value: string;
  count: number;
  checked: boolean;
  onToggle: () => void;
  onEdit: () => void;
}

/**
 * One tag/category filter row. The checkbox keeps its filter semantics;
 * clicking anywhere else on the row (or the pencil) opens the edit modal.
 */
export default function NotesTaxonomyRow({
  kind,
  value,
  count,
  checked,
  onToggle,
  onEdit,
}: NotesTaxonomyRowProps) {
  const { t } = useTranslation();
  const editLabel = t(kind === 'tag' ? 'notes.tagEdit' : 'notes.categoryEdit', { name: value });

  return (
    <div
      className="notes-taxonomy-row"
      data-testid="notes-taxonomy-row"
      data-kind={kind}
      data-value={value}
      onClick={onEdit}
    >
      <span
        className="notes-taxonomy-row__check"
        onClick={(event) => event.stopPropagation()}
      >
        <input
          type="checkbox"
          checked={checked}
          onChange={onToggle}
          aria-label={`${value} ${count}`}
        />
      </span>
      <span className="notes-taxonomy-row__label" title={value}>
        {value}
      </span>
      <span className="notes-taxonomy-row__count">{count}</span>
      <button
        type="button"
        className="notes-taxonomy-row__edit"
        title={editLabel}
        aria-label={editLabel}
        onClick={(event) => {
          event.stopPropagation();
          onEdit();
        }}
      >
        ✎
      </button>
    </div>
  );
}
