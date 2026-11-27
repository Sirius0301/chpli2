import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FilterRow } from '@chpli2/ui';
import { MEMO_TAG_MAX_LENGTH } from '@chpli2/shared';

type Kind = 'tag' | 'category';

interface NotesManageableFilterRowProps {
  kind: Kind;
  value: string;
  count: number;
  checked: boolean;
  onToggle: () => void;
  onRename: (from: string, to: string) => Promise<void>;
  onDelete: (value: string) => Promise<void>;
}

/**
 * Tag/category filter row with inline rename and two-click delete (N-02).
 * The filter checkbox stays in the shared FilterRow; management actions live
 * beside it so a click never toggles the filter by accident.
 */
export default function NotesManageableFilterRow({
  kind,
  value,
  count,
  checked,
  onToggle,
  onRename,
  onDelete,
}: NotesManageableFilterRowProps) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const renameLabel = t(`notes.${kind}Rename`, { name: value });
  const deleteLabel = t(`notes.${kind}Delete`, { name: value });

  const submitRename = async () => {
    const next = draft.trim();
    if (!next || next === value || next.length > MEMO_TAG_MAX_LENGTH) {
      setDraft(value);
      setEditing(false);
      return;
    }
    setBusy(true);
    try {
      await onRename(value, next);
      setEditing(false);
    } catch {
      /* parent shows the error; keep the input open for correction */
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setBusy(true);
    try {
      await onDelete(value);
      setConfirming(false);
    } catch {
      /* parent shows the error */
    } finally {
      setBusy(false);
    }
  };

  if (editing) {
    return (
      <div className="notes-taxonomy-row notes-taxonomy-row--editing" data-testid="notes-taxonomy-row">
        <input
          className="notes-taxonomy-row__input"
          value={draft}
          maxLength={MEMO_TAG_MAX_LENGTH}
          autoFocus
          aria-label={renameLabel}
          disabled={busy}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') void submitRename();
            if (event.key === 'Escape') {
              setDraft(value);
              setEditing(false);
            }
          }}
          onBlur={() => void submitRename()}
        />
        <button
          type="button"
          className="notes-taxonomy-row__action"
          aria-label={t('common.save')}
          disabled={busy}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => void submitRename()}
        >
          ✓
        </button>
        <button
          type="button"
          className="notes-taxonomy-row__action"
          aria-label={t('common.cancel')}
          disabled={busy}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            setDraft(value);
            setEditing(false);
          }}
        >
          ×
        </button>
      </div>
    );
  }

  return (
    <div className="notes-taxonomy-row" data-testid="notes-taxonomy-row" data-kind={kind} data-value={value}>
      <FilterRow
        className="notes-taxonomy-row__filter"
        checked={checked}
        onToggle={onToggle}
        label={value}
        count={count}
        disabled={busy}
      />
      <div className="notes-taxonomy-row__actions">
        <button
          type="button"
          className="notes-taxonomy-row__action"
          title={renameLabel}
          aria-label={renameLabel}
          disabled={busy}
          onClick={() => {
            setDraft(value);
            setEditing(true);
          }}
        >
          ✎
        </button>
        <button
          type="button"
          className={
            confirming
              ? 'notes-taxonomy-row__action notes-taxonomy-row__action--confirm'
              : 'notes-taxonomy-row__action'
          }
          title={confirming ? t(`notes.${kind}DeleteConfirm`) : deleteLabel}
          aria-label={deleteLabel}
          disabled={busy}
          onClick={() => void handleDelete()}
          onBlur={() => setConfirming(false)}
        >
          ×
        </button>
      </div>
    </div>
  );
}
