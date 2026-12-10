import { renderHook } from '@testing-library/react'
import { describe, it, expect, beforeEach } from 'vitest'
import { useCameraControls } from './useCameraControls'
import { useUIStore } from '../store/useUIStore'

const keys = () => useUIStore.getState().keys

describe('useCameraControls keyboard handling', () => {
  beforeEach(() => {
    useUIStore.setState({
      keys: { up: false, down: false, left: false, right: false },
      isPanelOpen: false,
      isTutorialOpen: false,
      isPauseMenuOpen: false,
      isOnboardingOpen: false,
      isStatsOpen: false,
      confirmDialog: null,
      cameraMode: 'FREE',
    })
  })

  it('pans on key down', () => {
    renderHook(() => useCameraControls())
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'w' }))
    expect(keys().up).toBe(true)
  })

  it('clears a held key even when it is released over an input', () => {
    renderHook(() => useCameraControls())
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'w' }))
    expect(keys().up).toBe(true)

    const input = document.createElement('input')
    document.body.appendChild(input)
    input.focus()
    input.dispatchEvent(new KeyboardEvent('keyup', { key: 'w', bubbles: true }))

    // Ignoring this key up left the camera panning forever.
    expect(keys().up).toBe(false)
    input.remove()
  })

  it('clears every key when the window loses focus', () => {
    renderHook(() => useCameraControls())
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    expect(keys().left).toBe(true)

    window.dispatchEvent(new Event('blur'))

    expect(keys().left).toBe(false)
  })

  it('does not pan while a modal is open', () => {
    useUIStore.setState({ isPauseMenuOpen: true })
    renderHook(() => useCameraControls())
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'd' }))
    expect(keys().right).toBe(false)
  })
})
