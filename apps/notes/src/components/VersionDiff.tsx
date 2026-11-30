import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Modal } from '@chpli2/ui';
import type { NoteVersionDto } from '@chpli2/shared';
import { diffLines } from '../version-diff';

interface VersionDiffProps {
  version: NoteVersionDto;
  /** The immediately preceding version, when one exists. */
  previousVersion?: NoteVersionDto;
  currentTitle: string;
  currentBody: string;
  onClose: () => void;
}

export default function VersionDiff({
  version,
  previousVersion,
  currentTitle,
  currentBody,
  onClose,
}: VersionDiffProps) {
  const { t } = useTranslation();
  const [base, setBase] = useState<'current' | 'previous'>('current');
  const compared = base === 'previous' && previousVersion ? previousVersion : null;
  const comparedBody = compared ? compared.body : currentBody;
  const comparedTitle = compared ? compared.title : currentTitle;
  const lines = diffLines(version.body, comparedBody);
  const added = lines.filter((line) => line.type === 'added').length;
  const removed = lines.filter((line) => line.type === 'removed').length;
  const changed = added > 0 || removed > 0;

  return (
    <Modal
      open
      onClose={onClose}
      title={
        base === 'previous' && previousVersion
          ? t('notes.diffTitlePrevious', { seq: version.seq, prev: previousVersion.seq })
          : t('notes.diffTitle', { seq: version.seq })
      }
      closeLabel={t('common.close')}
      width={760}
      footer={<Button onClick={onClose}>{t('common.close')}</Button>}
    >
      <div className="note-diff__toolbar">
        <div className="note-diff__bases" role="group" aria-label={t('notes.diffCompare')}>
          <Button
            size="sm"
            variant={base === 'current' ? 'primary' : 'default'}
            onClick={() => setBase('current')}
          >
            {t('notes.diffCurrent')}
          </Button>
          {previousVersion && (
            <Button
              size="sm"
              variant={base === 'previous' ? 'primary' : 'default'}
              onClick={() => setBase('previous')}
            >
              {t('notes.diffPrevious', { seq: previousVersion.seq })}
            </Button>
          )}
        </div>
        <span className="note-diff__summary">
          {t('notes.diffSummary', { added, removed })}
        </span>
      </div>
      {version.title !== comparedTitle && (
        <p className="note-diff__title-change">
          <span>{version.title}</span>
          <span aria-hidden>→</span>
          <span>{comparedTitle}</span>
        </p>
      )}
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
