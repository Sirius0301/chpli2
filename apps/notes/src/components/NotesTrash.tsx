import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Loading, Modal, OverflowTooltip } from '@chpli2/ui';
import type { TrashNoteDto } from '@chpli2/shared';

interface NotesTrashProps {
  notes: TrashNoteDto[] | null;
  error: string | null;
  onBack: () => void;
  onRestore: (id: string) => Promise<void>;
  onEmpty: () => Promise<void>;
}

/**
 * Recycle bin view (N-01). Deleted notes are kept until the user explicitly
 * restores them or clears the bin; there is no automatic expiry.
 */
export default function NotesTrash({ notes, error, onBack, onRestore, onEmpty }: NotesTrashProps) {
  const { t, i18n } = useTranslation();
  const [confirmEmpty, setConfirmEmpty] = useState(false);
  const [emptying, setEmptying] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleEmpty = async () => {
    setEmptying(true);
    setActionError(null);
    try {
      await onEmpty();
      setConfirmEmpty(false);
    } catch {
      setActionError(t('notes.trash.emptyError'));
    } finally {
      setEmptying(false);
    }
  };

  const handleRestore = async (id: string) => {
    setRestoringId(id);
    setActionError(null);
    try {
      await onRestore(id);
    } catch {
      setActionError(t('notes.trash.restoreError'));
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <div className="notes-trash" data-testid="notes-trash">
      <div className="notes-trash__head">
        <div>
          <h2 className="notes-trash__title">
            {t('notes.trash.title')}
            {notes && <span className="notes-trash__count">{notes.length}</span>}
          </h2>
          <p className="notes-trash__retention">{t('notes.trash.retention')}</p>
        </div>
        <div className="notes-trash__actions">
          <Button size="sm" onClick={onBack}>
            {t('notes.trash.back')}
          </Button>
          <Button
            size="sm"
            variant="danger"
            disabled={!notes?.length}
            onClick={() => setConfirmEmpty(true)}
          >
            {t('notes.trash.empty')}
          </Button>
        </div>
      </div>

      {error && <Alert tone="danger">{t('notes.trash.loadError')}</Alert>}
      {actionError && <Alert tone="danger">{actionError}</Alert>}
      {notes === null && !error && <Loading label={t('common.loading')} />}
      {notes?.length === 0 && <p className="notes-trash__empty">{t('notes.trash.emptyState')}</p>}

      {!!notes?.length && (
        <div className="notes-trash__list">
          {notes.map((note) => (
            <article key={note.id} className="notes-trash__item" data-testid="notes-trash-item">
              <div className="notes-trash__item-main">
                <OverflowTooltip text={note.title} className="notes-trash__item-title" />
                <div className="notes-trash__item-meta">
                  {note.category && <span className="notes-trash__chip">{note.category}</span>}
                  <time>
                    {t('notes.trash.deletedAt', {
                      when: new Date(note.deletedAt).toLocaleString(i18n.language, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      }),
                    })}
                  </time>
                </div>
              </div>
              <Button
                size="sm"
                disabled={restoringId === note.id}
                onClick={() => void handleRestore(note.id)}
              >
                {restoringId === note.id ? t('common.loading') : t('notes.trash.restore')}
              </Button>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={confirmEmpty}
        onClose={() => setConfirmEmpty(false)}
        title={t('notes.trash.emptyConfirmTitle')}
        role="alertdialog"
        closeLabel={t('common.close')}
        footer={
          <>
            <Button onClick={() => setConfirmEmpty(false)} disabled={emptying}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" onClick={() => void handleEmpty()} disabled={emptying}>
              {emptying ? t('common.loading') : t('notes.trash.emptyConfirm')}
            </Button>
          </>
        }
      >
        <p>{t('notes.trash.emptyConfirmBody')}</p>
      </Modal>
    </div>
  );
}
