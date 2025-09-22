import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export function useKeyboardShortcuts() {
  const navigate = useNavigate();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Only handle shortcuts if no input is focused
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLSelectElement
      ) {
        return;
      }

      switch (event.key) {
        case 'F1':
          event.preventDefault();
          navigate('/pos');
          break;

        case 'F2': {
          event.preventDefault();
          // Focus product search if on POS page
          const searchInput = document.querySelector('[data-search-input]') as HTMLInputElement | null;
          if (searchInput) {
            searchInput.focus();
          }
          break;
        }

        case 'F3':
          event.preventDefault();
          navigate('/customers');
          break;

        case 'F4':
          event.preventDefault();
          navigate('/inventory');
          break;

        case 'F5': {
          event.preventDefault();
          // Process payment if on POS page
          const processButton = document.querySelector('[data-process-payment]') as HTMLButtonElement | null;
          if (processButton) {
            processButton.click();
          }
          break;
        }

        case 'F9':
          event.preventDefault();
          navigate('/reports');
          break;

        case 'F12':
          event.preventDefault();
          navigate('/settings');
          break;

        default:
          break;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [navigate]);
}
