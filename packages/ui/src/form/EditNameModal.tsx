import { useEffect, useState } from 'react';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { Modal } from '../components/Modal';
import { Alert } from '../feedback/Alert';
import styles from './EditNameModal.module.css';

export interface EditNameModalProps {
  title: string;
  description: string;
  initialValue: string;
  nameLabel: string;
  maxLength: number;
  closeLabel: string;
  saveLabel: string;
  deleteLabel: string;
  deleteConfirmLabel: string;
  emptyError: string;
  saveError: string;
  deleteError: string;
  onClose: () => void;
  onSave: (next: string) => Promise<void>;
  onDelete: () => Promise<void>;
}

/**
 * Shared modal for renaming/deleting a taxonomy value (Memo tags, Notes
 * tags/categories). All copy is supplied by the app; the library only owns
 * the form interaction and two-click delete confirmation.
 */
export function EditNameModal({
  title,
  description,
  initialValue,
  nameLabel,
  maxLength,
  closeLabel,
  saveLabel,
  deleteLabel,
  deleteConfirmLabel,
  emptyError,
  saveError,
  deleteError,
  onClose,
  onSave,
  onDelete,
}: EditNameModalProps) {
  const [name, setName] = useState(initialValue);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    setName(initialValue);
    setError(null);
    setConfirmingDelete(false);
  }, [initialValue]);

  const save = async () => {
    const next = name.trim();
    if (!next) {
      setError(emptyError);
      return;
    }
    if (next === initialValue) {
      onClose();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSave(next);
      onClose();
    } catch {
      setError(saveError);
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
      setError(deleteError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      closeLabel={closeLabel}
      width={420}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>
            {closeLabel}
          </Button>
          <Button variant="danger" onClick={() => void remove()} disabled={busy}>
            {confirmingDelete ? deleteConfirmLabel : deleteLabel}
          </Button>
          <Button variant="primary" onClick={() => void save()} disabled={busy || !name.trim()}>
            {busy ? '…' : saveLabel}
          </Button>
        </>
      }
    >
      <p className={styles.hint}>{description}</p>
      <Input
        value={name}
        maxLength={maxLength}
        autoFocus
        aria-label={nameLabel}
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
