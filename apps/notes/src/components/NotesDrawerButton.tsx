import { useTranslation } from 'react-i18next';
import { Button } from '@chpli2/ui';

interface NotesDrawerButtonProps {
  sidebarOpen: boolean;
  onToggle: () => void;
  className?: string;
}

/**
 * Toggle for the Notes search/tag drawer. It lives next to "New note" in the
 * sidebar head, and in the slim toolbar shown while the sidebar is collapsed.
 */
export default function NotesDrawerButton({
  sidebarOpen,
  onToggle,
  className,
}: NotesDrawerButtonProps) {
  const { t } = useTranslation();
  const label = t(sidebarOpen ? 'notes.sidebar.collapse' : 'notes.sidebar.expand');
  return (
    <Button
      size="sm"
      variant="text"
      className={className ? `notes-drawer-button ${className}` : 'notes-drawer-button'}
      icon={<span aria-hidden="true">☰</span>}
      aria-label={label}
      title={label}
      aria-expanded={sidebarOpen}
      onClick={onToggle}
    >
      {t('notes.sidebar.drawer')}
    </Button>
  );
}
