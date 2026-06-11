import { useEffect } from 'react';

interface ShortcutHandlers {
  onRefresh?: () => void;
  onSearch?: () => void;
  onEscape?: () => void;
}

export const useKeyboardShortcuts = ({ onRefresh, onSearch, onEscape }: ShortcutHandlers) => {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (typeof navigator === 'undefined') {
        return;
      }

      const isMac = navigator.platform.toUpperCase().includes('MAC');
      const modifier = isMac ? event.metaKey : event.ctrlKey;

      if (modifier && event.key === 'r' && onRefresh) {
        event.preventDefault();
        onRefresh();
        return;
      }

      if (modifier && event.key === 'f' && onSearch) {
        event.preventDefault();
        onSearch();
        return;
      }

      if (event.key === 'Escape' && onEscape) {
        onEscape();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onRefresh, onSearch, onEscape]);
};
