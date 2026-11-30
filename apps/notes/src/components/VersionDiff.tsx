import { useTranslation } from 'react-i18next';
import { Button, Modal } from '@chpli2/ui';
import type { NoteVersionDto } from '@chpli2/shared';
import { diffLines } from '../version-diff';

interface VersionDiffProps {
  version: NoteVersionDto;
  currentBody: string;
  onClose: () => void;
}

export default function VersionDiff({ version, currentBody, onClose }: VersionDiffProps) {
  const { t } = useTranslation();
  const lines = diffLines(version.body, currentBody);
  const changed = lines.some((line) => line.type !== 'same');

  return (
    <Modal
      open
      onClose={onClose}
      title={t('notes.diffTitle', { seq: version.seq })}
      closeLabel={t('common.close')}
      width={760}
      footer={<Button onClick={onClose}>{t('common.close')}</Button>}
    >
      {!changed ? (
        <p className="note-diff__empty">{t('notes.diffEmpty')}</p>
      ) : (
        <div className="note-diff" data-testid="note-diff">
          {lines.map((line, index) => (
            <div key={index} className={`note-diff__line note-diff__line--${line.type}`}>
              <span className="note-diff__mark" aria-hidden>
                {line.type === 'added' ? '+' : line.type === 'removed' ? '−' : ' '}
              </span>
              <code>{line.text || ' '}</code>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
