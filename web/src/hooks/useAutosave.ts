import { useEffect } from 'react'
import { worldRef } from '../engine/worldRef'
import { useEngineStore } from '../store/useEngineStore'
import { saveGame } from '../utils/saveSystem'

export const AUTOSAVE_INTERVAL_MS = 40_000

/**
 * useAutosave - persists the active save slot on a timer and whenever the
 * page is hidden or unloaded.
 *
 * The tutorial promises "the game auto-saves every 40 seconds", so this hook
 * is what makes that true. It only runs while a game is in progress and a
 * slot is active; there is nothing to save on the title screen.
 */
export function useAutosave(isPlaying: boolean, intervalMs: number = AUTOSAVE_INTERVAL_MS) {
  useEffect(() => {
    if (!isPlaying) return

    const { setSaveStatus } = useEngineStore.getState()

    const save = (): void => {
      const { activeSaveSlot, pendingMapName } = useEngineStore.getState()
      if (!activeSaveSlot) return
      setSaveStatus('saving')
      saveGame(
        activeSaveSlot,
        worldRef.current,
        pendingMapName || `Ecosystem ${activeSaveSlot.replace('slot_', '')}`
      ).then(() => {
        setSaveStatus('saved')
        window.setTimeout(() => {
          if (useEngineStore.getState().saveStatus === 'saved') setSaveStatus('idle')
        }, 2000)
      }).catch((err) => {
        // A silent autosave failure is a silent data-loss bug: surface it.
        console.error('Autosave failed:', err)
        setSaveStatus('error')
      })
    }

    const interval = window.setInterval(save, intervalMs)

    // pagehide fires on tab close / navigation; visibilitychange covers mobile
    // task switches and browsers that keep the page in the background.
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') save()
    }
    window.addEventListener('pagehide', save)
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      window.clearInterval(interval)
      window.removeEventListener('pagehide', save)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [isPlaying, intervalMs])
}
