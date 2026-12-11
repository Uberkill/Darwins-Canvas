import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'

const pwa = vi.hoisted(() => ({
  needRefresh: false,
  updateServiceWorker: vi.fn(),
  options: null as { onRegistered?: (r?: unknown) => void; onRegisterError?: (e: Error) => void } | null,
}))

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: (options: typeof pwa.options) => {
    pwa.options = options
    return {
      needRefresh: [pwa.needRefresh],
      updateServiceWorker: pwa.updateServiceWorker,
    }
  },
}))

const saves = vi.hoisted(() => ({ saveGame: vi.fn() }))

vi.mock('../../utils/saveSystem', () => ({ saveGame: saves.saveGame }))

import { UpdatePrompt } from './UpdatePrompt'
import { useEngineStore } from '../../store/useEngineStore'
import { worldRef } from '../../engine/worldRef'

describe('UpdatePrompt', () => {
  beforeEach(() => {
    pwa.needRefresh = false
    pwa.updateServiceWorker.mockReset()
    saves.saveGame.mockReset().mockResolvedValue(undefined)
    useEngineStore.setState({ activeSaveSlot: null, pendingMapName: null })
  })

  it('renders nothing when no update is waiting', () => {
    const { container } = render(<UpdatePrompt />)

    expect(container).toBeEmptyDOMElement()
  })

  it('offers the update and can be minimized to a pill', () => {
    pwa.needRefresh = true
    render(<UpdatePrompt />)

    expect(screen.getByText('Update Available')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Later' }))

    expect(screen.getByRole('button', { name: 'Update Available' })).toHaveTextContent('Update Ready')
  })

  it('updates without saving when no world is loaded', async () => {
    pwa.needRefresh = true
    render(<UpdatePrompt />)

    fireEvent.click(screen.getByRole('button', { name: 'Update Now' }))

    await waitFor(() => expect(pwa.updateServiceWorker).toHaveBeenCalledWith(true))
    expect(saves.saveGame).not.toHaveBeenCalled()
  })

  it('flushes the active save before updating', async () => {
    pwa.needRefresh = true
    useEngineStore.setState({ activeSaveSlot: 'slot-1', pendingMapName: 'My Map' })
    render(<UpdatePrompt />)

    fireEvent.click(screen.getByRole('button', { name: 'Update Now' }))

    await waitFor(() => expect(pwa.updateServiceWorker).toHaveBeenCalledWith(true))
    expect(saves.saveGame).toHaveBeenCalledWith('slot-1', worldRef.current, 'My Map')
  })

  it('falls back to a default name when the map has none', async () => {
    pwa.needRefresh = true
    useEngineStore.setState({ activeSaveSlot: 'slot-1', pendingMapName: null })
    render(<UpdatePrompt />)

    fireEvent.click(screen.getByRole('button', { name: 'Update Now' }))

    await waitFor(() => expect(saves.saveGame).toHaveBeenCalledWith('slot-1', worldRef.current, 'Autosaved Before Update'))
  })

  it('stops the update when the pre-update save fails', async () => {
    pwa.needRefresh = true
    useEngineStore.setState({ activeSaveSlot: 'slot-1', pendingMapName: null })
    saves.saveGame.mockRejectedValue(new Error('quota'))
    render(<UpdatePrompt />)

    fireEvent.click(screen.getByRole('button', { name: 'Update Now' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/Could not save your ecosystem/)
    expect(pwa.updateServiceWorker).not.toHaveBeenCalled()
  })

  it('logs service-worker registration results', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    render(<UpdatePrompt />)

    pwa.options?.onRegistered?.({ scope: '/' })
    expect(log).toHaveBeenCalledWith(expect.stringContaining('SW Registered'))

    pwa.options?.onRegisterError?.(new Error('nope'))
    expect(log).toHaveBeenCalledWith('SW registration error', expect.any(Error))
    log.mockRestore()
  })
})
