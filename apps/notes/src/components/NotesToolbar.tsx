import { useTranslation } from 'react-i18next';
import { Button } from '@chpli2/ui';
import NotesDrawerButton from './NotesDrawerButton';

interface NotesToolbarProps {
  onExpandSidebar: () => void;
  onCreate: () => void;
}

/**
 * Slim bar shown only while the search/tag rail is collapsed. It keeps the
 * drawer toggle next to "New note" and leaves note creation reachable.
 */
export default function NotesToolbar({ onExpandSidebar, onCreate }: NotesToolbarProps) {
  const { t } = useTranslation();
  return (
    <div className="notes-toolbar" data-testid="notes-toolbar">
      <NotesDrawerButton sidebarOpen={false} onToggle={onExpandSidebar} />
      <Button size="sm" variant="primary" onClick={onCreate}>
        {t('notes.new')}
      </Button>
    </div>
  );
}
