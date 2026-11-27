import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Input, Modal } from '@chpli2/ui';
import { MEMO_TAG_MAX_LENGTH } from '@chpli2/shared';

interface NotesTaxonomyModalProps {
  kind: 'tag' | 'category';
  value: string;
  onClose: () => void;
  onSave: (from: string, to: string) => Promise<void>;
  onDelete: () => Promise<void>;
}

/**
 * Modal editor for one global tag/category (N-02 follow-up): the whole row
 * opens this dialog; save renames everywhere, delete removes the value.
 */
export default function NotesTaxonomyModal({
  kind,
  value,
  onClose,
  onSave,
  onDelete,
}: NotesTaxonomyModalProps) {
  const { t } = useTranslation();
  const [name, setName] = useState(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    setName(value);
    setError(null);
    setConfirmingDelete(false);
  }, [value, kind]);

  const save = async () => {
    const next = name.trim();
    if (!next) {
      setError(t('notes.taxonomy.nameRequired'));
      return;
    }
    if (next === value) {
      onClose();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSave(value, next);
      onClose();
    } catch {
      setError(t('notes.taxonomy.saveError'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onDelete();
      onClose();
    } catch {
      setError(t('notes.taxonomy.deleteError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={t(kind === 'tag' ? 'notes.tagEdit' : 'notes.categoryEdit', { name: value })}
      closeLabel={t('common.close')}
      width={420}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>
            {t('common.close')}
          </Button>
          <Button variant="danger" onClick={() => void remove()} disabled={busy}>
            {confirmingDelete ? t('notes.taxonomy.deleteConfirm') : t('notes.taxonomy.delete')}
          </Button>
          <Button variant="primary" onClick={() => void save()} disabled={busy || !name.trim()}>
            {busy ? t('common.loading') : t('common.save')}
          </Button>
        </>
      }
    >
      <p className="notes-taxonomy-modal__hint">
        {t(kind === 'tag' ? 'notes.taxonomy.tagHint' : 'notes.taxonomy.categoryHint')}
      </p>
      <Input
        value={name}
        maxLength={MEMO_TAG_MAX_LENGTH}
        autoFocus
        aria-label={t('notes.taxonomy.nameLabel')}
        disabled={busy}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') void save();
        }}
      />
      {error && <Alert tone="danger">{error}</Alert>}
    </Modal>
  );
}
