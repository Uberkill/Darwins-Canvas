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
  if (otherTabHolds) held.add('darwins-canvas-active-world')

  const request = vi.fn((name: string, optionsOrCb: any, maybeCb?: any) => {
    const options = typeof optionsOrCb === 'function' ? {} : optionsOrCb
    const cb = typeof optionsOrCb === 'function' ? optionsOrCb : maybeCb
    if (held.has(name) && !options.steal) return Promise.resolve(cb(null))
    if (options.steal) held.delete(name)
    held.add(name)
    return Promise.resolve(cb({ name }))
  })

  Object.defineProperty(navigator, 'locks', { value: { request }, configurable: true })
  return { request, held }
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
})
