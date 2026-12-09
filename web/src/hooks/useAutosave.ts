import { useEffect, useRef } from 'react'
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
  const saveSeq = useRef(0)
  const statusTimer = useRef<number | null>(null)
  const activeSaveSlot = useEngineStore((s) => s.activeSaveSlot)

  useEffect(() => {
    if (!isPlaying) return

    const { setSaveStatus } = useEngineStore.getState()

    const save = (): void => {
      const { activeSaveSlot, pendingMapName } = useEngineStore.getState()
      if (!activeSaveSlot) return
      const seq = ++saveSeq.current
      setSaveStatus('saving')
      saveGame(
        activeSaveSlot,
        worldRef.current,
        pendingMapName || `Ecosystem ${activeSaveSlot.replace('slot_', '')}`
      ).then(() => {
        // An older save finishing late must not claim "Saved" while a newer
        // one is still in flight (or clear its status timer).
        if (seq !== saveSeq.current) return
        setSaveStatus('saved')
        if (statusTimer.current !== null) window.clearTimeout(statusTimer.current)
        statusTimer.current = window.setTimeout(() => {
          if (useEngineStore.getState().saveStatus === 'saved') setSaveStatus('idle')
        }, 2000)
      }).catch((err) => {
        if (seq !== saveSeq.current) return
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
      if (statusTimer.current !== null) {
        window.clearTimeout(statusTimer.current)
        statusTimer.current = null
      }
    }
  }, [isPlaying, intervalMs])

  // Expedition runs have no save slot, so nothing can autosave them. Warn
  // before a refresh/close silently discards the run.
  useEffect(() => {
    if (!isPlaying || activeSaveSlot) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [isPlaying, activeSaveSlot])
}
