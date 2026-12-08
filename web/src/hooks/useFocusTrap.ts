import { useEffect, type RefObject } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

// Modals can nest (e.g. a confirm dialog over the pause menu). Only the most
// recently opened trap may own focus, otherwise two traps fight each other.
const trapStack: symbol[] = [];

function getFocusable(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
    .filter((el) => el.getAttribute('aria-hidden') !== 'true' && el.tabIndex !== -1);
}

/**
 * Traps Tab focus inside `ref` while `isActive` is true, and restores focus to
 * the previously focused element on close.
 */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, isActive: boolean): void {
  useEffect(() => {
    if (!isActive) return;
    const container = ref.current;
    if (!container) return;

    const id = Symbol('focus-trap');
    trapStack.push(id);

    const previouslyFocused = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

    const isTopTrap = () => trapStack[trapStack.length - 1] === id;

    if (isTopTrap()) {
      const first = getFocusable(container)[0];
      (first ?? container).focus();
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !isTopTrap()) return;

      const focusable = getFocusable(container);
      if (focusable.length === 0) {
        e.preventDefault();
        container.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (e.shiftKey && (active === first || active === container)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      const index = trapStack.indexOf(id);
      if (index !== -1) trapStack.splice(index, 1);
      previouslyFocused?.focus();
    };
  }, [ref, isActive]);
}
