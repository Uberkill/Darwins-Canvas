import { renderHook, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { useSingleTabWriter } from './useSingleTabWriter'
import { useUIStore } from '../store/useUIStore'

/**
 * Minimal fake of the Web Locks API: one global lock name, `held` models a
 * world already running in another tab.
 */
function stubLocks(otherTabHolds: boolean) {
  const held = new Set<string>()
  /** The promise of each granted callback: the API holds the lock until it settles. */
  const pending: Promise<unknown>[] = []
  if (otherTabHolds) held.add('darwins-canvas-active-world')

  const request = vi.fn((name: string, optionsOrCb: any, maybeCb?: any) => {
    const options = typeof optionsOrCb === 'function' ? {} : optionsOrCb
    const cb = typeof optionsOrCb === 'function' ? optionsOrCb : maybeCb
    if (held.has(name) && !options.steal) return Promise.resolve(cb(null))
    if (options.steal) held.delete(name)
    held.add(name)
    const result = Promise.resolve(cb({ name }))
    pending.push(result)
    return result
  })

  Object.defineProperty(navigator, 'locks', { value: { request }, configurable: true })
  return { request, held, pending }
}

describe('useSingleTabWriter', () => {
  beforeEach(() => {
    useUIStore.setState({ isTabBlocked: false })
  })

  afterEach(() => {
    delete (navigator as unknown as { locks?: unknown }).locks
  })

  it('owns the world when no other tab has it', async () => {
    stubLocks(false)
    const { result } = renderHook(() => useSingleTabWriter(true))
    await act(async () => {})

    expect(result.current.blocked).toBe(false)
    expect(useUIStore.getState().isTabBlocked).toBe(false)
  })

  it('pauses and blocks autosave when another tab owns the world', async () => {
    stubLocks(true)
    const { result } = renderHook(() => useSingleTabWriter(true))
    await act(async () => {})

    expect(result.current.blocked).toBe(true)
    expect(useUIStore.getState().isTabBlocked).toBe(true)
  })

  it('can take over with a steal request', async () => {
    const { request } = stubLocks(true)
    const { result } = renderHook(() => useSingleTabWriter(true))
    await act(async () => {})
    expect(result.current.blocked).toBe(true)

    act(() => { result.current.takeOver() })
    await act(async () => {})

    expect(request).toHaveBeenLastCalledWith(
      'darwins-canvas-active-world', { steal: true }, expect.any(Function),
    )
    expect(result.current.blocked).toBe(false)
    expect(useUIStore.getState().isTabBlocked).toBe(false)
  })

  it('does not touch the store when the world is not running', async () => {
    stubLocks(true)
    renderHook(() => useSingleTabWriter(false))
    await act(async () => {})

    expect(useUIStore.getState().isTabBlocked).toBe(false)
  })

  it('keeps the old single-tab behaviour without Web Locks', () => {
    const { result, unmount } = renderHook(() => useSingleTabWriter(true))

    expect(result.current.blocked).toBe(false)
    expect(useUIStore.getState().isTabBlocked).toBe(false)
    expect(() => unmount()).not.toThrow()
  })

  it('asks for the lock non-destructively on mount', async () => {
    const { request } = stubLocks(false)
    renderHook(() => useSingleTabWriter(true))
    await act(async () => {})

    expect(request).toHaveBeenCalledWith(
      'darwins-canvas-active-world', { ifAvailable: true }, expect.any(Function),
    )
  })

  it('blocks when the lock request itself fails', async () => {
    Object.defineProperty(navigator, 'locks', {
      value: { request: vi.fn(() => Promise.reject(new Error('stolen'))) },
      configurable: true,
    })
    const { result } = renderHook(() => useSingleTabWriter(true))
    await act(async () => {})

    expect(result.current.blocked).toBe(true)
    expect(useUIStore.getState().isTabBlocked).toBe(true)
  })

  it('clears the store flag when the hook unmounts', async () => {
    stubLocks(true)
    const { unmount } = renderHook(() => useSingleTabWriter(true))
    await act(async () => {})
    expect(useUIStore.getState().isTabBlocked).toBe(true)

    unmount()

    expect(useUIStore.getState().isTabBlocked).toBe(false)
  })

  it('re-checks when the world stops', async () => {
    stubLocks(true)
    const { result, rerender } = renderHook(
      ({ playing }) => useSingleTabWriter(playing),
      { initialProps: { playing: true } },
    )
    await act(async () => {})
    expect(result.current.blocked).toBe(true)

    rerender({ playing: false })

    expect(result.current.blocked).toBe(false)
    expect(useUIStore.getState().isTabBlocked).toBe(false)
  })

  it('releases the held lock on unmount', async () => {
    const { pending } = stubLocks(false)
    const { unmount } = renderHook(() => useSingleTabWriter(true))
    await act(async () => {})
    const lockCallback = pending[0]
    expect(lockCallback).toBeDefined()

    unmount()

    let settled = false
    void lockCallback.then(() => { settled = true })
    await act(async () => {})
    expect(settled).toBe(true)
  })
})
