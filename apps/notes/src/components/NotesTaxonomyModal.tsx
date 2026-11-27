import { useTranslation } from 'react-i18next';
import { EditNameModal } from '@chpli2/ui';
import { MEMO_TAG_MAX_LENGTH } from '@chpli2/shared';

interface NotesTaxonomyModalProps {
  kind: 'tag' | 'category';
  value: string;
  onClose: () => void;
  onSave: (from: string, to: string) => Promise<void>;
  onDelete: () => Promise<void>;
}

export default function NotesTaxonomyModal({
  kind,
  value,
  onClose,
  onSave,
  onDelete,
}: NotesTaxonomyModalProps) {
  const { t } = useTranslation();
  const isTag = kind === 'tag';
  return (
    <EditNameModal
      title={t(isTag ? 'notes.tagEdit' : 'notes.categoryEdit', { name: value })}
      description={t(isTag ? 'notes.taxonomy.tagHint' : 'notes.taxonomy.categoryHint')}
      initialValue={value}
      nameLabel={t('notes.taxonomy.nameLabel')}
      maxLength={MEMO_TAG_MAX_LENGTH}
      closeLabel={t('common.close')}
      saveLabel={t('common.save')}
      deleteLabel={t('notes.taxonomy.delete')}
      deleteConfirmLabel={t('notes.taxonomy.deleteConfirm')}
      emptyError={t('notes.taxonomy.nameRequired')}
      saveError={t('notes.taxonomy.saveError')}
      deleteError={t('notes.taxonomy.deleteError')}
      onClose={onClose}
      onSave={(next) => onSave(value, next)}
      onDelete={onDelete}
    />
  );
}
