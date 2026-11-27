import { useTranslation } from 'react-i18next';
import { EditNameModal } from '@chpli2/ui';
import { MEMO_TAG_MAX_LENGTH } from '@chpli2/shared';

interface MemoTagModalProps {
  tag: string;
  onClose: () => void;
  onSave: (from: string, to: string) => Promise<void>;
  onDelete: () => Promise<void>;
}

export default function MemoTagModal({ tag, onClose, onSave, onDelete }: MemoTagModalProps) {
  const { t } = useTranslation();
  return (
    <EditNameModal
      title={t('memo.tagEdit', { tag })}
      description={t('memo.tagEditHint')}
      initialValue={tag}
      nameLabel={t('memo.tagNameLabel')}
      maxLength={MEMO_TAG_MAX_LENGTH}
      closeLabel={t('common.close')}
      saveLabel={t('common.save')}
      deleteLabel={t('common.delete')}
      deleteConfirmLabel={t('memo.tagDeleteConfirmAction')}
      emptyError={t('memo.tagNameRequired')}
      saveError={t('memo.tagSaveError')}
      deleteError={t('memo.tagDeleteError')}
      onClose={onClose}
      onSave={(next) => onSave(tag, next)}
      onDelete={onDelete}
    />
  );
}
