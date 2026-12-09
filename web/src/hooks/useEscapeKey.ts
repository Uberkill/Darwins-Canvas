import { useEffect } from 'react'
import { useUIStore } from '../store/useUIStore'

/**
 * Calls `onEscape` when Escape is pressed while `isActive`.
 *
 * A confirm dialog always sits above the modal that opened it, so an
 * underlying modal must not also close when Escape dismisses the dialog.
 * ConfirmModal keeps its own handler because it is the top layer.
 */
export function useEscapeKey(isActive: boolean, onEscape: () => void): void {
  useEffect(() => {
    if (!isActive) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (useUIStore.getState().confirmDialog) return
      onEscape()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isActive, onEscape])
}
