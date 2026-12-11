import { renderHook } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { useAutosave, AUTOSAVE_INTERVAL_MS } from './useAutosave'
import { saveGame } from '../utils/saveSystem'
import { useEngineStore } from '../store/useEngineStore'
import { worldRef } from '../engine/worldRef'

vi.mock('../utils/saveSystem', () => ({
  saveGame: vi.fn().mockResolvedValue(undefined),
}))

describe('useAutosave', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
    useEngineStore.getState().setActiveSaveSlot('slot_2')
    useEngineStore.getState().setSaveStatus('idle')
  })

  afterEach(() => {
    vi.useRealTimers()
    useEngineStore.getState().setActiveSaveSlot(null)
    useEngineStore.getState().setSaveStatus('idle')
  })

  it('saves the active slot on every interval', () => {
    renderHook(() => useAutosave(true))

    vi.advanceTimersByTime(AUTOSAVE_INTERVAL_MS)
    expect(saveGame).toHaveBeenCalledTimes(1)
    expect(saveGame).toHaveBeenCalledWith('slot_2', worldRef.current, expect.any(String))

    vi.advanceTimersByTime(AUTOSAVE_INTERVAL_MS)
    expect(saveGame).toHaveBeenCalledTimes(2)
  })

  it('does nothing when not playing', () => {
    renderHook(() => useAutosave(false))

    vi.advanceTimersByTime(AUTOSAVE_INTERVAL_MS * 3)
    expect(saveGame).not.toHaveBeenCalled()
  })

  it('does nothing when no save slot is active', () => {
    useEngineStore.getState().setActiveSaveSlot(null)
    renderHook(() => useAutosave(true))

    vi.advanceTimersByTime(AUTOSAVE_INTERVAL_MS)
    expect(saveGame).not.toHaveBeenCalled()
  })

  it('saves when the page is being unloaded', () => {
    renderHook(() => useAutosave(true))

    window.dispatchEvent(new Event('pagehide'))

    expect(saveGame).toHaveBeenCalledTimes(1)
  })

  it('stops saving after unmount', () => {
    const { unmount } = renderHook(() => useAutosave(true))
    unmount()

    vi.advanceTimersByTime(AUTOSAVE_INTERVAL_MS * 2)
    expect(saveGame).not.toHaveBeenCalled()
  })

  it('surfaces an autosave failure and recovers on the next successful save', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    ;(saveGame as any).mockRejectedValueOnce(new Error('QuotaExceededError'))

    renderHook(() => useAutosave(true))

    await vi.advanceTimersByTimeAsync(AUTOSAVE_INTERVAL_MS)
    expect(useEngineStore.getState().saveStatus).toBe('error')

    await vi.advanceTimersByTimeAsync(AUTOSAVE_INTERVAL_MS)
    expect(useEngineStore.getState().saveStatus).toBe('saved')

    consoleError.mockRestore()
  })

  it('warns before unloading an expedition run that cannot be autosaved', () => {
    useEngineStore.getState().setActiveSaveSlot(null)
    renderHook(() => useAutosave(true))

    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(true)
  })

  it('does not warn when the world has a save slot', () => {
    renderHook(() => useAutosave(true))

    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(false)
  })

  it('clears the saved badge two seconds after the last save', async () => {
    renderHook(() => useAutosave(true))

    await vi.advanceTimersByTimeAsync(AUTOSAVE_INTERVAL_MS * 2)
    expect(useEngineStore.getState().saveStatus).toBe('saved')

    await vi.advanceTimersByTimeAsync(2000)
    expect(useEngineStore.getState().saveStatus).toBe('idle')
  })

  it('saves when the tab becomes hidden', () => {
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    renderHook(() => useAutosave(true))

    document.dispatchEvent(new Event('visibilitychange'))
    expect(saveGame).toHaveBeenCalledTimes(1)

    visibility.mockReturnValue('visible')
    document.dispatchEvent(new Event('visibilitychange'))
    expect(saveGame).toHaveBeenCalledTimes(1)
    visibility.mockRestore()
  })

  it('ignores an older save failing after a newer one started', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const resolvers: Array<() => void> = []
    const rejecters: Array<(error: Error) => void> = []
    ;(saveGame as any).mockImplementation(() => new Promise<void>((resolve, reject) => {
      resolvers.push(resolve)
      rejecters.push(reject)
    }))

    renderHook(() => useAutosave(true))
    await vi.advanceTimersByTimeAsync(AUTOSAVE_INTERVAL_MS)
    await vi.advanceTimersByTimeAsync(AUTOSAVE_INTERVAL_MS)

    rejecters[0](new Error('stale'))
    await Promise.resolve()
    expect(consoleError).not.toHaveBeenCalled()
    expect(useEngineStore.getState().saveStatus).toBe('saving')

    resolvers[1]()
    await Promise.resolve()
    expect(useEngineStore.getState().saveStatus).toBe('saved')
    consoleError.mockRestore()
  })

  it('ignores an older save completing while a newer one is in flight', async () => {
    const resolvers: Array<() => void> = []
    ;(saveGame as any).mockImplementation(() => new Promise<void>((resolve) => resolvers.push(resolve)))

    renderHook(() => useAutosave(true))
    await vi.advanceTimersByTimeAsync(AUTOSAVE_INTERVAL_MS)
    await vi.advanceTimersByTimeAsync(AUTOSAVE_INTERVAL_MS)
    expect(useEngineStore.getState().saveStatus).toBe('saving')

    resolvers[0]() // stale completion
    await Promise.resolve()
    expect(useEngineStore.getState().saveStatus).toBe('saving')

    resolvers[1]()
    await Promise.resolve()
    expect(useEngineStore.getState().saveStatus).toBe('saved')
  })
})
