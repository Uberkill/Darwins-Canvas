import { useCallback, useEffect, useRef, useState } from 'react'
import { useUIStore } from '../store/useUIStore'

/**
 * Single-writer guard for the running world.
 *
 * Two tabs used to run the same save at once: each kept its own copy in memory
 * and autosaved over the same slot every 40 s, so the tabs silently overwrote
 * each other's progress (and the progress records - RP, trophies - too).
 *
 * A Web Lock is held for as long as this tab runs the world. A second tab sees
 * the lock is taken, pauses its simulation (via `isTabBlocked`) and stops
 * autosaving. "Take over" steals the lock; the previous tab is aborted and
 * becomes the blocked one.
 *
 * Browsers without Web Locks keep the old single-tab behaviour.
 */
export function useSingleTabWriter(isPlaying: boolean) {
  const [blocked, setBlocked] = useState(false)
  const releaseRef = useRef<(() => void) | null>(null)
  const setTabBlocked = useUIStore((s) => s.setTabBlocked)

  const acquire = useCallback((steal = false) => {
    const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
    if (!locks) {
      setBlocked(false)
      return
    }

    releaseRef.current?.()
    const hold = new Promise<void>((resolve) => { releaseRef.current = resolve })

    locks.request(
      'darwins-canvas-active-world',
      steal ? { steal: true } : { ifAvailable: true },
      async (lock) => {
        if (!lock) {
          // Another tab owns the world: stay paused and read-only.
          setBlocked(true)
          return
        }
        setBlocked(false)
        await hold
      },
    ).catch(() => {
      // Stolen by another tab (or aborted): yield immediately.
      setBlocked(true)
    })
  }, [])

  useEffect(() => {
    if (!isPlaying) {
      setBlocked(false)
      return
    }
    acquire()
    return () => {
      releaseRef.current?.()
      releaseRef.current = null
    }
  }, [isPlaying, acquire])

  // The game loop reads this from the UI store to pause the simulation.
  useEffect(() => {
    setTabBlocked(blocked)
  }, [blocked, setTabBlocked])

  // Also clear the store flag when the hook goes away (quit to title).
  useEffect(() => () => { setTabBlocked(false) }, [setTabBlocked])

  const takeOver = useCallback(() => acquire(true), [acquire])

  return { blocked, takeOver }
}
